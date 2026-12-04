// The ieee-graphics skill is a Markdown file an AI assistant reads. These tests keep it true to
// the engine: its front matter parses, every piece, template, field and treatment it names
// exists, its example link opens as a valid brief, and it holds no em or en dash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { briefFromFragment, validateBriefShape, TEMPLATES } from '../engine/brief.js';
import { PIECES } from '../engine/pieces/registry.js';
import { getProfile } from '../engine/profiles/index.js';
import { findDashes } from '../scripts/dash-guard.mjs';
import { FONTS } from '../engine/fonts.js';
import { MAX_AGENDA, MAX_AWARDS, MAX_FLYER_SPEAKERS, MAX_PARTNERS, MAX_SIGNATURES, MAX_SPEAKERS } from '../engine/rules.js';
import schema from '../engine/brief.schema.json' with { type: 'json' };

const SKILL = readFileSync(fileURLToPath(new URL('../skills/ieee-graphics.md', import.meta.url)), 'utf8');

/** Front matter between the first two --- lines, as key: value text. */
function frontMatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  assert.ok(m, 'the skill starts with a front matter block');
  const out = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':');
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

/** The rows of the first table whose header starts with the given first cell. */
function tableRows(text, firstCell) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith(`| ${firstCell} |`));
  assert.ok(start >= 0, `a table headed "${firstCell}" exists`);
  const rows = [];
  for (let i = start + 2; i < lines.length && lines[i].startsWith('|'); i++) {
    rows.push(lines[i].split('|').slice(1, -1).map((c) => c.trim()));
  }
  return rows;
}

const codes = (cell) => [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
const block = (text, lang) => {
  const m = text.match(new RegExp('```' + lang + '\\r?\\n([\\s\\S]*?)```'));
  assert.ok(m, `a ${lang} block exists`);
  return m[1].trim();
};

test('front matter has the handbook skill keys', () => {
  const fm = frontMatter(SKILL);
  for (const key of ['name', 'description', 'whenToUse', 'tools', 'requiresCredentials', 'writeGate', 'audience']) {
    assert.ok(fm[key] !== undefined && fm[key] !== '', `front matter has ${key}`);
  }
  assert.equal(fm.name, 'ieee-graphics');
  assert.equal(fm.requiresCredentials, '[]');
  assert.equal(fm.writeGate, 'none');
  assert.equal(fm.audience, 'public');
});

test('the template table names every piece and template, with the schema fields', () => {
  const rows = tableRows(SKILL, 'Piece');
  const seen = {};
  for (const [pieceCell, templateCell, required, optional] of rows) {
    const piece = codes(pieceCell)[0];
    const template = codes(templateCell)[0];
    assert.ok(Object.hasOwn(PIECES, piece), `piece ${piece} exists in the registry`);
    assert.ok(TEMPLATES[piece]?.includes(template), `${piece} has a ${template} template`);
    const spec = schema['x-templates'][piece][template];
    assert.deepEqual(codes(required), spec.required, `${piece} ${template} required fields`);
    assert.deepEqual(codes(optional), spec.optional, `${piece} ${template} optional fields`);
    for (const field of [...codes(required), ...codes(optional)]) {
      assert.ok(Object.hasOwn(schema.properties, field), `${field} is a schema property`);
    }
    (seen[piece] ??= []).push(template);
  }
  assert.deepEqual(seen, TEMPLATES, 'every template of every piece is in the table');
});

test('the treatments named per profile exist for that piece and template', () => {
  const rows = tableRows(SKILL, 'Piece');
  for (const [pieceCell, templateCell, , , master, section] of rows) {
    const piece = codes(pieceCell)[0];
    const template = codes(templateCell)[0];
    for (const [id, cell] of [['ieee-master', master], ['ieee-sri-lanka-section', section]]) {
      const real = getProfile(id).pieces?.[piece]?.[template] ?? [];
      const named = codes(cell);
      assert.ok(named.length > 0, `${id} ${piece} ${template} names its treatments`);
      assert.deepEqual([...named].sort(), [...real].sort(), `${id} ${piece} ${template} treatments`);
    }
  }
});

test('the size table matches the registry', () => {
  const rows = tableRows(SKILL, 'Size');
  const named = {};
  for (const [pieceCell, sizeCell, formatCell] of rows) {
    const piece = codes(pieceCell)[0];
    for (const size of codes(sizeCell)) assert.ok(Object.hasOwn(PIECES[piece].sizes, size), `${piece} has a ${size} size`);
    assert.deepEqual(codes(formatCell), PIECES[piece].formats, `${piece} formats`);
    named[piece] = codes(sizeCell);
  }
  for (const piece of Object.keys(PIECES)) assert.deepEqual(named[piece], Object.keys(PIECES[piece].sizes), `${piece} sizes`);
});

test('the fonts the skill names are exactly what each profile allows beyond Open Sans', () => {
  for (const line of block(SKILL, 'fonts').split(/\r?\n/)) {
    const [profile, rest] = line.split(':');
    const named = codes(rest);
    for (const id of named) assert.ok(Object.hasOwn(FONTS, id), `font ${id}`);
    const allowed = getProfile(profile.trim()).fonts.allowed.filter((f) => f !== 'open-sans' && f !== 'lora');
    assert.deepEqual(named, allowed, `${profile} fonts`);
  }
});

test('the limits the skill states match the engine', () => {
  const stated = Object.fromEntries(block(SKILL, 'limits').split(/\r?\n/).map((l) => l.split(' ')).map(([k, n]) => [k, Number(n)]));
  assert.deepEqual(stated, {
    speakers: MAX_SPEAKERS, flyerSpeakers: MAX_FLYER_SPEAKERS, signatures: MAX_SIGNATURES, agenda: MAX_AGENDA, awards: MAX_AWARDS, partners: MAX_PARTNERS,
    highlights: schema.properties.highlights.maxItems,
  });
});

test('every object shape the skill shows validates, in both profiles', () => {
  const base = { v: 1, piece: 'certificate', template: 'award', recipient: 'Sam Sample', award: 'Service Award' };
  const shapes = [
    { ...base, profile: 'ieee-sri-lanka-section', signatures: [{ name: 'A Sample', role: 'Chair', image: 'upload: signature of A Sample' }] },
    { ...base, profile: 'ieee-master', signatures: [{ name: 'A Sample', role: 'Chair' }] },
    { v: 1, profile: 'ieee-master', piece: 'slide', template: 'talk', title: 'T', eventTitle: 'E', date: 'D', speakers: [{ name: 'N', role: 'R', affiliation: 'A' }] },
    { v: 1, profile: 'ieee-sri-lanka-section', piece: 'flyer', template: 'award', awards: [{ award: 'Name', recipient: 'Sam Sample' }], photo: 'upload: cut-out', photoOnGradient: true },
    { v: 1, profile: 'ieee-master', piece: 'poster', template: 'event', title: 'T', date: 'D', venue: 'V', agenda: [{ time: '6 pm', item: 'Start', who: 'Sam Sample' }] },
  ];
  for (const b of shapes) assert.deepEqual(validateBriefShape(b), { ok: true, errors: [] }, `${b.profile} ${b.piece} ${b.template}`);
});

test('the example link opens as a valid brief that matches the example JSON', () => {
  const link = block(SKILL, 'link');
  assert.match(link, /^https:\/\/design\.ieee\.lk\/studio\/#brief=[A-Za-z0-9_-]+$/);
  const { brief, error } = briefFromFragment(link.slice(link.indexOf('#')));
  assert.equal(error, null);
  assert.deepEqual(validateBriefShape(brief), { ok: true, errors: [] });
  assert.ok(TEMPLATES[brief.piece].includes(brief.template));
  assert.deepEqual(brief, JSON.parse(block(SKILL, 'json')), 'the link encodes the JSON shown');
  const spec = schema['x-templates'][brief.piece][brief.template];
  for (const field of spec.required) assert.ok(brief[field] !== undefined, `example fills ${field}`);
  for (const key of Object.keys(brief)) {
    if (!['v', 'profile', 'piece', 'template', 'treatment', 'size', 'font'].includes(key)) {
      assert.ok([...spec.required, ...spec.optional].includes(key), `example field ${key} belongs to the template`);
    }
  }
});

test('the skill holds no em or en dash and states its hard rules', () => {
  assert.deepEqual(findDashes(SKILL), []);
  assert.match(SKILL, /never (?:posts|post)/i);
  assert.match(SKILL, /\bchairs?\b[\s\S]*\bProfessors\b[\s\S]*\bDoctors\b/);
  assert.match(SKILL, /ieee-sri-lanka-section/);
  assert.match(SKILL, /ieee-master/);
  assert.match(SKILL, /--vector-pdf/);
});
