import { test, expect } from '@playwright/test';
import { buildDocument } from '../../engine/documents/index.js';
import { getProfile } from '../../engine/profiles/index.js';
import { loadDocumentSamples, sampleDocumentAssets } from '../helpers/samples.mjs';

for (const sample of loadDocumentSamples('letter')) {
  const profile = getProfile(sample.profile);
  const assets = sampleDocumentAssets(sample.file, sample.doc);
  for (const t of profile.documents.letter) {
    test(`letter ${sample.profile} ${t.id}: paginates cleanly with zero problems`, async ({ page }) => {
      await page.goto('/tests/fixtures/doc-host.html');
      await page.waitForFunction(() => window.__hostReady === true);
      const built = buildDocument({ doc: sample.doc, treatment: t.id, profile, assets });
      const res = await page.evaluate((b) => window.__loadDocument(b), built);
      expect(res.problems).toEqual([]);
      expect(res.pageCount).toBe(1);
    });
  }
}

test('a long two-page letter flows cleanly across 2 pages with a continuation header and Sinhala text', async ({ page }) => {
  const sample = loadDocumentSamples('letter').find((s) => s.profile === 'ieee-sri-lanka-section');
  const assets = sampleDocumentAssets(sample.file, sample.doc);
  const extra = '\n\n'.concat(Array.from({ length: 8 }, (_, i) => `Paragraph ${i + 1}: සම්මන්ත්‍රණය සඳහා තාක්ෂණික වාර්තාව සහ අනුමැතිය. Detailed confirmation of technical committee service, review of editorial standards, and contribution to Section workshops across Sri Lanka throughout the calendar year.`).join('\n\n'));
  const built = buildDocument({
    doc: { ...sample.doc, body: sample.doc.body + extra },
    treatment: 'classic',
    profile: 'ieee-sri-lanka-section',
    assets,
  });
  await page.goto('/tests/fixtures/doc-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
  const res = await page.evaluate((b) => window.__loadDocument(b), built);
  expect(res.problems).toEqual([]);
  expect(res.pageCount).toBe(2);
});
