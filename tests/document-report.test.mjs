import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDocument } from '../engine/documents/index.js';
import { checkDocument } from '../engine/documents/rules.js';
import { getProfile } from '../engine/profiles/index.js';
import { loadDocumentSamples, sampleDocumentAssets } from './helpers/samples.mjs';

const FORBIDDEN = /\b(rgba\s*\(|opacity\s*:|backdrop-filter\s*:|filter\s*:|mix-blend-mode\s*:|box-shadow\s*:|text-shadow\s*:|\bmask\b\s*:|transparent\b)/i;

test('there is one report sample per profile and each passes checkDocument', () => {
  const samples = loadDocumentSamples('report');
  assert.deepEqual(samples.map((s) => s.profile).sort(), ['ieee-master', 'ieee-sri-lanka-section']);
  for (const s of samples) {
    const res = checkDocument(s.doc, getProfile(s.profile));
    assert.deepEqual(res.refusals, [], `${s.profile} report sample has refusals: ${res.refusals.join('; ')}`);
  }
});

test('every report sample builds both treatments in A4 with TOC targets, pull quotes, back cover and zero forbidden CSS', () => {
  for (const s of loadDocumentSamples('report')) {
    const profile = getProfile(s.profile);
    const assets = sampleDocumentAssets(s.file, s.doc);
    for (const t of profile.documents.report) {
      const out = buildDocument({ doc: s.doc, treatment: t.id, profile, assets });
      assert.equal(out.paper, 'a4');
      assert.doesNotMatch(out.html, FORBIDDEN, `${s.profile} report/${t.id} uses forbidden PDF CSS`);
      assert.match(out.html, /class="doc-sheet doc-cover /, 'has cover sheet');
      assert.match(out.html, /class="doc-sheet doc-toc"/, 'has contents sheet');
      assert.match(out.html, /data-toc-target="/, 'TOC links to chapters');
      assert.match(out.html, /class="doc-quote"/, 'renders pull quote');
      assert.match(out.html, /class="doc-sheet doc-back/, 'has back cover sheet');
      assert.match(out.html, /class="doc-partners"/, 'renders partner band on back cover');
    }
  }
});
