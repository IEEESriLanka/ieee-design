// The pieces the kit draws, as data: each piece's sizes, the files it downloads as, and
// whether it is a print piece. The engine, the studio, the local renderer, the catalog and the
// review sheets all read this one table, so a new piece is a new entry here plus its folder.
// Plain ES module, no Node or DOM APIs.

/**
 * @typedef {object} PieceSize
 * @property {number} width CSS px the piece is built at
 * @property {number} height
 * @property {string} label as the studio names it
 * @property {[number, number]} [mm] the paper size, for print pieces (width, height)
 */
/**
 * @typedef {object} PieceSpec
 * @property {string} name as the studio names it
 * @property {Record<string, PieceSize>} sizes by size id, default first; a brief names a size
 *   only when its piece has more than one (the flyer)
 * @property {('png'|'pdf')[]} formats the downloads offered, first is the main one
 * @property {number} pngScale pixel ratio of the PNG download (2 for print pieces, spec 7.5)
 * @property {{orientation: 'portrait'|'landscape'}|null} pdf the studio's A4 PDF (a 300 dpi
 *   raster, studio/export.js exportPdfA4) and the local renderer's vector PDF; null for none
 * @property {'screen'|'print'} medium which clear-space rule the logo slot takes
 * @property {{root: string, zoomFloor: number}} fit the page script's root block, and how far
 *   it may zoom the copy down to fit: it steps down 0.03 at a time while the zoom is above
 *   zoomFloor, so it stops at the first step at or below it (0.77 stops at 0.76). A print
 *   piece keeps its type at a readable size.
 */

/** @type {Record<string, PieceSpec>} */
export const PIECES = {
  flyer: {
    name: 'Flyer',
    sizes: {
      post: { width: 1080, height: 1350, label: 'Post' },
      story: { width: 1080, height: 1920, label: 'Story' },
    },
    formats: ['png'],
    pngScale: 1,
    pdf: null,
    medium: 'screen',
    fit: { root: '.flyer', zoomFloor: 0.77 },
  },
  poster: {
    name: 'A4 poster',
    // A4 at 96 CSS px per inch: 210 x 297 mm is 793.7 x 1122.5 px, so 794 x 1123 keeps the A4
    // aspect within the half pixel exportPdfA4 allows.
    sizes: { a4: { width: 794, height: 1123, label: 'A4 portrait', mm: [210, 297] } },
    formats: ['pdf', 'png'],
    pngScale: 2,
    pdf: { orientation: 'portrait' },
    medium: 'print',
    // Stops at 0.88: 17 px body copy zoomed to 0.88 is 15 px, about 11 pt on the page.
    fit: { root: '.piece', zoomFloor: 0.89 },
  },
};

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
  if (!Object.hasOwn(sizes, size)) throw new Error(`a ${piece} has no "${size}" size; use ${Object.keys(sizes).join(' or ')}`);
  return sizes[size];
}
