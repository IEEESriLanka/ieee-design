// The local renderer (render/) against the built studio. A node:test file, not a Playwright
// spec: it drives `vite preview` of dist/ on its own port, so it needs neither the Playwright
// dev server nor its three browser projects. One preview server is shared by every test and
// closed in after(). Run: npm run test:render
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { PNG } from 'pngjs';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderBrief } from '../../render/render.mjs';
import { contactSheet } from '../../render/contact-sheet.mjs';
import { ensureBuilt, startPreview } from '../../render/server.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SAMPLES = join(ROOT, 'samples');
const TIMEOUT = 300_000;

let server;
let outDir;

before(async () => {
  await ensureBuilt();
  server = await startPreview();
  outDir = mkdtempSync(join(tmpdir(), 'ieee-render-'));
});

after(async () => {
  await server?.close();
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

const render = (brief, opts = {}) => renderBrief(brief, { origin: server.origin, outDir, log: () => {}, ...opts });
const dims = (file) => {
  const { width, height } = PNG.sync.read(readFileSync(file));
  return `${width}x${height}`;
};
const pieces = (files) => files.filter((f) => basename(f) !== 'options.png');

/**
 * What the studio itself downloads for the same inputs, in a fresh page. `images` lists
 * [slot, path relative to the brief] in the order they are added.
 * @returns {Promise<Record<string, Buffer>>} PNG bytes by treatment id
 */
async function studioDownloads(briefPath, size, images) {
  const brief = JSON.parse(readFileSync(briefPath, 'utf8'));
  brief.size = size;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${server.origin}/studio/`);
    await page.waitForFunction(() => Boolean(window.__studio));
    await page.evaluate((b) => window.__studio.loadBrief(b), brief);
    for (const [slot, path] of images) {
      const data = readFileSync(resolve(dirname(briefPath), path)).toString('base64');
      await page.evaluate(async ([s, name, base64]) => {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        await window.__studio.setImage(s, new File([bytes], name, { type: 'image/png' }));
      }, [slot, basename(path), data]);
    }
    const out = {};
    for (const id of await page.evaluate(() => window.__studio.treatments())) {
      const base64 = await page.evaluate(async (t) => {
        const blob = await window.__studio.download(t, 'png');
        const url = await new Promise((done) => {
          const r = new FileReader();
          r.onload = () => done(r.result);
          r.readAsDataURL(blob);
        });
        return url.split(',')[1];
      }, id);
      out[id] = Buffer.from(base64, 'base64');
    }
    return out;
  } finally {
    await browser.close();
  }
}

test('a Section flyer gives three 1080 x 1350 PNGs and options.png, byte-identical to the studio download', { timeout: TIMEOUT }, async () => {
  const briefPath = join(SAMPLES, 'ieee-sri-lanka-section/flyer-event.json');
  const files = await render(briefPath);
  assert.equal(files.length, 4, files.map((f) => basename(f)).join(', '));
  assert.ok(files.some((f) => basename(f) === 'options.png'));
  assert.match(basename(dirname(files[0])), /^\d{4}-\d{2}-\d{2}-volunteer-open-day$/);
  assert.equal(pieces(files).length, 3);
  for (const f of pieces(files)) assert.equal(dims(f), '1080x1350', basename(f));
  assert.match(dims(files.find((f) => basename(f) === 'options.png')), /^\d+x\d+$/);

  const expected = await studioDownloads(briefPath, 'post', [
    ['qr', '../assets/sample-qr.png'],
    ['partners', '../assets/partner-a.png'],
    ['partners', '../assets/partner-b.png'],
    ['partners', '../assets/partner-c.png'],
  ]);
  assert.equal(Object.keys(expected).length, 3);
  for (const f of pieces(files)) {
    const id = Object.keys(expected).find((t) => basename(f) === `ieee-sri-lanka-section-event-${t}-post.png`);
    assert.ok(id, `${basename(f)} is not named like a studio download`);
    assert.ok(readFileSync(f).equals(expected[id]), `${basename(f)} differs from the studio download`);
  }
});

test('a master flyer with the SAMPLE UNIT logo renders, and a bare logo path is confirmed out loud', { timeout: TIMEOUT }, async () => {
  const sample = JSON.parse(readFileSync(join(SAMPLES, 'ieee-master/flyer-event.json'), 'utf8'));
  const assets = join(SAMPLES, 'assets');
  const brief = { ...sample, logos: [join(assets, 'sample-unit-logo.png')], qr: join(assets, 'sample-qr.png'), partners: [] };
  const briefPath = join(outDir, 'master-bare-logo.json');
  writeFileSync(briefPath, JSON.stringify(brief));
  const lines = [];
  const files = await render(briefPath, { log: (m) => lines.push(m) });
  assert.ok(pieces(files).length >= 1);
  for (const f of pieces(files)) assert.equal(dims(f), '1080x1350');
  assert.ok(lines.some((l) => /sample-unit-logo\.png/.test(l) && /light/.test(l) && /confirm/i.test(l)), lines.join('\n'));

  const named = await render(join(SAMPLES, 'ieee-master/flyer-event.json'));
  assert.equal(pieces(named).length, 3, 'the sample names both logo grounds, so every treatment is written');
});

test('--treatment writes one piece, --both adds the story size to the same folder', { timeout: TIMEOUT }, async () => {
  const briefPath = join(SAMPLES, 'ieee-sri-lanka-section/flyer-event.json');
  const one = await render(briefPath, { treatment: 'light' });
  assert.deepEqual(pieces(one).map((f) => basename(f)), ['ieee-sri-lanka-section-event-light-post.png']);
  await assert.rejects(render(briefPath, { treatment: 'classic' }), /no treatment "classic".*navy, light, date/);
  const all = await render(briefPath, { both: true });
  const sizes = pieces(all).map((f) => dims(f));
  assert.ok(sizes.includes('1080x1350') && sizes.includes('1080x1920'), sizes.join(', '));
  assert.equal(new Set(all.map((f) => dirname(f))).size, 1);
});

test('a missing image file gives a clear error that names the file and the field', { timeout: TIMEOUT }, async () => {
  const sample = JSON.parse(readFileSync(join(SAMPLES, 'ieee-sri-lanka-section/flyer-event.json'), 'utf8'));
  const briefPath = join(outDir, 'missing-image.json');
  writeFileSync(briefPath, JSON.stringify({ ...sample, qr: './no-such-qr.png' }));
  await assert.rejects(render(briefPath), /no-such-qr\.png/);
  await assert.rejects(render(join(outDir, 'no-such-brief.json')), /no-such-brief\.json/);
});

test('a placeholder image stays a placeholder: nothing downloadable means an error that says why', { timeout: TIMEOUT }, async () => {
  const sample = JSON.parse(readFileSync(join(SAMPLES, 'ieee-sri-lanka-section/flyer-person.json'), 'utf8'));
  const briefPath = join(outDir, 'placeholder-photo.json');
  writeFileSync(briefPath, JSON.stringify({ ...sample, photo: 'upload: speaker cut-out' }));
  await assert.rejects(render(briefPath), /spotlight \(post\): photo: the person flyer needs "photo"/);
});

test('the contact sheet keeps long and undrawable titles inside the cell', () => {
  const png = PNG.sync.write(new PNG({ width: 10, height: 10 }));
  const sheet = (title, id) => PNG.sync.read(contactSheet([[{ png, title, id }]]));
  const long = sheet('A very long treatment title that would run far past the thumbnail', 'long');
  assert.equal(long.width, 540 + 80, 'the sheet is no wider than one thumbnail and its margins');
  assert.ok(sheet('日本', 'navy').height > 0, 'a title with no drawable characters falls back to the id');
});
