// Spotlight (spec 6.2, row 1): light beams from above onto the title or the speaker.
// A dark stage. A beam falls from above the top edge onto the subject (the title, or the
// speaker's cut-out), brightest at the lamp and fading to the ground at the floor line; the
// subject stands in a halo of spill light; the lit pool on the stage apron below carries the
// facts. The stage's floor line is the one line in the theme's second colour; a sparkle in
// the third colour (or the second, where the third is too faint to show on the lit beam)
// completes the theme's set.
//
// Print safe: every beam, halo and pool is an opaque gradient that ends exactly on the
// ground, --t-deep. Layers are painted dimmest first, and each is at least as bright as the
// layers beneath it wherever they overlap, so no seam shows: halo, fill beam, main beam,
// core. Where white type stands on a light (teal's brightest shades fail AA with white),
// every stop from half way down the beam is held to the dark glow's core (`whiteStops`), and
// the secondary type turns white where the theme's on-dark would fall under AA (`softInk`).
//
// Variation axes (4 variants): the main beam comes from the left (even) or the right (odd);
// one beam (0, 1) or two (2, 3), the second a dimmer fill light from the other side.
import { contrast, darkGlow, esc, fitSize, r2, softInk, sparkle, splitTwo, whiteStops } from './parts.js';

const W = 1080;
const H = 1350;
const MX = 72;
const TEXT_W = W - 2 * MX;

const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k });
const pt = (p) => `${r2(p.x)},${r2(p.y)}`;
const stopsOf = (stops) => stops.map(([o, v]) => `<stop offset="${r2(o)}" style="stop-color: var(--t-${v})"/>`).join('');

/**
 * One beam: a wedge from the lamp S through the target T, `w0` half wide at S and `w1` at
 * T, filled along its axis with `stops` from S to the point where the axis meets the floor,
 * then the ground beyond (the last stop is always deep), or to `fadeAt` px from S when set.
 */
function beam(id, S, T, floorY, { w0, w1, stops, fadeAt = null }) {
  const len = Math.hypot(T.x - S.x, T.y - S.y);
  const d = { x: (T.x - S.x) / len, y: (T.y - S.y) / len };
  const n = { x: -d.y, y: d.x };
  const fade = fadeAt ?? (floorY - S.y) / d.y;
  const reach = fade + 400;
  const width = (k) => w0 + ((w1 - w0) * k) / len;
  const E = add(S, d, reach);
  const F = add(S, d, fade);
  const wedge = [add(S, n, w0), add(E, n, width(reach)), add(E, n, -width(reach)), add(S, n, -w0)];
  const t = len / fade;
  const grad = `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r2(S.x)}" y1="${r2(S.y)}" x2="${r2(F.x)}" y2="${r2(F.y)}">${stopsOf(stops(t))}</linearGradient>`;
  return { grad, shape: `<polygon fill="url(#${id})" points="${wedge.map(pt).join(' ')}"/>` };
}

// Stops as functions of t, the target's place along the beam (0 is the lamp, 1 the floor).
// Each layer is at least as bright as the one beneath it at every point.
const MAIN = (t) => [[0, 'primary'], [t * 0.55, 'border-dark'], [t, 'glow-dark-0'], [(t + 1) / 2, 'glow-dark-1'], [0.94, 'glow-dark-2'], [1, 'deep']];
const CORE = (t) => [[0, 'tint20'], [t * 0.22, 'primary'], [t, 'border-dark'], [(t + 1) / 2, 'glow-dark-0'], [0.94, 'glow-dark-1'], [1, 'deep']];
// The fill light meets the halo's heart at the target with the halo's own colour.
const FILL = (t) => [[0, 'border-dark'], [t, 'glow-dark-3'], [(t + 1) / 2, 'glow-dark-1'], [0.94, 'glow-dark-2'], [1, 'deep']];
// Spill light round the subject, dimmer than the beam that crosses it.
const HALO = [[0, 'glow-dark-3'], [0.4, 'glow-dark-1'], [0.68, 'glow-dark-4'], [0.86, 'glow-dark-2'], [1, 'deep']];
// The pool where the beam lands on the stage floor.
const POOL = [[0, 'border-dark'], [0.3, 'glow-dark-0'], [0.55, 'glow-dark-1'], [0.78, 'glow-dark-2'], [1, 'deep']];

/** An open arc on (cx, cy) radius r, from a0 to a1 degrees (0 is up, clockwise). */
function arc(cx, cy, r, a0, a1) {
  const at = (a) => ({ x: cx + r * Math.sin((a * Math.PI) / 180), y: cy - r * Math.cos((a * Math.PI) / 180) });
  const large = (((a1 - a0) % 360) + 360) % 360 > 180 ? 1 : 0;
  return `M${pt(at(a0))}A${r} ${r} 0 ${large} 1 ${pt(at(a1))}`;
}

/**
 * The scene behind the copy: halo, beams, rim, rings and sparkles, down to the floor line.
 * @param {object} o
 * @param {{x:number,y:number}} o.target where the beams aim (the title or the face)
 * @param {{cy:number, rx:number, ry:number}} o.halo spill light, centred on x 540
 * @param {object} o.theme the theme's palette, for the stops white type stands on
 * @param {number} o.floor the floor line's y
 * @param {'left'|'right'} o.side where the main beam comes from
 * @param {number} o.beams 1 or 2
 * @param {{cy:number, r:number}|null} o.ring a fine ring arc round the subject
 * @param {Array<[number, number, number, string]>} o.sparks x, y, arm and class, for a left beam
 */
function scene(o) {
  const { target, halo, floor, side, beams, ring, sparks, lamp, theme } = o;
  const flip = (p) => (side === 'left' ? p : { x: W - p.x, y: p.y });
  // The type stands from half way down the beam, so the stops from there are held for white.
  const lit = (stops) => (t) => whiteStops(theme, stops(t), 0.5 * t);
  const S1 = flip(lamp);
  const main = beam('sl-main', S1, target, floor, { w0: 30, w1: o.wide ?? 280, stops: lit(MAIN) });
  const core = beam('sl-core', S1, target, floor, { w0: 8, w1: 84, stops: lit(CORE) });
  let fill = null;
  if (beams === 2) {
    const S2 = flip({ x: W - lamp.x + 200, y: lamp.y - 40 });
    fill = beam('sl-fill', S2, { x: target.x, y: halo.cy }, floor, { w0: 14, w1: 120, stops: lit(FILL) });
  }
  const layers = [fill, main, core].filter(Boolean);
  const rings = ring
    ? `<circle class="sl-dots" cx="540" cy="${ring.cy}" r="${ring.r + 44}"/><path class="sl-arc" d="${side === 'left' ? arc(540, ring.cy, ring.r, 28, 292) : arc(540, ring.cy, ring.r, 68, 332)}"/>`
    : '';
  const sparkles = sparks
    .map(([x, y, r, cls]) => {
      const p = flip({ x, y });
      return `<path class="${cls}" d="${sparkle(r2(p.x), r2(p.y), r)}"/>`;
    })
    .join('');
  return `<svg class="scene" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs>${layers.map((l) => l.grad).join('')}<radialGradient id="sl-halo">${stopsOf(whiteStops(theme, HALO))}</radialGradient></defs>
<ellipse fill="url(#sl-halo)" cx="540" cy="${halo.cy}" rx="${halo.rx}" ry="${halo.ry}"/>
${fill ? fill.shape : ''}${main.shape}${core.shape}
${rings}${sparkles}
</svg>`;
}

/** The stage apron from the floor line down: a lit pool under the subject and two floor rings. */
function apron(floor, rings, theme) {
  const h = H - floor;
  return `<svg class="sl-apron" style="top: ${floor}px" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" aria-hidden="true">
<defs><radialGradient id="sl-pool">${stopsOf(whiteStops(theme, POOL))}</radialGradient></defs>
<rect class="sl-floor" x="0" y="0" width="${W}" height="${h}"/>
<ellipse fill="url(#sl-pool)" cx="540" cy="0" rx="560" ry="250"/>
${rings ? `<ellipse class="sl-floor-ring" cx="540" cy="0" rx="${rings.rx}" ry="${rings.ry}"/>
<ellipse class="sl-floor-dots" cx="540" cy="0" rx="${rings.rx + 44}" ry="${rings.ry + 40}"/>` : ''}
<line class="sl-floor-line" x1="0" y1="1" x2="${W}" y2="1"/>
</svg>`;
}

/** "Saturday, 13 March 2027" as ["Saturday", "13 March 2027"]. */
function dayAndDate(text) {
  const m = /^\s*([A-Za-z]+),\s*(.+)$/.exec(text ?? '');
  return m ? [m[1], m[2]] : ['', text ?? ''];
}

/**
 * The big sparkle: the third where it is a colour of its own and shows (2.2:1) on both the
 * deep and the beam's lit core, else the second on the same terms (the WIE blue and the SIGHT
 * red sink into the beam; the second shows), else white.
 */
function sparkClass(ctx) {
  const t = ctx.theme;
  const lit = darkGlow(t).hex;
  const shows = (c) => contrast(c, t.deep) >= 2.2 && contrast(c, lit) >= 2.2;
  if (t.third.toUpperCase() === t.second.toUpperCase()) return 'sl-spark';
  if (shows(t.third)) return 'sl-spark-3';
  return shows(t.second) ? 'sl-spark-2' : 'sl-spark';
}
/** The attribute that sets the secondary type colour on a block of copy. */
const soft = (ctx) => `style="--sl-soft: ${softInk(ctx.theme)}"`;
const logoSlot = (ctx) => `<div class="logo-slot"><img class="logo" src="${esc(ctx.logo)}" alt="Unit logo"></div>`;

function eventBody(ctx, side, beams) {
  const c = ctx.copy;
  const floor = 800;
  const lines = splitTwo(c.title);
  const size = fitSize(lines, TEXT_W, 150);
  const [day, date] = dayAndDate(c.date);
  const title = lines.map((l, i) => `<span class="${i ? 'sl-tone' : ''}">${esc(l)}</span>`).join('');
  const qr = c.qr ? `<div class="sl-qr"><img src="${esc(c.qr)}" alt="QR code"></div>` : '';
  const sparks = [
    // Above and below the title band only: a long title runs the full width.
    [930, 252, 24, sparkClass(ctx)],
    [136, 722, 11, 'sl-spark'],
    [992, 704, 8, 'sl-spark-dim'],
    [92, 262, 8, 'sl-spark-dim'],
  ];
  return `${scene({ target: { x: 540, y: 430 }, halo: { cy: 440, rx: 620, ry: 380 }, floor, side, beams, ring: null, sparks, lamp: { x: 140, y: -330 }, theme: ctx.theme })}
${apron(floor, { rx: 486, ry: 236 }, ctx.theme)}
${logoSlot(ctx)}
<div class="sl-stage" ${soft(ctx)}>
  <h1 class="hero sl-title" style="font-size: ${size}px">${title}</h1>
  <p class="sl-desc">${esc(c.description)}</p>
</div>
<div class="sl-facts" style="top: ${floor + 50}px; --sl-soft: ${softInk(ctx.theme)}">
  <p class="label">${esc([day, c.time].filter(Boolean).join('  ·  '))}</p>
  <p class="sl-date">${esc(date)}</p>
  <p class="sl-venue">${esc(c.venue)}</p>
</div>
<div class="sl-act" ${soft(ctx)}>
  <div class="sl-cta"><span class="label">Join us</span><b>${esc(c.cta)}</b></div>
  ${qr}
  <div class="sl-link"><span class="label">Details</span><b>${esc(c.link)}</b></div>
</div>`;
}

function personBody(ctx, side, beams) {
  const c = ctx.copy;
  const floor = 846;
  const nameSize = fitSize([c.name], TEXT_W, 92, 0.6);
  const [day, date] = dayAndDate(c.date);
  const sparks = [
    [868, 268, 22, sparkClass(ctx)],
    [140, 520, 12, 'sl-spark'],
    [960, 700, 9, 'sl-spark-dim'],
    [205, 300, 8, 'sl-spark-dim'],
  ];
  return `${scene({ target: { x: 540, y: 420 }, halo: { cy: 460, rx: 400, ry: 400 }, floor, side, beams, ring: { cy: 460, r: 300 }, sparks, lamp: { x: 150, y: -300 }, wide: 240, theme: ctx.theme })}
<img class="sl-cutout" src="${esc(c.photo)}" alt="${esc(c.name)}">
${apron(floor, null, ctx.theme)}
${logoSlot(ctx)}
<div class="sl-person" style="top: ${floor + 34}px; --sl-soft: ${softInk(ctx.theme)}">
  <h1 class="sl-name" style="font-size: ${nameSize}px">${esc(c.name)}</h1>
  <p class="sl-role">${esc(c.role)}</p>
  <p class="sl-topic">${esc(c.topic)}</p>
  <p class="label sl-when">${esc(c.eventTitle)}</p>
  <p class="sl-meta"><span>${esc(day)} ${esc(date)}</span><i></i><span>${esc(c.time)}</span><i></i><span>${esc(c.venue)}</span></p>
</div>
<p class="label sl-foot" ${soft(ctx)}>${esc(c.unit)}<i></i>${esc(c.web)}</p>`;
}

export const concept = {
  id: 'spotlight',
  name: 'Spotlight',
  idea: 'Light beams from above onto the title or the speaker.',
  templates: ['event', 'person'],
  ground: 'dark',
  needs: ['cut-out (person)'],
  variants: 4,
  css: `
.flyer { --logo-h: 72px; }
.sl-arc { fill: none; stroke: var(--t-on-dark); stroke-width: 2.5; stroke-linecap: round; }
.sl-dots { fill: none; stroke: var(--t-border-dark); stroke-width: 3; stroke-dasharray: 1 13; stroke-linecap: round; }
.sl-spark { fill: #FFFFFF; }
.sl-spark-3 { fill: var(--t-third); }
.sl-spark-2 { fill: var(--t-second); }
.sl-spark-dim { fill: var(--t-on-dark); }

.flyer > .sl-apron { position: absolute; left: 0; }
.sl-floor { fill: var(--t-deep); }
.sl-floor-line { stroke: var(--t-second); stroke-width: 2; }
.sl-floor-ring { fill: none; stroke: var(--t-border-dark); stroke-width: 2; }
.sl-floor-dots { fill: none; stroke: var(--t-border-dark); stroke-width: 3; stroke-dasharray: 1 12; stroke-linecap: round; }

.sl-stage { position: absolute; left: 72px; right: 72px; top: 216px; height: 560px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 36px; }
.sl-title { display: flex; flex-direction: column; align-items: center; color: #FFFFFF; }
.sl-title .sl-tone { color: var(--sl-soft); }
.sl-desc { font-size: 29px; line-height: 1.42; color: #FFFFFF; max-width: 780px; text-wrap: balance; }

.sl-facts { position: absolute; left: 72px; right: 72px; display: flex; flex-direction: column; align-items: center; }
.sl-facts .label, .sl-act .label { color: var(--sl-soft); }
.sl-date { margin-top: 12px; font-size: 70px; font-weight: 800; letter-spacing: -.025em; line-height: 1.05; }
.sl-venue { margin-top: 10px; font-size: 27px; font-weight: 600; }

.sl-act { position: absolute; left: 72px; right: 72px; bottom: 80px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 32px; }
.sl-cta, .sl-link { display: flex; flex-direction: column; gap: 8px; }
.sl-cta { align-items: flex-end; text-align: right; }
.sl-link { align-items: flex-start; text-align: left; }
.sl-cta .label { padding-left: 0; margin-right: calc(-1 * var(--track-label)); }
.sl-link .label { padding-left: 0; }
.sl-cta b, .sl-link b { font-size: 25px; font-weight: 700; line-height: 1.25; text-wrap: balance; }
.sl-link b { white-space: nowrap; }
.sl-qr { background: #FFFFFF; padding: 12px; border-radius: 14px; }
.sl-qr img { width: 128px; height: 128px; image-rendering: pixelated; }

.sl-cutout { position: absolute; left: 260px; top: 196px; width: 560px; height: 700px; object-fit: contain; object-position: 50% 100%; }
.sl-person { position: absolute; left: 72px; right: 72px; display: flex; flex-direction: column; align-items: center; }
.sl-name { font-weight: 800; letter-spacing: -.03em; line-height: 1; color: #FFFFFF; }
.sl-role { margin-top: 16px; font-size: 26px; font-weight: 600; color: var(--sl-soft); }
.sl-topic { margin-top: 34px; font-size: 40px; font-weight: 300; line-height: 1.2; color: #FFFFFF; max-width: 880px; text-wrap: balance; }
.sl-when { margin-top: 40px; color: var(--sl-soft); }
.sl-meta { margin-top: 12px; font-size: 24px; font-weight: 600; line-height: 1.3; display: flex; align-items: center; gap: 16px; flex-wrap: wrap; justify-content: center; }
.sl-foot { position: absolute; left: 72px; right: 72px; bottom: 72px; display: flex; align-items: center; justify-content: center; gap: 18px; font-size: 17px; color: var(--sl-soft); }
.sl-foot i, .sl-meta i { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--sl-soft); }
`,
  render(ctx) {
    const side = ctx.variant % 2 === 0 ? 'left' : 'right';
    const beams = ctx.variant >= 2 ? 2 : 1;
    return ctx.template === 'person' ? personBody(ctx, side, beams) : eventBody(ctx, side, beams);
  },
};
