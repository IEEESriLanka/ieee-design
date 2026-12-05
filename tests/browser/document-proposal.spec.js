import { test, expect } from '@playwright/test';
import { buildDocument } from '../../engine/documents/index.js';
import { getProfile } from '../../engine/profiles/index.js';
import { loadDocumentSamples, sampleDocumentAssets } from '../helpers/samples.mjs';
import { readPdf } from '../helpers/pdf.mjs';

for (const sample of loadDocumentSamples('proposal')) {
  const profile = getProfile(sample.profile);
  const assets = sampleDocumentAssets(sample.file, sample.doc);
  for (const t of profile.documents.proposal) {
    test(`proposal ${sample.profile} ${t.id}: paginates cleanly with zero problems`, async ({ page }) => {
      await page.goto('/tests/fixtures/doc-host.html');
      await page.waitForFunction(() => window.__hostReady === true);
      const built = buildDocument({ doc: sample.doc, treatment: t.id, profile, assets });
      const res = await page.evaluate((b) => window.__loadDocument(b), built);
      expect(res.problems).toEqual([]);
      expect(res.pageCount).toBeGreaterThanOrEqual(2);
    });
  }
}

test('proposal vector PDF preserves selectable text on every page', async ({ page, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'page.pdf is Chromium only');
  const sample = loadDocumentSamples('proposal').find((s) => s.profile === 'ieee-sri-lanka-section');
  const assets = sampleDocumentAssets(sample.file, sample.doc);
  const built = buildDocument({ doc: sample.doc, treatment: 'navy', profile: 'ieee-sri-lanka-section', assets });

  const url = `${baseURL}/__proposal-pdf-test.html`;
  await page.route(url, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: built.html }));
  await page.goto(url);
  await page.waitForFunction(() => document.body?.dataset.ready === '1');
  const pageCount = await page.evaluate(() => Number(document.body.dataset.pageCount));
  const pdfBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
  const parsed = readPdf(pdfBuf);
  expect(parsed.pages).toHaveLength(pageCount);
  for (const [i, p] of parsed.pages.entries()) {
    expect(p.text.replace(/\s+/g, '').length, `proposal page ${i + 1} selectable text`).toBeGreaterThan(20);
  }
});
