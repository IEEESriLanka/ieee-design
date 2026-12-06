// The site's derived images (gallery thumbnails, share images, favicon PNGs) are made by
// `npm run site:assets` with a browser and committed, because `npm run build` must run without
// one (ruling R11). site/assets/manifest.json records, for each file, the hash of what it was
// made from and the hash of the file itself. assetProblems() says what is missing or stale, so
// a new approved treatment cannot silently lack a thumbnail and an edited page cannot keep an
// old share card: the strict build fails on any problem, and so does the site spec.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITE_DIR, loadPages } from './pages.mjs';
import { galleryEntries, THUMB_QUALITY } from './gallery.mjs';
import { shareBrief, SHARE_PROFILE } from './share.mjs';
import { GOLDENS, loadCatalog, loadDocumentCatalog, loadDeckCatalog, hasGolden } from '../scripts/catalog.mjs';
import { isApproved, readApprovals } from '../scripts/approvals.mjs';
import { sizeIds } from '../engine/pieces/registry.js';

export const ASSETS = join(SITE_DIR, 'assets');
export const MANIFEST = join(ASSETS, 'manifest.json');
/** Bump when the way a kind of asset is made changes, so every file of that kind is remade. */
const RECIPE = { thumbnail: (width) => `webp ${width} ${THUMB_QUALITY} v1`, share: 'linkedin card plus 3 bottom rows, jpeg 0.9 v1', icon: 'png v1' };
export const ICON_SOURCE = join(ASSETS, 'icons/favicon.svg');
export const ICONS = [
  { path: 'icons/favicon-32x32.png', size: 32 },
  { path: 'icons/apple-touch-icon.png', size: 180 },
];

export const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const fileHash = (path) => sha256(readFileSync(path));

/** The approved golden a share card's treatment is drawn from: a changed treatment remakes the cards. */
export const shareGolden = (treatment) => join(GOLDENS, 'linkedin', SHARE_PROFILE, `announcement-${treatment}-card.png`);

/**
 * Every derived file the site needs, with the hash of its source. What cannot be made at all
 * (a share card whose treatment has no golden) is not thrown: it goes into `problems`, which
 * assetProblems() reports, so only the strict build refuses it.
 * @param {{pages?: object[], entries?: object[], shareGoldenOf?: (treatment: string) => string, problems?: string[]}} [opts]
 * @returns {({path: string, kind: 'thumbnail', source: string, golden: string, width: number} | {path: string, kind: 'share', source: string, page: import('./pages.mjs').Page, brief: object} | {path: string, kind: 'icon', source: string, size: number})[]}
 */
export function expectedAssets({ pages = loadPages(), entries = galleryEntries(), shareGoldenOf = shareGolden, problems = [] } = {}) {
  const out = [];
  for (const e of entries) {
    out.push({ path: `gallery/${e.thumb}`, kind: 'thumbnail', golden: e.golden, width: e.thumbWidth, source: sha256(`${RECIPE.thumbnail(e.thumbWidth)}\n${fileHash(e.golden)}`) });
  }
  for (const page of pages.filter((p) => p.indexed)) {
    const brief = shareBrief(page);
    const golden = shareGoldenOf(brief.treatment);
    if (!existsSync(golden)) {
      problems.push(`share/${page.slug}.jpg: cannot be made, the ${brief.treatment} announcement card has no approved golden (${golden})`);
      continue;
    }
    out.push({ path: `share/${page.slug}.jpg`, kind: 'share', page, brief, source: sha256(`${RECIPE.share}\n${JSON.stringify(brief)}\n${fileHash(golden)}`) });
  }
  for (const icon of ICONS) out.push({ ...icon, kind: 'icon', source: sha256(`${RECIPE.icon} ${icon.size}\n${fileHash(ICON_SOURCE)}`) });
  return out;
}

/** @returns {{files: Record<string, {source: string, sha256: string, width: number, height: number, bytes: number}>}} */
export function readManifest() {
  if (!existsSync(MANIFEST)) return { files: {} };
  return JSON.parse(readFileSync(MANIFEST, 'utf8'));
}

/**
 * What is missing or stale, one line each; empty when every derived file is current.
 * @returns {string[]}
 */
export function assetProblems({ approvals = readApprovals(), catalog = loadCatalog(), docCatalog = loadDocumentCatalog(), deckCatalog = loadDeckCatalog(), ...opts } = {}) {
  const manifest = readManifest();
  const problems = [];
  // An approved treatment whose golden is not written yet is not in the gallery: say so.
  for (const e of catalog.filter((x) => x.size === sizeIds(x.piece)[0] && isApproved(approvals, x) && !hasGolden(x))) {
    problems.push(`gallery: ${e.piece} ${e.profile} ${e.template} ${e.treatment} is approved but has no golden, so the gallery leaves it out (npm run goldens:update)`);
  }
  for (const e of docCatalog.filter((x) => isApproved(approvals, x) && !hasGolden(x))) {
    problems.push(`gallery: document ${e.profile} ${e.document} ${e.treatment} ${e.paper} is approved but has no golden, so the gallery leaves it out (npm run goldens:update -- document)`);
  }
  for (const e of deckCatalog.filter((x) => isApproved(approvals, x) && !hasGolden(x))) {
    problems.push(`gallery: deck ${e.profile} ${e.sample} ${e.treatment} is approved but has no golden, so the gallery leaves it out (npm run goldens:update -- deck)`);
  }
  const expected = expectedAssets({ entries: galleryEntries({ approvals, catalog, docCatalog, deckCatalog }), ...opts, problems });
  for (const a of expected) {
    const rec = manifest.files[a.path];
    const file = join(ASSETS, a.path);
    if (!existsSync(file)) problems.push(`${a.path}: missing`);
    else if (!rec) problems.push(`${a.path}: not in site/assets/manifest.json`);
    else if (rec.source !== a.source) problems.push(`${a.path}: stale (its ${a.kind === 'thumbnail' ? 'golden' : a.kind === 'share' ? 'page copy or card treatment' : 'source SVG'} changed)`);
    else if (rec.sha256 !== fileHash(file)) problems.push(`${a.path}: the file does not match the manifest`);
  }
  const known = new Set(expected.map((a) => a.path));
  for (const path of Object.keys(manifest.files)) if (!known.has(path)) problems.push(`${path}: in the manifest but no longer needed`);
  return problems.map((p) => `site/assets/${p}; run npm run site:assets`);
}
