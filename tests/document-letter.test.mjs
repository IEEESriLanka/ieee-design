import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDocument } from '../engine/documents/index.js';
import { checkDocument } from '../engine/documents/rules.js';
import { getProfile } from '../engine/profiles/index.js';
import { loadDocumentSamples, sampleDocumentAssets } from './helpers/samples.mjs';

const FORBIDDEN = [/\brgba\s*\(/i, /\bopacity\s*:/i, /\bblur\s*\(/i, /\b(?:backdrop-)?filter\s*:/i, /\btext-shadow\s*:/i, /\bbox-shadow\s*:/i];

test('there is one letter sample per profile and each passes checkDocument', () => {
  const samples = loadDocumentSamples('letter');
  assert.deepEqual(samples.map((s) => s.profile), ['ieee-master', 'ieee-sri-lanka-section']);
  for (const s of samples) {
    assert.deepEqual(checkDocument(s.doc, getProfile(s.profile)), { refusals: [], warnings: [] }, s.profile);
  }
});

test('every letter sample builds both treatments in A4 with zero forbidden PDF CSS', () => {
  for (const s of loadDocumentSamples('letter')) {
    const profile = getProfile(s.profile);
    const assets = sampleDocumentAssets(s.file, s.doc);
    for (const t of profile.documents.letter) {
      const built = buildDocument({ doc: s.doc, treatment: t.id, profile, assets });
      assert.equal(built.paper, 'a4');
      assert.equal(built.width, 794);
      assert.equal(built.height, 1123);
      assert.match(built.html, /@page\s*\{\s*size:\s*210mm\s+297mm/);
      const cleaned = built.html.replace(/data:image\/[^"']+/g, '');
      for (const re of FORBIDDEN) assert.doesNotMatch(cleaned, re, `${s.profile} ${t.id}`);
      if (s.profile === 'ieee-sri-lanka-section') {
        assert.match(built.html, /Horizontal/);
      } else {
        assert.doesNotMatch(built.html, /#0F6092|IEEE SL Logo/i);
      }
    }
  }
});

test('master letter without a logo shows the marked Your unit logo placeholder', () => {
  const s = loadDocumentSamples('letter').find((x) => x.profile === 'ieee-master');
  const built = buildDocument({ doc: s.doc, treatment: 'clean', profile: 'ieee-master', assets: {} });
  assert.match(built.html, /Your unit logo/);
});
