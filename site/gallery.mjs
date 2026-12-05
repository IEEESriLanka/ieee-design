// The gallery: every APPROVED treatment (a row in docs/approvals.md) with its golden, grouped
// by piece, then profile, then template. Each tile shows a thumbnail made from the golden
// (exactly the approved image, downscaled, never stretched), the treatment's name and
// one-line note, and an "Open in the studio" link whose brief is the sample's with every image
// turned into an upload placeholder, so the volunteer adds their own photos and logos and no
// sample file path ever leaks into a link.
import { readFileSync } from 'node:fs';
import { briefToFragment, TEMPLATES } from '../engine/brief.js';
import { getProfile } from '../engine/profiles/index.js';
import { PIECE_IDS, PIECES, sizeIds } from '../engine/pieces/registry.js';
import { loadCatalog, hasGolden } from '../scripts/catalog.mjs';
import { isApproved, readApprovals } from '../scripts/approvals.mjs';
import { esc } from '../studio/ui/html.js';
import { PROFILE_NAMES } from './pages.mjs';

/**
 * Thumbnail widths in pixels, by the piece's shape: sharp on a 2x screen at the gallery's
 * widest tile, about 370 CSS px for a portrait piece (three across) and 560 for a landscape
 * one (two across).
 */
export const THUMB_WIDTHS = { portrait: 800, landscape: 1120 };
/** Whether the piece is wider than it is tall, at its first size. */
export const isLandscape = (piece) => {
  const s = PIECES[piece].sizes[sizeIds(piece)[0]];
  return s.width > s.height;
};
export const thumbWidth = (piece) => THUMB_WIDTHS[isLandscape(piece) ? 'landscape' : 'portrait'];
export const THUMB_QUALITY = 0.82;

const PLACEHOLDER = 'upload:';
/** An image field's value as an empty upload placeholder (the studio supplies its own label), keeping a ground or focal point. */
const placeholder = (v) => (v && typeof v === 'object' ? { ...v, src: PLACEHOLDER } : PLACEHOLDER);

/**
 * The sample brief as a gallery link carries it: the treatment named, and every image field
 * an upload placeholder.
 * @param {Record<string, any>} sample
 * @param {string} treatment
 */
export function linkBrief(sample, treatment) {
  const b = structuredClone(sample);
  b.treatment = treatment;
  for (const key of ['logo', 'photo', 'qr', 'background']) if (b[key] !== undefined) b[key] = placeholder(b[key]);
  for (const key of ['logos', 'partners', 'photos']) if (Array.isArray(b[key])) b[key] = b[key].map(placeholder);
  if (Array.isArray(b.signatures)) {
    b.signatures = b.signatures.map((s) => (s && typeof s === 'object' && s.image !== undefined ? { ...s, image: placeholder(s.image) } : s));
  }
  if (Array.isArray(b.speakers)) {
    b.speakers = b.speakers.map((s) => (s && typeof s === 'object' && s.photo !== undefined ? { ...s, photo: placeholder(s.photo) } : s));
  }
  return b;
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const SAMPLE_LABELS = { panel: 'Speaker lineup', scene: 'Event + scene' };
const SAMPLE_ORDER = ['event', 'panel', 'scene'];
const sampleRank = (e) => {
  if (e.sample === e.template) return 0;
  const i = SAMPLE_ORDER.indexOf(e.sample);
  return i >= 0 ? i : 99;
};
const templateLabel = (e) => (e.sample && e.sample !== e.template ? (SAMPLE_LABELS[e.sample] ?? `${cap(e.template)} (${e.sample})`) : cap(e.template));

/**
 * @typedef {object} GalleryEntry
 * @property {string} piece
 * @property {string} profile
 * @property {string} template
 * @property {string} treatment
 * @property {string} title  the treatment's name as the studio shows it
 * @property {string} note   its one-line note
 * @property {string} golden absolute path of the approved golden it is made from
 * @property {string} thumb  the thumbnail's path under gallery/, such as flyer/ieee-master/event-feature.webp
 * @property {string} href   /studio/#brief=...
 * @property {string} alt
 */

/** @returns {GalleryEntry[]} in gallery order: piece, profile (master first), template, treatment */
export function galleryEntries({ approvals = readApprovals(), catalog = loadCatalog() } = {}) {
  const profiles = ['ieee-master', 'ieee-sri-lanka-section'];
  const out = catalog
    .filter((e) => e.size === sizeIds(e.piece)[0] && isApproved(approvals, e) && hasGolden(e))
    .map((e) => {
      const sample = JSON.parse(readFileSync(e.briefFile, 'utf8'));
      const profile = getProfile(e.profile);
      const profileName = PROFILE_NAMES[e.profile];
      const suffix = e.key.endsWith(`-${e.sample}`) ? `-${e.sample}` : '';
      return {
        piece: e.piece,
        profile: e.profile,
        template: e.template,
        sample: e.sample,
        treatment: e.treatment,
        title: e.title,
        note: e.note,
        golden: e.golden,
        thumbWidth: thumbWidth(e.piece),
        thumb: `${e.piece}/${e.profile}/${e.template}-${e.treatment}${suffix}.webp`,
        href: `/studio/${briefToFragment(linkBrief(sample, e.treatment))}`,
        alt: `${e.title} treatment of the ${templateLabel(e).toLowerCase()} ${PIECES[e.piece].noun}, ${profileName}, shown with sample copy`,
        order: [
          PIECE_IDS.indexOf(e.piece),
          profiles.indexOf(e.profile),
          TEMPLATES[e.piece].indexOf(e.template),
          sampleRank(e),
          profile.treatments[e.piece][e.template].findIndex((t) => t.id === e.treatment),
        ],
      };
    });
  out.sort((a, b) => a.order.reduce((d, v, i) => d || v - b.order[i], 0));
  return out.map(({ order, ...rest }) => rest);
}

const PIECE_LEADS = {
  flyer: '4:5 posts at 1080 x 1350 and stories at 1080 x 1920, for Instagram, Facebook and WhatsApp.',
  poster: 'A4 portrait posters to print and pin up, downloaded as a print-ready PDF or a PNG.',
  certificate: 'A4 landscape certificates of participation, appreciation and award, as PDF or PNG.',
  linkedin: 'Feed cards at 1200 x 627 that still read at half size in a LinkedIn feed.',
  slide: 'The title slide of a 16:9 deck at 1920 x 1080, for a talk or a session.',
};
const PROFILE_LEADS = {
  'ieee-master': 'For any IEEE unit, with its own logo',
  'ieee-sri-lanka-section': 'For the Section itself and its own projects',
};
const PIECE_PLURAL = { flyer: 'Flyers', poster: 'A4 posters', certificate: 'Certificates', linkedin: 'LinkedIn cards', slide: 'Slide covers' };

/**
 * How many tiles a profile's grid shows across on a wide screen: four or three for a portrait
 * piece and two or three for a landscape one, whichever fills every row.
 */
export function wideColumns(piece, count) {
  if (isLandscape(piece)) return count % 2 === 0 ? 2 : count % 3 === 0 ? 3 : 2;
  return count % 4 === 0 ? 4 : count % 3 === 0 ? 3 : 4;
}

/**
 * The gallery's sections as HTML: per piece, per profile, one grid of tiles in template order,
 * each tile naming its template.
 * @param {GalleryEntry[]} entries
 * @param {Record<string, {width: number, height: number}>} sizes thumbnail sizes by thumb path
 */
export function galleryHtml(entries, sizes) {
  const by = (list, key) => {
    const m = new Map();
    for (const e of list) m.set(e[key], [...(m.get(e[key]) ?? []), e]);
    return m;
  };
  const tile = (e) => {
    // Only a non-strict build (the renderer's and the tests') gets here without a thumbnail.
    const size = sizes[e.thumb];
    const img = size
      ? `<img src="/gallery/img/${esc(e.thumb)}" alt="${esc(e.alt)}" width="${size.width}" height="${size.height}" loading="lazy" decoding="async">`
      : '<p class="tile-note">No thumbnail yet: run npm run site:assets.</p>';
    return `<li class="gallery-tile">
      <div class="tile-stage">${img}</div>
      <div class="tile-body">
        <p class="tile-template">${esc(templateLabel(e))}</p>
        <h4 class="tile-title">${esc(e.title)}</h4>
        <p class="tile-note">${esc(e.note)}</p>
        <a class="tile-open" href="${esc(e.href)}" aria-label="Open the ${esc(e.title.toLowerCase())} ${esc(templateLabel(e).toLowerCase())} ${esc(PIECES[e.piece].noun)} in the studio">Open in the studio</a>
      </div>
    </li>`;
  };
  const pieces = [...by(entries, 'piece')];
  // The pieces as sticky slide tabs (after 21st.dev's Slide Tabs by Le Thanh): a pill that
  // follows the piece in view, and a lens under the pointer (site/page-motion.js moves both).
  const jump = `<div class="jump-bar"><nav class="jump" aria-label="Pieces"><span class="jump-pill" aria-hidden="true"></span><span class="jump-lens" aria-hidden="true"></span>${pieces.map(([piece]) => `<a href="#${piece}" data-piece="${piece}">${PIECE_PLURAL[piece]}</a>`).join('')}</nav></div>`;
  const sections = pieces.map(([piece, list]) => `<section class="gallery-piece${isLandscape(piece) ? ' landscape' : ''}" id="${piece}" aria-labelledby="${piece}-title">
    <header><h2 id="${piece}-title">${PIECE_PLURAL[piece]}</h2><p>${esc(PIECE_LEADS[piece])}</p></header>
    ${[...by(list, 'profile')].map(([profile, plist]) => `<div class="gallery-profile">
      <h3>${esc(PROFILE_NAMES[profile])} <small>${esc(PROFILE_LEADS[profile])}</small></h3>
      <ul class="gallery-grid cols-${wideColumns(piece, plist.length)}">${plist.map(tile).join('')}</ul>
    </div>`).join('')}
  </section>`).join('\n');
  return `${jump}\n${sections}`;
}

/**
 * Downscales a golden to a thumbnail in the browser: high quality resampling straight to the
 * target size (the aspect kept, never stretched), encoded as WebP.
 * @param {import('@playwright/test').Page} page any page (about:blank will do)
 * @param {string} goldenPath
 * @param {number} width
 * @returns {Promise<{bytes: Buffer, width: number, height: number}>}
 */
export async function renderThumbnail(page, goldenPath, width) {
  const png = readFileSync(goldenPath).toString('base64');
  const r = await page.evaluate(async ([data, width, quality]) => {
    const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
    const full = await createImageBitmap(blob);
    const height = Math.round((full.height * width) / full.width);
    const bitmap = await createImageBitmap(full, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    const out = await canvas.convertToBlob({ type: 'image/webp', quality });
    if (out.type !== 'image/webp') throw new Error(`this browser encoded ${out.type}, not WebP`);
    const bytes = new Uint8Array(await out.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { data: btoa(bin), width, height };
  }, [png, width, THUMB_QUALITY]);
  return { bytes: Buffer.from(r.data, 'base64'), width: r.width, height: r.height };
}
