import { test, expect } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { GOLDENS, ROOT, deckGoldens, loadDeckCatalog } from '../../scripts/catalog.mjs';
import { isApproved, readApprovals } from '../../scripts/approvals.mjs';
import { loadDeckImages } from '../../render/render.mjs';
import { startPreview } from '../../render/server.mjs';
import { parseDeck } from '../../engine/deck.js';
import { readPptx } from '../../engine/slides/pptx-reader.js';
import { createPdfRenderer } from '../../scripts/pdf-to-png.mjs';
import { readPdf } from '../helpers/pdf.mjs';
import { diffRatio } from './helpers/diff.js';

// Slide deck goldens: every deck-*.md sample is rendered through the built studio
// (window.__studio.loadDeck + printDocument -> Playwright 16:9 vector page.pdf + downloadPptx)
// and each slide is rasterized at 96 dpi (1280 x 720 px) via pdfjs-dist and compared with its
// committed slide PNG goldens in tests/goldens/deck/<profile>/<sample>-<treatment>-sNN.png
// within 0.2% at pixelmatch threshold 0.1. Chromium only (R8).

const MAX_DIFF = 0.002;
const approvals = readApprovals();
const entries = loadDeckCatalog();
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

const groups = new Map();
for (const e of entries) {
  const id = rel(e.deckFile);
  groups.set(id, [...(groups.get(id) ?? []), e]);
}

async function openDeckStudio(page, deckFile) {
  const parsed = parseDeck(readFileSync(deckFile, 'utf8'));
  expect(parsed.ok, `parse ${rel(deckFile)}`).toBe(true);
  await page.goto(`${origin}/studio/`);
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate((dk) => window.__studio.loadDeck(dk), parsed.deck);
  for (const img of loadDeckImages(parsed.deck, deckFile)) {
    await page.evaluate(async ({ slot, name, type, base64 }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      await window.__studio.setImage(slot, new File([bytes], name, { type }));
    }, img);
  }
  await page.evaluate(() => window.__studio.ready());
  return parsed.deck;
}

async function printVectorDeckPdf(page, browser, id) {
  const printed = await page.evaluate((t) => window.__studio.printDocument(t), id);
  const url = `${origin}/__print/deck-golden-${encodeURIComponent(id)}.html`;
  const print = await browser.newPage();
  try {
    await print.route(url, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: printed.html }));
    await print.goto(url);
    await print.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images).map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));
    });
    return await print.pdf({ preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 }, printBackground: true });
  } finally {
    await print.close();
  }
}

for (const [, group] of groups) {
  const [first] = group;
  test(`@goldens deck ${first.profile} ${first.sample} matches its slide goldens and valid PPTX`, async ({ page, browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'goldens are Chromium only (R8)');
    test.setTimeout(180_000);
    await openDeckStudio(page, first.deckFile);
    const pdfRenderer = await createPdfRenderer(browser);
    try {
      for (const e of group) {
        const committed = deckGoldens(e);
        if (!committed.length) {
          expect.soft(false, isApproved(approvals, e)
            ? `${e.key}: approved but no slide goldens; run npm run goldens:update -- deck`
            : `${e.key}: not yet approved (no row in docs/approvals.md, no slide goldens)`).toBe(true);
          continue;
        }
        if (!isApproved(approvals, e)) {
          expect.soft(false, `${e.key}: slide goldens exist without approval in docs/approvals.md`).toBe(true);
          continue;
        }

        // Verify PPTX archive round-trip directly from Studio.
        const pptxB64 = await page.evaluate(async (t) => {
          const blob = await window.__studio.downloadPptx(t);
          const url = await new Promise((done, fail) => {
            const r = new FileReader();
            r.onload = () => done(r.result);
            r.onerror = () => fail(r.error);
            r.readAsDataURL(blob);
          });
          return url.slice(url.indexOf(',') + 1);
        }, e.treatment);
        const parsedPptx = readPptx(new Uint8Array(Buffer.from(pptxB64, 'base64')));
        expect.soft(parsedPptx.slides.length, `${e.key}: PPTX slide count`).toBe(committed.length);

        const pdfBuf = await printVectorDeckPdf(page, browser, e.treatment);
        const parsedPdf = readPdf(pdfBuf);
        const renderedSlides = await pdfRenderer.render(pdfBuf, { dpi: 96 });
        expect.soft(renderedSlides.length, `${e.key}: slide count (${renderedSlides.length}) differs from committed goldens (${committed.length})`).toBe(committed.length);
        expect.soft(parsedPdf.pages.length, `${e.key}: PDF slide count`).toBe(committed.length);

        const count = Math.min(renderedSlides.length, committed.length);
        for (let i = 0; i < count; i++) {
          expect.soft(parsedPdf.pages[i]?.text.replace(/\s+/g, '').length ?? 0, `${e.key} s${i + 1}: selectable text`).toBeGreaterThan(8);
          let ratio;
          try {
            ratio = diffRatio(readFileSync(committed[i]), renderedSlides[i]);
          } catch (err) {
            expect.soft(err.message, `${e.key} s${i + 1}: ${err.message}`).toBeUndefined();
            continue;
          }
          expect.soft(ratio, `${e.key} s${i + 1}: ${(ratio * 100).toFixed(3)}% pixels differ from golden`).toBeLessThanOrEqual(MAX_DIFF);
        }
      }
    } finally {
      await pdfRenderer.close();
    }
  });
}

test('@goldens no orphan deck slide goldens exist on disk', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'goldens are Chromium only (R8)');
  const deckRoot = join(GOLDENS, 'deck');
  if (!existsSync(deckRoot)) return;
  const known = new Set(entries.flatMap((e) => deckGoldens(e).map((p) => rel(p))));
  const onDisk = [];
  for (const prof of readdirSync(deckRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    for (const f of readdirSync(join(deckRoot, prof)).filter((n) => n.endsWith('.png'))) {
      onDisk.push(rel(join(deckRoot, prof, f)));
    }
  }
  const orphans = onDisk.filter((p) => !known.has(p));
  expect(orphans, 'orphan deck goldens not linked to any catalog entry').toEqual([]);
});
