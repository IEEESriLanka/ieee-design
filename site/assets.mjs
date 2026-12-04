// npm run site:assets: makes the site's derived images with a browser and records them in
// site/assets/manifest.json (ruling R11; `npm run build` only copies them and checks they are
// current). Only what is missing or stale is remade; --all remakes everything.
//
//   gallery/<piece>/<profile>/<template>-<treatment>.webp  each approved golden, downscaled
//   share/<page>.jpg   each page's 1200 x 630 share image: a Section LinkedIn announcement card
//                      drawn and checked by the studio (through the local renderer, the
//                      studio's own export), made 1200 x 630 by repeating its bottom row
//   icons/*.png        the favicon PNGs, drawn from icons/favicon.svg
//
// It also writes output/review/site/share-images.png, a contact sheet of every share image.
import { chromium } from '@playwright/test';
import { PNG } from 'pngjs';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { renderBrief } from '../render/render.mjs';
import { contactSheet } from '../render/contact-sheet.mjs';
import { ensureBuilt, startPreview, ROOT } from '../render/server.mjs';
import { renderThumbnail } from './gallery.mjs';
import { ASSETS, ICON_SOURCE, MANIFEST, expectedAssets, readManifest, sha256 } from './asset-manifest.mjs';
import { SHARE_HEIGHT, SHARE_QUALITY, SHARE_WIDTH } from './share.mjs';

const all = process.argv.includes('--all');
const log = (m) => console.log(m);

const manifest = readManifest();
const cannot = [];
const expected = expectedAssets({ problems: cannot });
for (const p of cannot) log(`Cannot make site/assets/${p}`);
const isCurrent = (a) => {
  const rec = manifest.files[a.path];
  if (!rec || rec.source !== a.source) return false;
  try {
    return sha256(readFileSync(join(ASSETS, a.path))) === rec.sha256;
  } catch {
    return false;
  }
};
const todo = expected.filter((a) => all || !isCurrent(a));
log(`${expected.length} site assets, ${todo.length} to make`);

/** Writes one asset and its manifest record. */
function save(a, bytes, width, height) {
  const file = join(ASSETS, a.path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, bytes);
  manifest.files[a.path] = { source: a.source, sha256: sha256(bytes), width, height, bytes: bytes.length };
  writeManifest();
  log(`Wrote site/assets/${a.path} (${width} x ${height}, ${Math.round(bytes.length / 1024)} KB)`);
}

/** The manifest, written after every file so an interrupted run keeps what it made. */
function writeManifest() {
  const sorted = Object.fromEntries(Object.entries(manifest.files).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(MANIFEST, `${JSON.stringify({ note: 'Written by npm run site:assets; never edit by hand.', files: sorted }, null, 2)}\n`);
}

/** A page's short name on the share sheet: its label, or its title (Home for the home page). */
const sheetName = (p) => (p.route === '/' ? 'Home' : (p.meta.label ?? p.meta.title));

/** Encodes RGBA pixels in the browser. */
async function encode(page, png, type, quality) {
  const r = await page.evaluate(async ([data, mime, q]) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    const out = await canvas.convertToBlob({ type: mime, quality: q });
    const bytes = new Uint8Array(await out.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { type: out.type, data: btoa(bin) };
  }, [PNG.sync.write(png).toString('base64'), type, quality]);
  if (r.type !== type) throw new Error(`the browser encoded ${r.type}, not ${type}`);
  return Buffer.from(r.data, 'base64');
}

/**
 * The card on a 1200 x 630 canvas: the card's 1200 x 627 pixels as they are, then its bottom
 * row copied three times below. Nothing is scaled.
 */
function extend(card) {
  if (card.width !== SHARE_WIDTH || card.height !== 627) throw new Error(`a LinkedIn card is 1200 x 627, this one is ${card.width} x ${card.height}`);
  const out = new PNG({ width: SHARE_WIDTH, height: SHARE_HEIGHT });
  card.data.copy(out.data, 0, 0, card.data.length);
  const row = SHARE_WIDTH * 4;
  const last = card.data.subarray((card.height - 1) * row, card.height * row);
  for (let y = card.height; y < SHARE_HEIGHT; y++) last.copy(out.data, y * row);
  return out;
}

const browser = await chromium.launch();
const scratch = mkdtempSync(join(tmpdir(), 'site-assets-'));
let preview = null;
try {
  const page = await browser.newPage();

  for (const a of todo.filter((x) => x.kind === 'thumbnail')) {
    const { bytes, width, height } = await renderThumbnail(page, a.golden, a.width);
    save(a, bytes, width, height);
  }

  for (const a of todo.filter((x) => x.kind === 'icon')) {
    const svg = readFileSync(ICON_SOURCE).toString('base64');
    const data = await page.evaluate(async ([src, size]) => {
      const img = new Image();
      img.src = `data:image/svg+xml;base64,${src}`;
      await img.decode();
      const canvas = new OffscreenCanvas(size, size);
      canvas.getContext('2d').drawImage(img, 0, 0, size, size);
      const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
      let bin = '';
      for (const b of bytes) bin += String.fromCharCode(b);
      return btoa(bin);
    }, [svg, a.size]);
    save(a, Buffer.from(data, 'base64'), a.size, a.size);
  }

  const shares = todo.filter((x) => x.kind === 'share');
  if (shares.length) {
    await ensureBuilt({ log });
    preview = await startPreview();
    for (const a of shares) {
      const briefFile = join(scratch, `${a.page.slug}.json`);
      writeFileSync(briefFile, JSON.stringify(a.brief, null, 2));
      // The studio draws and checks the card; a card with problems is never written, and a card
      // that had to leave a line out to fit (a treatment's own "Worth a look") is not good
      // enough for a share image either. The brief's own notes are reported, not fatal: the
      // word "certificate" in a guide's title draws the award instrument note, for example.
      const notes = [];
      const files = await renderBrief(briefFile, {
        origin: preview.origin, treatment: a.brief.treatment, outDir: scratch, date: 'share', log: (m) => notes.push(m),
      });
      const cut = notes.filter((m) => m.startsWith('Worth a look ('));
      for (const m of notes.filter((x) => x.startsWith('Worth a look:'))) log(`${a.page.route}: ${m}`);
      if (cut.length) throw new Error(`share card for ${a.page.route}: ${cut.join('; ')}; shorten its share copy in site/${a.page.id}.md`);
      const card = PNG.sync.read(readFileSync(files[0]));
      save(a, await encode(page, extend(card), 'image/jpeg', SHARE_QUALITY), SHARE_WIDTH, SHARE_HEIGHT);
    }
  }

  // Files no page or approved treatment needs any more.
  // A file that cannot be remade right now (its golden is missing) is kept as it is.
  const needed = new Set([...expected.map((a) => a.path), ...cannot.map((p) => p.slice(0, p.indexOf(':')))]);
  for (const path of Object.keys(manifest.files)) {
    if (needed.has(path)) continue;
    rmSync(join(ASSETS, path), { force: true });
    delete manifest.files[path];
    log(`Removed site/assets/${path}`);
  }
  writeManifest();

  // The contact sheet of every share image, for review at full size.
  const rows = [];
  const cards = expected.filter((a) => a.kind === 'share');
  for (let i = 0; i < cards.length; i += 3) {
    rows.push(await Promise.all(cards.slice(i, i + 3).map(async (a) => {
      const png = await page.evaluate(async (data) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob());
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
        let bin = '';
        for (let j = 0; j < bytes.length; j += 0x8000) bin += String.fromCharCode(...bytes.subarray(j, j + 0x8000));
        return btoa(bin);
      }, readFileSync(join(ASSETS, a.path)).toString('base64'));
      return { png: Buffer.from(png, 'base64'), title: sheetName(a.page).replace(/\./g, ' '), id: a.page.slug };
    })));
  }
  const sheet = join(ROOT, 'output/review/site/share-images.png');
  mkdirSync(dirname(sheet), { recursive: true });
  const long = cards.map((a) => sheetName(a.page)).filter((n) => n.length > 22);
  if (long.length) throw new Error(`share sheet labels longer than 22 characters: ${long.join(', ')}`);
  writeFileSync(sheet, contactSheet(rows, { letters: false }));
  log(`Wrote ${sheet}`);
} finally {
  await Promise.allSettled([browser.close(), preview?.close()]);
  rmSync(scratch, { recursive: true, force: true });
}
