// The studio's per-template facts (which templates take a photo or a QR code, which pieces
// take no partner logos, the highlights limit) are read from the schema's x-templates and the
// engine's rules, so a new template needs no edit to a studio list. These tests pin what is
// derived to what the engine really does, so a copy cannot drift from its source of truth.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import schema from '../engine/brief.schema.json' with { type: 'json' };
import docSchema from '../engine/document.schema.json' with { type: 'json' };
import { MAX_HIGHLIGHTS } from '../engine/rules.js';
import { DOCUMENT_REQUIRED } from '../engine/documents/rules.js';
import { PIECES } from '../engine/pieces/registry.js';
import { buildPiece } from '../engine/pieces/index.js';
import { PHOTO_SLOT, QR_SLOT, BACKGROUND_SLOT, NO_PARTNER_PIECES } from '../studio/template-facts.js';
import { DOCUMENT_FIELDS, DOCUMENT_PAPERS, DOCUMENT_TYPE_IDS, documentTakesSlot } from '../studio/document-facts.js';
import { sampleCases } from './helpers/samples.mjs';

const listing = (field) => (piece) => Object.entries(schema['x-templates'][piece])
  .filter(([, t]) => [...t.required, ...t.optional].includes(field))
  .map(([name]) => name);

test('the photo, QR and background slots are the templates whose x-templates list them', () => {
  assert.deepEqual(PHOTO_SLOT, { flyer: ['person', 'award'], linkedin: ['person', 'award'], slide: ['talk'] });
  assert.deepEqual(QR_SLOT, { flyer: ['event'], poster: ['event'] });
  assert.deepEqual(BACKGROUND_SLOT, { flyer: ['event', 'award'], poster: ['event'], linkedin: ['event', 'announcement'], slide: ['talk'] });
  for (const piece of Object.keys(schema['x-templates'])) {
    assert.deepEqual(PHOTO_SLOT[piece] ?? [], listing('photo')(piece), `${piece} photo`);
    assert.deepEqual(QR_SLOT[piece] ?? [], listing('qr')(piece), `${piece} qr`);
    assert.deepEqual(BACKGROUND_SLOT[piece] ?? [], listing('background')(piece), `${piece} background`);
  }
});

test('only a piece with no template listing partners takes no partner logos', () => {
  assert.deepEqual([...NO_PARTNER_PIECES], ['certificate']);
  for (const piece of Object.keys(schema['x-templates'])) {
    assert.equal(NO_PARTNER_PIECES.has(piece), listing('partners')(piece).length === 0, piece);
  }
});

test('every piece of the schema is a piece the registry draws', () => {
  assert.deepEqual(Object.keys(schema['x-templates']).sort(), Object.keys(PIECES).sort());
});

test('the highlights limit is what the flyer and the poster draw', () => {
  for (const piece of ['flyer', 'poster']) {
    const c = sampleCases('/', piece).find((s) => s.brief.template === 'event');
    const highlights = Array.from({ length: MAX_HIGHLIGHTS + 3 }, (_, i) => `Point number ${i + 1}`);
    const { html } = buildPiece({ brief: { ...c.brief, highlights }, profile: c.profile, assets: c.assets });
    const shown = highlights.filter((h) => html.includes(h)).length;
    assert.equal(shown, MAX_HIGHLIGHTS, piece);
  }
});

test('document studio facts stay in step with document.schema.json and document rules', () => {
  assert.deepEqual(DOCUMENT_TYPE_IDS, Object.keys(docSchema['x-documents']));
  assert.deepEqual(DOCUMENT_PAPERS.programme, ['a4', 'a5']);
  assert.deepEqual(DOCUMENT_PAPERS.letter, ['a4']);
  assert.equal(documentTakesSlot('letter', 'signatures'), true);
  assert.equal(documentTakesSlot('letter', 'partners'), false);
  assert.equal(documentTakesSlot('guide', 'figures'), true);
  assert.equal(documentTakesSlot('programme', 'speakers'), true);
  for (const type of DOCUMENT_TYPE_IDS) {
    assert.deepEqual(DOCUMENT_FIELDS[type].required, DOCUMENT_REQUIRED[type], `${type} required`);
  }
});

test('the colour picker groups the unit themes apart and names the field Unit colours', async () => {
  const { paletteSelectHtml } = await import('../studio/ui/brief-form.js');
  const html = paletteSelectHtml('ieee-master', 'wie');
  assert.match(html, /<optgroup label="Affinity groups and programmes">/);
  assert.match(html, /<optgroup label="Chapters and societies">/);
  const affinity = html.split('<optgroup label="Affinity groups and programmes">')[1];
  assert.equal(affinity.match(/<option /g).length, 4);
  assert.match(affinity, /<option value="wie" selected>/);
  assert.match(html, />Unit colours</);
  assert.equal(paletteSelectHtml('ieee-sri-lanka-section', 'wie'), '');
});

test('the quote box stops at 160 characters, so a typed quote never outgrows the rules', async () => {
  const { control } = await import('../studio/ui/brief-form.js');
  const person = { v: 1, profile: 'ieee-master', piece: 'flyer', template: 'person', quote: 'Q' };
  assert.match(control('quote', person, false), /<textarea id="f-quote"[^>]* maxlength="160"[^>]*>Q<\/textarea>/);
  assert.doesNotMatch(control('topic', person, false), /maxlength/, 'other long fields are not capped');
});

test('the master logo hint points a unit theme at its own download page and leaves the rest alone', async () => {
  const { logoHintText } = await import('../studio/ui/uploads.js');
  const plain = logoHintText(undefined);
  assert.match(plain, /^The kit bundles no IEEE marks\./);
  assert.equal(logoHintText('teal'), plain);
  const yp = logoHintText('yp');
  assert.ok(yp.startsWith(plain));
  assert.ok(yp.includes('https://brand-experience.ieee.org/download/ieee-young-professionals-logos/'));
  assert.match(yp, /target="_blank" rel="noopener"/);
});
