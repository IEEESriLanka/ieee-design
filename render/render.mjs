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

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' };
const STUDIO_TIMEOUT_MS = 30_000;

/**
 * Vector PDF writers by piece, for `--vector-pdf`: async ({page, id, path}) that prints the
 * treatment's frame with page.pdf at the piece size. Flyers are PNG only, so none is listed
 * here; the print pieces add theirs (Task 12).
 * @type {Record<string, (job: {page: import('@playwright/test').Page, id: string, path: string}) => Promise<void>>}
 */
const VECTOR_PDF = {};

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
  add('logo', 'logo', brief.logo);
  if (Array.isArray(brief.logos)) brief.logos.forEach((l, i) => add(`logos[${i}]`, `logos[${i}]`, l));
  for (const field of ['photos', 'partners']) {
    if (Array.isArray(brief[field])) brief[field].forEach((p, i) => add(field, `${field}[${i}]`, p));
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

async function downloadBytes(page, id) {
  const base64 = await page.evaluate(async (t) => {
    const blob = await window.__studio.download(t, 'png');
    const url = await new Promise((done, fail) => {
      const r = new FileReader();
      r.onload = () => done(r.result);
      r.onerror = () => fail(r.error);
      r.readAsDataURL(blob);
    });
    return url.slice(url.indexOf(',') + 1);
  }, id);
  return Buffer.from(base64, 'base64');
}

/**
 * Renders a brief with the built studio.
 * @param {string} briefPath the brief JSON; image paths in it resolve relative to this file
 * @param {object} [opts]
 * @param {string} [opts.treatment] one treatment id only
 * @param {boolean} [opts.story] story size instead of post
 * @param {boolean} [opts.both] post and story
 * @param {boolean} [opts.vectorPdf] also write a vector PDF, for print pieces only
 * @param {boolean} [opts.build] always rebuild the studio first
 * @param {string} [opts.outDir] where output/<date>-<slug>/ goes; default <repo>/output
 * @param {string} [opts.origin] an already running preview of dist/ to reuse (no build, no server)
 * @param {string} [opts.date] YYYY-MM-DD for the folder name; default today
 * @param {(message: string) => void} [opts.log] progress and notes
 * @returns {Promise<string[]>} the files written: each treatment's PNG, then options.png
 */
export async function renderBrief(briefPath, opts = {}) {
  const log = opts.log ?? (() => {});
  const path = resolve(briefPath);
  const brief = readBrief(path);
  const images = loadImages(brief, path, log);
  const sizes = opts.both ? ['post', 'story'] : [opts.story ? 'story' : 'post'];

  const dir = join(resolve(opts.outDir ?? join(ROOT, 'output')), `${opts.date ?? today()}-${slug(brief.title ?? brief.name ?? brief.template ?? '') || 'brief'}`);
  const written = [];
  const sheetRows = [];
  const skipped = [];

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
      const page = await openStudio(browser, origin, { ...brief, size }, images, log);
      try {
        const ids = await page.evaluate(() => window.__studio.treatments());
        if (opts.treatment && !ids.includes(opts.treatment)) {
          throw new Error(`no treatment "${opts.treatment}" for this brief; use one of: ${ids.join(', ')}`);
        }
        const { refusals, treatments } = await page.evaluate(() => window.__studio.state());
        const row = [];
        for (const t of treatments.filter((x) => !opts.treatment || x.id === opts.treatment)) {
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
          if (opts.vectorPdf) {
            const writer = VECTOR_PDF[brief.piece];
            if (writer) {
              const pdf = file.replace(/\.png$/, '.pdf');
              await writer({ page, id: t.id, path: pdf });
              written.push(pdf);
            } else {
              log(`--vector-pdf is for print pieces; a ${brief.piece} is a PNG only, so the flag is ignored.`);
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
