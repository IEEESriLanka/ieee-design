// Renders catalog entries through the local renderer (render/render.mjs, the single export
// path), one renderBrief call per sample brief, all against one preview of the built studio.
import { chromium } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { renderBrief, renderDeck, renderDocument } from '../render/render.mjs';
import { ensureBuilt, startPreview } from '../render/server.mjs';
import { fileName } from '../studio/ui/downloads.js';
import { aPiece, sizeIds } from '../engine/pieces/registry.js';
import { createPdfRenderer } from './pdf-to-png.mjs';

/**
 * @param {import('./catalog.mjs').Entry[]} entries
 * @param {{log?: (message: string) => void}} [opts]
 * @returns {Promise<Map<string, Buffer>>} the PNG by entry key; an entry the studio would not
 *   write (it is blocked or has problems) is absent, and the reason is passed to log
 */
export async function renderEntries(entries, { log = () => {} } = {}) {
  // Every entry's size must be one its piece is made at, before anything is started.
  for (const e of entries) {
    if (!sizeIds(e.piece).includes(e.size)) throw new Error(`renderEntries: ${e.key}: ${aPiece(e.piece)} has no "${e.size}" size; use ${sizeIds(e.piece).join(' or ')}`);
  }
  const bySample = new Map();
  for (const e of entries) bySample.set(e.briefFile, [...(bySample.get(e.briefFile) ?? []), e]);

  await ensureBuilt({ log });
  const preview = await startPreview();
  const out = new Map();
  try {
    for (const [briefFile, group] of bySample) {
      const sizes = [...new Set(group.map((e) => e.size))];
      const dir = mkdtempSync(join(tmpdir(), 'ieee-catalog-'));
      try {
        const files = await renderBrief(briefFile, { origin: preview.origin, outDir: dir, log, sizes, pngOnly: true });
        const brief = JSON.parse(readFileSync(briefFile, 'utf8'));
        const byName = new Map(files.map((f) => [basename(f), f]));
        for (const e of group) {
          const file = byName.get(fileName(brief, e.treatment, e.size));
          if (file) out.set(e.key, readFileSync(file));
          else log(`Not written by the studio: ${e.key}`);
        }
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  } finally {
    await preview.close();
  }
  return out;
}

/**
 * Renders document catalog entries through the built studio (vector PDF via Playwright page.pdf)
 * and rasterizes every page of each PDF at 150 dpi via pdfjs-dist.
 * @param {ReturnType<import('./catalog.mjs').loadDocumentCatalog>} entries
 * @param {{log?: (message: string) => void, dpi?: number}} [opts]
 * @returns {Promise<Map<string, {pdf: Buffer, pages: Buffer[]}>>}
 */
export async function renderDocumentEntries(entries, { log = () => {}, dpi = 150 } = {}) {
  const bySample = new Map();
  for (const e of entries) bySample.set(e.docFile, [...(bySample.get(e.docFile) ?? []), e]);

  await ensureBuilt({ log });
  const preview = await startPreview();
  const browser = await chromium.launch();
  const pdfRenderer = await createPdfRenderer(browser);
  const out = new Map();
  try {
    for (const [docFile, group] of bySample) {
      const papers = [...new Set(group.map((e) => e.paper))];
      const dir = mkdtempSync(join(tmpdir(), 'ieee-doc-catalog-'));
      try {
        const files = await renderDocument(docFile, {
          origin: preview.origin,
          browser,
          outDir: dir,
          log,
          papers,
          skipContactSheet: true,
        });
        const byName = new Map(files.map((f) => [basename(f), f]));
        for (const e of group) {
          const expected = `${e.profile}-${e.document}-${e.treatment}-${e.paper}.pdf`;
          const pdfPath = byName.get(expected);
          if (!pdfPath) {
            log(`Not written by the studio: ${e.key}`);
            continue;
          }
          const pdf = readFileSync(pdfPath);
          const pages = await pdfRenderer.render(pdf, { dpi });
          out.set(e.key, { pdf, pages });
        }
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  } finally {
    await pdfRenderer.close();
    await browser.close().catch(() => {});
    await preview.close().catch(() => {});
  }
  return out;
}

/**
 * Renders slide deck catalog entries through the built studio (.pptx + 16:9 vector .pdf)
 * and rasterizes every slide of each PDF at 96 dpi (1280 x 720 px) via pdfjs-dist.
 * @param {ReturnType<import('./catalog.mjs').loadDeckCatalog>} entries
 * @param {{log?: (message: string) => void, dpi?: number}} [opts]
 * @returns {Promise<Map<string, {pptx: Buffer, pdf: Buffer, slides: Buffer[]}>>}
 */
export async function renderDeckEntries(entries, { log = () => {}, dpi = 96 } = {}) {
  const bySample = new Map();
  for (const e of entries) bySample.set(e.deckFile, [...(bySample.get(e.deckFile) ?? []), e]);

  await ensureBuilt({ log });
  const preview = await startPreview();
  const browser = await chromium.launch();
  const pdfRenderer = await createPdfRenderer(browser);
  const out = new Map();
  try {
    for (const [deckFile, group] of bySample) {
      const dir = mkdtempSync(join(tmpdir(), 'ieee-deck-catalog-'));
      try {
        const files = await renderDeck(deckFile, {
          origin: preview.origin,
          browser,
          outDir: dir,
          log,
          skipContactSheet: true,
        });
        for (const e of group) {
          const suffixPdf = `-${e.treatment}.pdf`;
          const suffixPptx = `-${e.treatment}.pptx`;
          const pdfPath = files.find((f) => basename(f).startsWith(`${e.profile}-`) && basename(f).endsWith(suffixPdf));
          const pptxPath = files.find((f) => basename(f).startsWith(`${e.profile}-`) && basename(f).endsWith(suffixPptx));
          if (!pdfPath || !pptxPath) {
            log(`Not written by the studio: ${e.key}`);
            continue;
          }
          const pdf = readFileSync(pdfPath);
          const pptx = readFileSync(pptxPath);
          const slides = await pdfRenderer.render(pdf, { dpi });
          out.set(e.key, { pptx, pdf, slides });
        }
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  } finally {
    await pdfRenderer.close();
    await browser.close().catch(() => {});
    await preview.close().catch(() => {});
  }
  return out;
}
