// Event pass (spec 6.2, row 2): the flyer is a ticket; the perforated stub carries the date
// and the QR. One die-cut pass lies on a light ground: a deep main body with a fine guilloche
// rosette, the way security printing sits on a real ticket, and a stub in the theme's primary
// (or its dark surface where the primary cannot hold white type), torn along a perforation
// line in the theme's second colour. The pass lifts off the ground on a second pass beneath
// it, a solid block in the light tint; sparkles in the second and third colours sit on the
// ground at its corners. The unit logo heads the ground above the pass, and a kicker the
// brief sets stands opposite it, where a ticket prints its admission line.
//
// White type stands on the body glow, so its stops that fail AA with white are held to the
// dark glow's core (`whiteStops`), and the secondary type takes the theme's on-dark only
// where it holds AA on every stop of that glow, else white.
//
// Print safe: the body glow is an opaque radial gradient that ends exactly on --t-deep, the
// ground glow one that ends exactly on white; the offset block is a solid fill, never a
// shadow; the rosette is fine opaque strokes clipped to the body.
//
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: the same pass, taller, with a deeper stub that sets the date and the QR larger
// on one row and the time and the call to action on a row of their own under them, a larger
// title and description on the body, and a larger rosette. A partner band (150 px) lifts
// the pass's foot 64 px clear of it (`passLayout`). The pass is one block of fixed geometry:
// every text on it is a fit box, so it never needs the page script's zoom, and the drawn
// pass and its type stay in register.
//
// Variation axes (4 variants): the stub on the bottom (even) or the right (odd); round
// notches (0, 1) or square notches (2, 3) where the perforation meets the edge.
import { contrast, inkOn, parseDate, r2, sparkle, themeHex, whiteStops } from './parts.js';
import { esc, icon } from '../../../parts.js';
import { INK, linkSegments, toneHtml, toneSize, twoTone } from './type.js';

const W = 1080;

/**
 * Where the pass sits, from the flyer's height, the partner band's (0 with none) and the
 * stub's side. Every y is px from the top of the flyer.
 * @param {number} height 1350 (post) or 1920 (story)
 * @param {number} [band] the partner band's height, or 0
 * @param {'bottom'|'right'} [stub]
 */
export function passLayout(height, band = 0, stub = 'bottom') {
  const story = height > 1350;
  const top = story ? 300 : 172;
  // The pass ends 88 px above the bottom (140 in a story), or 64 px above the band.
  const bottom = height - (band ? band + 64 : story ? 140 : 88);
  const box = { x: 84, y: top, w: 912, h: bottom - top, r: 30 };
  const deep = stub === 'bottom' ? (story ? 520 : 320) : 300;
  const at = stub === 'bottom' ? bottom - deep : box.x + box.w - deep;
  return { story, logoTop: story ? 120 : 64, logoH: 64, box, at, notch: 30, seam: 14, pad: story ? 72 : 64 };
}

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
    out += `<ellipse class="${cls}" cx="${r2(cx)}" cy="${r2(cy)}" rx="${r2(rx)}" ry="${r2(ry)}" transform="rotate(${r2((180 / k) * i)} ${r2(cx)} ${r2(cy)})"/>`;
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

/** The scene behind the copy: ground glow, the lift block, the pass and its stub, sparkles. */
function scene({ L, H, theme, stub, notch, stubCls }) {
  const { box, at, seam } = L;
  const n = L.notch;
  const path = passPath(box, stub, at, notch, n);
  const main = stub === 'bottom' ? { x: box.x, y: box.y, w: box.w, h: at - box.y } : { x: box.x, y: box.y, w: at - box.x, h: box.h };
  const stubBox = stub === 'bottom'
    ? { x: box.x, y: at + seam, w: box.w, h: box.y + box.h - at - seam }
    : { x: at + seam, y: box.y, w: box.x + box.w - at - seam, h: box.h };
  // The perforation runs on a narrow deep margin before the stub, so the second colour reads
  // against the deep even where it is close in value to the primary (YP green).
  const perf = stub === 'bottom'
    ? `M${box.x + n + 22} ${at}H${box.x + box.w - n - 22}`
    : `M${at} ${box.y + n + 22}V${box.y + box.h - n - 22}`;
  const k = L.story ? 1.2 : 1;
  // The body is lit behind the title; the rosette sits in its darker far corner.
  const lit = { x: main.x + 240, y: main.y + 260 * k };
  const rc = stub === 'bottom'
    ? { x: main.x + main.w - 170, y: main.y + main.h - 210 * k }
    : { x: main.x + main.w - 150, y: main.y + main.h - 330 * k };
  // The comp's sparkles, at their place on the post pass's height.
  const ys = (y) => box.y + ((y - 172) * box.h) / 1090;
  const sparks = stub === 'bottom'
    ? [[1030, 360, 26, 'ep-spark-3'], [46, 700, 14, 'ep-spark-2'], [1036, 1120, 10, 'ep-spark-d'], [44, 290, 9, 'ep-spark-d']]
    : [[1030, 330, 26, 'ep-spark-3'], [46, 1000, 14, 'ep-spark-2'], [1036, 880, 10, 'ep-spark-d'], [44, 380, 9, 'ep-spark-d']];
  // The rosette lies behind the type, so its lines hold AA with white (teal's primary and
  // border shades do not; its surface shade does).
  const holds = (hex, name) => (contrast(hex, '#FFFFFF') >= 4.5 ? name : 'surface-dark');
  return `<div class="deco ep-scene" aria-hidden="true"><svg style="--ep-ring: var(--t-${holds(theme.primary, 'primary')}); --ep-ring-2: var(--t-${holds(theme.borderDark, 'border-dark')})" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<radialGradient id="ep-ground" cx="0.5" cy="0.5" r="0.5">${stopsOf(GROUND_GLOW)}</radialGradient>
<radialGradient id="ep-body" gradientUnits="userSpaceOnUse" cx="${lit.x}" cy="${r2(lit.y)}" r="${(stub === 'bottom' ? 900 : 860) * k}">${stopsOf(whiteStops(theme, BODY_GLOW))}</radialGradient>
<clipPath id="ep-cut"><path d="${path}"/></clipPath>
</defs>
<ellipse fill="url(#ep-ground)" cx="540" cy="${L.story ? 170 : 120}" rx="820" ry="${L.story ? 820 : 620}"/>
<path class="ep-lift" d="${passPath(box, stub, at, notch, n + 16)}" transform="translate(0 16)"/>
<g clip-path="url(#ep-cut)">
<rect class="ep-seam" x="${stub === 'bottom' ? box.x : at - seam}" y="${stub === 'bottom' ? at - seam : box.y}" width="${stub === 'bottom' ? box.w : 2 * seam}" height="${stub === 'bottom' ? 2 * seam : box.h}"/>
<rect fill="url(#ep-body)" x="${main.x}" y="${main.y}" width="${stub === 'bottom' ? main.w : main.w - seam}" height="${stub === 'bottom' ? main.h - seam : main.h}"/>
${rosette(rc.x, rc.y, 330 * k, 120 * k, 18, 'ep-ring')}
${rosette(rc.x, rc.y, 200 * k, 72 * k, 12, 'ep-ring-2')}
<rect class="${stubCls}" x="${stubBox.x}" y="${stubBox.y}" width="${stubBox.w}" height="${stubBox.h}"/>
</g>
<path class="ep-perf" d="${perf}"/>
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(x, r2(ys(y)), r)}"/>`).join('')}
</svg></div>`;
}

function render(cctx) {
  const { copy: c, theme, edit, fit, headline, height: H } = cctx;
  const stub = cctx.variant % 2 === 0 ? 'bottom' : 'right';
  const notch = cctx.variant < 2 ? 'round' : 'square';
  const L = passLayout(H, cctx.band, stub);
  const { box, at, seam, pad, story } = L;
  const spec = stubSpec(theme);
  const lg = cctx.logo({ height: L.logoH, align: 'start' });

  // The secondary type on the body: the on-dark where it holds on every stop of the lit body.
  const body = whiteStops(theme, BODY_GLOW).map(([, v]) => themeHex(theme, v));
  const soft = inkOn(body, [theme.onDark, '#FFFFFF']);
  const kick = inkOn(['#FFFFFF', ...theme.glowLight], [theme.onLight, theme.deep]);

  // The header: the logo on the pass's left edge, a kicker the brief sets on its right.
  const kicker = c.kicker
    ? `<p class="label ep-kicker" style="max-width: ${Math.max(200, Math.floor(box.w - lg.box.width - lg.clear - 24))}px"${edit('kicker')}>${esc(c.kicker)}</p>`
    : '';
  const header = `<header class="top start ep-top" style="padding: ${L.logoTop}px ${box.x - 72}px 0; --ep-kick: ${kick}">${lg.html}${kicker}</header>`;

  // The body: the title and the description at the top, the fields at the foot.
  const main = stub === 'bottom' ? { w: box.w, h: at - box.y } : { w: at - box.x, h: box.h };
  const inner = { w: main.w - 2 * pad, h: main.h - 2 * pad };
  const fs = story ? { desc: 31, val: 28 } : { desc: 27, val: 25 };
  const descMax = c.description ? Math.ceil(fs.desc * 1.45 * (stub === 'bottom' ? (story ? 4 : 3) : story ? 6 : 4) + INK * fs.desc) : 0;
  const field = (name, glyph, html, path, lines = 2) =>
    `<div class="ep-field ep-${name}">${icon(glyph)}${fit(fs.val * 1.3 * lines + INK * fs.val, 'ep-val', html, 'p', undefined, path)}</div>`;
  // A long venue takes three lines on the body's foot; a link two.
  const venueField = c.venue ? field('venue', 'pin', esc(c.venue), 'venue', 3) : '';
  const linkField = c.link ? field('link', 'link', linkSegments(c.link, 'ep-seg'), 'link') : '';
  const fields = stub === 'bottom' ? venueField + linkField : linkField;
  const fieldsH = fields ? Math.ceil(fs.val * 1.3 * (stub === 'bottom' && c.venue ? 3 : 2)) + 40 : 0;
  const titleMax = inner.h - fieldsH - (descMax ? descMax + 30 : 0);
  const tone = twoTone(c, { first: 'ep-l1', second: 'ep-tone' });
  const size = toneSize(tone.lines, {
    width: inner.w,
    height: titleMax,
    max: stub === 'bottom' ? (story ? 156 : 132) : story ? 124 : 112,
    most: stub === 'bottom' ? 3 : 4,
  });
  const title = fit(titleMax + INK * size, 'hero ep-title', toneHtml(tone, edit, headline), 'h1', undefined, c.accent ? undefined : 'title');
  const desc = c.description ? fit(descMax, 'ep-desc', esc(c.description), 'p', undefined, 'description') : '';
  const mainHtml = `<div class="ep-main" style="width: ${main.w}px; height: ${main.h}px; padding: ${pad}px; --ep-title: ${size}px">
    <div class="ep-head">${title}${desc}</div>
    ${fields ? `<div class="ep-fields">${fields}</div>` : ''}
  </div>`;

  // The stub: the date, the time and the call to action (and the venue on a side stub), the QR.
  const d = parseDate(c.date);
  const monthLine = [d.month, d.year].filter(Boolean).join(' ');
  let dateBlock = '';
  if (d.day && d.month) {
    dateBlock = `<div class="ep-date">
      ${d.weekday ? `<p class="label ep-wd"${edit('date')}>${esc(d.weekday)}</p>` : ''}
      <p class="ep-day"${edit('date')}>${esc(d.day)}</p>
      ${monthLine ? `<p class="ep-month"${edit('date')}>${esc(monthLine)}</p>` : ''}
    </div>`;
  } else if (c.date) {
    dateBlock = `<div class="ep-date">${fit(story ? 150 : 110, 'ep-dtext', esc(c.date), 'p', undefined, 'date')}</div>`;
  }
  const qr = c.qr ? `<div class="ep-qr"${edit('qr')}><img src="${esc(c.qr.src)}" alt=""></div>` : '';
  const time = c.time ? field('time', 'clock', esc(c.time), 'time') : '';
  const cta = c.cta ? field('cta', 'arrow', esc(c.cta), 'cta') : '';
  const stubBox = stub === 'bottom'
    ? { x: 0, y: at + seam - box.y, w: box.w, h: box.y + box.h - at - seam }
    : { x: at + seam - box.x, y: 0, w: box.x + box.w - at - seam, h: box.h };
  const sp = stub === 'bottom' ? { x: story ? 72 : 64, y: story ? 56 : 44 } : { x: 28, y: story ? 72 : 64 };
  let stubText;
  if (stub === 'bottom') {
    const act = time || cta ? `<div class="ep-act">${time}${cta}</div>` : '';
    stubText = `${dateBlock}${act}${qr}`;
  } else {
    const venue = c.venue ? field('venue', 'pin', esc(c.venue), 'venue', 3) : '';
    const mid = time || venue ? `<div class="ep-act">${time}${venue}</div>` : '';
    const foot = qr || cta ? `<div class="ep-act ep-foot">${qr}${cta}</div>` : '';
    stubText = `${dateBlock}${mid}${foot}`;
  }
  const stubHtml = stubText
    ? `<div class="ep-stubtext ep-${stub}" style="left: ${stubBox.x + sp.x}px; top: ${stubBox.y + sp.y}px; width: ${stubBox.w - 2 * sp.x}px; height: ${stubBox.h - 2 * sp.y}px">${stubText}</div>`
    : '';

  return `${scene({ L, H, theme, stub, notch, stubCls: spec.primary ? 'ep-stub-p' : 'ep-stub-s' })}
${header}
<section class="ep-pass ep-m-${stub}" style="margin-top: ${box.y - L.logoTop - L.logoH}px; width: ${box.w}px; height: ${box.h}px; --ep-soft: ${soft}; --ep-label: ${spec.label}">
  ${mainHtml}
  ${stubHtml}
</section>
${cctx.partners(lg.box)}`;
}

export const concept = {
  id: 'event-pass',
  name: 'Event pass',
  idea: 'The flyer is a ticket; the perforated stub carries the date and the QR.',
  templates: ['event'],
  grounds: ['light'],
  needs: {},
  variants: 4,
  css: `
.ep-lift { fill: var(--t-tint20); }
.ep-stub-p { fill: var(--t-primary); }
.ep-stub-s { fill: var(--t-surface-dark); }
.ep-ring { fill: none; stroke: var(--ep-ring); stroke-width: 1.5; }
.ep-ring-2 { fill: none; stroke: var(--ep-ring-2); stroke-width: 1.5; }
.ep-seam { fill: var(--t-deep); }
.ep-perf { fill: none; stroke: var(--t-second); stroke-width: 14; stroke-linecap: round; stroke-dasharray: 0.1 30; }
.ep-spark-2 { fill: var(--t-second); }
.ep-spark-3 { fill: var(--t-third); }
.ep-spark-d { fill: var(--t-primary); }
.flyer > .deco.ep-scene { width: var(--w); height: var(--h); }

.flyer.concept > .top.ep-top { align-items: center; }
.ep-kicker { margin-left: auto; padding-left: 32px; text-align: right; color: var(--ep-kick); text-wrap: balance; }

.ep-pass { flex: none; color: #FFFFFF; text-align: left; }
.ep-main { position: absolute; left: 0; top: 0; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; }
.ep-head { display: flex; flex-direction: column; align-items: flex-start; width: 100%; }
.ep-title { font-size: var(--ep-title); color: #FFFFFF; max-width: 100%; }
.ep-title .ep-tone { color: var(--ep-soft); }
.ep-desc { margin-top: 30px; max-width: 720px; font-size: 27px; line-height: 1.45; text-wrap: pretty; }
.ep-fields { display: flex; gap: 48px; width: 100%; }
.ep-field { flex: 1 1 0; min-width: 0; display: flex; align-items: flex-start; gap: 14px; }
.ep-field .icon { flex: none; width: 28px; height: 28px; margin-top: 2px; stroke: var(--ep-soft); stroke-width: 2.2; }
.ep-val { min-width: 0; font-size: 25px; font-weight: 700; line-height: 1.3; text-wrap: balance; }
.ep-seg { white-space: nowrap; }

.ep-stubtext { position: absolute; display: flex; color: #FFFFFF; }
.ep-stubtext .ep-field .icon { stroke: var(--ep-label); }
.ep-stubtext .ep-val { font-size: 23px; }
.ep-date { flex: none; display: flex; flex-direction: column; }
.ep-wd { padding-left: 0; font-size: 17px; color: var(--ep-label); }
.ep-day { font-size: 150px; font-weight: 800; letter-spacing: -.05em; line-height: .86; }
.ep-month { font-size: 34px; font-weight: 800; letter-spacing: -.01em; line-height: 1.1; }
.ep-dtext { font-size: 40px; font-weight: 800; letter-spacing: -.02em; line-height: 1.1; max-width: 300px; text-wrap: balance; }
.ep-qr { flex: none; background: #FFFFFF; padding: 12px; border-radius: 16px; }
.ep-qr img { width: 132px; height: 132px; image-rendering: pixelated; }
.ep-act { display: flex; flex-direction: column; gap: 22px; min-width: 0; }

/* Stub on the bottom: the date, the time and the call to action, the QR, in a row. */
.ep-stubtext.ep-bottom { flex-direction: row; align-items: center; justify-content: space-between; gap: 40px; }
.ep-bottom .ep-date { align-items: flex-start; }
.ep-bottom .ep-day { margin: 10px 0 6px -6px; }
.ep-bottom .ep-act { flex: 1 1 0; }
/* Stub on the right: the same, stacked on the stub's centre line. */
.ep-stubtext.ep-right { flex-direction: column; align-items: center; justify-content: space-between; text-align: center; }
.ep-right .ep-date { align-items: center; }
.ep-right .ep-wd { padding-left: var(--track-label); }
.ep-right .ep-day { font-size: 168px; margin: 14px 0 8px; }
.ep-right .ep-dtext { max-width: 100%; }
.ep-right .ep-act { align-items: center; width: 100%; gap: 26px; }
.ep-right .ep-field { flex: none; flex-direction: column; align-items: center; gap: 10px; width: 100%; }
.ep-right .ep-foot { gap: 24px; }

.s-story .ep-stubtext.ep-bottom { flex-wrap: wrap; align-content: space-between; }
.s-story .ep-bottom .ep-act { order: 3; flex: 1 1 100%; flex-direction: row; gap: 48px; padding-top: 28px; border-top: 2px solid var(--ep-label); }
.s-story .ep-bottom .ep-act .ep-field { flex: 0 1 auto; }
.s-story .ep-kicker { font-size: 22px; }
.s-story .ep-desc { max-width: 780px; font-size: 31px; }
.s-story .ep-field .icon { width: 32px; height: 32px; }
.s-story .ep-val { font-size: 28px; }
.s-story .ep-stubtext .ep-val { font-size: 27px; }
.s-story .ep-wd { font-size: 21px; }
.s-story .ep-day { font-size: 200px; }
.s-story .ep-right .ep-day { font-size: 190px; }
.s-story .ep-month { font-size: 44px; }
.s-story .ep-qr { padding: 14px; border-radius: 18px; }
.s-story .ep-qr img { width: 172px; height: 172px; }
`,
  render,
};
