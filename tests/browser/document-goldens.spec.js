import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { GOLDENS, ROOT, documentGoldens, loadDocumentCatalog } from '../../scripts/catalog.mjs';
import { isApproved, readApprovals } from '../../scripts/approvals.mjs';
import { loadDocumentImages } from '../../render/render.mjs';
import { startPreview } from '../../render/server.mjs';
import { parseDocument } from '../../engine/document.js';
import { createPdfRenderer } from '../../scripts/pdf-to-png.mjs';
import { readPdf } from '../helpers/pdf.mjs';
import { diffRatio } from './helpers/diff.js';

// Document page goldens: every built document sample is rendered through the built studio
// (window.__studio.loadDocument + printDocument -> Playwright page.pdf) to a real vector PDF,
// rasterized page by page at 150 dpi via pdfjs-dist, and compared with its committed page PNG
// goldens in tests/goldens/document/<profile>/<type>-<treatment>-<paper>-pNN.png within 0.2%
// at pixelmatch threshold 0.1. Unapproved entries, missing goldens, page-count mismatches, and
// orphan goldens all fail loudly. Chromium only (R8).

const MAX_DIFF = 0.002;
const approvals = readApprovals();
const entries = loadDocumentCatalog();
let preview;
let origin;

test.beforeAll(async () => {
  preview = await startPreview();
  origin = preview.origin;
});
test.afterAll(async () => {
  await preview?.close();
});

const rel = (p) => relative(ROOT, p).split('\\').join('/');

/** Group entries by sample .md file and paper size so one Studio load checks all treatments. */
const groups = new Map();
for (const e of entries) {
  const id = `${rel(e.docFile)}|${e.paper}`;
  groups.set(id, [...(groups.get(id) ?? []), e]);
}

async function openDocumentStudio(page, docFile, paper) {
  const parsed = parseDocument(readFileSync(docFile, 'utf8'));
  expect(parsed.ok, `parse ${rel(docFile)}`).toBe(true);
  await page.goto(`${origin}/studio/`);
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate((d) => window.__studio.loadDocument(d), { ...parsed.doc, paper });
  for (const img of loadDocumentImages(parsed.doc, docFile)) {
    await page.evaluate(async ({ slot, name, type, base64 }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      await window.__studio.setImage(slot, new File([bytes], name, { type }));
    }, img);
  }
  await page.evaluate(() => window.__studio.ready());
  return parsed.doc;
}

async function printVectorPdf(page, browser, id) {
  const printed = await page.evaluate((t) => window.__studio.printDocument(t), id);
  const url = `${origin}/__print/golden-${encodeURIComponent(id)}.html`;
  const print = await browser.newPage();
  try {
    await print.route(url, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: printed.html }));
    await print.goto(url);
    await print.waitForFunction(() => document.body?.dataset.ready === '1', null, { timeout: 30_000 });
    await print.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images).map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));
    });
    const drawnPages = await print.evaluate(() => Number(document.body.dataset.pageCount ?? 0));
    expect(drawnPages, `${id}: print page count matches Studio preview`).toBe(printed.layout.pageCount);
    return await print.pdf({ preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 }, printBackground: true });
  } finally {
    await print.close();
  }
}

for (const [, group] of groups) {
  const [first] = group;
  test(`@goldens document ${first.profile} ${first.document} (${first.paper}) matches its page goldens`, async ({ page, browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'goldens are Chromium only (R8)');
    test.setTimeout(180_000);
    await openDocumentStudio(page, first.docFile, first.paper);
    const pdfRenderer = await createPdfRenderer(browser);
    try {
      for (const e of group) {
        const committed = documentGoldens(e);
        if (!committed.length) {
          expect.soft(false, isApproved(approvals, e)
            ? `${e.key}: approved but no page goldens; run npm run goldens:update -- document`
            : `${e.key}: not yet approved (no row in docs/approvals.md, no page goldens)`).toBe(true);
          continue;
        }
        if (!isApproved(approvals, e)) {
          expect.soft(false, `${e.key}: page goldens exist without approval in docs/approvals.md`).toBe(true);
          continue;
        }

        const pdfBuf = await printVectorPdf(page, browser, e.treatment);
        const parsed = readPdf(pdfBuf);
        const renderedPages = await pdfRenderer.render(pdfBuf, { dpi: 150 });
        expect.soft(renderedPages.length, `${e.key}: page count (${renderedPages.length}) differs from committed goldens (${committed.length})`).toBe(committed.length);
        expect.soft(parsed.pages.length, `${e.key}: PDF page count`).toBe(committed.length);

        const count = Math.min(renderedPages.length, committed.length);
        for (let i = 0; i < count; i++) {
          expect.soft(parsed.pages[i]?.text.replace(/\s+/g, '').length ?? 0, `${e.key} p${i + 1}: selectable text`).toBeGreaterThan(10);
          let ratio;
          try {
            ratio = diffRatio(readFileSync(committed[i]), renderedPages[i]);
          } catch (err) {
            expect.soft(err.message, `${e.key} p${i + 1}: ${err.message}`).toBeUndefined();
            continue;
          }
          expect.soft(ratio, `${e.key} p${i + 1}: ${(ratio * 100).toFixed(3)}% pixels differ from golden`).toBeLessThanOrEqual(MAX_DIFF);
        }
      }
    } finally {
      await pdfRenderer.close();
    }
  });
}

test('@goldens no orphan document page goldens exist on disk', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'goldens are Chromium only (R8)');
  const docRoot = join(GOLDENS, 'document');
  if (!existsSync(docRoot)) return;
  const known = new Set(entries.flatMap((e) => documentGoldens(e).map((p) => rel(p))));
  const onDisk = [];
  for (const prof of readdirSync(docRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    for (const f of readdirSync(join(docRoot, prof)).filter((n) => n.endsWith('.png'))) {
      onDisk.push(rel(join(docRoot, prof, f)));
    }
  }
  const orphans = onDisk.filter((p) => !known.has(p));
  expect(orphans, 'orphan document goldens not linked to any catalog entry').toEqual([]);
});
