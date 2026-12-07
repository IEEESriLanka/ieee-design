// The home page's format folders, written at build time: one glass folder per piece, holding
// real approved designs from the gallery (each a link that opens that design in the studio)
// and a key that opens the piece's guide. site/glass-folder.js wires them up in the browser;
// without script they are still there, closed, with their designs peeking out of the pocket.
import { esc } from '../studio/ui/html.js';

// Geometry of the folder, in its own units (the reference's): the stage is drawn at 340 x 272
// and scaled with --gf-k, so the shapes can be fixed paths.
const W = 340;
const H = 272;
const FRONT_H = 198;
const BACK_PATH = 'M0,56A22,22,0,0,1,22,34L146,34C170,34,172,0,198,0L318,0A22,22,0,0,1,340,22L340,250A22,22,0,0,1,318,272L22,272A22,22,0,0,1,0,250Z';
const FRONT_PATH = `M0,22A22,22,0,0,1,22,0L118,0C144,0,146,32,172,32L318,32A22,22,0,0,1,340,54L340 ${FRONT_H - 22}A22,22,0,0,1,318 ${FRONT_H}L22 ${FRONT_H}A22,22,0,0,1,0 ${FRONT_H - 22}Z`;
const MAX_FILES = 4;

/** The five folders: which designs each holds, in the order they stack (the last sits nearest the glass). */
export const FOLDERS = [
  {
    piece: 'flyer', label: 'Flyers', meta: '4:5 posts and 9:16 stories', guide: '/guides/flyer/', guideName: 'flyer', art: 'flyer', seed: 7,
    picks: ['flyer/ieee-master/event-calendar.webp', 'flyer/ieee-sri-lanka-section/person-halo.webp', 'flyer/ieee-sri-lanka-section/event-light.webp', 'flyer/ieee-sri-lanka-section/event-date.webp'],
  },
  {
    piece: 'poster', label: 'A4 posters', meta: 'Print-ready PDF', guide: '/guides/poster/', guideName: 'poster', art: 'poster', seed: 3,
    picks: ['poster/ieee-master/event-feature.webp', 'poster/ieee-sri-lanka-section/event-light.webp', 'poster/ieee-sri-lanka-section/event-navy.webp'],
  },
  {
    piece: 'certificate', label: 'Certificates', meta: 'A4 landscape PDF', guide: '/guides/certificate/', guideName: 'certificate', art: 'certificate', seed: 11,
    picks: ['certificate/ieee-master/participation-band.webp', 'certificate/ieee-sri-lanka-section/appreciation-classic.webp', 'certificate/ieee-sri-lanka-section/award-navy.webp'],
  },
  {
    piece: 'linkedin', label: 'LinkedIn cards', meta: '1200 × 627 PNG', guide: '/guides/linkedin-card/', guideName: 'LinkedIn card', art: 'linkedin', seed: 5,
    picks: ['linkedin/ieee-master/event-feature.webp', 'linkedin/ieee-sri-lanka-section/announcement-light.webp', 'linkedin/ieee-sri-lanka-section/award-navy-gold.webp'],
  },
  {
    piece: 'slide', label: 'Slide covers', meta: '1920 × 1080 PNG', guide: '/guides/slide-cover/', guideName: 'slide cover', art: 'slide', seed: 9,
    picks: ['slide/ieee-master/talk-glow.webp', 'slide/ieee-sri-lanka-section/talk-light.webp', 'slide/ieee-sri-lanka-section/talk-navy.webp'],
  },
  {
    piece: 'document', label: 'Documents', meta: 'Multi-page A4 & A5 PDFs', guide: '/guides/document/', guideName: 'document', art: 'poster', seed: 13,
    picks: ['document/ieee-master/letter-clean-a4.webp', 'document/ieee-sri-lanka-section/guide-editorial-a4.webp', 'document/ieee-sri-lanka-section/report-navy-a4.webp', 'document/ieee-sri-lanka-section/proposal-navy-a4.webp'],
  },
  {
    piece: 'deck', label: 'Slide decks', meta: '16:9 PPTX & vector PDF', guide: '/guides/slide-deck/', guideName: 'slide deck', art: 'slide', seed: 17,
    picks: ['deck/ieee-master/showcase-clean.webp', 'deck/ieee-master/showcase-dark.webp', 'deck/ieee-sri-lanka-section/showcase-editorial.webp', 'deck/ieee-sri-lanka-section/showcase-navy.webp'],
  },
];

const PROFILE_SHORT = { 'ieee-master': 'IEEE', 'ieee-sri-lanka-section': 'Section' };

/** A small seedable PRNG (mulberry32), so a sheet's slight tilt is the same on every build. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
function hashString(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Where a design sits in the fan: -1 to 1 across the stack, 0 for one. */
const fanSlot = (i, n) => (n <= 1 ? 0 : (i / (n - 1)) * 2 - 1);

const ARROW = '<svg class="gf-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 18L18 6M9 6h9v9"/></svg>';

/**
 * One folder as HTML.
 * @param {typeof FOLDERS[number]} f
 * @param {import('./gallery.mjs').GalleryEntry[]} entries approved gallery entries
 * @param {Record<string, {width: number, height: number}>} sizes thumbnail sizes by thumb path
 * @param {number} n the folder's place in the row, for a unique gradient id
 */
function folderHtml(f, entries, sizes, n) {
  // Only approved designs with a thumbnail: a pick pulled for re-approval simply leaves the folder.
  const files = f.picks
    .map((thumb) => entries.find((e) => e.thumb === thumb))
    .filter((e) => e && sizes[e.thumb])
    .slice(-MAX_FILES);
  const count = files.length;
  const name = `${f.label}, ${count} ${count === 1 ? 'design' : 'designs'}`;
  const sheets = files.map((e, v) => {
    const r = rng(hashString(e.thumb) + v);
    const style = [
      `--gf-slot: ${fanSlot(v, count).toFixed(3)}`,
      `--gf-depth: ${count - 1 - v}`,
      `--gf-jx: ${((r() - 0.5) * 10).toFixed(2)}px`,
      `--gf-jr: ${((r() - 0.5) * 3.2).toFixed(2)}deg`,
      `z-index: ${v + 1}`,
    ].join('; ');
    const size = sizes[e.thumb];
    return `<div role="listitem" class="gf-sheet-slot"><a class="gf-sheet" href="${esc(e.href)}" style="${style}" aria-label="Open the ${esc(e.title.toLowerCase())} ${esc(f.guideName)} in the studio"><img class="gf-sheet-art" src="/gallery/img/${esc(e.thumb)}" alt="" width="${size.width}" height="${size.height}" loading="lazy" decoding="async"><span class="gf-sheet-head" aria-hidden="true"><span class="gf-sheet-name">${esc(e.title)}</span><span class="gf-sheet-meta">${esc(PROFILE_SHORT[e.profile] ?? '')}</span></span></a></div>`;
  }).join('');
  return `<div class="gf-root" data-glass-folder data-art="${f.art}" data-seed="${f.seed}" data-piece="${f.piece}" data-entered>
  <div class="gf-stage">
    <div class="gf-tilt">
      <div class="gf-shadow" aria-hidden="true"></div>
      <div class="gf-back" aria-hidden="true"><div class="gf-back-sheen"></div></div>
      <svg class="gf-rim gf-back-rim" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><path d="${BACK_PATH}"/></svg>
      <div class="gf-front">
        <div class="gf-tint" aria-hidden="true"></div>
        <div class="gf-spec" aria-hidden="true"></div>
        <svg class="gf-rim gf-front-rim" viewBox="0 0 ${W} ${FRONT_H}" aria-hidden="true" focusable="false"><defs><linearGradient id="gf-rim-${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0.12"/></linearGradient></defs><path d="${FRONT_PATH}" stroke="url(#gf-rim-${n})"/></svg>
        <button type="button" class="gf-hit" aria-expanded="false" aria-label="Open ${esc(name)}" data-name="${esc(name)}" hidden></button>
        <p class="gf-label"><span class="gf-title">${esc(f.label)}</span><span class="gf-meta">${esc(f.meta)}</span></p>
      </div>
      <div class="gf-files" role="list" aria-label="${esc(f.label)}: designs to open in the studio">${sheets}</div>
      <a class="gf-key" href="${f.guide}" aria-label="Read the ${esc(f.guideName)} guide">${ARROW}</a>
    </div>
  </div>
</div>`;
}

/**
 * The folders as HTML, in piece order.
 * @param {import('./gallery.mjs').GalleryEntry[]} entries
 * @param {Record<string, {width: number, height: number}>} sizes
 */
export function glassFoldersHtml(entries, sizes) {
  return `<div class="folder-shelf">${FOLDERS.map((f, n) => folderHtml(f, entries, sizes, n)).join('\n')}</div>`;
}
