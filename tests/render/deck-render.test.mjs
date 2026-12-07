// Local slide deck renderer test (render/render.mjs + readPptx + readPdf).
// Drives the built studio (dist/) over vite preview, renders the 13-slide Section and Master
// showcase decks into editable .pptx + 16:9 vector .pdf + options.png, and checks every slide.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderBrief } from '../../render/render.mjs';
import { ensureBuilt, startPreview } from '../../render/server.mjs';
import { readPptx } from '../../engine/slides/pptx-reader.js';
import { readPdf } from '../helpers/pdf.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SAMPLES = join(ROOT, 'samples');
const TIMEOUT = 300_000;

let server;
let outDir;

before(async () => {
  await ensureBuilt();
  server = await startPreview();
  outDir = mkdtempSync(join(tmpdir(), 'ieee-deck-render-'));
});

after(async () => {
  await server?.close();
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

test('rendering the Section 13-layout showcase deck writes 2 editable PPTXs, 2 16:9 vector PDFs and options.png', { timeout: TIMEOUT }, async () => {
  const sample = join(SAMPLES, 'ieee-sri-lanka-section/deck-showcase.md');
  const files = await renderBrief(sample, { origin: server.origin, outDir, log: () => {} });
  const pptxs = files.filter((f) => f.endsWith('.pptx'));
  const pdfs = files.filter((f) => f.endsWith('.pdf'));
  const contact = files.find((f) => basename(f) === 'options.png');

  assert.equal(pptxs.length, 2, 'Section showcase writes editorial and navy PPTXs');
  assert.equal(pdfs.length, 2, 'Section showcase writes editorial and navy vector PDFs');
  assert.ok(contact, 'options.png contact sheet written');
  assert.ok(PNG.sync.read(readFileSync(contact)).width > 400);

  for (const pptxFile of pptxs) {
    const parsed = readPptx(new Uint8Array(readFileSync(pptxFile)));
    assert.deepEqual(parsed.slideSize, { cx: 12192000, cy: 6858000 }, `${basename(pptxFile)} 16:9 EMU`);
    assert.equal(parsed.layouts.length, 13, `${basename(pptxFile)} has 13 named slide layouts`);
    assert.equal(parsed.slides.length, 13, `${basename(pptxFile)} has 13 slides`);
    const totalImages = parsed.slides.reduce((n, s) => n + s.images.length, 0);
    assert.ok(totalImages >= 10, `${basename(pptxFile)} embeds PNG images (${totalImages})`);
    assert.ok(parsed.slides.some((s) => s.notes.length > 10), `${basename(pptxFile)} carries real speaker notes`);
    for (const slide of parsed.slides) {
      for (const box of slide.textBoxes) {
        assert.ok(box.fonts.every((f) => f === 'Calibri'), `${basename(pptxFile)} slide ${slide.index + 1} Calibri only`);
      }
    }
  }

  for (const pdfFile of pdfs) {
    const parsed = readPdf(readFileSync(pdfFile));
    assert.equal(parsed.pages.length, 13, `${basename(pdfFile)} has 13 16:9 pages`);
    assert.ok(parsed.fonts > 0, `${basename(pdfFile)} embeds fonts`);
    for (const [idx, page] of parsed.pages.entries()) {
      const [, , w, h] = page.mediaBox;
      assert.ok(Math.abs(w - 960) < 2, `${basename(pdfFile)} s${idx + 1} 16:9 width (${w})`);
      assert.ok(Math.abs(h - 540) < 2, `${basename(pdfFile)} s${idx + 1} 16:9 height (${h})`);
      assert.ok(page.text.replace(/\s+/g, '').length > 10, `${basename(pdfFile)} s${idx + 1} has selectable text`);
    }
  }
});

test('rendering the Master 13-layout showcase deck writes clean and dark PPTXs and 16:9 vector PDFs', { timeout: TIMEOUT }, async () => {
  const sample = join(SAMPLES, 'ieee-master/deck-showcase.md');
  const files = await renderBrief(sample, { origin: server.origin, outDir, log: () => {} });
  const pptxs = files.filter((f) => f.endsWith('.pptx'));
  const pdfs = files.filter((f) => f.endsWith('.pdf'));

  assert.equal(pptxs.length, 2, 'Master showcase writes clean and dark PPTXs');
  assert.equal(pdfs.length, 2, 'Master showcase writes clean and dark vector PDFs');

  for (const pptxFile of pptxs) {
    const parsed = readPptx(new Uint8Array(readFileSync(pptxFile)));
    assert.equal(parsed.slides.length, 13, `${basename(pptxFile)} has 13 slides`);
  }
});
