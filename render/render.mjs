// The local renderer. It builds nothing itself: it opens the built studio in Chromium, loads
// the brief and its image files through window.__studio, and writes the blobs that the
// studio's own download returns. What it writes is therefore exactly what design.ieee.lk
// gives for the same brief and images.
//
// The built studio is used as it is when dist/ is newer than the sources; otherwise (or with
// build: true, the CLI's --build) it is built first.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { contactSheet } from './contact-sheet.mjs';
import { ROOT, ensureBuilt, startPreview } from './server.mjs';
import { fileName } from '../studio/ui/downloads.js';
import { PIECES, pieceSize, pieceSpec, sizeIds } from '../engine/pieces/registry.js';

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' };
const STUDIO_TIMEOUT_MS = 30_000;

/**
 * What the page script decided in a drawn piece: its zoom and each fitted text's size. Runs in
 * the page (studio/main.js printDocument reports the same for the studio's frame).
 */
const layoutOf = () => ({
  zoom: document.body.dataset.zoom ?? null,
  fits: [...document.querySelectorAll('[data-fit]')].map((el) => getComputedStyle(el).fontSize),
});

/**
 * Prints a treatment as a vector PDF on its paper: the studio hands over the treatment's
 * document as drawn (window.__studio.printDocument, its images inlined), which is opened on a
 * page of its own at the studio's origin (so the fonts load as they do in the studio) and
 * printed with page.pdf at the paper size (an @page rule), margins zero, backgrounds on.
 * Chromium embeds the fonts it used, so the text stays text: selectable and searchable.
 * Chromium rounds the paper size: A4 comes out 594.96 x 841.92 pt (measured), within 0.4 pt
 * (0.11 mm) of 595.28 x 841.89 and well inside the ISO 216 tolerance of 1.5 mm; landscape is
 * the same page turned (the certificate's @page size is 297mm 210mm).
 * Before printing, the print page must have drawn the treatment as the studio did (the same
 * zoom and the same fitted type sizes), or the render stops and says so.
 * @param {{page: import('@playwright/test').Page, id: string, path: string, size: string}} job
 * @param {string} piece
 */
async function vectorPdf({ page, id, path, size }, piece) {
  const [w, h] = pieceSize(piece, size).mm;
  const { html, layout } = await page.evaluate((t) => window.__studio.printDocument(t), id);
  // The page is laid out at the piece's CSS size (794 x 1123 px for A4), a fraction of a pixel
  // larger than the paper (793.7 x 1122.5 px); clipping that fraction keeps it to one page.
  const paper = `<style>@page { size: ${w}mm ${h}mm; margin: 0; } html { height: ${h}mm !important; overflow: hidden !important; }</style>`;
  const url = `${new URL(page.url()).origin}/__print/${encodeURIComponent(id)}.html`;
  // A page of its own (the studio's page owns its context); the images are inlined.
  const print = await page.context().browser().newPage();
  try {
    await print.route(url, (r) => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html.replace('</head>', `${paper}</head>`) }));
    await print.goto(url);
    await print.waitForFunction(() => document.body?.dataset.ready === '1', null, { timeout: STUDIO_TIMEOUT_MS });
    const failed = await print.evaluate(() => document.body.dataset.fitError ?? null);
    if (failed) throw new Error(`vector PDF of ${id}: the page's fit script failed: ${failed}`);
    await print.evaluate(() => document.fonts.ready);
    const drawn = await print.evaluate(layoutOf);
    if (JSON.stringify(drawn) !== JSON.stringify(layout)) {
      throw new Error(`vector PDF of ${id}: the print page did not lay the ${piece} out as the studio did (zoom ${drawn.zoom} against ${layout.zoom}; fitted sizes ${drawn.fits.join(', ')} against ${layout.fits.join(', ')}), so no PDF was written`);
    }
    await print.pdf({ path, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 }, printBackground: true });
  } finally {
    await print.close();
  }
}

/**
 * Vector PDF writers by piece, for `--vector-pdf`: every print piece in the registry (one with
 * a PDF download) prints its treatment's document with page.pdf at its paper size. Flyers are
 * PNG only, so they have none.
 * @type {Record<string, (job: {page: import('@playwright/test').Page, id: string, path: string, size: string}) => Promise<void>>}
 */
const VECTOR_PDF = Object.fromEntries(Object.entries(PIECES).filter(([, p]) => p.pdf).map(([id]) => [id, (job) => vectorPdf(job, id)]));

const srcOf = (v) => (typeof v === 'string' ? v : v && typeof v === 'object' ? v.src : undefined);
const slug = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** The image files a brief names, as {slot, field, ref}, in the order the studio takes them. */
function imageJobs(brief) {
  const jobs = [];
  const add = (slot, field, ref) => {
    if (ref !== undefined && ref !== null) jobs.push({ slot, field, ref });
  };
  add('photo', 'photo', brief.photo);
  add('qr', 'qr', brief.qr);
  add('background', 'background', brief.background);
  add('logo', 'logo', brief.logo);
  if (Array.isArray(brief.logos)) brief.logos.forEach((l, i) => add(`logos[${i}]`, `logos[${i}]`, l));
  for (const field of ['photos', 'partners']) {
    if (Array.isArray(brief[field])) brief[field].forEach((p, i) => add(field, `${field}[${i}]`, p));
  }
  // A certificate signer's scanned signature goes into that signer's slot; a signer with no
  // image is a line to sign by hand.
  if (Array.isArray(brief.signatures)) brief.signatures.forEach((s, i) => add(`signatures[${i}]`, `signatures[${i}].image`, s?.image));
  if (brief.piece === 'flyer' && brief.template === 'event') {
    brief.speakers?.forEach((speaker, i) => add('speakers[' + i + ']', 'speakers[' + i + '].photo', speaker.photo));
  }
  return jobs;
}

function readBrief(briefPath) {
  let text;
  try {
    text = readFileSync(briefPath, 'utf8');
  } catch (e) {
    throw new Error(`cannot read the brief ${briefPath}: ${e.code === 'ENOENT' ? 'no such file' : e.message}`);
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`the brief ${briefPath} is not valid JSON (${e.message})`);
  }
}

/** Reads every named image in Node. A placeholder is left alone; a missing file is an error. */
export function loadImages(brief, briefPath, log) {
  const files = [];
  for (const { slot, field, ref } of imageJobs(brief)) {
    const src = srcOf(ref);
    if (typeof src !== 'string' || !src) throw new Error(`brief field "${field}" has no image path`);
    if (src.startsWith('upload:')) {
      log(`Left as a placeholder: ${field} (${src.slice(7).trim() || 'no label'}); a treatment that needs it cannot be written.`);
      continue;
    }
    const path = resolve(dirname(briefPath), src);
    let bytes;
    try {
      bytes = readFileSync(path);
    } catch (e) {
      throw new Error(`image file not found for brief field "${field}": ${path}${e.code === 'ENOENT' ? '' : ` (${e.message})`}`);
    }
    files.push({ slot, field, name: basename(path), type: MIME[extname(path).toLowerCase()] ?? '', base64: bytes.toString('base64') });
  }
  return files;
}

/** Opens the studio page fresh, loads the brief and the images, and settles the logo grounds. */
async function openStudio(browser, origin, brief, images, log) {
  const page = await browser.newPage();
  await page.goto(`${origin}/studio/`);
  await page.waitForFunction(() => Boolean(window.__studio), null, { timeout: STUDIO_TIMEOUT_MS });
  await page.evaluate((b) => window.__studio.loadBrief(b), brief);
  for (const img of images) {
    await page.evaluate(async ({ slot, name, type, base64 }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      await window.__studio.setImage(slot, new File([bytes], name, { type }));
    }, img);
    if (!img.slot.startsWith('logo')) continue;
    // The studio asks a person to confirm a guessed logo ground; the CLI has no dialog, so it
    // confirms the guess itself and says so. A brief that names {src, ground} is already confirmed.
    const info = await page.evaluate((s) => window.__studio.imageInfo(s), img.slot);
    if (!info || info.confirmed) continue;
    const confirmed = await page.evaluate(async (s) => {
      const button = document.querySelector(`button[data-confirm="${CSS.escape(s)}"]`);
      if (!button) return false;
      button.click();
      await window.__studio.ready();
      return true;
    }, img.slot);
    if (confirmed) {
      log(`Logo ${img.name} (${img.field}): the studio guessed ${info.ground} grounds; confirmed as ${info.ground}. To choose, write {"src": "...", "ground": "light" or "dark"} in the brief.`);
    }
  }
  await page.evaluate(() => window.__studio.ready());
  return page;
}

async function downloadBytes(page, id, format = 'png') {
  const base64 = await page.evaluate(async ([t, f]) => {
    const blob = await window.__studio.download(t, f);
    const url = await new Promise((done, fail) => {
      const r = new FileReader();
      r.onload = () => done(r.result);
      r.onerror = () => fail(r.error);
      r.readAsDataURL(blob);
    });
    return url.slice(url.indexOf(',') + 1);
  }, [id, format]);
  return Buffer.from(base64, 'base64');
}

/**
 * The sizes to render: opts.sizes when given, else the flyer's --story / --both, else the
 * piece's first size. Every one must be a size of the piece.
 */
function sizesFor(piece, opts) {
  const all = sizeIds(piece);
  const sizes = opts.sizes ?? (opts.both ? all : opts.story ? ['story'] : [all[0]]);
  for (const size of sizes) pieceSize(piece, size);
  return sizes;
}

/**
 * Renders a brief with the built studio.
 * @param {string} briefPath the brief JSON; image paths in it resolve relative to this file
 * @param {object} [opts]
 * @param {string} [opts.treatment] one treatment id only
 * @param {boolean} [opts.story] story size instead of post (flyer)
 * @param {boolean} [opts.both] every size of the piece (the flyer's post and story)
 * @param {string[]} [opts.sizes] these sizes of the piece (overrides story and both)
 * @param {boolean} [opts.pngOnly] write only the PNGs, not a print piece's PDF
 * @param {boolean} [opts.vectorPdf] also write a vector PDF, for print pieces only
 * @param {boolean} [opts.build] always rebuild the studio first
 * @param {string} [opts.outDir] where output/<date>-<slug>/ goes; default <repo>/output
 * @param {string} [opts.origin] an already running preview of dist/ to reuse (no build, no server)
 * @param {string} [opts.date] YYYY-MM-DD for the folder name; default today
 * @param {(message: string) => void} [opts.log] progress and notes
 * @returns {Promise<string[]>} the files written: each treatment's PNG (and, for a print
 *   piece, its PDF, then its vector PDF when asked), then options.png
 */
export async function renderBrief(briefPath, opts = {}) {
  const log = opts.log ?? (() => {});
  const path = resolve(briefPath);
  const brief = readBrief(path);
  const images = loadImages(brief, path, log);
  const spec = pieceSpec(brief.piece);
  const sizes = sizesFor(brief.piece, opts);
  // Only a piece with several sizes (the flyer) names its size in the brief.
  const sized = (size) => (sizeIds(brief.piece).length > 1 ? { ...brief, size } : brief);

  const dir = join(resolve(opts.outDir ?? join(ROOT, 'output')), `${opts.date ?? today()}-${slug(brief.title ?? brief.name ?? brief.recipient ?? brief.template ?? '') || 'brief'}`);
  const written = [];
  const sheetRows = [];
  const skipped = [];
  const warned = new Set();

  let preview = null;
  let browser = null;
  try {
    if (!opts.origin) {
      await ensureBuilt({ force: Boolean(opts.build), log });
      preview = await startPreview();
    }
    const origin = opts.origin ?? preview.origin;
    browser = await chromium.launch();

    for (const size of sizes) {
      const page = await openStudio(browser, origin, sized(size), images, log);
      try {
        const ids = await page.evaluate(() => window.__studio.treatments());
        if (opts.treatment && !ids.includes(opts.treatment)) {
          throw new Error(`no treatment "${opts.treatment}" for this brief; use one of: ${ids.join(', ')}`);
        }
        const { refusals, warnings, treatments } = await page.evaluate(() => window.__studio.state());
        // What the studio shows under "Worth a look" (it never blocks a file), said once.
        for (const w of warnings) {
          if (warned.has(w)) continue;
          warned.add(w);
          log(`Worth a look: ${w}`);
        }
        const row = [];
        for (const t of treatments.filter((x) => !opts.treatment || x.id === opts.treatment)) {
          // What a treatment left out to fit, said for that treatment (it never blocks a file).
          for (const w of t.warnings ?? []) log(`Worth a look (${t.id} at ${size} size): ${w}`);
          if (!t.downloadable) {
            const why = [...refusals, ...t.reasons, ...t.problems].join('; ');
            skipped.push(`${t.id} (${size}): ${why}`);
            log(`Skipped ${t.id} at ${size} size: ${why}`);
            continue;
          }
          const png = await downloadBytes(page, t.id);
          const file = join(dir, fileName(brief, t.id, size));
          mkdirSync(dir, { recursive: true });
          writeFileSync(file, png);
          written.push(file);
          row.push({ png, title: t.title, id: t.id });
          log(`Wrote ${file}`);
          if (spec.formats.includes('pdf') && !opts.pngOnly) {
            const pdf = join(dir, fileName(brief, t.id, size, 'pdf'));
            writeFileSync(pdf, await downloadBytes(page, t.id, 'pdf'));
            written.push(pdf);
            log(`Wrote ${pdf}`);
          }
          if (opts.vectorPdf) {
            const writer = VECTOR_PDF[brief.piece];
            if (writer) {
              const pdf = join(dir, fileName(brief, t.id, `${size}-vector`, 'pdf'));
              await writer({ page, id: t.id, path: pdf, size });
              written.push(pdf);
              log(`Wrote ${pdf}`);
            } else {
              log(`--vector-pdf is for print pieces; a ${spec.noun} is a PNG only, so the flag is ignored.`);
              opts = { ...opts, vectorPdf: false };
            }
          }
        }
        if (row.length) sheetRows.push(row);
      } finally {
        await page.close();
      }
    }
  } finally {
    await Promise.allSettled([browser?.close(), preview?.close()]);
  }

  if (!written.length) {
    throw new Error(`nothing could be written for ${path}:\n  ${skipped.join('\n  ')}`);
  }
  const options = join(dir, 'options.png');
  writeFileSync(options, contactSheet(sheetRows));
  log(`Wrote ${options}`);
  return [...written, options];
}
