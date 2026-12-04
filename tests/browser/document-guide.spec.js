import { test, expect } from '@playwright/test';
import { buildDocument } from '../../engine/documents/index.js';
import { getProfile } from '../../engine/profiles/index.js';
import { loadDocumentSamples, sampleDocumentAssets } from '../helpers/samples.mjs';

for (const sample of loadDocumentSamples('guide')) {
  const profile = getProfile(sample.profile);
  const assets = sampleDocumentAssets(sample.file, sample.doc);
  for (const t of profile.documents.guide) {
    test(`guide ${sample.profile} ${t.id}: paginates cleanly with zero problems and >= 150 dpi screenshots`, async ({ page }) => {
      await page.goto('/tests/fixtures/doc-host.html');
      await page.waitForFunction(() => window.__hostReady === true);
      const built = buildDocument({ doc: sample.doc, treatment: t.id, profile, assets });
      const res = await page.evaluate((b) => window.__loadDocument(b), built);
      expect(res.problems).toEqual([]);
      expect(res.pageCount).toBeGreaterThanOrEqual(2);
    });
  }
}

test('a low-DPI screenshot in a quick guide triggers the < 150 dpi check', async ({ page }) => {
  const sample = loadDocumentSamples('guide').find((s) => s.profile === 'ieee-master');
  const assets = sampleDocumentAssets(sample.file, sample.doc);
  // Swap portal screenshot for a tiny 2x2 PNG -> way below 150 dpi
  assets.images.portal = {
    src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADklEQVR42mNk+M9QzwAEAAgAAf/8K2sAAAAASUVORK5CYII=',
    width: 2,
    height: 2,
  };
  const built = buildDocument({ doc: sample.doc, treatment: 'editorial', profile: 'ieee-master', assets });
  await page.goto('/tests/fixtures/doc-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
  const res = await page.evaluate((b) => window.__loadDocument(b), built);
  expect(res.problems.some((p) => /images\.portal prints at \d+ dpi \(minimum 150 dpi\)/i.test(p))).toBe(true);
});
