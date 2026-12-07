// Renders all 6 pieces of the Launch Guide Flyer Series (Spec Section 7.5b)
// in both 4:5 flyer (1080 x 1350) and LinkedIn announcement card (1200 x 627)
// formats via the kit's own studio renderer, and writes the review board HTML.
//
// Usage: node scripts/render-launch-series.mjs

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderBrief } from '../render/render.mjs';
import { ensureBuilt, startPreview } from '../render/server.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const ITEMS = [
  { id: '01-meet', title: '01. Meet design.ieee.lk', idea: 'On-brand designs without a designer', url: 'https://design.ieee.lk/', treatment: 'navy' },
  { id: '02-flyer-steps', title: '02. Make a flyer in three steps', idea: 'Brief, upload, pick', url: 'https://design.ieee.lk/guides/flyer/', treatment: 'light' },
  { id: '03-ai-assistant', title: '03. Ask your AI assistant', idea: 'The skill writes the brief, you add the photos', url: 'https://design.ieee.lk/get-the-kit/', treatment: 'navy' },
  { id: '04-logos-right', title: '04. Get your logos right', idea: 'Light ground, dark ground, partners smaller than IEEE', url: 'https://design.ieee.lk/guides/logos-for-dark-grounds/', treatment: 'light' },
  { id: '05-beyond-flyers', title: '05. Beyond flyers', idea: 'Posters, certificates, documents and decks', url: 'https://design.ieee.lk/guides/', treatment: 'navy' },
  { id: '06-privacy', title: '06. Your photos stay on your device', idea: 'Nothing is uploaded', url: 'https://design.ieee.lk/studio/', treatment: 'light' },
];

const outRoot = join(ROOT, 'output', 'review', 'launch-series');
rmSync(outRoot, { recursive: true, force: true });
mkdirSync(outRoot, { recursive: true });

await ensureBuilt({ log: () => {} });
const preview = await startPreview();

try {
  for (const item of ITEMS) {
    for (const kind of ['flyer', 'linkedin']) {
      const briefPath = join(ROOT, 'samples', 'launch-series', `${item.id}-${kind}.json`);
      const tmpOut = join(outRoot, `_tmp-${item.id}-${kind}`);
      const files = await renderBrief(briefPath, {
        treatment: item.treatment,
        outDir: tmpOut,
        origin: preview.origin,
        log: () => {},
      });
      const png = files.find((f) => f.endsWith('.png') && !f.endsWith('options.png'));
      if (!png) throw new Error(`No PNG rendered for ${item.id}-${kind}`);
      const dest = join(outRoot, `${item.id}-${kind}.png`);
      cpSync(png, dest);
      rmSync(tmpOut, { recursive: true, force: true });
      console.log(`RENDERED ${item.id}-${kind}.png`);
    }
  }
} finally {
  await preview.close();
}

const cards = ITEMS.map((it) => `
  <section class="pair">
    <h2>${it.title}</h2>
    <p class="meta">${it.idea} &middot; Link &amp; QR: <code>${it.url}</code> &middot; Treatment: <code>${it.treatment}</code></p>
    <div class="row">
      <figure>
        <a href="launch-series/${it.id}-flyer.png" target="_blank"><img src="launch-series/${it.id}-flyer.png" alt="${it.title} 4:5 flyer"></a>
        <figcaption>4:5 Flyer (1080 x 1350) with scannable QR</figcaption>
      </figure>
      <figure>
        <a href="launch-series/${it.id}-linkedin.png" target="_blank"><img src="launch-series/${it.id}-linkedin.png" alt="${it.title} LinkedIn card"></a>
        <figcaption>LinkedIn Announcement Card (1200 x 627)</figcaption>
      </figure>
    </div>
  </section>`).join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Plan 5 Approval Stop 1: 6-Piece Launch Guide Flyer Series (Spec 7.5b)</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0b1220; color: #e2e8f0; margin: 0; padding: 32px; }
    header { max-width: 1320px; margin: 0 auto 28px; border-bottom: 1px solid #1e293b; padding-bottom: 20px; }
    h1 { margin: 0 0 8px; font-size: 28px; color: #ffffff; }
    p.lead { margin: 0; color: #94a3b8; line-height: 1.5; }
    main { max-width: 1320px; margin: 0 auto; display: grid; gap: 28px; }
    .pair { background: #111b2e; border: 1px solid #1e293b; border-radius: 16px; padding: 24px; }
    .pair h2 { margin: 0 0 6px; font-size: 20px; color: #ffffff; }
    .meta { margin: 0 0 18px; color: #94a3b8; font-size: 14px; }
    code { background: #1e293b; padding: 2px 6px; border-radius: 4px; color: #7dd3fc; }
    .row { display: grid; grid-template-columns: 1fr 1.35fr; gap: 20px; align-items: start; }
    figure { margin: 0; }
    figure img { width: 100%; height: auto; border-radius: 10px; border: 1px solid #243452; display: block; }
    figcaption { margin-top: 8px; font-size: 13px; color: #94a3b8; }
    @media (max-width: 860px) { .row { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header>
    <h1>Plan 5 Approval Stop 1: 6-Piece Launch Guide Flyer Series</h1>
    <p class="lead">Spec Section 7.5b: Six launch pieces in the <code>ieee-sri-lanka-section</code> profile (4:5 flyers with real scannable QR codes + 1200 x 627 LinkedIn cards), rendered directly through the IEEE Design Kit studio export. Click any image to open at 100% native resolution.</p>
  </header>
  <main>${cards}
  </main>
</body>
</html>
`;

writeFileSync(join(ROOT, 'output', 'review', 'release-stop-1.html'), html);
console.log('BOARD_READY: http://localhost:4174/release-stop-1.html');
