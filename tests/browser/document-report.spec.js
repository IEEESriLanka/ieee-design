import { test, expect } from '@playwright/test';
import { buildDocument } from '../../engine/documents/index.js';
import { getProfile } from '../../engine/profiles/index.js';
import { loadDocumentSamples, sampleDocumentAssets } from '../helpers/samples.mjs';
import { readPdf } from '../helpers/pdf.mjs';

for (const sample of loadDocumentSamples('report')) {
  const profile = getProfile(sample.profile);
  const assets = sampleDocumentAssets(sample.file, sample.doc);
  for (const t of profile.documents.report) {
    test(`report ${sample.profile} ${t.id}: cover, resolved TOC, multi-page repeating thead table, back cover and zero problems`, async ({ page }) => {
      await page.goto('/tests/fixtures/doc-host.html');
      await page.waitForFunction(() => window.__hostReady === true);
      const built = buildDocument({ doc: sample.doc, treatment: t.id, profile, assets });
      const res = await page.evaluate((b) => window.__loadDocument(b), built);
      expect(res.problems).toEqual([]);
      expect(res.pageCount).toBeGreaterThanOrEqual(5);

      const details = await page.locator('#doc').evaluate((f) => {
        const d = f.contentDocument;
        const tocNums = [...d.querySelectorAll('[data-toc-target]')].map((el) => Number(el.textContent));
        const tables = [...d.querySelectorAll('table.doc-table')];
        const tablesWithThead = tables.filter((tb) => Boolean(tb.tHead && tb.tHead.rows.length > 0));
        return {
          tocNums,
          tableCount: tables.length,
          tablesWithThead: tablesWithThead.length,
          hasBackCover: Boolean(d.querySelector('.doc-back')),
        };
      });
      expect(details.tocNums.length).toBeGreaterThanOrEqual(3);
      for (const n of details.tocNums) expect(n).toBeGreaterThanOrEqual(3);
      // 25-row table splits across pages and repeats <thead> on every continuation part.
      expect(details.tableCount).toBeGreaterThanOrEqual(2);
      expect(details.tablesWithThead).toBe(details.tableCount);
      expect(details.hasBackCover).toBe(true);
    });
  }
}

test('report vector PDF preserves selectable text on every page including cover, TOC and back cover', async ({ page, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'page.pdf is Chromium only');
  const sample = loadDocumentSamples('report').find((s) => s.profile === 'ieee-sri-lanka-section');
  const assets = sampleDocumentAssets(sample.file, sample.doc);
  const built = buildDocument({ doc: sample.doc, treatment: 'navy', profile: 'ieee-sri-lanka-section', assets });

  const url = `${baseURL}/__report-pdf-test.html`;
  await page.route(url, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: built.html }));
  await page.goto(url);
  await page.waitForFunction(() => document.body?.dataset.ready === '1');
  const pageCount = await page.evaluate(() => Number(document.body.dataset.pageCount));
  const pdfBuf = await page.pdf({ preferCSSPageSize: true, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
  const parsed = readPdf(pdfBuf);
  expect(parsed.pages).toHaveLength(pageCount);
  for (const [i, p] of parsed.pages.entries()) {
    expect(p.text.replace(/\s+/g, '').length, `page ${i + 1} selectable text`).toBeGreaterThan(20);
  }
});
