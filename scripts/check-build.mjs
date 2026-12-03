// Builds the site, serves dist/ with vite preview, and drives the built studio in Chromium:
// a Section brief must draw every treatment with the shipped fonts and the identifier
// loaded, download as a PNG, and no request may fail. Run: npm run check:build
// (npm run build itself needs no browser; this check does.)
import { build, preview } from 'vite';
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { briefToFragment } from '../engine/brief.js';

const PORT = 5181;
const ORIGIN = `http://127.0.0.1:${PORT}`;

const { qr, partners, ...brief } = JSON.parse(readFileSync(new URL('../samples/ieee-sri-lanka-section/flyer-event.json', import.meta.url), 'utf8'));

await build({ logLevel: 'warn' });
const server = await preview({ logLevel: 'warn', preview: { host: '127.0.0.1', port: PORT, strictPort: true } });
const browser = await chromium.launch();
const problems = [];
try {
  const page = await browser.newPage();
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()}`));
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));

  await page.goto(`${ORIGIN}/studio/${briefToFragment(brief)}`);
  await page.waitForFunction(() => Boolean(window.__studio), null, { timeout: 15_000 });
  const r = await page.evaluate(async () => {
    await window.__studio.ready();
    const state = window.__studio.state();
    const frames = [...document.querySelectorAll('iframe[data-treatment]')].map((f) => {
      const doc = f.contentDocument;
      const logo = doc.querySelector('img.logo');
      return {
        id: f.dataset.treatment,
        faces: [...doc.fonts].filter((x) => x.status === 'loaded' && x.family.replace(/"/g, '') === 'Open Sans').length,
        identifier: logo ? logo.naturalWidth : 0,
      };
    });
    const header = document.querySelector('.brand-logo.for-light');
    const blob = await window.__studio.download(state.treatments[0].id, 'png');
    const bitmap = await createImageBitmap(blob);
    return { state, frames, header: header.naturalWidth, png: [blob.type, bitmap.width, bitmap.height] };
  });
  for (const t of r.state.treatments) {
    if (!t.downloadable) problems.push(`${t.id} is not downloadable: ${[...r.state.refusals, ...t.reasons, ...t.problems].join('; ')}`);
  }
  for (const f of r.frames) {
    if (!f.faces) problems.push(`${f.id}: no Open Sans face loaded in the piece`);
    if (!f.identifier) problems.push(`${f.id}: the Section identifier did not load`);
  }
  if (!r.header) problems.push('the header lockup did not load');
  if (r.png.join(' ') !== 'image/png 1080 1350') problems.push(`download gave ${r.png.join(' ')}, not a 1080 x 1350 PNG`);
  console.log(`built studio: ${r.frames.length} treatments drawn, fonts and identifiers loaded, PNG ${r.png[1]} x ${r.png[2]}`);
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
if (problems.length) {
  console.error(problems.map((p) => `  ${p}`).join('\n'));
  process.exitCode = 1;
} else {
  console.log('check:build passed');
}
