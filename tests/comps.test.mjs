// The flyer concept comps (comps/flyer-concepts/) and their sheet harness
// (scripts/comp-sheet.mjs). Every test loops over CONCEPTS, so each concept added later is
// held to the same print-safety, dash, colour and copy rules without new tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONCEPTS, seedVariant, fnv1a32 } from '../comps/flyer-concepts/index.js';
import { compCtx, loadCopy, wrapComp } from '../scripts/comp-sheet.mjs';
import { MASTER_ACCENTS } from '../engine/profiles/ieee-master/accents.js';
import { PRINT_FORBIDDEN_PATTERNS } from '../web/standards.js';
import { findDashes } from '../scripts/dash-guard.mjs';
import { ROOT } from './helpers/samples.mjs';

const THEMES = ['yp', 'wie', 'sight', 'lm'];
const TEMPLATES = ['event', 'person', 'award', 'recap'];
const FIELDS = ['id', 'name', 'idea', 'templates', 'ground', 'needs', 'variants', 'css', 'render'];
const NEUTRALS = ['#FFFFFF', '#000000', '#75787B', '#F1F2F2', '#D6D7D7'];
const BANNED_MOTION = /\b(mask|mix-blend-mode|filter)\s*:/;
// The brief's money words. "Rs" carries word boundaries here: unbounded and case blind it
// matches the "rs" inside "members" and "years". "win" is the global constraint's word.
const PRIZE_WORDS = /\$|\bRs\b\.?|LKR|cash|prize|\bwins?\b/i;

/** Every value of a theme family that is a hex colour, upper case. */
function familyHexes(theme) {
  const out = new Set(NEUTRALS);
  for (const v of Object.values(theme)) {
    for (const x of [v].flat()) if (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)) out.add(x.toUpperCase());
  }
  return out;
}

/** Hex colours in a document, as #RRGGBB upper case (three digit forms expanded). */
function hexesIn(doc) {
  return [...doc.matchAll(/(?<![&\w])#([0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z_-])/gi)].map(([, h]) =>
    `#${(h.length === 3 ? h.replace(/./g, '$&$&') : h).toUpperCase()}`,
  );
}

/** Every comp document: concept x template x theme x variant. */
function* everyComp() {
  for (const concept of CONCEPTS) {
    for (const template of concept.templates) {
      for (const theme of THEMES) {
        for (let variant = 0; variant < concept.variants; variant += 1) {
          const ctx = compCtx(concept, { template, theme, variant });
          yield { concept, template, theme, variant, doc: wrapComp(concept, ctx) };
        }
      }
    }
  }
}

test('there is at least one concept, and spotlight comes first', () => {
  assert.ok(CONCEPTS.length >= 1);
  assert.equal(CONCEPTS[0].id, 'spotlight');
  assert.equal(new Set(CONCEPTS.map((c) => c.id)).size, CONCEPTS.length, 'concept ids are unique');
});

test('every concept has every field', () => {
  for (const c of CONCEPTS) {
    for (const f of FIELDS) assert.ok(Object.hasOwn(c, f), `${c.id ?? '?'} lacks ${f}`);
    assert.match(c.id, /^[a-z][a-z0-9-]*$/);
    for (const f of ['name', 'idea', 'css']) assert.ok(typeof c[f] === 'string' && c[f].trim(), `${c.id}.${f} is text`);
    assert.ok(Array.isArray(c.templates) && c.templates.length > 0, `${c.id}.templates`);
    for (const t of c.templates) assert.ok(TEMPLATES.includes(t), `${c.id} template ${t}`);
    assert.ok(['dark', 'light', 'both'].includes(c.ground), `${c.id}.ground`);
    assert.ok(Array.isArray(c.needs), `${c.id}.needs`);
    assert.ok(Number.isInteger(c.variants) && c.variants >= 2, `${c.id}.variants >= 2`);
    assert.equal(typeof c.render, 'function', `${c.id}.render`);
  }
});

test('wrapComp writes the fonts, the theme variables, the starter, the concept and the flyer', () => {
  const starter = readFileSync(join(ROOT, 'comps/flyer-concepts/starter.css'), 'utf8');
  for (const concept of CONCEPTS) {
    const ctx = compCtx(concept, { template: concept.templates[0], theme: 'wie', variant: 0 });
    const doc = wrapComp(concept, ctx);
    assert.match(doc, /^<!doctype html>/i);
    assert.match(doc, /@font-face \{\s*font-family: "Open Sans";/);
    assert.match(doc, /:root \{ --w: 1080px; --h: 1350px; --t-primary: #772583;/);
    const iStarter = doc.indexOf(starter.trim());
    const iConcept = doc.indexOf(concept.css.trim());
    const iFlyer = doc.indexOf(`<div class="flyer g-${ctx.ground}">`);
    assert.ok(iStarter > 0 && iConcept > iStarter && iFlyer > iConcept, `${concept.id}: starter, concept css, flyer in order`);
  }
});

test('every comp is print safe in every unit theme and variant', () => {
  let n = 0;
  for (const { concept, template, theme, variant, doc } of everyComp()) {
    const where = `${concept.id} ${template} ${theme} v${variant}`;
    for (const { name, re } of PRINT_FORBIDDEN_PATTERNS) assert.doesNotMatch(doc, re, `${where}: ${name}`);
    assert.doesNotMatch(doc, BANNED_MOTION, `${where}: mask, blend or filter`);
    assert.deepEqual(findDashes(doc), [], `${where}: em or en dash`);
    n += 1;
  }
  assert.ok(n >= 16, `checked ${n} comps`);
});

test('every comp uses only its theme family and the neutrals', () => {
  for (const { concept, template, theme, variant, doc } of everyComp()) {
    const allowed = familyHexes(MASTER_ACCENTS[theme]);
    const stray = [...new Set(hexesIn(doc).filter((h) => !allowed.has(h)))];
    assert.deepEqual(stray, [], `${concept.id} ${template} ${theme} v${variant}: colours outside the ${theme} family`);
  }
});

test('the comp copy covers every theme and template, and award copy names no prizes', () => {
  const copy = loadCopy();
  for (const theme of [...THEMES, 'teal']) {
    assert.ok(copy[theme], `copy for ${theme}`);
    for (const t of TEMPLATES) assert.ok(copy[theme][t], `copy for ${theme} ${t}`);
    assert.doesNotMatch(JSON.stringify(copy[theme].award), PRIZE_WORDS, `${theme} award copy`);
  }
  assert.deepEqual(findDashes(JSON.stringify(copy)), []);
});

test('the comp copy uses only sample assets', () => {
  const copy = JSON.stringify(loadCopy());
  for (const [, path] of copy.matchAll(/"([^"]+\.(?:png|jpe?g|svg|webp))"/gi)) {
    assert.match(path, /^samples\/assets\/[\w.-]+$/, path);
  }
});

test('the seed is stable', () => {
  // FNV-1a 32-bit reference values.
  assert.equal(fnv1a32(''), 0x811c9dc5);
  assert.equal(fnv1a32('a'), 0xe40c292c);
  assert.equal(fnv1a32('foobar'), 0xbf9cf968);
  const brief = { title: 'YP Career Clinic 2027', template: 'event', palette: 'yp' };
  for (const variants of [2, 3, 4, 7]) {
    const first = seedVariant(brief, variants);
    for (let i = 0; i < 5; i += 1) assert.equal(seedVariant({ ...brief }, variants), first);
    assert.ok(Number.isInteger(first) && first >= 0 && first < variants, `${first} in [0, ${variants})`);
    assert.equal(first, fnv1a32(`${brief.title}|${brief.template}|${brief.palette}`) % variants);
  }
});

test('the site build does not ship the comps', () => {
  for (const f of ['site/build.mjs', 'vite.config.js']) {
    assert.doesNotMatch(readFileSync(join(ROOT, f), 'utf8'), /comps/, `${f} mentions comps`);
  }
});
