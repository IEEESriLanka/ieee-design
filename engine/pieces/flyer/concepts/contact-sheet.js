// Contact sheet (spec 6.2, row 15): the photographer's contact sheet. Film strips in the
// theme's deep run edge to edge across a light table, with sprocket holes and the frame
// numbers printed along one edge; the event's photos are the frames. One frame, the pick,
// is ringed with a grease-pencil loop in the theme's second colour (the one accent). The
// title stands above the strips, large and two-tone, and the thanks below them.
//
// Frames past the photos are never a repeated photo: the first becomes a "Thank you" frame
// (the brief's own headline, which defaults to "Thank you" as on every recap flyer) with the
// event's name, the next a date frame with the unit, any others are left unexposed (a tint,
// with a small sparkle). Past the frame count, the first photos are used.
//
// Print safe: the light table's glow is an opaque radial gradient that ends exactly on the
// table's tint; the photos are cropped by object-fit, not a mask; the loop is a stroke.
//
// Sizes: the post (1080 x 1350) is the approved comp, two strips. The story (1080 x 1920) is
// its own composition: a third strip when there are more frames than two strips hold, and the
// rest of the height goes to the title, which stands larger over the strips, with the thanks
// set larger below. A partner band (150 px) shrinks the strips (to 72 per cent at the least)
// so the title keeps its room (`sheetLayout`).
//
// Variation axes (4 variants): 3 frames a strip (even) or 4 (odd); the frame numbers on the
// strips' top edge (0, 1) or bottom edge (2, 3).
import { esc, inkOn, leadTone, parseDate, r2, rng, sparkle, str } from './parts.js';
import { focalPosition } from '../../../parts.js';
import { heroLines, wrapLines } from './awards.js';
import { INK } from './type.js';

const W = 1080;
const MX = 72;
const TEXT_W = W - 2 * MX;

/**
 * The type colours, each held to AA on every light ground the copy meets (white, the table's
 * tint and its glow): `tone` for the title's second line and the "Thank you" frame, `label`
 * for the labels. `edge` is the frame numbers' colour on the film: the third where it is a
 * colour of its own that holds AA on the deep, else the on-dark tint.
 * @param {{deep: string, primary: string, onLight: string, onDark: string, second: string, third: string, tint10: string, glowLight: string[]}} t
 */
export function sheetInks(t) {
  const grounds = ['#FFFFFF', t.tint10, ...t.glowLight];
  const own = t.third.toUpperCase() !== t.second.toUpperCase();
  return {
    grounds,
    tone: inkOn(grounds, [t.onLight, t.primary, t.deep]),
    label: inkOn(grounds, [t.onLight, t.primary, t.deep]),
    edge: inkOn([t.deep], [...(own ? [t.third] : []), t.onDark, '#FFFFFF']),
  };
}

/**
 * The strips' geometry for `cols` frames a strip: the frame size, the film's margin (sprocket
 * holes and the edge print), and the strip's height. `scale` (1 at most, 0.72 at least)
 * shrinks the frames, never the film's full width.
 * @param {number} cols 3 or 4
 * @param {number} [scale]
 * @param {number} [ratio] a frame's height over its width: 2/3 (35 mm) on a post, taller on a story
 */
export function stripSpec(cols, scale = 1, ratio = 2 / 3) {
  const block = Math.round(944 * scale);
  const gap = 16;
  const fw = Math.floor((block - (cols - 1) * gap) / cols);
  const fh = Math.round(fw * ratio);
  const margin = Math.round((cols === 3 ? 56 : 52) * Math.max(0.8, scale));
  return { cols, fw, fh, gap, margin, x0: Math.round((W - (cols * fw + (cols - 1) * gap)) / 2), h: fh + 2 * margin, between: 26 };
}

/**
 * What fills each of `count` frames: the photos in order (never repeated), then a "Thank
 * you" frame, a date frame and unexposed frames.
 * @param {Array<{src: string, focal?: {x: number, y: number}}>} photos
 * @param {number} count
 * @returns {Array<{kind: 'photo', photo: {src: string, focal?: {x: number, y: number}}, n: number} | {kind: 'thanks' | 'date' | 'blank'}>}
 */
export function sheetFrames(photos, count) {
  const kept = photos.filter((p) => p?.src).slice(0, count);
  const out = kept.map((photo, n) => ({ kind: 'photo', photo, n }));
  const designs = ['thanks', 'date'];
  while (out.length < count) out.push({ kind: designs.shift() ?? 'blank' });
  return out;
}

/**
 * Where everything stands, from the flyer's height, the partner band's (0 with none), the
 * variant and what the copy has. Every y is px from the top of the flyer. The strips shrink
 * (to 72 per cent at the least) until the title has `minHead` px above them.
 * @param {{height: number, band: number, variant: number, photos: number, date: boolean, thanksLines: number}} o
 */
export function sheetLayout({ height, band, variant, photos, date, thanksLines }) {
  const story = height > 1350;
  const cols = variant % 2 === 0 ? 3 : 4;
  const need = photos + 2;
  const copyEnd = height - (band ? band + 56 : 72);
  const thanksSize = story ? 30 : 24;
  const thanksH = thanksLines ? Math.ceil(thanksLines * thanksSize * 1.4) : 0;
  const thanksTop = copyEnd - thanksH;
  const stripsBottom = thanksH ? thanksTop - (story ? 48 : 34) : copyEnd - 10;
  const logoTop = story ? 120 : 72;
  const headTop = date ? (story ? 288 : 236) : (story ? 240 : 190);
  const minHead = story ? 420 : 220;
  const ratio = story ? 0.88 : 2 / 3;
  const gap = story ? 48 : 34;
  // The strips shrink (to 72 per cent) until the title has its room; a story with more frames
  // than two strips hold tries a third strip first, and goes back to two when it will not fit.
  const fit = (r) => {
    let scale = 1;
    let spec = stripSpec(cols, scale, ratio);
    let top = stripsBottom - (r * spec.h + (r - 1) * spec.between);
    while (scale > 0.72 && top - gap - headTop < minHead) {
      scale = Math.round((scale - 0.04) * 100) / 100;
      spec = stripSpec(cols, scale, ratio);
      top = stripsBottom - (r * spec.h + (r - 1) * spec.between);
    }
    return { scale, spec, stripsTop: top, ok: top - gap - headTop >= minHead };
  };
  let rows = story && need > cols * 2 ? 3 : 2;
  let got = fit(rows);
  if (rows === 3 && !got.ok) {
    rows = 2;
    got = fit(rows);
  }
  const { scale, spec, stripsTop } = got;
  return { story, cols, rows, scale, spec, copyEnd, thanksTop, thanksH, thanksSize, stripsTop, stripsBottom, logoTop, headTop, headBottom: stripsTop - gap };
}

/**
 * The grease-pencil loop round a frame: a hand-drawn ellipse that overshoots its start, as a
 * smooth path through wobbled points (Catmull-Rom as cubic Beziers).
 */
function loopPath(cx, cy, rx, ry, seed) {
  const rand = rng(seed);
  const pts = [];
  const tilt = (-4 * Math.PI) / 180;
  for (let i = 0; i <= 26; i += 1) {
    const a = -Math.PI * 0.62 + (i / 24) * Math.PI * 2.1;
    const k = 1 + (rand() - 0.5) * 0.05 + (i / 26) * 0.06;
    const x = rx * k * Math.cos(a);
    const y = ry * k * Math.sin(a);
    pts.push({ x: cx + x * Math.cos(tilt) - y * Math.sin(tilt), y: cy + x * Math.sin(tilt) + y * Math.cos(tilt) });
  }
  let d = `M${r2(pts[0].x)} ${r2(pts[0].y)}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += `C${r2(p1.x + (p2.x - p0.x) / 6)} ${r2(p1.y + (p2.y - p0.y) / 6)} ${r2(p2.x - (p3.x - p1.x) / 6)} ${r2(p2.y - (p3.y - p1.y) / 6)} ${r2(p2.x)} ${r2(p2.y)}`;
  }
  return d;
}

/** One film strip, at `y` in the strips' box: the film, sprocket holes along both edges and the edge print. */
function stripArt(spec, y, first, numbersTop) {
  const { fw, fh, gap, margin, x0, cols, h } = spec;
  const holes = [];
  const hole = { w: 14, h: 20, pitch: 30 };
  const holeY = [y + margin - 8 - hole.h, y + h - margin + 8];
  for (let x = 9; x < W; x += hole.pitch) {
    for (const hy of holeY) holes.push(`<rect class="cs-hole" x="${x}" y="${hy}" width="${hole.w}" height="${hole.h}" rx="3"/>`);
  }
  // The edge print sits between the film's edge and the sprocket holes.
  const ty = numbersTop ? y + 15 : y + h - 5;
  const marks = [];
  for (let i = 0; i < cols; i += 1) {
    const n = first + i;
    const fx = x0 + i * (fw + gap);
    marks.push(`<path class="cs-edge-mark" d="M${fx + 4} ${ty - 10}L${fx + 14} ${ty - 5}L${fx + 4} ${ty}Z"/>`);
    marks.push(`<text class="cs-edge" font-family="Open Sans, sans-serif" font-weight="700" x="${fx + 20}" y="${ty}">${n}</text>`);
    marks.push(`<text class="cs-edge" font-family="Open Sans, sans-serif" font-weight="700" x="${r2(fx + fw / 2 + 8)}" y="${ty}">${n}A</text>`);
  }
  const frames = [];
  for (let i = 0; i < cols; i += 1) frames.push(`<rect class="cs-frame" x="${x0 + i * (fw + gap)}" y="${y + margin}" width="${fw}" height="${fh}"/>`);
  return `<rect class="cs-film" x="0" y="${y}" width="${W}" height="${h}"/>
${holes.join('')}
${frames.join('')}
${marks.join('')}`;
}

/** A designed frame's HTML: "Thank you" with the event's name, the date with the unit, or blank. `box` is in the strips' box. */
function frameHtml(f, box, c, spec, edit) {
  const pos = `left: ${box.x}px; top: ${box.y}px; width: ${box.w}px; height: ${box.h}px`;
  if (f.kind === 'photo') return `<img class="cs-photo" src="${esc(f.photo.src)}" alt="" style="${pos}; object-position: ${focalPosition(f.photo, '50% 42%')}">`;
  const big = spec.cols === 3;
  const s = spec.fw / 304;
  const px = (n) => Math.round(n * s);
  if (f.kind === 'thanks') {
    const word = str(c.headline) || 'Thank you';
    const label = str(c.eventTitle) || str(c.title);
    return `<div class="cs-card" style="${pos}"><b class="cs-thanks" style="font-size: ${px(big ? 44 : 44 * 0.75)}px"${edit('headline')}>${esc(word)}</b>${label ? `<span class="label cs-card-label" style="font-size: ${px(big ? 13 : 12)}px"${c.eventTitle ? edit('eventTitle') : ''}>${esc(label)}</span>` : ''}</div>`;
  }
  if (f.kind === 'date') {
    const d = parseDate(c.date);
    const unit = str(c.unit);
    const day = d.day && d.month ? d.day : '';
    const sub = day ? [d.month, d.year].filter(Boolean).join(' ') : str(c.date);
    if (!day && !sub && !unit) return `<i class="cs-card cs-blank" style="${pos}"></i>`;
    return `<div class="cs-card" style="${pos}"${c.date ? edit('date') : ''}>${day ? `<b class="cs-day" style="font-size: ${px(big ? 84 : 62)}px">${esc(day)}</b>` : ''}${sub ? `<span class="cs-month" style="font-size: ${px(big ? 22 : 18)}px">${esc(sub)}</span>` : ''}${unit ? `<span class="label cs-card-label" style="font-size: ${px(big ? 12 : 11)}px">${esc(unit)}</span>` : ''}</div>`;
  }
  return `<i class="cs-card cs-blank" style="${pos}"></i>`;
}

export const concept = {
  id: 'contact-sheet',
  name: 'Contact sheet',
  idea: "The photographer's contact sheet: the event on film strips, the pick ringed in grease pencil.",
  templates: ['recap'],
  grounds: ['light'],
  needs: { recap: { needsPhotos: 3 } },
  variants: 4,
  css: `
.cs-table { fill: var(--t-tint10); }
.cs-film { fill: var(--t-deep); }
.cs-hole { fill: #FFFFFF; }
.cs-frame { fill: var(--t-footer-dark); }
.cs-edge { font-size: 14px; font-weight: 700; letter-spacing: .12em; fill: var(--cs-edge); }
.cs-edge-mark { fill: var(--cs-edge); }
.cs-loop { fill: none; stroke: var(--t-second); stroke-width: 7; stroke-linecap: round; stroke-linejoin: round; }
.cs-crop { fill: none; stroke: var(--t-deep); stroke-width: 2; }
.cs-spark-third { fill: var(--t-third); }
.cs-spark-p { fill: var(--t-primary); }
.cs-unexposed { fill: var(--t-third); }

.flyer > .deco.cs-scene { width: var(--w); height: var(--h); }
.cs-kick { flex: none; width: 100%; display: flex; align-items: center; justify-content: center; gap: 22px; color: var(--cs-label); }
.cs-kick i { display: block; flex: none; width: 72px; height: 2px; background: var(--t-tint20); }
.cs-head { flex: none; width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.cs-title { display: flex; flex-direction: column; align-items: center; max-width: 100%; font-weight: 800; letter-spacing: -.035em; color: var(--cs-lead); line-height: 1.02; }
.cs-title span { display: block; white-space: nowrap; }
.cs-title .cs-tone { color: var(--cs-tone); }

.cs-strips { flex: none; position: relative; align-self: flex-start; width: var(--w); margin-left: -72px; }
.cs-strips > svg { position: absolute; left: 0; top: 0; }
.cs-strips > .cs-photo { position: absolute; display: block; object-fit: cover; }
.cs-card { position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 12px 14px; background: #FFFFFF; text-align: center; }
.cs-card.cs-blank { background: var(--t-tint20); }
.cs-thanks { font-weight: 800; letter-spacing: -.02em; line-height: 1.05; color: var(--cs-tone); }
.cs-day { font-weight: 800; letter-spacing: -.04em; line-height: .95; color: var(--t-deep); }
.cs-month { font-weight: 700; line-height: 1.2; color: var(--cs-tone); }
.cs-card-label { margin-top: 4px; letter-spacing: .18em; padding-left: .18em; line-height: 1.35; color: var(--t-deep); text-wrap: balance; }

.cs-thanks-line { flex: none; width: 100%; max-width: 860px; line-height: 1.4; color: var(--t-deep); text-wrap: balance; }
`,
  render(cctx) {
    const { copy: c, theme: t, edit, fit, height: H, band } = cctx;
    const ink = sheetInks(t);
    const vars = `--cs-tone: ${ink.tone}; --cs-lead: var(--t-${leadTone(t, ink.tone)}); --cs-label: ${ink.label}; --cs-edge: ${ink.edge}`;
    const numbersTop = cctx.variant < 2;
    const photos = Array.isArray(c.photos) ? c.photos : [];
    const thanks = str(c.thanks);
    const story = H > 1350;
    const thanksSize = story ? 30 : 24;
    // The line is at most 860 px wide (its css), and regular type runs 0.55 em a letter.
    const thanksLines = Math.min(4, wrapLines(thanks, thanksSize, Math.min(TEXT_W, 860), 0.55));
    const L = sheetLayout({ height: H, band, variant: cctx.variant, photos: photos.length, date: Boolean(c.date), thanksLines });
    const { spec, cols, rows } = L;
    const frames = sheetFrames(photos, cols * rows);

    const lg = cctx.logo({ height: 72, align: 'center' });
    const logoBottom = L.logoTop + lg.box.height;
    const date = str(c.date);
    const kickTop = logoBottom + (story ? 48 : 46);
    const kickH = story ? 30 : 26;
    const kickHtml = date
      ? `<p class="cs-kick" data-cut="2" data-cut-field="date" style="${vars}; margin-top: ${kickTop - logoBottom}px; height: ${kickH}px"><i></i><span class="label" style="font-size: ${story ? 21 : 19}px; line-height: ${kickH}px"${edit('date')}>${esc(date)}</span><i></i></p>`
      : '';
    const above = date ? kickTop + kickH : logoBottom;

    // The title, in the room above the strips.
    const title = str(c.title);
    const headRoom = L.headBottom - L.headTop;
    const fitted = title ? heroLines(title, { width: TEXT_W, height: Math.min(story ? 640 : 380, headRoom), max: story ? 170 : 124, most: 3, lh: 1.02 }) : null;
    const tone = fitted && fitted.lines.length > 1 ? fitted.lines.length - 1 : fitted ? fitted.lines.length : 0;
    const titleHtml = fitted
      ? fit(Math.ceil(fitted.lines.length * fitted.size * 1.02) + INK * fitted.size + 4, 'hero cs-title', fitted.lines.map((l, i) => `<span${i >= tone ? ' class="cs-tone"' : ''}>${esc(l)}</span>`).join(''), 'h1', undefined, 'title').replace('>', ` style="font-size: ${fitted.size}px">`)
      : '';

    // The strips (in a box from the first strip's top), the frames, and the pick: the top
    // strip's middle frame when it is a photo, else the first photo, else the first frame.
    const ys = Array.from({ length: rows }, (_, i) => i * (spec.h + spec.between));
    const boxes = frames.map((f, i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      return { x: spec.x0 + col * (spec.fw + spec.gap), y: ys[row] + spec.margin, w: spec.fw, h: spec.fh };
    });
    const mid = Math.round((cols - 1) / 2);
    const pick = frames[mid].kind === 'photo' ? mid : Math.max(0, frames.findIndex((f) => f.kind === 'photo'));
    const pb = boxes[pick];
    const loop = loopPath(pb.x + pb.w / 2, pb.y + pb.h / 2, pb.w / 2 + 20, pb.h / 2 + 28, 3 + cctx.variant);
    const unexposed = boxes
      .filter((_b, i) => frames[i].kind === 'blank')
      .map((b) => `<path class="cs-unexposed" d="${sparkle(r2(b.x + b.w / 2), r2(b.y + b.h / 2), 14)}"/>`);
    const stripsH = rows * spec.h + (rows - 1) * spec.between;
    const film = `<svg viewBox="0 0 ${W} ${stripsH}" width="${W}" height="${stripsH}" aria-hidden="true">
${ys.map((y, s) => stripArt(spec, y, 1 + s * cols, numbersTop)).join('\n')}
</svg>`;
    const fore = `<svg viewBox="0 0 ${W} ${stripsH}" width="${W}" height="${stripsH}" aria-hidden="true" style="pointer-events: none">
${unexposed.join('')}
<path class="cs-loop" d="${loop}"/>
</svg>`;

    // The table: its light behind the title, crop marks at the corners, sparkles either side of the title.
    const own = t.third.toUpperCase() !== t.second.toUpperCase();
    const crop = [[40, 40, 1, 1], [W - 40, 40, -1, 1], [40, H - 40, 1, -1], [W - 40, H - 40, -1, -1]]
      .map(([x, y, dx, dy]) => `<path class="cs-crop" d="M${x} ${y + dy * 30}L${x} ${y}L${x + dx * 30} ${y}"/>`).join('');
    const titleW = fitted ? Math.min(TEXT_W, Math.max(...fitted.lines.map((l) => l.length)) * fitted.size * 0.57) : 0;
    const titleH = fitted ? fitted.lines.length * fitted.size * 1.02 : 0;
    const headMid = L.headTop + headRoom / 2;
    const sparkY = (k) => headMid + k * Math.min(titleH / 2, 60);
    const sparks = fitted
      ? [[W / 2 - titleW / 2 - 44, sparkY(-0.7), story ? 28 : 22, own ? 'cs-spark-third' : 'cs-spark-p'], [W / 2 + titleW / 2 + 40, sparkY(0.5), story ? 15 : 12, 'cs-spark-p']]
        .filter(([x]) => x > 70 && x < W - 70)
      : [];
    const scene = `<div class="deco cs-scene" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs><radialGradient id="cs-light" cx="540" cy="${r2(headMid)}" r="${story ? 900 : 720}" gradientUnits="userSpaceOnUse"><stop offset="0" style="stop-color: #FFFFFF"/><stop offset="0.4" style="stop-color: #FFFFFF"/><stop offset="0.7" style="stop-color: var(--t-glow-light-1)"/><stop offset="1" style="stop-color: var(--t-tint10)"/></radialGradient></defs>
<rect class="cs-table" x="0" y="0" width="${W}" height="${H}"/>
<circle fill="url(#cs-light)" cx="540" cy="${r2(headMid)}" r="${story ? 900 : 720}"/>
${crop}
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(r2(x), r2(y), r)}"/>`).join('')}
</svg></div>`;
    const head = `<section class="cs-head" style="${vars}; margin-top: ${L.headTop - above}px; height: ${headRoom}px">${titleHtml}</section>`;
    const strips = `<section class="cs-strips" style="${vars}; margin-top: ${L.stripsTop - L.headBottom}px; height: ${stripsH}px">
${film}
${frames.map((f, i) => frameHtml(f, boxes[i], c, spec, edit)).join('\n')}
${fore}
</section>`;
    const thanksHtml = thanksLines
      ? fit(L.thanksH + Math.ceil(INK * thanksSize), 'cs-thanks-line', esc(thanks), 'p', undefined, 'thanks').replace('>', ` style="${vars}; margin-top: ${L.thanksTop - (L.stripsTop + stripsH)}px; font-size: ${thanksSize}px">`)
      : '';
    return `${scene}
<header class="top" style="padding-top: ${L.logoTop}px">${lg.html}</header>
${kickHtml}
${head}
${strips}
${thanksHtml}
${cctx.partners(lg.box)}`;
  },
};
