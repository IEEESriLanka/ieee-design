// The pieces the kit draws, as data: each piece's sizes, the files it downloads as, and
// whether it is a print piece. The engine, the studio, the local renderer, the catalog and the
// review sheets all read this one table. Plain ES module, no Node or DOM APIs.
//
// To add a piece, every step:
//   1. An entry here: name, noun, sizes (with mm for a print piece), formats, pngScale, pdf,
//      medium, fit, and check when its safe area is not inspectPage's default.
//   2. Its folder engine/pieces/<piece>/: one module per template exporting
//      builders[profileId][treatmentId], and <piece>.css split by @profile markers; run
//      node scripts/build-styles.mjs to write its styles.js.
//   3. In engine/pieces/index.js: import its template modules into BUILDERS and its styles.js
//      into STYLES.
//   4. Its templates' required fields in engine/rules.js REQUIRED, and any piece rule there.
//   5. Its templates' required and optional fields in engine/brief.schema.json x-templates (and
//      any new property or image slot, in validateBriefShape and placeholderSlots too).
//   6. Its treatments in both profiles' treatments.js (2 or 3 per template, a light and a dark
//      where the piece allows), and any new text pair in the profile's textPairs.
//   7. Samples samples/<profile>/<piece>-<template>.json, from samples/assets/.
//   8. Tests: tests/<piece>.test.mjs and tests/browser/<piece>.spec.js (every sample builds and
//      fits every treatment; print pieces have no blurred effects), then npm run sheet -- <piece>.
//   9. The studio's per-piece lists: studio/images.js PHOTO_BOX and studio/ui/brief-form.js
//      PIECE_FIELDS (labels and hints). The photo and QR slots and the pieces with no partner
//      logos come from x-templates (studio/template-facts.js, step 5), so need no edit.

/**
 * @typedef {object} PieceSize
 * @property {number} width CSS px the piece is built at
 * @property {number} height
 * @property {string} label as the studio names it
 * @property {[number, number]} [mm] the paper size, for print pieces (width, height)
 */
/**
 * @typedef {object} PieceSpec
 * @property {string} name as the studio names it on its own, such as in a menu
 * @property {string} noun as it reads in a sentence ("Event A4 poster", "makes flyers")
 * @property {Record<string, PieceSize>} sizes by size id, default first; a brief names a size
 *   only when its piece has more than one (the flyer)
 * @property {('png'|'pdf')[]} formats the downloads offered, first is the main one
 * @property {number} pngScale pixel ratio of the PNG download (2 for print pieces, spec 7.5)
 * @property {{orientation: 'portrait'|'landscape'}|null} pdf the studio's A4 PDF (a 300 dpi
 *   raster, studio/export.js exportPdfA4) and the local renderer's vector PDF; null for none
 * @property {'screen'|'print'} medium which clear-space rule the logo slot takes
 * @property {{root: string, zoomFloor: number, safeBottom: number}} fit the page script's root
 *   block; how far it may zoom the copy down to fit: it steps down 0.03 at a time while the zoom
 *   is above zoomFloor, so it stops at the first step at or below it (0.77 stops at 0.76), and
 *   a print piece keeps its type at a readable size; and how far above the bottom band the copy
 *   must end (inspectPage checks SAFE_BOTTOM - 8, so a larger value here leaves a margin).
 * @property {{size: string[], accent: boolean}} [nudges] what the studio editor may adjust: the
 *   brief paths whose fit box may go one size step up or down (brief.nudges.size), and whether an
 *   approved accent colour may replace the treatment's own (brief.nudges.accent)
 * @property {{safeBottom?: number, safeEdge?: number}} [check] the options inspectPage
 *   (engine/checks.js) takes for this piece, which buildPiece hands back with the document;
 *   none for the flyer, the poster and the certificate (inspectPage's defaults)
 */

/** @type {Record<string, PieceSpec>} */
export const PIECES = {
  flyer: {
    name: 'Flyer',
    noun: 'flyer',
    sizes: {
      post: { width: 1080, height: 1350, label: 'Post' },
      story: { width: 1080, height: 1920, label: 'Story' },
    },
    formats: ['png'],
    pngScale: 1,
    pdf: null,
    medium: 'screen',
    fit: { root: '.flyer', zoomFloor: 0.77, safeBottom: 56 },
    nudges: { size: ['title', 'awards[0].award', 'awards[0].recipient', 'topic', 'name'], accent: true },
  },
  poster: {
    name: 'A4 poster',
    noun: 'A4 poster',
    // A4 at 96 CSS px per inch: 210 x 297 mm is 793.7 x 1122.5 px, so 794 x 1123 keeps the A4
    // aspect within the half pixel exportPdfA4 allows.
    sizes: { a4: { width: 794, height: 1123, label: 'A4 portrait', mm: [210, 297] } },
    formats: ['pdf', 'png'],
    pngScale: 2,
    pdf: { orientation: 'portrait' },
    medium: 'print',
    // Stops at 0.88: 17 px body copy zoomed to 0.88 is 15 px, about 11 pt on the page. Copy ends
    // 60 px above the band, 12 px clear of the 48 px inspectPage checks, so a page that fits
    // keeps that margin against font hinting and small edits.
    fit: { root: '.piece', zoomFloor: 0.89, safeBottom: 60 },
    nudges: { size: ['title'], accent: false },
  },
  certificate: {
    name: 'Certificate',
    noun: 'certificate',
    // A4 landscape at 96 CSS px per inch: 297 x 210 mm is 1122.5 x 793.7 px, so 1123 x 794
    // keeps the A4 aspect within the half pixel exportPdfA4 allows.
    sizes: { a4: { width: 1123, height: 794, label: 'A4 landscape', mm: [297, 210] } },
    formats: ['pdf', 'png'],
    pngScale: 2,
    pdf: { orientation: 'landscape' },
    medium: 'print',
    // As the poster: the copy zooms no lower than 0.88 (17 px is still 11 pt) and ends 60 px
    // above the signature band, 12 px clear of what inspectPage checks.
    fit: { root: '.piece', zoomFloor: 0.89, safeBottom: 60 },
    nudges: { size: ['recipient', 'award'], accent: false },
  },
  linkedin: {
    name: 'LinkedIn card',
    noun: 'LinkedIn card',
    // LinkedIn's link and image card, 1.91 to 1. Read in a feed about 550 px wide, so every size
    // in it holds up at half size.
    sizes: { card: { width: 1200, height: 627, label: 'Feed card' } },
    formats: ['png'],
    pngScale: 1,
    pdf: null,
    medium: 'screen',
    // Copy is never zoomed (zoomFloor 1), so the smallest label stays 22 px in the PNG: copy
    // that does not fit first loses the lines a card marks data-cut, then is reported. It ends
    // 68 px above the bottom edge (or the footer strip), 8 px clear of the 60 px safe area.
    fit: { root: '.piece', zoomFloor: 1, safeBottom: 68 },
    // The 60 px safe area on every side: inspectPage's floor sits safeBottom - 8 above the
    // bottom, and safeEdge holds every word and logo 60 px from the left, right and top too.
    check: { safeBottom: 68, safeEdge: 60 },
    nudges: { size: ['title', 'award', 'recipient', 'topic', 'name'], accent: true },
  },
  slide: {
    name: 'Slide cover',
    noun: 'slide cover',
    // The title slide of a 16:9 deck, read from the back of a room on a projector: titles about
    // 96 px and up, the speaker line about 36 px and up.
    sizes: { slide: { width: 1920, height: 1080, label: '16:9 slide' } },
    formats: ['png'],
    pngScale: 1,
    pdf: null,
    medium: 'screen',
    // Copy zooms no lower than 0.94 (a 38 px speaker line is still 36 px, a 104 px title 98 px)
    // and ends 88 px above the bottom edge (or the feature band's foot), 8 px clear of the 80 px
    // safe area.
    fit: { root: '.piece', zoomFloor: 0.95, safeBottom: 88 },
    // The 80 px safe area on every side, as a projector may crop the edge of the picture: the
    // floor inspectPage checks sits safeBottom - 8 above the bottom, and safeEdge holds every
    // word and logo 80 px from the left, right and top too.
    check: { safeBottom: 88, safeEdge: 80 },
    nudges: { size: ['title'], accent: false },
  },
};

/** What the studio editor may adjust on a piece (none when its entry declares nothing). */
export function nudgeSpec(piece) {
  const n = PIECES[piece]?.nudges;
  return { size: [...(n?.size ?? [])], accent: Boolean(n?.accent) };
}

/** Pieces with a registry entry, in table order. */
export const PIECE_IDS = Object.keys(PIECES);

/**
 * @param {string} piece
 * @returns {PieceSpec}
 */
export function pieceSpec(piece) {
  const spec = Object.hasOwn(PIECES, piece) ? PIECES[piece] : undefined;
  if (!spec) throw new Error(`no ${piece} pieces yet; the kit draws ${PIECE_IDS.join(', ')}`);
  return spec;
}

/** The piece's size ids, default first. */
export const sizeIds = (piece) => Object.keys(pieceSpec(piece).sizes);

/**
 * The size a brief is drawn at: its own size when its piece has that size, else the piece's
 * default. Only the flyer's brief names a size (brief.schema.json).
 * @param {{piece: string, size?: string}} brief
 */
export function briefSize(brief) {
  const ids = sizeIds(brief.piece);
  return ids.includes(brief.size) ? brief.size : ids[0];
}

/**
 * The piece's size, or a clear error naming the sizes it has.
 * @param {string} piece
 * @param {string} size
 * @returns {PieceSize}
 */
export function pieceSize(piece, size) {
  const sizes = pieceSpec(piece).sizes;
  if (!Object.hasOwn(sizes, size)) throw new Error(`${aPiece(piece)} has no "${size}" size; use ${Object.keys(sizes).join(' or ')}`);
  return sizes[size];
}

/** The piece's noun with its article, for a sentence: "a LinkedIn card", "an A4 poster". */
export function aPiece(piece) {
  const noun = pieceSpec(piece).noun;
  return `${/^(?:[aeiou]|a4\b)/i.test(noun) ? 'an' : 'a'} ${noun}`;
}
