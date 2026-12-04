// options.png: every treatment PNG of a run side by side with a gap, one row per size, each
// lettered A, B, C with its title underneath. Composed from the finished PNG files with
// pngjs (an image compositor, not HTML), so the sheet needs no browser and no fonts: the
// labels use a small built-in 5 x 7 bitmap face.
import { PNG } from 'pngjs';

const THUMB_WIDTH = 540;
const GAP = 40;
const MARGIN = 40;
const CELL = 4; // pixels per font dot
const GROUND = [238, 241, 245];
const INK = [0, 29, 51];

/**
 * Glyph rows of the 5 x 7 face, top to bottom; "#" is ink. Only what labels need. Drawn with
 * "." and "#" on purpose: rows of 0 and 1 trip the secret guard's phone number pattern.
 */
const GLYPHS = {
  A: '.###. #...# #...# ##### #...# #...# #...#',
  B: '####. #...# #...# ####. #...# #...# ####.',
  C: '.###. #...# #.... #.... #.... #...# .###.',
  D: '####. #...# #...# #...# #...# #...# ####.',
  E: '##### #.... #.... ####. #.... #.... #####',
  F: '##### #.... #.... ####. #.... #.... #....',
  G: '.###. #...# #.... #.### #...# #...# .####',
  H: '#...# #...# #...# ##### #...# #...# #...#',
  I: '.###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.',
  J: '..### ...#. ...#. ...#. ...#. #..#. .##..',
  K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
  L: '#.... #.... #.... #.... #.... #.... #####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
  N: '#...# ##..# #.#.# #..## #...# #...# #...#',
  O: '.###. #...# #...# #...# #...# #...# .###.',
  P: '####. #...# #...# ####. #.... #.... #....',
  Q: '.###. #...# #...# #...# #.#.# #..#. .##.#',
  R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.',
  T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# #...# #...# .###.',
  V: '#...# #...# #...# #...# #...# .#.#. ..#..',
  W: '#...# #...# #...# #.#.# #.#.# ##.## #...#',
  X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
  Z: '##### ....# ...#. ..#.. .#... #.... #####',
  0: '.###. #...# #..## #.#.# ##..# #...# .###.',
  1: '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
  2: '.###. #...# ....# ...#. ..#.. .#... #####',
  3: '####. ....# ....# .###. ....# ....# ####.',
  4: '...#. ..##. .#.#. #..#. ##### ...#. ...#.',
  5: '##### #.... ####. ....# ....# #...# .###.',
  6: '..##. .#... #.... ####. #...# #...# .###.',
  7: '##### ....# ...#. ..#.. .#... .#... .#...',
  8: '.###. #...# #...# .###. #...# #...# .###.',
  9: '.###. #...# #...# .#### ....# ...#. .##..',
  '-': '..... ..... ..... ##### ..... ..... .....',
};
const GLYPH_WIDTH = 6 * CELL; // five dots and one blank column
const LABEL_HEIGHT = 7 * CELL;

function fill(png, x, y, w, h, [r, g, b]) {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) {
      const o = (j * png.width + i) * 4;
      png.data[o] = r;
      png.data[o + 1] = g;
      png.data[o + 2] = b;
      png.data[o + 3] = 255;
    }
  }
}

/** Longest label that fits under one thumbnail: the whole cell, less "A  " when lettered. */
const MAX_LABEL = Math.floor(THUMB_WIDTH / GLYPH_WIDTH);
const LETTER = 3;

/** The title in supported characters only, cut to the cell; the id when the title has none. */
function labelFor(title, id, max) {
  const clean = (s) => [...String(s ?? '').toUpperCase()].filter((ch) => GLYPHS[ch] || ch === ' ').join('').trim();
  return (clean(title) || clean(id) || '-').slice(0, max);
}

/** Draws text (upper-cased; characters the face lacks become spaces) with its top left at x, y. */
function drawText(png, text, x, y) {
  [...text.toUpperCase()].forEach((ch, n) => {
    const rows = GLYPHS[ch]?.split(' ');
    if (!rows) return;
    rows.forEach((row, j) => {
      [...row].forEach((dot, i) => {
        if (dot === '#') fill(png, x + n * GLYPH_WIDTH + i * CELL, y + j * CELL, CELL, CELL, INK);
      });
    });
  });
}

/** Area-average downscale of a decoded PNG to a width, on white where it is transparent. */
function scaleTo(src, width) {
  const height = Math.round((src.height * width) / src.width);
  const out = new PNG({ width, height });
  const kx = src.width / width;
  const ky = src.height / height;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor(x * kx);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * kx));
      const y0 = Math.floor(y * ky);
      const y1 = Math.max(y0 + 1, Math.floor((y + 1) * ky));
      const sum = [0, 0, 0];
      let n = 0;
      for (let j = y0; j < y1; j++) {
        for (let i = x0; i < x1; i++) {
          const o = (j * src.width + i) * 4;
          const a = src.data[o + 3] / 255;
          for (let c = 0; c < 3; c++) sum[c] += src.data[o + c] * a + 255 * (1 - a);
          n++;
        }
      }
      const o = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) out.data[o + c] = Math.round(sum[c] / n);
      out.data[o + 3] = 255;
    }
  }
  return out;
}

/**
 * @param {{png: Buffer, title: string, id: string}[][]} rows one row per size; each item a finished PNG,
 *   the title written under it, and the id used when the title has no drawable characters. Letters restart at A in every row.
 * @param {{letters?: boolean}} [opts] letters: false leaves out the A, B, C before each title,
 *   so the title has the whole cell
 * @returns {Buffer} the sheet as PNG bytes
 */
export function contactSheet(rows, { letters = true } = {}) {
  const laid = rows.map((row) => row.map(({ png, title, id }) => ({ thumb: scaleTo(PNG.sync.read(png), THUMB_WIDTH), title, id })));
  const rowHeights = laid.map((row) => Math.max(...row.map((c) => c.thumb.height)) + GAP / 2 + LABEL_HEIGHT);
  const width = MARGIN * 2 + Math.max(...laid.map((row) => row.length * THUMB_WIDTH + (row.length - 1) * GAP));
  const height = MARGIN * 2 + rowHeights.reduce((a, b) => a + b, 0) + GAP * (laid.length - 1);
  const sheet = new PNG({ width, height });
  fill(sheet, 0, 0, width, height, GROUND);

  let y = MARGIN;
  laid.forEach((row, r) => {
    row.forEach(({ thumb, title, id }, i) => {
      const x = MARGIN + i * (THUMB_WIDTH + GAP);
      PNG.bitblt(thumb, sheet, 0, 0, thumb.width, thumb.height, x, y);
      const label = letters ? `${String.fromCharCode(65 + i)}  ${labelFor(title, id, MAX_LABEL - LETTER)}` : labelFor(title, id, MAX_LABEL);
      drawText(sheet, label, x, y + thumb.height + GAP / 2);
    });
    y += rowHeights[r] + GAP;
  });
  return PNG.sync.write(sheet);
}
