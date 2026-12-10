import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buildPiece, availableTreatments } from '../engine/pieces/index.js';
import { buildDocument } from '../engine/documents/index.js';
import { buildDeck } from '../engine/slides/index.js';
import { parseDeck } from '../engine/deck.js';
import { buildThemeXml } from '../engine/slides/pptx.js';
import { getProfile } from '../engine/profiles/index.js';
import { MASTER_ACCENTS, UNIT_THEME_IDS } from '../engine/profiles/ieee-master/accents.js';
import { sizeIds } from '../engine/pieces/registry.js';
import { ROOT, sampleAssets, loadDocumentSamples, sampleDocumentAssets } from './helpers/samples.mjs';

const MASTER = 'ieee-master';
const SECTION = 'ieee-sri-lanka-section';
const CYAN = '#00B5E2';
const hex6 = (h) => h.replace('#', '').toUpperCase();

/** Every flyer-like master sample brief: samples/ieee-master/<piece>-*.json. */
function masterBriefs() {
  const dir = join(ROOT, 'samples', MASTER);
  return readdirSync(dir)
    .filter((n) => n.endsWith('.json') && !n.startsWith('deck-'))
    .sort()
    .map((n) => {
      const file = join(dir, n);
      return { name: n, file, brief: JSON.parse(readFileSync(file, 'utf8')) };
    });
}

test('every master sample builds in every unit theme', () => {
  let builds = 0;
  for (const s of masterBriefs()) {
    const profile = getProfile(MASTER);
    const assets = sampleAssets(s.file, s.brief);
    const logos = assets.logo ?? [];
    for (const palette of UNIT_THEME_IDS) {
      const brief = { ...s.brief, palette };
      const second = MASTER_ACCENTS[palette].second;
      const ok = availableTreatments(brief, profile, logos, assets).filter((t) => t.ok);
      assert.ok(ok.length > 0, `${s.name} has no available treatment`);
      for (const t of ok) {
        const piece = brief.piece ?? 'flyer';
        const sizeId = sizeIds(piece)[0];
        const { html } = buildPiece({ brief, treatment: t.id, size: sizeId, profile: MASTER, assets });
        const label = `${s.name} ${palette} ${t.id}`;
        assert.ok(html.includes(`--t-second: ${second};`), `${label}: --t-second missing`);
        assert.ok(!html.includes(CYAN), `${label}: IEEE Cyan survived the palette swap`);
      }
      builds += ok.length;
    }
  }
  assert.ok(builds > 0);
});

test('a section piece carries no theme properties', () => {
  const dir = join(ROOT, 'samples', SECTION);
  const name = readdirSync(dir).find((n) => n.startsWith('flyer-') && n.endsWith('.json'));
  const file = join(dir, name);
  const brief = JSON.parse(readFileSync(file, 'utf8'));
  const assets = sampleAssets(file, brief);
  const t = availableTreatments(brief, SECTION, [], assets).find((x) => x.ok);
  const { html } = buildPiece({ brief, treatment: t.id, size: 'post', profile: SECTION, assets });
  assert.ok(!html.includes('--t-primary'));
});

function cssFiles(dir) {
  const out = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...cssFiles(p));
    else if (n.endsWith('.css')) out.push(p);
  }
  return out;
}

test('IEEE Cyan is never a text colour in master CSS', () => {
  const files = [
    ...readdirSync(join(ROOT, 'engine/pieces')).flatMap((d) => {
      const p = join(ROOT, 'engine/pieces', d);
      return statSync(p).isDirectory() ? cssFiles(p) : [];
    }),
    ...readdirSync(join(ROOT, 'engine/documents')).filter((n) => n.endsWith('.css')).map((n) => join(ROOT, 'engine/documents', n)),
    ...cssFiles(join(ROOT, 'engine/slides')),
  ];
  assert.ok(files.length >= 6);
  for (const f of files) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /(^|[;{\s])color\s*:\s*#00B5E2/i, f);
  }
});

test('documents and decks build in every unit theme', () => {
  const logos = [
    { src: '../assets/sample-unit-logo.png', ground: 'light', confirmed: true },
    { src: '../assets/sample-unit-logo-reversed.png', ground: 'dark', confirmed: true },
  ];
  const profile = getProfile(MASTER);
  const docs = loadDocumentSamples().filter((s) => s.profile === MASTER);
  assert.ok(docs.length >= 5);
  for (const palette of UNIT_THEME_IDS) {
    const primary = MASTER_ACCENTS[palette].primary;
    for (const s of docs) {
      const doc = { ...s.doc, palette };
      const assets = sampleDocumentAssets(s.file, doc);
      for (const t of profile.documents[doc.document]) {
        const built = buildDocument({ doc, treatment: t.id, profile, assets });
        assert.ok(built.html.toUpperCase().includes(primary.toUpperCase()), `${s.file} ${palette} ${t.id}: primary missing`);
      }
    }
    const deckMd = readFileSync(join(ROOT, 'samples', MASTER, 'deck-showcase.md'), 'utf8');
    const parsed = parseDeck(deckMd);
    assert.ok(parsed.ok, 'deck sample parses');
    const deck = { ...parsed.deck, palette };
    for (const t of profile.slides) {
      const built = buildDeck(deck, { profileId: MASTER, treatmentId: t.id, logos });
      assert.ok(built.html.toUpperCase().includes(primary.toUpperCase()), `deck ${palette} ${t.id}: primary missing`);
    }
  }
});

test('the PPTX theme carries the second colour as accent2', () => {
  const xml = buildThemeXml(getProfile(MASTER), 'sight');
  assert.ok(xml.includes(`<a:accent2><a:srgbClr val="${hex6(MASTER_ACCENTS.sight.second)}"/>`));
  assert.ok(xml.includes('<a:accent2><a:srgbClr val="E87722"/>'));
});

test('the master flyer reads --t-mark for a unit theme and never declares it for blue', () => {
  const file = join(ROOT, 'samples', MASTER, 'flyer-yp.json');
  const brief = JSON.parse(readFileSync(file, 'utf8'));
  const assets = sampleAssets(file, brief);
  const build = (b) => buildPiece({ brief: b, treatment: 'feature', size: 'post', profile: MASTER, assets }).html;
  const yp = build(brief);
  assert.ok(yp.includes('--t-mark: #00843D;'));
  assert.ok(yp.split('var(--t-mark').length - 1 >= 5, 'the master flyer CSS reads var(--t-mark at least 5 times');
  const { palette, ...rest } = brief;
  assert.ok(yp.includes('--t-mark2: #E87722;'));
  assert.match(yp, /\.ticks li::before[^}]*var\(--t-mark2/);
  assert.ok(!build(rest).includes('--t-mark:'));
  assert.ok(!build({ ...brief, palette: 'blue' }).includes('--t-mark:'));
});
