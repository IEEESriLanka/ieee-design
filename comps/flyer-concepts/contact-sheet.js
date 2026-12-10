// Contact sheet (spec 6.2, row 15): the photographer's contact sheet. Two film strips in the
// theme's deep run edge to edge across a light table, with sprocket holes and the frame
// numbers printed along one edge; the event's photos are the frames. One frame, the pick,
// is ringed with a grease-pencil loop in the theme's second colour (the one accent). The
// title stands above the strips, large and two-tone, and the thanks below them.
//
// Frames past the photos are never a repeated photo: the first becomes a "Thank you" frame
// with the title, the next a date frame with the unit, any others are left unexposed (a
// tint, with a small sparkle). Past the frame count, the first photos are used.
//
// Print safe: the light table's glow is an opaque radial gradient that ends exactly on the
// table's tint; the photos are cropped by object-fit, not a mask; the loop is a stroke.
//
// Variation axes (4 variants): 3 x 2 frames (even) or 4 x 2 (odd); the frame numbers on the
// strip's top edge (0, 1) or its bottom edge (2, 3).
import { esc, fitLines, inkOn, leadTone, parseDate, r2, sparkle, str } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
const MX = 72;
const TEXT_W = W - 2 * MX;
/** Where the copy must end: above the footer line. */
const COPY_END = 1232;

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
 * The strips' geometry for c frames a strip: the frame size, the film's margin (sprocket
 * holes and the edge print), and the strip's height.
 * @param {number} cols 3 or 4
 */
export function stripSpec(cols) {
  const block = 944;
  const gap = 16;
  const fw = Math.floor((block - (cols - 1) * gap) / cols);
  const fh = Math.round((fw * 2) / 3);
  const margin = cols === 3 ? 56 : 52;
  return { cols, fw, fh, gap, margin, x0: Math.round((W - (cols * fw + (cols - 1) * gap)) / 2), h: fh + 2 * margin, between: 26 };
}

/**
 * What fills each of `count` frames: the photos in order (never repeated), then a "Thank
 * you" frame, a date frame and unexposed frames.
 * @param {string[]} photos
 * @param {number} count
 * @returns {Array<{kind: 'photo', src: string, n: number} | {kind: 'thanks' | 'date' | 'blank'}>}
 */
export function sheetFrames(photos, count) {
  const kept = photos.map(str).filter(Boolean).slice(0, count);
  const out = kept.map((src, n) => ({ kind: 'photo', src, n }));
  const designs = ['thanks', 'date'];
  while (out.length < count) out.push({ kind: designs.shift() ?? 'blank' });
  return out;
}

/** A small seeded generator, so the loop wobbles the same way on every render. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    // The Numerical Recipes LCG constants.
    s = (Math.imul(s, 0x19660d) + 0x3c6ef35f) >>> 0;
    return s / 2 ** 32;
  };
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

/** One film strip: the film, sprocket holes along both edges and the edge print. */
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
    marks.push(`<text class="cs-edge" x="${fx + 20}" y="${ty}">${n}</text>`);
    marks.push(`<text class="cs-edge" x="${r2(fx + fw / 2 + 8)}" y="${ty}">${n}A</text>`);
  }
  const frames = [];
  for (let i = 0; i < cols; i += 1) frames.push(`<rect class="cs-frame" x="${x0 + i * (fw + gap)}" y="${y + margin}" width="${fw}" height="${fh}"/>`);
  return `<rect class="cs-film" x="0" y="${y}" width="${W}" height="${h}"/>
${holes.join('')}
${frames.join('')}
${marks.join('')}`;
}

/** A designed frame's HTML: "Thank you" with the title, the date with the unit, or blank. */
function frameHtml(f, box, c, spec) {
  const pos = `left: ${box.x}px; top: ${box.y}px; width: ${box.w}px; height: ${box.h}px`;
  if (f.kind === 'photo') return `<img class="cs-photo" src="${esc(f.src)}" alt="Event photo ${f.n + 1}" style="${pos}">`;
  const big = spec.cols === 3;
  if (f.kind === 'thanks') {
    const title = str(c.title);
    return `<div class="cs-card" style="${pos}"><b class="cs-thanks" style="font-size: ${big ? 44 : 33}px">Thank you</b>${title ? `<span class="label cs-card-label" style="font-size: ${big ? 13 : 12}px">${esc(title)}</span>` : ''}</div>`;
  }
  if (f.kind === 'date') {
    const d = parseDate(c.date);
    const unit = str(c.unit);
    const day = d.day && d.month ? d.day : '';
    const sub = day ? [d.month, d.year].filter(Boolean).join(' ') : str(c.date);
    if (!day && !sub && !unit) return `<div class="cs-card cs-blank" style="${pos}"></div>`;
    return `<div class="cs-card" style="${pos}">${day ? `<b class="cs-day" style="font-size: ${big ? 84 : 62}px">${esc(day)}</b>` : ''}${sub ? `<span class="cs-month" style="font-size: ${big ? 22 : 18}px">${esc(sub)}</span>` : ''}${unit ? `<span class="label cs-card-label" style="font-size: ${big ? 12 : 11}px">${esc(unit)}</span>` : ''}</div>`;
  }
  return `<div class="cs-card cs-blank" style="${pos}"></div>`;
}

/** Lines that a centred block of `size` px type wraps to at `width`, roughly. */
const linesFor = (text, size, width, em = 0.5) => (text ? Math.max(1, Math.ceil((text.length * size * em) / width)) : 0);

export const concept = {
  id: 'contact-sheet',
  name: 'Contact sheet',
  idea: "The photographer's contact sheet: the event on two film strips, the pick ringed in grease pencil.",
  templates: ['recap'],
  ground: 'light',
  needs: ['photos'],
  variants: 4,
  css: `
.flyer { --logo-h: 72px; }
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

.flyer > .cs-layer { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
.cs-layer > .scene { position: absolute; left: 0; top: 0; }
.cs-logo { position: absolute; left: ${MX}px; right: ${MX}px; top: 64px; display: flex; justify-content: center; }
.cs-kick { position: absolute; left: ${MX}px; right: ${MX}px; top: 184px; display: flex; align-items: center; justify-content: center; gap: 22px; color: var(--cs-label); }
.cs-kick i { display: block; flex: none; width: 72px; height: 2px; background: var(--t-tint20); }
.cs-head { position: absolute; left: ${MX}px; right: ${MX}px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.cs-title { display: flex; flex-direction: column; align-items: center; color: var(--cs-lead); line-height: 1.02; }
.cs-title span { display: block; white-space: nowrap; }
.cs-title .cs-tone { color: var(--cs-tone); }

.cs-layer > .cs-photo { position: absolute; display: block; object-fit: cover; object-position: 50% 42%; }
.cs-card { position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 12px 14px; background: #FFFFFF; text-align: center; }
.cs-card.cs-blank { background: var(--t-tint20); }
.cs-thanks { font-weight: 800; letter-spacing: -.02em; line-height: 1.05; color: var(--cs-tone); }
.cs-day { font-weight: 800; letter-spacing: -.04em; line-height: .95; color: var(--t-deep); }
.cs-month { font-weight: 700; line-height: 1.2; color: var(--cs-tone); }
.cs-card-label { margin-top: 4px; letter-spacing: .18em; padding-left: .18em; line-height: 1.35; color: var(--t-deep); text-wrap: balance; }

.cs-thanks-line { position: absolute; left: ${MX}px; right: ${MX}px; font-size: 24px; line-height: 1.4; color: var(--t-deep); text-wrap: balance; }
.cs-foot { position: absolute; left: ${MX}px; right: ${MX}px; bottom: 64px; display: flex; align-items: center; justify-content: center; gap: 18px; font-size: 16px; color: var(--t-deep); }
.cs-foot i { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--cs-label); }
`,
  render(ctx) {
    const c = ctx.copy;
    const t = ctx.theme;
    const ink = sheetInks(t);
    const cols = ctx.variant % 2 === 0 ? 3 : 4;
    const numbersTop = ctx.variant < 2;
    const spec = stripSpec(cols);
    const frames = sheetFrames(Array.isArray(c.photos) ? c.photos : [], cols * 2);

    // From the foot up: the footer, the thanks, the strips; the title takes the room above.
    const thanks = str(c.thanks);
    const thanksLines = Math.min(3, linesFor(thanks, 24, TEXT_W));
    const thanksTop = COPY_END - thanksLines * 34;
    const stripsBottom = thanksLines ? thanksTop - 34 : COPY_END - 10;
    const stripsTop = stripsBottom - (2 * spec.h + spec.between);
    const date = str(c.date);
    const headTop = date ? 236 : 184;
    const headBottom = stripsTop - 34;
    const title = str(c.title);
    const fit = title ? fitLines(title, { width: TEXT_W, height: Math.min(380, headBottom - headTop), max: 124, most: 3, lh: 1.02 }) : null;
    const tone = fit && fit.lines.length > 1 ? fit.lines.length - 1 : 1;

    // The strips, the frames, and the pick: the top strip's middle frame when it is a photo,
    // else the first photo, else the first frame.
    const ys = [stripsTop, stripsTop + spec.h + spec.between];
    const boxes = frames.map((f, i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      return { x: spec.x0 + col * (spec.fw + spec.gap), y: ys[row] + spec.margin, w: spec.fw, h: spec.fh };
    });
    const mid = Math.round((cols - 1) / 2);
    const pick = frames[mid].kind === 'photo' ? mid : Math.max(0, frames.findIndex((f) => f.kind === 'photo'));
    const pb = boxes[pick];
    const loop = loopPath(pb.x + pb.w / 2, pb.y + pb.h / 2, pb.w / 2 + 20, pb.h / 2 + 28, 3 + ctx.variant);
    const unexposed = boxes
      .filter((b, i) => frames[i].kind === 'blank')
      .map((b) => `<path class="cs-unexposed" d="${sparkle(r2(b.x + b.w / 2), r2(b.y + b.h / 2), 14)}"/>`);
    const own = t.third.toUpperCase() !== t.second.toUpperCase();
    // Crop marks at the corners of the sheet, and sparkles either side of the title.
    const crop = [[40, 40, 1, 1], [W - 40, 40, -1, 1], [40, H - 40, 1, -1], [W - 40, H - 40, -1, -1]]
      .map(([x, y, dx, dy]) => `<path class="cs-crop" d="M${x} ${y + dy * 30}L${x} ${y}L${x + dx * 30} ${y}"/>`).join('');
    const titleW = fit ? Math.min(TEXT_W, Math.max(...fit.lines.map((l) => l.length)) * fit.size * 0.57) : 0;
    const headMid = (headTop + headBottom) / 2;
    const sparks = fit
      ? [[W / 2 - titleW / 2 - 44, headMid - 40, 22, own ? 'cs-spark-third' : 'cs-spark-p'], [W / 2 + titleW / 2 + 40, headMid + 30, 12, 'cs-spark-p']]
        .filter(([x]) => x > 40 && x < W - 40)
      : [];
    const scene = `<svg class="scene" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs><radialGradient id="cs-light" cx="540" cy="${r2(headMid)}" r="720" gradientUnits="userSpaceOnUse"><stop offset="0" style="stop-color: #FFFFFF"/><stop offset="0.4" style="stop-color: #FFFFFF"/><stop offset="0.7" style="stop-color: var(--t-glow-light-1)"/><stop offset="1" style="stop-color: var(--t-tint10)"/></radialGradient></defs>
<rect class="cs-table" x="0" y="0" width="${W}" height="${H}"/>
<circle fill="url(#cs-light)" cx="540" cy="${r2(headMid)}" r="720"/>
${crop}
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(r2(x), r2(y), r)}"/>`).join('')}
${ys.map((y, s) => stripArt(spec, y, 1 + s * cols, numbersTop)).join('\n')}
</svg>`;
    const fore = `<svg class="scene" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
${unexposed.join('')}
<path class="cs-loop" d="${loop}"/>
</svg>`;
    const foot = [str(c.unit), str(c.web)].filter(Boolean);
    const vars = `--cs-tone: ${ink.tone}; --cs-lead: var(--t-${leadTone(t, ink.tone)}); --cs-label: ${ink.label}; --cs-edge: ${ink.edge}`;
    return `<div class="cs-layer" style="${vars}">
${scene}
${frames.map((f, i) => frameHtml(f, boxes[i], c, spec)).join('\n')}
${fore}
<div class="cs-logo"><img class="logo" src="${esc(ctx.logo)}" alt="Unit logo"></div>
${date ? `<p class="cs-kick"><i></i><span class="label">${esc(date)}</span><i></i></p>` : ''}
${fit ? `<div class="cs-head" style="top: ${headTop}px; height: ${headBottom - headTop}px"><h1 class="hero cs-title" style="font-size: ${fit.size}px">${fit.lines.map((l, i) => `<span${i >= tone ? ' class="cs-tone"' : ''}>${esc(l)}</span>`).join('')}</h1></div>` : ''}
${thanksLines ? `<p class="cs-thanks-line" style="top: ${thanksTop}px">${esc(thanks)}</p>` : ''}
${foot.length ? `<p class="label cs-foot">${foot.map(esc).join('<i></i>')}</p>` : ''}
</div>`;
  },
};
