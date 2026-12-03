import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { loadCatalog, hasGolden, ROOT } from '../../scripts/catalog.mjs';
import { isApproved, readApprovals } from '../../scripts/approvals.mjs';
import { buildPiece } from '../../engine/pieces/index.js';
import { pieceSize, pieceSpec, sizeIds } from '../../engine/pieces/registry.js';
import { loadImages } from '../../render/render.mjs';
import { sampleAssets } from '../helpers/samples.mjs';
import { startPreview } from '../../render/server.mjs';
import { diffRatio } from './helpers/diff.js';

// Goldens: every catalog entry is exported through the studio (window.__studio.download, the
// same call the Download button makes) from the BUILT studio (dist/, served by `vite preview`
// as render/render.mjs does; global-setup.mjs builds it first when stale), so a golden is
// compared with the same pipeline that wrote it. Comparison: pixelmatch threshold 0.1, at most
// 0.2 percent of pixels differing. An entry nobody approved fails with "not yet approved"; a
// golden with no approval row fails too, so a hand-added golden cannot bypass the rule. Until
// every entry is approved this spec fails by design. Chromium only (R8).
//
// Second check (spec section 9): the studio's export of a treatment is compared with a plain
// Playwright screenshot of the same treatment built into an iframe (tests/fixtures/
// flyer-host.html, on the dev server), so the export path matches what Chrome draws. A print
// piece's PNG is twice its CSS size, so its screenshot is taken at a device scale of 2.

const MAX_DIFF = 0.002;
// Export against a plain Chrome screenshot uses the export path's limit that Task 2 accepted
// (export.spec.js): 0.5 percent at pixelmatch threshold 0.1. The export re-lays text out and can
// shift a line by 1 px (measured: 0.298 percent on the Section navy event flyer).
const EXPORT_PATH_MAX_DIFF = 0.005;
const approvals = readApprovals();
const entries = loadCatalog();
let preview;
let origin;
test.beforeAll(async () => {
  preview = await startPreview();
  origin = preview.origin;
});
test.afterAll(async () => {
  await preview?.close();
});
const rel = (p) => relative(ROOT, p).split('\\').join('/');

/** Entries grouped by sample brief and size: one studio load serves every treatment of the group. */
const groups = new Map();
for (const e of entries) {
  const id = `${rel(e.briefFile)}|${e.size}`;
  groups.set(id, [...(groups.get(id) ?? []), e]);
}

/** Opens the studio with the sample brief and its images, as render/render.mjs does. */
async function openStudio(page, briefFile, size) {
  const brief = JSON.parse(readFileSync(briefFile, 'utf8'));
  await page.goto(`${origin}/studio/`);
  await page.waitForFunction(() => Boolean(window.__studio));
  // Only a piece with several sizes (the flyer) names its size in the brief.
  await page.evaluate((b) => window.__studio.loadBrief(b), sizeIds(brief.piece).length > 1 ? { ...brief, size } : brief);
  for (const img of loadImages(brief, briefFile, () => {})) {
    await page.evaluate(async ({ slot, name, type, base64 }) => {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      await window.__studio.setImage(slot, new File([bytes], name, { type }));
    }, img);
  }
  await page.evaluate(() => window.__studio.ready());
  return brief;
}

/** The studio's PNG for a treatment, or the reason it cannot be downloaded. */
async function exportTreatment(page, id) {
  return page.evaluate(async (t) => {
    const state = window.__studio.state().treatments.find((x) => x.id === t);
    if (!state?.downloadable) return { error: `not downloadable: ${[...(state?.reasons ?? []), ...(state?.problems ?? [])].join('; ') || 'unknown'}` };
    const blob = await window.__studio.download(t, 'png');
    const url = await new Promise((done, fail) => {
      const r = new FileReader();
      r.onload = () => done(r.result);
      r.onerror = () => fail(r.error);
      r.readAsDataURL(blob);
    });
    return { base64: url.slice(url.indexOf(',') + 1) };
  }, id);
}

for (const [id, group] of groups) {
  const [first] = group;
  test(`@goldens ${first.piece} ${first.profile} ${first.template} at ${first.size} matches its goldens`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'goldens are Chromium only (R8)');
    test.setTimeout(120_000);
    await openStudio(page, first.briefFile, first.size);
    for (const e of group) {
      if (!hasGolden(e)) {
        expect.soft(false, isApproved(approvals, e)
          ? `${e.key}: approved but no golden; run goldens:update`
          : `${e.key}: not yet approved (no row in docs/approvals.md, no golden)`).toBe(true);
        continue;
      }
      if (!isApproved(approvals, e)) {
        expect.soft(false, `${e.key}: golden without approval (no row in docs/approvals.md); a golden only exists once approved`).toBe(true);
        continue;
      }
      const out = await exportTreatment(page, e.treatment);
      if (out.error) {
        expect.soft(out.error, `${e.key}: ${out.error}`).toBeUndefined();
        continue;
      }
      let ratio;
      try {
        ratio = diffRatio(readFileSync(e.golden), out.base64);
      } catch (err) {
        expect.soft(err.message, `${e.key}: ${err.message}`).toBeUndefined();
        continue;
      }
      expect.soft(ratio, `${e.key}: ${(ratio * 100).toFixed(3)} percent of pixels differ from the golden`).toBeLessThanOrEqual(MAX_DIFF);
    }
  });
}

// Two templates per piece and profile, the first treatment of each, at the piece's first size.
const CHECKED = [];
for (const e of entries) {
  if (e.size !== sizeIds(e.piece)[0]) continue;
  const seen = CHECKED.filter((c) => c.piece === e.piece && c.profile === e.profile);
  if (seen.some((c) => c.template === e.template) || seen.length >= 2) continue;
  CHECKED.push(e);
}

for (const e of CHECKED) {
  test(`@goldens export matches Chrome's own drawing: ${e.key}`, async ({ page, browser, browserName, baseURL }) => {
    test.skip(browserName !== 'chromium', 'goldens are Chromium only (R8)');
    test.setTimeout(120_000);
    const brief = JSON.parse(readFileSync(e.briefFile, 'utf8'));
    const studio = await openStudio(page, e.briefFile, e.size);
    expect(studio.template).toBe(e.template);
    const out = await exportTreatment(page, e.treatment);
    expect(out.error, e.key).toBeUndefined();

    const { width, height } = pieceSize(e.piece, e.size);
    const host = await browser.newPage({ baseURL, viewport: { width, height }, deviceScaleFactor: pieceSpec(e.piece).pngScale });
    try {
      await host.goto('/tests/fixtures/flyer-host.html');
      await host.waitForFunction(() => window.__hostReady === true);
      const built = buildPiece({ brief: { ...brief, piece: e.piece }, treatment: e.treatment, size: e.size, profile: e.profile, assets: sampleAssets(e.briefFile, brief) });
      await host.evaluate((b) => window.__loadPiece(b), built);
      const shot = await host.locator('#piece').screenshot();
      expect(diffRatio(shot, out.base64), `${e.key}: studio export against a Chrome screenshot`).toBeLessThanOrEqual(EXPORT_PATH_MAX_DIFF);
    } finally {
      await host.close();
    }
  });
}
