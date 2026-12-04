// Generates the fake logo fixtures used by tests, and the sample images the sample briefs
// use (samples/assets/): node scripts/make-fixtures.mjs
// All artwork is invented ("SAMPLE UNIT" in block letters, a plain silhouette, abstract
// scenes); nothing here is a real mark, a real person or a real photo.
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
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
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

function save(name, png, dir = outDir) {
  writeFileSync(dir + name, PNG.sync.write(png));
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

// White box inside a 6 px transparent margin; the second has rounded corners (radius 16).
function boxedInMargin(radius) {
  const png = canvas(412, 212);
  for (let y = 6; y < 206; y++) {
    for (let x = 6; x < 406; x++) {
      const dx = Math.max(6 + radius - x, x - (405 - radius), 0);
      const dy = Math.max(6 + radius - y, y - (205 - radius), 0);
      if (dx * dx + dy * dy <= radius * radius) png.data.set([...WHITE, 255], (y * png.width + x) * 4);
    }
  }
  mark(png, DARK);
  return png;
}
save('logo-white-box-margin.png', boxedInMargin(0));
save('logo-white-box-rounded.png', boxedInMargin(16));

const reversed = canvas(400, 200);
mark(reversed, WHITE);
save('logo-reversed.png', reversed);

const dark = canvas(400, 200);
mark(dark, DARK);
save('logo-dark.png', dark);

// A square badge, for the print minimum warning: a wide, short slot draws it small.
const square = canvas(240, 240);
disc(square, 120, 120, 100, DARK);
disc(square, 120, 120, 60, WHITE);
save('logo-square.png', square);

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

// ------------------------------------------------------------------ sample assets
// For the sample briefs in samples/<profile>/ (image paths there resolve to these files).

const samplesDir = fileURLToPath(new URL('../samples/assets/', import.meta.url));
mkdirSync(samplesDir, { recursive: true });
const sample = (name, png) => save(name, png, samplesDir);

// The SAMPLE UNIT logos the master samples use, the same files as the test fixtures.
for (const [name, rgb] of [['sample-unit-logo.png', DARK], ['sample-unit-logo-reversed.png', WHITE]]) {
  const png = canvas(w, h);
  text(png, label, 24, 24, scale, rgb);
  sample(name, png);
}

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

/** Paint with 4x4 supersampling: inside(x, y) gives a colour or null for each sample point. */
function paint(png, inside) {
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      let n = 0;
      const sum = [0, 0, 0];
      for (let sy = 0; sy < 4; sy++) {
        for (let sx = 0; sx < 4; sx++) {
          const c = inside(x + (sx + 0.5) / 4, y + (sy + 0.5) / 4);
          if (c) { n++; sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; }
        }
      }
      if (!n) continue;
      const i = (y * png.width + x) * 4;
      const a = n / 16;
      const src = sum.map((v) => v / n);
      const da = png.data[i + 3] / 255;
      const outA = a + da * (1 - a);
      for (let k = 0; k < 3; k++) png.data[i + k] = Math.round((src[k] * a + png.data[i + k] * da * (1 - a)) / (outA || 1));
      png.data[i + 3] = Math.round(outA * 255);
    }
  }
}

/** Rows of a vertical gradient through the given stops ([t, hex]). */
function sky(png, stops) {
  for (let y = 0; y < png.height; y++) {
    const t = y / (png.height - 1);
    let k = 0;
    while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, c0] = stops[k];
    const [t1, c1] = stops[k + 1];
    const c = mix(hex(c0), hex(c1), Math.min(1, Math.max(0, (t - t0) / (t1 - t0))));
    for (let x = 0; x < png.width; x++) png.data.set([...c, 255], (y * png.width + x) * 4);
  }
}

// A plain head-and-shoulders silhouette in a box of width bw, bottom at by: no face, no person.
function silhouette(cx, by, bw) {
  const k = bw / 800;
  const head = [cx, by - 670 * k, 150 * k];
  const neck = [cx - 62 * k, cx + 62 * k, by - 560 * k, by - 380 * k];
  const shoulder = [cx, by - 250 * k, 330 * k, 175 * k];
  const skin = hex('#9AA6B4');
  const shirt = hex('#3E5168');
  const collar = hex('#E8ECF0');
  return (x, y) => {
    if (y > by) return null;
    const [ex, ey, rx, ry] = shoulder;
    const inShoulder = (y >= ey && Math.abs(x - ex) <= rx) || ((x - ex) ** 2 / rx ** 2 + (y - ey) ** 2 / ry ** 2 <= 1);
    if (inShoulder) {
      // a white collar: a small V at the neck
      const v = y - (ey - ry) ;
      if (Math.abs(x - cx) < 70 * k - v * 0.35 && v >= 0 && v < 200 * k) return collar;
      return shirt;
    }
    if (x >= neck[0] && x <= neck[1] && y >= neck[2] && y <= neck[3]) return skin;
    if ((x - head[0]) ** 2 + (y - head[1]) ** 2 <= head[2] ** 2) return skin;
    return null;
  };
}

// The person cut-out: transparent background, the bottom 3 rows left clear so the border
// stays see-through (edge alpha well under the cut-out rule's 0.1).
{
  const png = canvas(800, 1000);
  paint(png, silhouette(400, 996, 800));
  sample('person-cutout.png', png);
}
// An ordinary photo for master person pieces: the silhouette in front of a plain wall.
{
  const png = canvas(900, 1100);
  sky(png, [[0, '#E4DED6'], [1, '#C4BCB2']]);
  paint(png, (x, y) => (x > 560 && x < 820 && y > 120 && y < 520 ? hex('#EFEAE3') : null));
  paint(png, silhouette(450, 1100, 820));
  sample('person-photo.png', png);
}
// A headshot already on the ExCom gradient, for the Section's photoOnGradient case.
{
  const png = canvas(900, 900);
  sky(png, [[0, '#0F6092'], [0.42, '#0A4A75'], [0.8, '#011F32'], [1, '#011F32']]);
  paint(png, silhouette(450, 900, 760));
  sample('person-on-gradient.png', png);
}

// Six abstract scenes standing in for event photos: shapes and colour only, no people.
const hills = (base, amp, period, phase, colour) => (x, y) => (y > base + amp * Math.sin(x / period + phase) ? hex(colour) : null);
const disc2 = (cx, cy, r, colour) => (x, y) => ((x - cx) ** 2 + (y - cy) ** 2 <= r * r ? hex(colour) : null);
const scenes = [
  ['photo-1.png', 1200, 800, (p) => {
    sky(p, [[0, '#7A5C8E'], [0.55, '#F2B38A'], [1, '#F7D7A8']]);
    paint(p, disc2(820, 420, 110, '#FFE7BC'));
    paint(p, hills(470, 40, 140, 0.4, '#4B5670'));
    paint(p, hills(560, 30, 95, 2.1, '#333C52'));
  }],
  ['photo-2.png', 900, 1200, (p) => {
    sky(p, [[0, '#9CC3CC'], [0.6, '#D7E8EA'], [1, '#D7E8EA']]);
    for (const [cx, w, top, c] of [[160, 260, 380, '#2F5D50'], [430, 320, 260, '#24483E'], [720, 280, 420, '#2F5D50']]) {
      paint(p, (x, y) => (y > top && Math.abs(x - cx) < ((y - top) / 900) * w ? hex(c) : null));
    }
    paint(p, (x, y) => (y > 1000 ? hex('#6B7F5E') : null));
  }],
  ['photo-3.png', 1000, 1000, (p) => {
    sky(p, [[0, '#E9DCC7'], [1, '#D9C6A8']]);
    for (const [r, c] of [[460, '#1F7A80'], [360, '#E9DCC7'], [260, '#C9653F'], [160, '#E9DCC7'], [80, '#1F7A80']]) paint(p, disc2(500, 520, r, c));
  }],
  ['photo-4.png', 1200, 800, (p) => {
    sky(p, [[0, '#A9CDE4'], [0.55, '#E3EEF4'], [0.56, '#3D7EA6'], [1, '#285A7D']]);
    paint(p, disc2(300, 250, 70, '#FFF4D6'));
    paint(p, (x, y) => (y > 360 && y < 440 && x > 640 + (440 - y) * 0.2 && x < 860 - (440 - y) * 0.2 ? hex('#F4F1EA') : null));
    paint(p, (x, y) => (y > 200 && y < 360 && x > 740 && x < 750 + (y - 200) * 0.6 ? hex('#F4F1EA') : null));
  }],
  ['photo-5.png', 1200, 900, (p) => {
    sky(p, [[0, '#E9D8C4'], [1, '#F3E9DC']]);
    for (const [x0, w0, top, c] of [[40, 220, 300, '#6D7480'], [280, 180, 180, '#535A66'], [480, 260, 360, '#7F8794'], [760, 160, 220, '#4A505B'], [940, 220, 330, '#6D7480']]) {
      paint(p, (x, y) => (x > x0 && x < x0 + w0 && y > top ? hex(c) : null));
      paint(p, (x, y) => (x > x0 + 20 && x < x0 + w0 - 20 && y > top + 30 && (Math.floor((x - x0) / 30) % 2 === 0) && (Math.floor((y - top) / 50) % 2 === 1) ? hex('#F2D98A') : null));
    }
  }],
  ['photo-6.png', 800, 1000, (p) => {
    sky(p, [[0, '#F1E6D6'], [1, '#F1E6D6']]);
    paint(p, (x, y) => (Math.floor((x + y) / 90) % 3 === 0 ? hex('#C55A3C') : null));
    paint(p, (x, y) => (Math.floor((x + y) / 90) % 3 === 1 && y > 500 ? hex('#2E4A5A') : null));
  }],
];
for (const [name, width, height, draw] of scenes) {
  const png = canvas(width, height, WHITE);
  draw(png);
  sample(name, png);
}

// Partner logo placeholders: invented marks and the words PARTNER A, B and C.
const INK = [51, 63, 77];
{
  const word = 'PARTNER A';
  const png = canvas(widthOf(word) + 48, 7 * scale + 48);
  text(png, word, 24, 24, scale, INK);
  sample('partner-a.png', png);
}
{
  const s6 = 6;
  const word = 'PARTNER B';
  const ww = [...word].reduce((sum, ch) => sum + (FONT[ch][0].length + 1) * s6, 0) - s6;
  const png = canvas(ww + 40, 220);
  disc(png, Math.round((ww + 40) / 2), 70, 50, INK);
  text(png, word, 20, 150, s6, INK);
  sample('partner-b.png', png);
}
{
  const word = 'PARTNER C';
  const png = canvas(widthOf(word) + 48 + 100, 7 * scale + 48);
  rect(png, 24, 24, 56, 56, INK);
  text(png, word, 124, 24, scale, INK);
  sample('partner-c.png', png);
}

// Three made-up signatures for the certificate samples: looping pen strokes in dark ink on a
// transparent background, as a good scan would be. They spell nothing and belong to no one.
/** Draws a pen line through points ([x, y]) of the given width, antialiased, into an alpha map. */
function pen(alpha, w, h, points, width) {
  const r = width / 2;
  for (let k = 0; k < points.length; k++) {
    const [px, py] = points[k];
    for (let y = Math.max(0, Math.floor(py - r - 1)); y <= Math.min(h - 1, Math.ceil(py + r + 1)); y++) {
      for (let x = Math.max(0, Math.floor(px - r - 1)); x <= Math.min(w - 1, Math.ceil(px + r + 1)); x++) {
        let n = 0;
        for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) if ((x + (sx + 0.5) / 4 - px) ** 2 + (y + (sy + 0.5) / 4 - py) ** 2 <= r * r) n++;
        alpha[y * w + x] = Math.max(alpha[y * w + x], n / 16);
      }
    }
  }
}
const along = (steps, f) => Array.from({ length: steps + 1 }, (_, i) => f(i / steps));
/** Leans a stroke forward like handwriting: x moves right by k for every px above the baseline. */
const slant = (points, k, base) => points.map(([x, y]) => [x + k * (base - y), y]);
const TAU = 2 * Math.PI;
const SIGNATURES = [
  // a tall opening loop, a run of loops that shrink and wander, and an underline
  ['signature-1.png', [
    slant(along(2400, (t) => [46 + 330 * t + 15 * Math.cos(TAU * 5.3 * t), 96 - 14 * t + (32 * (1 - 0.55 * t) + 12 * Math.sin(TAU * 1.3 * t)) * Math.sin(TAU * 5.3 * t) + 7 * Math.sin(TAU * 1.1 * t + 1)]), 0.42, 100),
    along(500, (t) => [64 + 360 * t, 140 - 14 * t - 9 * Math.sin(Math.PI * t)]),
  ]],
  // a tall first stroke, a run of uneven waves and a flick up
  ['signature-2.png', [
    slant(along(600, (t) => [58 + 26 * t + 14 * Math.sin(Math.PI * t), 132 - 110 * Math.sin(Math.PI * t)]), 0.3, 130),
    slant(along(2000, (t) => [96 + 290 * t + 8 * Math.cos(TAU * 7.4 * t), 108 - 8 * Math.sin(Math.PI * t) + (12 + 9 * Math.sin(TAU * 2.1 * t)) * Math.sin(TAU * 7.4 * t)]), 0.35, 108),
    along(400, (t) => [392 + 62 * t, 112 - 74 * t * t]),
  ]],
  // two wide leaning loops that fall away, and a long rising tail
  ['signature-3.png', [
    slant(along(1800, (t) => [52 + 236 * t + 34 * Math.cos(TAU * 2.6 * t), 86 + 10 * t + 44 * (1 - 0.35 * t) * Math.sin(TAU * 2.6 * t)]), 0.38, 96),
    along(800, (t) => [272 + 180 * t, 102 + 16 * Math.sin(TAU * 1.6 * t) - 34 * t * t]),
  ]],
];
for (const [name, strokes] of SIGNATURES) {
  const [w, h] = [480, 160];
  const alpha = new Float32Array(w * h);
  for (const points of strokes) pen(alpha, w, h, points, 6);
  const png = canvas(w, h);
  const ink = hex('#1B2A4A');
  for (let i = 0; i < w * h; i++) if (alpha[i] > 0) png.data.set([...ink, Math.round(alpha[i] * 255)], i * 4);
  sample(name, png);
}

// A QR-like tile for the samples: finder squares and a fixed pseudo-random pattern. It
// is not a real code and does not scan.
{
  const modules = 25;
  const px = 8;
  const quiet = 3;
  const size = (modules + quiet * 2) * px;
  const png = canvas(size, size, WHITE);
  let seed = 7;
  // The classic C library LCG, constants in hex.
  const rand = () => ((seed = (seed * 0x41C64E6D + 0x3039) % 0x80000000) / 0x80000000);
  const finder = (mx, my) => mx < 7 && my < 7;
  for (let my = 0; my < modules; my++) {
    for (let mx = 0; mx < modules; mx++) {
      const corners = [[mx, my], [modules - 1 - mx, my], [mx, modules - 1 - my]];
      const inFinder = corners.slice(0, 3).some(([a, b]) => finder(a, b));
      let on;
      if (inFinder) {
        const [a, b] = corners.find(([a, b]) => finder(a, b));
        const ring = Math.max(Math.abs(a - 3), Math.abs(b - 3));
        on = ring !== 2;
      } else on = rand() > 0.5;
      if (on) rect(png, (mx + quiet) * px, (my + quiet) * px, px, px, [0, 0, 0]);
    }
  }
  sample('sample-qr.png', png);
}

// Fictional high-DPI UI screen fixtures for Quick Guide documents (1280x800 laptop, 600x1040 phone)
// so sample framed screenshots print comfortably above 150 dpi with zero real personal data.
{
  const png = canvas(1280, 800, hex('#F2F5F9'));
  const navy = hex('#05223E');
  const blue = hex('#00629B');
  const wash = hex('#E3F0F7');
  const hair = hex('#D3DEEA');
  const gold = hex('#D4A84B');
  const ink = hex('#1B3046');
  const muted = hex('#8BA0B5');
  // Top bar
  rect(png, 0, 0, 1280, 74, navy);
  rect(png, 0, 74, 1280, 6, gold);
  rect(png, 36, 22, 170, 28, WHITE);
  rect(png, 1080, 20, 164, 34, blue);
  // Left navigation rail
  rect(png, 0, 80, 240, 720, WHITE);
  rect(png, 240, 80, 2, 720, hair);
  rect(png, 20, 114, 200, 44, wash);
  rect(png, 36, 130, 116, 12, blue);
  for (let i = 1; i < 5; i++) {
    rect(png, 36, 130 + i * 60, 132 - i * 8, 12, muted);
  }
  // Main KPI cards
  for (let i = 0; i < 3; i++) {
    const x = 280 + i * 324;
    rect(png, x, 116, 298, 138, WHITE);
    rect(png, x, 116, 298, 6, i === 0 ? blue : hair);
    rect(png, x + 24, 146, 112, 12, muted);
    rect(png, x + 24, 178, 148, 34, ink);
    rect(png, x + 24, 224, 90, 10, blue);
  }
  // Main content table card
  rect(png, 280, 284, 946, 470, WHITE);
  rect(png, 280, 284, 946, 56, navy);
  rect(png, 308, 306, 200, 14, WHITE);
  rect(png, 1050, 298, 146, 28, blue);
  for (let r = 0; r < 6; r++) {
    const y = 360 + r * 62;
    if (r % 2 === 1) rect(png, 282, y - 10, 942, 54, hex('#F7FAFC'));
    rect(png, 308, y + 8, 180, 14, ink);
    rect(png, 540, y + 8, 220, 14, muted);
    rect(png, 820, y + 8, 120, 14, muted);
    rect(png, 1054, y + 4, 118, 24, r % 2 === 0 ? wash : hex('#EEF6F1'));
  }
  sample('sample-screen-laptop.png', png);
}
{
  const png = canvas(600, 1040, hex('#F2F5F9'));
  const navy = hex('#05223E');
  const blue = hex('#00629B');
  const wash = hex('#E3F0F7');
  const hair = hex('#D3DEEA');
  const gold = hex('#D4A84B');
  const ink = hex('#1B3046');
  const muted = hex('#8BA0B5');
  rect(png, 0, 0, 600, 140, navy);
  rect(png, 0, 140, 600, 8, gold);
  rect(png, 36, 42, 200, 24, WHITE);
  rect(png, 36, 82, 320, 16, hex('#C9D8E8'));
  // Featured summary card
  rect(png, 32, 180, 536, 170, blue);
  rect(png, 62, 212, 180, 16, wash);
  rect(png, 62, 248, 290, 36, WHITE);
  rect(png, 62, 302, 210, 14, wash);
  // Step cards
  for (let i = 0; i < 4; i++) {
    const y = 384 + i * 148;
    rect(png, 32, y, 536, 124, WHITE);
    rect(png, 32, y + 118, 536, 6, hair);
    disc(png, 84, y + 62, 26, blue);
    rect(png, 134, y + 36, 260, 18, ink);
    rect(png, 134, y + 68, 360, 12, muted);
    rect(png, 134, y + 90, 280, 12, muted);
  }
  sample('sample-screen-phone.png', png);
}
