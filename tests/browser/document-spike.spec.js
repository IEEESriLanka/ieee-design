import { test, expect } from '@playwright/test';
import { readPdf } from '../helpers/pdf.mjs';

test('paged-media spike: preview page count, TOC resolution, repeating thead, Sinhala/Tamil and vector PDF parity', async ({ page, browserName }) => {
  await page.goto('/tests/fixtures/document-spike.html');
  await page.waitForFunction(() => document.body.dataset.ready === '1');

  const info = await page.evaluate(() => {
    const pages = Array.from(document.querySelectorAll('.doc-page'));
    const toc = Array.from(document.querySelectorAll('[data-toc-target]')).map((el) => [el.dataset.tocTarget, el.textContent]);
    const tableHeaders = Array.from(document.querySelectorAll('.doc-page table thead')).length;
    const totalRows = Array.from(document.querySelectorAll('.doc-page table tbody tr')).length;
    const footerCollisions = pages.filter((p) => {
      const f = p.querySelector('.page-footer');
      const b = p.querySelector('.page-body');
      if (!f || !b || !b.lastElementChild) return false;
      return b.lastElementChild.getBoundingClientRect().bottom > f.getBoundingClientRect().top - 8;
    }).length;
    return {
      pageCount: Number(document.body.dataset.pageCount),
      actualPages: pages.length,
      toc,
      tableHeaders,
      totalRows,
      footerCollisions,
      glyphsOk: window.__spikeGlyphsOk(),
    };
  });

  expect(info.actualPages).toBe(info.pageCount);
  expect(info.pageCount).toBeGreaterThanOrEqual(3);
  expect(info.totalRows).toBe(25);
  expect(info.tableHeaders).toBeGreaterThanOrEqual(2);
  expect(info.footerCollisions).toBe(0);
  expect(info.glyphsOk).toBe(true);
  expect(info.toc[0]).toEqual(['sec-overview', '2']);
  expect(Number(info.toc[1][1])).toBeGreaterThanOrEqual(2);

  if (browserName === 'chromium') {
    const pdf = await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    const parsed = readPdf(pdf);
    expect(parsed.pages.length).toBe(info.pageCount);
    // Exact A4 MediaBox within ISO 216 1.5 pt tolerance (595.28 x 841.89 pt)
    for (const p of parsed.pages) {
      expect(Math.abs(p.mediaBox[2] - 595.28)).toBeLessThan(1.5);
      expect(Math.abs(p.mediaBox[3] - 841.89)).toBeLessThan(1.5);
    }
    const compact = parsed.text.replace(/\s+/g, '');
    expect(compact).toContain('AnnualTechnicalActivitiesSummary');
    expect(compact).toContain('SL-25');
    expect(compact).toContain('Page3of3');
    expect(compact).toContain('සම්මන්ත');
    expect(compact).toContain('மாநாடு');
    expect(parsed.images.every((i) => i.width < 2000)).toBe(true);
  }
});
