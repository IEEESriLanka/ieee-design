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
import { galleryEntries, THUMB_QUALITY, THUMB_WIDTH } from './gallery.mjs';
import { shareBrief, SHARE_PROFILE } from './share.mjs';
import { GOLDENS } from '../scripts/catalog.mjs';

export const ASSETS = join(SITE_DIR, 'assets');
export const MANIFEST = join(ASSETS, 'manifest.json');
/** Bump when the way a kind of asset is made changes, so every file of that kind is remade. */
const RECIPE = { thumbnail: `webp ${THUMB_WIDTH} ${THUMB_QUALITY} v1`, share: 'linkedin card plus 3 bottom rows, jpeg 0.9 v1', icon: 'png v1' };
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
 * Every derived file the site needs, with the hash of its source.
 * @returns {({path: string, kind: 'thumbnail', source: string, golden: string} | {path: string, kind: 'share', source: string, page: import('./pages.mjs').Page, brief: object} | {path: string, kind: 'icon', source: string, size: number})[]}
 */
export function expectedAssets({ pages = loadPages(), entries = galleryEntries() } = {}) {
  const out = [];
  for (const e of entries) {
    out.push({ path: `gallery/${e.thumb}`, kind: 'thumbnail', golden: e.golden, source: sha256(`${RECIPE.thumbnail}\n${fileHash(e.golden)}`) });
  }
  for (const page of pages.filter((p) => p.indexed)) {
    const brief = shareBrief(page);
    const golden = shareGolden(brief.treatment);
    if (!existsSync(golden)) throw new Error(`share image for ${page.route}: the ${brief.treatment} announcement card has no approved golden (${golden})`);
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
export function assetProblems(opts = {}) {
  const manifest = readManifest();
  const problems = [];
  const expected = expectedAssets(opts);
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
