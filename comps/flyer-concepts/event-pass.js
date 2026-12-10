// Event pass (spec 6.2, row 2): the flyer is a ticket; the perforated stub carries the date
// and the QR. One die-cut pass lies on a light ground: a deep main body with a fine
// guilloche rosette, the way security printing sits on a real ticket, and a stub in the
// theme's primary (or its dark surface where the primary cannot hold white type), torn
// along a perforation line in the theme's second colour. The pass lifts off the ground on
// a second pass beneath it, a solid block in the light tint; sparkles in the second and
// third colours sit on the ground at its corners.
//
// White type stands on the body glow, so its stops that fail AA with white are held to the
// dark glow's core (`whiteStops`) and the secondary type turns white where the on-dark
// would fall under AA (`softInk`), as in spotlight.
//
// Print safe: the body glow is an opaque radial gradient that ends exactly on --t-deep, the
// ground glow one that ends exactly on white; the offset block is a solid fill, never a
// shadow; the rosette is fine opaque strokes clipped to the body.
//
// Variation axes (4 variants): the stub on the bottom (even) or the right (odd); round
// notches (0, 1) or square notches (2, 3) where the perforation meets the edge.
import { contrast, esc, fitLines, parseDate, r2, softInk, sparkle, whiteStops } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;

/**
 * The pass outline, with a notch at each end of the perforation line.
 * @param {{x:number,y:number,w:number,h:number,r:number}} box
 * @param {'bottom'|'right'} stub
 * @param {number} at the perforation's y (stub bottom) or x (stub right)
 * @param {'round'|'square'} notch
 * @param {number} n the notch's half size
 */
function passPath({ x, y, w, h, r }, stub, at, notch, n) {
  const R = x + w;
  const B = y + h;
  const round = notch === 'round';
  const corner = (ex, ey) => `A${r} ${r} 0 0 1 ${ex} ${ey}`;
  if (stub === 'bottom') {
    const right = round ? `V${at - n}A${n} ${n} 0 0 0 ${R} ${at + n}` : `V${at - n}H${R - n}V${at + n}H${R}`;
    const left = round ? `V${at + n}A${n} ${n} 0 0 0 ${x} ${at - n}` : `V${at + n}H${x + n}V${at - n}H${x}`;
    return `M${x + r} ${y}H${R - r}${corner(R, y + r)}${right}V${B - r}${corner(R - r, B)}H${x + r}${corner(x, B - r)}${left}V${y + r}${corner(x + r, y)}Z`;
  }
  const top = round ? `H${at - n}A${n} ${n} 0 0 0 ${at + n} ${y}` : `H${at - n}V${y + n}H${at + n}V${y}`;
  const bottom = round ? `H${at + n}A${n} ${n} 0 0 0 ${at - n} ${B}` : `H${at + n}V${B - n}H${at - n}V${B}`;
  return `M${x + r} ${y}${top}H${R - r}${corner(R, y + r)}V${B - r}${corner(R - r, B)}${bottom}H${x + r}${corner(x, B - r)}V${y + r}${corner(x + r, y)}Z`;
}

/** A guilloche rosette: `k` thin ellipses turned about (cx, cy). */
function rosette(cx, cy, rx, ry, k, cls) {
  let out = '';
  for (let i = 0; i < k; i += 1) {
    out += `<ellipse class="${cls}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${r2((180 / k) * i)} ${cx} ${cy})"/>`;
  }
  return out;
}

/**
 * The stub's ground and its small-label colour, both held to AA (4.5:1): the primary where
 * white type holds on it, else the dark surface; the labels in the soft tint where that holds
 * on the ground, else white.
 * @param {{primary: string, surfaceDark: string, tint20: string}} theme
 */
export function stubSpec(theme) {
  const primary = contrast(theme.primary, '#FFFFFF') >= 4.5;
  const ground = primary ? theme.primary : theme.surfaceDark;
  const label = contrast(ground, theme.tint20) >= 4.5 ? theme.tint20 : '#FFFFFF';
  return { primary, ground, label };
}

const BODY_GLOW = [[0, 'glow-dark-0'], [0.45, 'glow-dark-3'], [0.75, 'glow-dark-2'], [1, 'deep']];
const GROUND_GLOW = [[0, 'glow-light-0'], [0.55, 'glow-light-1'], [1, 'white']];
const stopsOf = (stops) =>
  stops.map(([o, v]) => `<stop offset="${o}" style="stop-color: ${v === 'white' ? '#FFFFFF' : `var(--t-${v})`}"/>`).join('');

export const concept = {
  id: 'event-pass',
  name: 'Event pass',
  idea: 'The flyer is a ticket; the perforated stub carries the date and the QR.',
  templates: ['event'],
  ground: 'light',
  needs: ['a date', 'a QR code'],
  variants: 4,
  css: `
.flyer { --logo-h: 64px; }
.ep-lift { fill: var(--t-tint20); }
.ep-stub { fill: var(--t-primary); }
.ep-stub-s { fill: var(--t-surface-dark); }
.ep-ring { fill: none; stroke: var(--ep-ring); stroke-width: 1.5; }
.ep-ring-2 { fill: none; stroke: var(--ep-ring-2); stroke-width: 1.5; }
.ep-seam { fill: var(--t-deep); }
.ep-perf { fill: none; stroke: var(--t-second); stroke-width: 14; stroke-linecap: round; stroke-dasharray: 0.1 30; }
.ep-spark-2 { fill: var(--t-second); }
.ep-spark-3 { fill: var(--t-third); }
.ep-spark-d { fill: var(--t-primary); }
.ep-dot { fill: var(--t-tint20); }

.ep-logo { position: absolute; display: block; }
.ep-admit { position: absolute; right: 84px; top: 84px; color: var(--t-on-light); }
.ep-main { position: absolute; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; text-align: left; color: #FFFFFF; }
.ep-head { display: flex; flex-direction: column; align-items: flex-start; }
.ep-title { display: flex; flex-direction: column; align-items: flex-start; }
.ep-title span { display: block; white-space: nowrap; }
.ep-title .ep-tone { color: var(--ep-soft); }
.ep-desc { margin-top: 30px; font-size: 27px; line-height: 1.45; color: #FFFFFF; text-wrap: pretty; }
.ep-fields { display: flex; gap: 56px; text-align: left; }
.ep-m-right .ep-fields { flex-direction: column; gap: 26px; }
.ep-field { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.ep-field .label { padding-left: 0; font-size: 16px; color: var(--ep-soft); }
.ep-field b { font-size: 25px; font-weight: 700; line-height: 1.3; color: #FFFFFF; }

.ep-stubtext { position: absolute; display: flex; color: #FFFFFF; }
.ep-date { display: flex; flex-direction: column; }
.ep-date .label { padding-left: 0; font-size: 17px; color: var(--ep-label); }
.ep-day { font-size: 150px; font-weight: 800; letter-spacing: -.05em; line-height: .86; }
.ep-month { font-size: 34px; font-weight: 800; letter-spacing: -.01em; line-height: 1.1; }
.ep-qr { flex: none; background: #FFFFFF; padding: 12px; border-radius: 16px; }
.ep-qr img { width: 132px; height: 132px; image-rendering: pixelated; }
.ep-act { display: flex; flex-direction: column; gap: 8px; }
.ep-act .label { padding-left: 0; font-size: 16px; color: var(--ep-label); }
.ep-act b { font-size: 23px; font-weight: 700; line-height: 1.3; }
.ep-stubtext .ep-field .label { color: var(--ep-label); }
.ep-stubtext .ep-field b { font-size: 23px; }

/* Stub on the bottom: date, a call to action, the QR, in a row. */
.ep-stubtext.ep-bottom { flex-direction: row; align-items: center; justify-content: space-between; gap: 40px; }
.ep-bottom .ep-date { align-items: flex-start; text-align: left; }
.ep-bottom .ep-day { margin: 10px 0 6px -6px; }
.ep-bottom .ep-act { flex: 1; align-items: flex-start; text-align: left; gap: 22px; }
/* Stub on the right: the same, stacked on the stub's centre line. */
.ep-stubtext.ep-right { flex-direction: column; align-items: center; justify-content: space-between; text-align: center; }
.ep-right .ep-date { align-items: center; }
.ep-right .ep-date .label { padding-left: var(--track-label); }
.ep-right .ep-day { font-size: 168px; margin: 14px 0 8px; }
.ep-right .ep-act { align-items: center; }
.ep-right .ep-act .label { padding-left: var(--track-label); }
.ep-right .ep-act { gap: 26px; }
.ep-right .ep-act .ep-field { align-items: center; }
.ep-right .ep-act b { text-wrap: balance; }
.ep-right .ep-qr { margin-bottom: 14px; }
`,
  render(ctx) {
    const c = ctx.copy;
    const stub = ctx.variant % 2 === 0 ? 'bottom' : 'right';
    const notch = ctx.variant < 2 ? 'round' : 'square';
    const d = parseDate(c.date);
    const box = { x: 84, y: 172, w: 912, h: 1090, r: 30 };
    const n = 30;
    const at = stub === 'bottom' ? box.y + box.h - 320 : box.x + box.w - 300;
    const path = passPath(box, stub, at, notch, n);
    const pad = 64;
    // The stub is the primary where white type holds AA on it, else the dark surface.
    const spec = stubSpec(ctx.theme);
    const stubCls = spec.primary ? 'ep-stub' : 'ep-stub-s';

    // The main body and the stub, as rectangles the pass outline clips.
    const main = stub === 'bottom'
      ? { x: box.x, y: box.y, w: box.w, h: at - box.y }
      : { x: box.x, y: box.y, w: at - box.x, h: box.h };
    // The perforation runs on a narrow deep margin before the stub, so the second colour
    // reads against the deep even where it is close in value to the primary (YP green).
    const seam = 14;
    const stubBox = stub === 'bottom'
      ? { x: box.x, y: at + seam, w: box.w, h: box.y + box.h - at - seam }
      : { x: at + seam, y: box.y, w: box.x + box.w - at - seam, h: box.h };
    const perf = stub === 'bottom'
      ? `M${box.x + n + 22} ${at}H${box.x + box.w - n - 22}`
      : `M${at} ${box.y + n + 22}V${box.y + box.h - n - 22}`;

    // The body is lit behind the title; the rosette sits in its darker far corner.
    const lit = { x: main.x + 240, y: main.y + 260 };
    const rc = stub === 'bottom' ? { x: main.x + main.w - 170, y: main.y + main.h - 210 } : { x: main.x + main.w - 150, y: main.y + main.h - 330 };
    const sparks = stub === 'bottom'
      ? [[1030, 360, 26, 'ep-spark-3'], [46, 700, 14, 'ep-spark-2'], [1036, 1120, 10, 'ep-spark-d'], [44, 290, 9, 'ep-spark-d']]
      : [[1030, 330, 26, 'ep-spark-3'], [46, 1000, 14, 'ep-spark-2'], [1036, 880, 10, 'ep-spark-d'], [44, 380, 9, 'ep-spark-d']];

    // The rosette lies behind the type, so its lines hold AA with white (teal's primary and border shades do not; its surface shade does).
    const holds = (hex, name) => (contrast(hex, '#FFFFFF') >= 4.5 ? name : 'surface-dark');
    const scene = `<svg class="scene" style="--ep-ring: var(--t-${holds(ctx.theme.primary, 'primary')}); --ep-ring-2: var(--t-${holds(ctx.theme.borderDark, 'border-dark')})" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs>
<radialGradient id="ep-ground" cx="0.5" cy="0.5" r="0.5">${stopsOf(GROUND_GLOW)}</radialGradient>
<radialGradient id="ep-body" gradientUnits="userSpaceOnUse" cx="${lit.x}" cy="${lit.y}" r="${stub === 'bottom' ? 900 : 860}">${stopsOf(whiteStops(ctx.theme, BODY_GLOW))}</radialGradient>
<clipPath id="ep-cut"><path d="${path}"/></clipPath>
</defs>
<ellipse fill="url(#ep-ground)" cx="540" cy="120" rx="820" ry="620"/>
<path class="ep-lift" d="${passPath(box, stub, at, notch, n + 16)}" transform="translate(0 16)"/>
<g clip-path="url(#ep-cut)">
<rect class="ep-seam" x="${stub === 'bottom' ? box.x : at - seam}" y="${stub === 'bottom' ? at - seam : box.y}" width="${stub === 'bottom' ? box.w : 2 * seam}" height="${stub === 'bottom' ? 2 * seam : box.h}"/>
<rect fill="url(#ep-body)" x="${main.x}" y="${main.y}" width="${stub === 'bottom' ? main.w : main.w - seam}" height="${stub === 'bottom' ? main.h - seam : main.h}"/>
${rosette(rc.x, rc.y, 330, 120, 18, 'ep-ring')}
${rosette(rc.x, rc.y, 200, 72, 12, 'ep-ring-2')}
<rect class="${stubCls}" x="${stubBox.x}" y="${stubBox.y}" width="${stubBox.w}" height="${stubBox.h}"/>
</g>
<path class="ep-perf" d="${perf}"/>
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(x, y, r)}"/>`).join('')}
</svg>`;

    // Copy in the main body: the title and description at the top, the fields at the foot.
    const inner = { x: main.x + pad, y: main.y + pad, w: main.w - 2 * pad, h: main.h - 2 * pad };
    const fieldsH = 86;
    const descH = stub === 'bottom' ? 130 : 170;
    const fit = fitLines(c.title, { width: inner.w, height: inner.h - fieldsH - descH - 60, max: stub === 'bottom' ? 132 : 112, most: stub === 'bottom' ? 3 : 4 });
    const half = Math.ceil(fit.lines.length / 2);
    const title = fit.lines.map((l, i) => `<span class="${i >= half ? 'ep-tone' : ''}">${esc(l)}</span>`).join('');
    const qr = c.qr ? `<div class="ep-qr"><img src="${esc(c.qr)}" alt="QR code"></div>` : '';
    const field = (label, value) => `<div class="ep-field"><span class="label">${label}</span><b>${esc(value)}</b></div>`;
    const dateBlock = `<div class="ep-date">
    <p class="label">${esc(d.weekday || 'Date')}</p>
    <p class="ep-day">${esc(d.day || String(c.date ?? ''))}</p>
    <p class="ep-month">${esc([d.month, d.year].filter(Boolean).join(' '))}</p>
  </div>`;
    const stubPad = stub === 'bottom' ? { x: 64, y: 44 } : { x: 28, y: 64 };
    const stubText = stub === 'bottom'
      ? `${dateBlock}<div class="ep-act">${field('Time', c.time)}${field('Join us', c.cta)}</div>${qr}`
      : `${dateBlock}<div class="ep-act">${field('Time', c.time)}${field('Venue', c.venue)}</div><div class="ep-act">${qr}<span class="label">Scan to register</span><b>${esc(c.cta)}</b></div>`;

    return `${scene}
<img class="logo ep-logo" style="left: ${box.x}px; top: 64px" src="${esc(ctx.logo)}" alt="Unit logo">
<p class="label ep-admit">Admit one</p>
<div class="ep-main ep-m-${stub}" style="--ep-soft: ${softInk(ctx.theme)}; left: ${inner.x}px; top: ${inner.y}px; width: ${inner.w}px; height: ${inner.h}px">
  <div class="ep-head">
    <h1 class="hero ep-title" style="font-size: ${fit.size}px">${title}</h1>
    <p class="ep-desc" style="max-width: ${Math.min(inner.w, 720)}px">${esc(c.description)}</p>
  </div>
  <div class="ep-fields">${stub === 'bottom' ? field('Venue', c.venue) : ''}${field('Details', c.link)}</div>
</div>
<div class="ep-stubtext ep-${stub}" style="--ep-label: ${spec.label}; left: ${stubBox.x + stubPad.x}px; top: ${stubBox.y + stubPad.y}px; width: ${stubBox.w - 2 * stubPad.x}px; height: ${stubBox.h - 2 * stubPad.y}px">${stubText}</div>`;
  },
};
