import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDocument } from '../engine/documents/index.js';
import { checkDocument } from '../engine/documents/rules.js';
import { getProfile } from '../engine/profiles/index.js';
import { loadDocumentSamples, sampleDocumentAssets } from './helpers/samples.mjs';

const FORBIDDEN = /\b(rgba\s*\(|opacity\s*:|backdrop-filter\s*:|filter\s*:|mix-blend-mode\s*:|box-shadow\s*:|text-shadow\s*:|\bmask\b\s*:|transparent\b)/i;

test('there is one programme sample per profile and each passes checkDocument', () => {
  const samples = loadDocumentSamples('programme');
  assert.deepEqual(samples.map((s) => s.profile).sort(), ['ieee-master', 'ieee-sri-lanka-section']);
  for (const s of samples) {
    const res = checkDocument(s.doc, getProfile(s.profile));
    assert.deepEqual(res.refusals, [], `${s.profile} programme sample has refusals: ${res.refusals.join('; ')}`);
    assert.deepEqual(res.warnings, [], `${s.profile} programme sample has warnings: ${res.warnings.join('; ')}`);
  }
});

test('every programme sample builds all treatments in both A4 and A5 with zero forbidden PDF CSS', () => {
  for (const s of loadDocumentSamples('programme')) {
    const profile = getProfile(s.profile);
    const assets = sampleDocumentAssets(s.file, s.doc);
    for (const t of profile.documents.programme) {
      for (const paper of ['a4', 'a5']) {
        const out = buildDocument({ doc: s.doc, treatment: t.id, paper, profile, assets });
        assert.equal(out.paper, paper);
        assert.doesNotMatch(out.html, FORBIDDEN, `${s.profile} programme/${t.id}/${paper} uses forbidden PDF CSS`);
        assert.match(out.html, /class="doc-sheet doc-cover /, 'has cover sheet');
        assert.match(out.html, /class="doc-table prog-timetable"/, 'has session timetable');
        assert.match(out.html, /class="doc-speaker-card"/, 'has speaker directory cards');
        assert.match(out.html, /class="doc-contact-grid"/, 'has organiser contact cards');
        if (s.profile === 'ieee-sri-lanka-section') {
          assert.match(out.html, /sp-excom/, 'Section uses ExCom gradient speaker portraits');
        } else {
          assert.doesNotMatch(out.html, /sp-excom/, 'Master never uses Section ExCom gradient');
        }
      }
    }
  }
});

test('Section programme enforces cut-out portraits and warns when speakers are out of protocol order', () => {
  const section = getProfile('ieee-sri-lanka-section');
  const doc = {
    v: 1,
    profile: 'ieee-sri-lanka-section',
    document: 'programme',
    title: 'Annual Symposium',
    date: '14 August 2027',
    venue: 'Main Auditorium, Colombo',
    speakers: [
      { name: 'Dr. Alex Sample', role: 'Panelist', photo: 'speaker-1.png' },
      { name: 'Prof. Jordan Example', role: 'Keynote Speaker', photo: 'speaker-2.png' },
    ],
    body: 'Welcome.',
  };
  const checked = checkDocument(doc, section, {
    'speakers[0]': { hasAlpha: false, edgeAlpha: false },
  });
  assert.ok(checked.refusals.some((r) => /cut-out/i.test(r)), 'non-cutout portrait refuses in Section');
  assert.ok(checked.warnings.some((w) => /protocol/i.test(w)), 'out-of-protocol order warns in Section');
});
