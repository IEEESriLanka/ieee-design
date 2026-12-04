import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDocument } from '../engine/documents/index.js';
import { checkDocument } from '../engine/documents/rules.js';
import { getProfile } from '../engine/profiles/index.js';
import { loadDocumentSamples, sampleDocumentAssets } from './helpers/samples.mjs';

const FORBIDDEN = [/\brgba\s*\(/i, /\bopacity\s*:/i, /\bblur\s*\(/i, /\b(?:backdrop-)?filter\s*:/i, /\btext-shadow\s*:/i, /\bbox-shadow\s*:/i];

test('there is one quick guide sample per profile and each passes checkDocument', () => {
  const samples = loadDocumentSamples('guide');
  assert.deepEqual(samples.map((s) => s.profile), ['ieee-master', 'ieee-sri-lanka-section']);
  for (const s of samples) {
    assert.deepEqual(checkDocument(s.doc, getProfile(s.profile)), { refusals: [], warnings: [] }, s.profile);
  }
});

test('every quick guide sample builds both treatments in A4 with framed screenshots, steps and zero forbidden CSS', () => {
  for (const s of loadDocumentSamples('guide')) {
    const profile = getProfile(s.profile);
    const assets = sampleDocumentAssets(s.file, s.doc);
    for (const t of profile.documents.guide) {
      const built = buildDocument({ doc: s.doc, treatment: t.id, profile, assets });
      assert.equal(built.paper, 'a4');
      assert.match(built.html, /doc-cover/);
      assert.match(built.html, /doc-steps/);
      assert.match(built.html, /frame-laptop/);
      const cleaned = built.html.replace(/data:image\/[^"']+/g, '');
      for (const re of FORBIDDEN) assert.doesNotMatch(cleaned, re, `${s.profile} ${t.id}`);
    }
  }
});
