// Local vector PDF document renderer test (render/render.mjs + scripts/pdf-to-png.mjs).
// Drives the built studio (dist/) over vite preview, renders Markdown documents into real
// selectable-text vector PDFs, checks A4 MediaBox, embedded fonts, per-page selectable text,
// and PDF-to-PNG rasterization at 150 dpi.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderBrief } from '../../render/render.mjs';
import { ensureBuilt, startPreview } from '../../render/server.mjs';
import { renderPdfPages } from '../../scripts/pdf-to-png.mjs';
import { readPdf } from '../helpers/pdf.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SAMPLES = join(ROOT, 'samples');
const TIMEOUT = 300_000;

let server;
let outDir;

before(async () => {
  await ensureBuilt();
  server = await startPreview();
  outDir = mkdtempSync(join(tmpdir(), 'ieee-doc-render-'));
});

after(async () => {
  await server?.close();
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

test('rendering a Section Markdown letter writes two selectable-text A4 vector PDFs and options.png', { timeout: TIMEOUT }, async () => {
  const sample = join(SAMPLES, 'ieee-sri-lanka-section/document-letter.md');
  const files = await renderBrief(sample, { origin: server.origin, outDir, log: () => {} });
  const pdfs = files.filter((f) => f.endsWith('.pdf'));
  const contact = files.find((f) => basename(f) === 'options.png');

  assert.equal(pdfs.length, 2, 'Section letter writes 2 treatments (classic and stripe)');
  assert.ok(contact, 'options.png contact sheet written');
  assert.ok(PNG.sync.read(readFileSync(contact)).width > 400);

  for (const pdfFile of pdfs) {
    const buf = readFileSync(pdfFile);
    const parsed = readPdf(buf);
    assert.ok(parsed.pages.length >= 1, `${basename(pdfFile)} has pages`);
    assert.ok(parsed.fonts > 0, `${basename(pdfFile)} embeds fonts`);
    for (const [idx, page] of parsed.pages.entries()) {
      const [, , w, h] = page.mediaBox;
      assert.ok(Math.abs(w - 595.28) < 1.5, `${basename(pdfFile)} p${idx + 1} A4 width (${w})`);
      assert.ok(Math.abs(h - 841.89) < 1.5, `${basename(pdfFile)} p${idx + 1} A4 height (${h})`);
      assert.ok(page.text.replace(/\s+/g, '').length > 40, `${basename(pdfFile)} p${idx + 1} has selectable text`);
    }
    const flat = parsed.text.replace(/\s+/g, '');
    assert.ok(flat.includes('LetterofService') && flat.includes('SamSample'), 'subject text is selectable');

    const renderedPages = await renderPdfPages(buf, { dpi: 150 });
    assert.equal(renderedPages.length, parsed.pages.length, 'pdf-to-png renders every page');
    const dims = PNG.sync.read(renderedPages[0]);
    assert.ok(Math.abs(dims.width - 1240) <= 3, `150 dpi A4 PNG width (${dims.width})`);
    assert.ok(Math.abs(dims.height - 1754) <= 3, `150 dpi A4 PNG height (${dims.height})`);
  }
});

test('rendering a master Markdown quick guide writes multi-page vector PDFs with selectable text on every page', { timeout: TIMEOUT }, async () => {
  const sample = join(SAMPLES, 'ieee-master/document-guide.md');
  const files = await renderBrief(sample, { origin: server.origin, outDir, log: () => {} });
  const pdfs = files.filter((f) => f.endsWith('.pdf'));
  assert.equal(pdfs.length, 2, 'Master guide writes both treatments (editorial and blue)');

  for (const pdfFile of pdfs) {
    const parsed = readPdf(readFileSync(pdfFile));
    assert.ok(parsed.pages.length >= 2, `${basename(pdfFile)} spans multiple pages (cover + interior)`);
    assert.ok(parsed.fonts > 0, `${basename(pdfFile)} embeds fonts`);
    for (const [idx, page] of parsed.pages.entries()) {
      assert.ok(page.text.replace(/\s+/g, '').length > 20, `${basename(pdfFile)} p${idx + 1} is non-empty and selectable`);
    }
  }
});
