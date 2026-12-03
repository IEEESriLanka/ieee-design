// Generates the fake logo fixtures used by tests: node scripts/make-fixtures.mjs
// All artwork is invented ("SAMPLE UNIT" in block letters); nothing here is a real mark.
import { PNG } from 'pngjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const outDir = fileURLToPath(new URL('../tests/fixtures/', import.meta.url));
mkdirSync(outDir, { recursive: true });

const DARK = [11, 40, 74];
const WHITE = [255, 255, 255];

// 5x7 block letters, just the ones needed.
const FONT = {
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  N: ['10001', '11001', '10101', '10101', '10011', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
};

function canvas(width, height, bg) {
  const png = new PNG({ width, height });
  for (let i = 0; i < width * height; i++) {
    png.data.set(bg ? [...bg, 255] : [0, 0, 0, 0], i * 4);
  }
  return png;
}

function rect(png, x0, y0, w, h, rgb) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) png.data.set([...rgb, 255], (y * png.width + x) * 4);
  }
}

function disc(png, cx, cy, r, rgb) {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) png.data.set([...rgb, 255], (y * png.width + x) * 4);
    }
  }
}

function text(png, str, x0, y0, scale, rgb) {
  let x = x0;
  for (const ch of str) {
    const glyph = FONT[ch];
    glyph.forEach((row, gy) => {
      [...row].forEach((bit, gx) => {
        if (bit === '1') rect(png, x + gx * scale, y0 + gy * scale, scale, scale, rgb);
      });
    });
    x += (glyph[0].length + 1) * scale;
  }
}

function save(name, png) {
  writeFileSync(outDir + name, PNG.sync.write(png));
}

// A simple mark: disc plus bar, on a 400x200 canvas, with a padded transparent border.
function mark(png, rgb) {
  disc(png, 100, 100, 60, rgb);
  rect(png, 190, 70, 150, 20, rgb);
  rect(png, 190, 110, 110, 20, rgb);
}

const whiteBox = canvas(400, 200, WHITE);
mark(whiteBox, DARK);
save('logo-white-box.png', whiteBox);

const reversed = canvas(400, 200);
mark(reversed, WHITE);
save('logo-reversed.png', reversed);

const dark = canvas(400, 200);
mark(dark, DARK);
save('logo-dark.png', dark);

// "SAMPLE UNIT": 11 glyphs, scale 8, 24 px padding all round, transparent background.
const label = 'SAMPLE UNIT';
const scale = 8;
const widthOf = (s) => [...s].reduce((sum, ch) => sum + (FONT[ch][0].length + 1) * scale, 0) - scale;
const w = widthOf(label) + 48;
const h = 7 * scale + 48;
for (const [name, rgb] of [['sample-unit-logo.png', DARK], ['sample-unit-logo-reversed.png', WHITE]]) {
  const png = canvas(w, h);
  text(png, label, 24, 24, scale, rgb);
  save(name, png);
}
