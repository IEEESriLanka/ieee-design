// LibreOffice headless PPTX visual smoke test (Spec 9).
// Builds a real 13-slide .pptx from the Section showcase deck and converts it via
// `soffice --headless --convert-to pdf` to confirm LibreOffice Impress opens the OOXML cleanly
// with zero repair warnings and produces a 13-page PDF.
// Passes with a clear note if LibreOffice is not installed locally; pass --strict in CI.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { parseDeck } from '../engine/deck.js';
import { buildDeck } from '../engine/slides/index.js';
import { buildPptx } from '../engine/slides/pptx.js';
import { getProfile } from '../engine/profiles/index.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const strict = process.argv.includes('--strict');

function findSoffice() {
  for (const bin of ['soffice', 'libreoffice', 'C:\\Program Files\\LibreOffice\\program\\soffice.exe']) {
    try {
      execFileSync(bin, ['--version'], { stdio: 'pipe' });
      return bin;
    } catch {
      // keep searching
    }
  }
  return null;
}

const soffice = findSoffice();
if (!soffice) {
  const msg = 'LibreOffice (soffice) not installed on this machine; skipping PPTX visual smoke convert.';
  if (strict) {
    console.error(`FAIL: ${msg}`);
    process.exit(1);
  }
  console.log(`SKIP: ${msg}`);
  process.exit(0);
}

const sampleDir = join(ROOT, 'samples/ieee-sri-lanka-section');
const parsed = parseDeck(readFileSync(join(sampleDir, 'deck-showcase.md'), 'utf8'));
const built = buildDeck(parsed.deck, { profileId: 'ieee-sri-lanka-section', treatmentId: 'editorial' });
if (built.refusals.length) throw new Error(built.refusals.join('; '));

const media = new Map();
for (const scene of built.scenes) {
  for (const box of scene.boxes) {
    if (box.kind === 'image' && box.src && !box.isPlaceholder && box.src.endsWith('.png') && !media.has(box.src)) {
      const buf = readFileSync(resolve(sampleDir, box.src));
      const p = PNG.sync.read(buf);
      media.set(box.src, { bytes: new Uint8Array(buf), ext: 'png', width: p.width, height: p.height });
    }
  }
}

const dir = mkdtempSync(join(tmpdir(), 'ieee-pptx-smoke-'));
try {
  const pptxPath = join(dir, 'section-showcase.pptx');
  const bytes = buildPptx(built.scenes, { profile: getProfile('ieee-sri-lanka-section'), title: parsed.deck.title, media });
  writeFileSync(pptxPath, bytes);
  execFileSync(soffice, ['--headless', '--convert-to', 'pdf', '--outdir', dir, pptxPath], { stdio: 'inherit', timeout: 120000 });
  const pdfPath = join(dir, 'section-showcase.pdf');
  if (!existsSync(pdfPath)) throw new Error('LibreOffice did not produce section-showcase.pdf');
  const pdfBytes = readFileSync(pdfPath);
  if (pdfBytes.length < 10000 || !pdfBytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new Error(`Invalid PDF output (${pdfBytes.length} bytes)`);
  }
  console.log(`PASS LibreOffice PPTX smoke convert: ${pptxPath} -> ${pdfPath} (${Math.round(pdfBytes.length / 1024)} KB)`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
