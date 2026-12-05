import { test, expect } from '@playwright/test';
import { buildDocument } from '../../engine/documents/index.js';
import { getProfile } from '../../engine/profiles/index.js';
import { loadDocumentSamples, sampleDocumentAssets } from '../helpers/samples.mjs';
import { readPdf } from '../helpers/pdf.mjs';

for (const sample of loadDocumentSamples('programme')) {
  const profile = getProfile(sample.profile);
  const assets = sampleDocumentAssets(sample.file, sample.doc);
  for (const t of profile.documents.programme) {
    for (const paper of ['a4', 'a5']) {
      test(`programme ${sample.profile} ${t.id} (${paper}): paginates cleanly with zero problems`, async ({ page }) => {
        await page.goto('/tests/fixtures/doc-host.html');
        await page.waitForFunction(() => window.__hostReady === true);
        const built = buildDocument({ doc: sample.doc, treatment: t.id, paper, profile, assets });
        const res = await page.evaluate((b) => window.__loadDocument(b), built);
        expect(res.problems).toEqual([]);
        expect(res.pageCount).toBeGreaterThanOrEqual(2);
      });
    }
  }
}

test('A5 programme vector PDF produces exact A5 MediaBox (419.53 x 595.28 pt) and selectable text on every page', async ({ page, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'page.pdf is Chromium only');
  const sample = loadDocumentSamples('programme').find((s) => s.profile === 'ieee-sri-lanka-section');
  const assets = sampleDocumentAssets(sample.file, sample.doc);
  const built = buildDocument({ doc: sample.doc, treatment: 'navy', paper: 'a5', profile: 'ieee-sri-lanka-section', assets });

  const url = `${baseURL}/__programme-a5-pdf-test.html`;
  await page.route(url, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: built.html }));
  await page.goto(url);
  await page.waitForFunction(() => document.body?.dataset.ready === '1');
  const pageCount = await page.evaluate(() => Number(document.body.dataset.pageCount));
  const pdfBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
  const parsed = readPdf(pdfBuf);
  expect(parsed.pages).toHaveLength(pageCount);
  for (const [i, p] of parsed.pages.entries()) {
    const [, , w, h] = p.mediaBox;
    expect(Math.abs(w - 419.53), `A5 width page ${i + 1} (${w})`).toBeLessThan(1.5);
    expect(Math.abs(h - 595.28), `A5 height page ${i + 1} (${h})`).toBeLessThan(1.5);
    expect(p.text.replace(/\s+/g, '').length, `A5 selectable text page ${i + 1}`).toBeGreaterThan(20);
  }
});
