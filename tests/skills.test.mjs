// The ieee-graphics skill is a Markdown file an AI assistant reads. These tests keep it true to
// the engine: its front matter parses, every piece, template, field and treatment it names
// exists, its example link opens as a valid brief, and it holds no em or en dash.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { briefFromFragment, validateBriefShape, TEMPLATES } from '../engine/brief.js';
import { documentFromFragment, parseDocument, validateDocumentShape } from '../engine/document.js';
import { deckFromFragment, parseDeck, validateDeckShape } from '../engine/deck.js';
import { checkDocument } from '../engine/documents/rules.js';
import { checkDeck } from '../engine/slides/rules.js';
import { DOCUMENTS, paperIds } from '../engine/documents/registry.js';
import { LAYOUT_IDS, MAX_SLIDE_PARTNERS, MAX_SLIDE_PEOPLE } from '../engine/slides/registry.js';
import { ACCENT_IDS } from '../engine/profiles/ieee-master/accents.js';
import { FOOTER_LINKS, META_NAV_LINKS } from '../web/standards.js';
import { PIECES } from '../engine/pieces/registry.js';
import { getProfile } from '../engine/profiles/index.js';
import { findDashes } from '../scripts/dash-guard.mjs';
import { FONTS } from '../engine/fonts.js';
import { MAX_AGENDA, MAX_AWARDS, MAX_FLYER_SPEAKERS, MAX_PARTNERS, MAX_SIGNATURES, MAX_SPEAKERS } from '../engine/rules.js';
import schema from '../engine/brief.schema.json' with { type: 'json' };
import docSchema from '../engine/document.schema.json' with { type: 'json' };
import deckSchema from '../engine/deck.schema.json' with { type: 'json' };

const SKILL = readFileSync(fileURLToPath(new URL('../skills/ieee-graphics.md', import.meta.url)), 'utf8');
const DOC_SKILL = readFileSync(fileURLToPath(new URL('../skills/ieee-documents.md', import.meta.url)), 'utf8');
const SLIDES_SKILL = readFileSync(fileURLToPath(new URL('../skills/ieee-slides.md', import.meta.url)), 'utf8');
const WEB_SKILL = readFileSync(fileURLToPath(new URL('../skills/ieee-web.md', import.meta.url)), 'utf8');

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

// ------------------------------------------------------------------ ieee-documents skill

test('ieee-documents front matter has the handbook skill keys', () => {
  const fm = frontMatter(DOC_SKILL);
  for (const key of ['name', 'description', 'whenToUse', 'tools', 'requiresCredentials', 'writeGate', 'audience']) {
    assert.ok(fm[key] !== undefined && fm[key] !== '', `front matter has ${key}`);
  }
  assert.equal(fm.name, 'ieee-documents');
  assert.equal(fm.requiresCredentials, '[]');
  assert.equal(fm.writeGate, 'none');
  assert.equal(fm.audience, 'public');
});

test('ieee-documents table matches document.schema.json, document registry papers and profile treatments', () => {
  const rows = tableRows(DOC_SKILL, 'Document');
  const seen = [];
  for (const [docCell, required, optional, papersCell, master, section] of rows) {
    const type = codes(docCell)[0];
    assert.ok(Object.hasOwn(DOCUMENTS, type), `document type ${type} exists`);
    const spec = docSchema['x-documents'][type];
    assert.deepEqual(codes(required), spec.required, `${type} required fields`);
    assert.deepEqual(codes(optional), spec.optional, `${type} optional fields`);
    assert.deepEqual(codes(papersCell), paperIds(type), `${type} papers`);
    for (const field of [...codes(required), ...codes(optional)]) {
      assert.ok(Object.hasOwn(docSchema.properties, field), `${field} is a document schema property`);
    }
    for (const [id, cell] of [['ieee-master', master], ['ieee-sri-lanka-section', section]]) {
      const real = (getProfile(id).documents?.[type] ?? []).map((t) => t.id);
      const named = codes(cell);
      assert.deepEqual([...named].sort(), [...real].sort(), `${id} ${type} treatments`);
    }
    seen.push(type);
  }
  assert.deepEqual(seen, Object.keys(DOCUMENTS), 'every document type is listed in the skill table');
});

test('ieee-documents fonts and limits match the engine', () => {
  for (const line of block(DOC_SKILL, 'fonts').split(/\r?\n/)) {
    const [profile, rest] = line.split(':');
    const named = codes(rest);
    const allowed = getProfile(profile.trim()).fonts.allowed.filter((f) => f !== 'open-sans' && f !== 'lora');
    assert.deepEqual(named, allowed, `${profile} fonts`);
  }
  const stated = Object.fromEntries(block(DOC_SKILL, 'limits').split(/\r?\n/).map((l) => l.split(' ')).map(([k, n]) => [k, Number(n)]));
  assert.deepEqual(stated, { signatures: MAX_SIGNATURES, partners: MAX_PARTNERS });
});

test('ieee-documents example link decodes to valid Markdown matching the example block and passes checkDocument', () => {
  const link = block(DOC_SKILL, 'link');
  assert.match(link, /^https:\/\/design\.ieee\.lk\/studio\/#docz?=[A-Za-z0-9_-]+$/);
  const decoded = documentFromFragment(link.slice(link.indexOf('#')));
  assert.equal(decoded.error, null);
  const exampleMd = block(DOC_SKILL, 'markdown');
  assert.equal(decoded.markdown.trim(), exampleMd.trim(), 'the link encodes the Markdown shown');
  const parsed = parseDocument(exampleMd);
  assert.equal(parsed.ok, true);
  assert.deepEqual(validateDocumentShape(parsed.doc), { ok: true, errors: [] });
  const checked = checkDocument(parsed.doc, getProfile(parsed.doc.profile));
  assert.deepEqual(checked.refusals, []);
});

test('ieee-documents holds no em or en dash and states its hard rules', () => {
  assert.deepEqual(findDashes(DOC_SKILL), []);
  assert.match(DOC_SKILL, /never (?:posts|post)/i);
  assert.match(DOC_SKILL, /\bchairs?\b[\s\S]*\bProfessors\b[\s\S]*\bDoctors\b/);
  assert.match(DOC_SKILL, /ieee-sri-lanka-section/);
  assert.match(DOC_SKILL, /ieee-master/);
  assert.match(DOC_SKILL, /npm run render/);
});

// ------------------------------------------------------------------ ieee-slides skill

test('ieee-slides front matter has the handbook skill keys', () => {
  const fm = frontMatter(SLIDES_SKILL);
  for (const key of ['name', 'description', 'whenToUse', 'tools', 'requiresCredentials', 'writeGate', 'audience']) {
    assert.ok(fm[key] !== undefined && fm[key] !== '', `front matter has ${key}`);
  }
  assert.equal(fm.name, 'ieee-slides');
  assert.equal(fm.requiresCredentials, '[]');
  assert.equal(fm.writeGate, 'none');
  assert.equal(fm.audience, 'public');
});

test('ieee-slides layouts, palettes, treatments and limits match the engine', () => {
  const layoutRows = tableRows(SLIDES_SKILL, 'Layout');
  const namedLayouts = layoutRows.map(([cell]) => codes(cell)[0]);
  assert.deepEqual(namedLayouts, LAYOUT_IDS, 'all 13 layouts match LAYOUT_IDS');
  assert.deepEqual(namedLayouts, deckSchema.properties.slides.items.properties.layout.enum, 'all 13 layouts match deck.schema.json');

  const paletteRows = tableRows(SLIDES_SKILL, 'Palette');
  const namedPalettes = paletteRows.map(([cell]) => codes(cell)[0]);
  assert.deepEqual(namedPalettes, ACCENT_IDS, 'all 6 Chapter/AG palettes match ACCENT_IDS');

  for (const line of block(SLIDES_SKILL, 'treatments').split(/\r?\n/)) {
    const [profile, rest] = line.split(':');
    const named = codes(rest);
    const real = (getProfile(profile.trim()).slides ?? []).map((t) => t.id);
    assert.deepEqual([...named].sort(), [...real].sort(), `${profile} slide treatments`);
  }

  const stated = Object.fromEntries(block(SLIDES_SKILL, 'limits').split(/\r?\n/).map((l) => l.split(' ')).map(([k, n]) => [k, Number(n)]));
  assert.deepEqual(stated, { people: MAX_SLIDE_PEOPLE, partners: MAX_SLIDE_PARTNERS });
});

test('ieee-slides example link decodes to valid Markdown matching the example block and passes checkDeck', () => {
  const link = block(SLIDES_SKILL, 'link');
  assert.match(link, /^https:\/\/design\.ieee\.lk\/studio\/#deckz?=[A-Za-z0-9_-]+$/);
  const decoded = deckFromFragment(link.slice(link.indexOf('#')));
  assert.equal(decoded.error, null);
  const exampleMd = block(SLIDES_SKILL, 'markdown');
  assert.equal(decoded.markdown.trim(), exampleMd.trim(), 'the link encodes the Markdown shown');
  const parsed = parseDeck(exampleMd);
  assert.equal(parsed.ok, true);
  assert.deepEqual(validateDeckShape(parsed.deck), { ok: true, errors: [] });
  const checked = checkDeck(parsed.deck, getProfile(parsed.deck.profile));
  assert.deepEqual(checked.refusals, []);
});

test('ieee-slides holds no em or en dash and states its hard rules', () => {
  assert.deepEqual(findDashes(SLIDES_SKILL), []);
  assert.match(SLIDES_SKILL, /never (?:posts|post)/i);
  assert.match(SLIDES_SKILL, /\bchairs?\b[\s\S]*\bProfessors\b[\s\S]*\bDoctors\b/);
  assert.match(SLIDES_SKILL, /ieee-sri-lanka-section/);
  assert.match(SLIDES_SKILL, /ieee-master/);
  assert.match(SLIDES_SKILL, /Calibri/);
  assert.match(SLIDES_SKILL, /npm run render/);
});

// ------------------------------------------------------------------ ieee-web skill

test('ieee-web front matter has the handbook skill keys', () => {
  const fm = frontMatter(WEB_SKILL);
  for (const key of ['name', 'description', 'whenToUse', 'tools', 'requiresCredentials', 'writeGate', 'audience']) {
    assert.ok(fm[key] !== undefined && fm[key] !== '', `front matter has ${key}`);
  }
  assert.equal(fm.name, 'ieee-web');
  assert.equal(fm.requiresCredentials, '[]');
  assert.equal(fm.writeGate, 'none');
  assert.equal(fm.audience, 'public');
});

test('ieee-web carries all 6 palettes, all verbatim global nav and footer URLs and hard rules', () => {
  const paletteRows = tableRows(WEB_SKILL, 'Palette');
  assert.deepEqual(paletteRows.map(([cell]) => codes(cell)[0]), ACCENT_IDS);
  for (const [, href] of META_NAV_LINKS) {
    assert.ok(WEB_SKILL.includes(href), `ieee-web includes meta-nav link ${href}`);
  }
  for (const [, href] of FOOTER_LINKS) {
    assert.ok(WEB_SKILL.includes(href), `ieee-web includes compliance footer link ${href}`);
  }
  assert.deepEqual(findDashes(WEB_SKILL), []);
  assert.match(WEB_SKILL, /never deploys or posts/i);
  assert.match(WEB_SKILL, /ieee-sri-lanka-section/);
  assert.match(WEB_SKILL, /ieee-master/);
  assert.match(WEB_SKILL, /npm run check:web/);
  assert.match(WEB_SKILL, /prefers-reduced-motion/);
  assert.match(WEB_SKILL, /Content-Security-Policy/);
});
