import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDocument } from '../engine/documents/index.js';
import { checkDocument } from '../engine/documents/rules.js';
import { getProfile } from '../engine/profiles/index.js';
import { loadDocumentSamples, sampleDocumentAssets } from './helpers/samples.mjs';

const FORBIDDEN = /\b(rgba\s*\(|opacity\s*:|backdrop-filter\s*:|filter\s*:|mix-blend-mode\s*:|box-shadow\s*:|text-shadow\s*:|\bmask\b\s*:|transparent\b)/i;

test('there is one proposal sample per profile and each passes checkDocument', () => {
  const samples = loadDocumentSamples('proposal');
  assert.deepEqual(samples.map((s) => s.profile).sort(), ['ieee-master', 'ieee-sri-lanka-section']);
  for (const s of samples) {
    const res = checkDocument(s.doc, getProfile(s.profile));
    assert.deepEqual(res.refusals, [], `${s.profile} proposal sample has refusals: ${res.refusals.join('; ')}`);
  }
});

test('every proposal sample builds both treatments in A4 with metrics, featured tier card, comparison table, contacts and zero forbidden CSS', () => {
  for (const s of loadDocumentSamples('proposal')) {
    const profile = getProfile(s.profile);
    const assets = sampleDocumentAssets(s.file, s.doc);
    for (const t of profile.documents.proposal) {
      const out = buildDocument({ doc: s.doc, treatment: t.id, profile, assets });
      assert.equal(out.paper, 'a4');
      const styles = [...out.html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
      assert.doesNotMatch(styles, FORBIDDEN, `${s.profile} proposal/${t.id} uses forbidden PDF CSS`);
      assert.match(out.html, /class="doc-sheet doc-cover /, 'has cover sheet');
      assert.match(out.html, /class="doc-metrics"/, 'has reach metrics strip');
      assert.match(out.html, /class="doc-tier-card is-featured"/, 'has deep IEEE Blue featured tier card');
      assert.match(out.html, /<table class="doc-table">/, 'has tier comparison matrix table');
      assert.match(out.html, /class="doc-contact-grid"/, 'has contacts section');
      assert.match(out.html, /class="doc-partners"/, 'has partner band');
    }
  }
});
