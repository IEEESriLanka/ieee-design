// Route (spec 6.2, row 6): a dashed route through the agenda stops, ending in a ring. The
// flyer is a trail map: contour lines rise in a top corner behind the title, a road in the
// light tint carries the dashed route in the primary from a start dot through numbered stops
// (the event's highlights), and the route ends in a ring in the theme's second colour, the
// one accent, which holds the date. The ring sits on a pale glow with two fine halo rings;
// sparkles in the second and third colours sit at its edge.
//
// Stops: the variant asks for 3 or 4. They are the highlights first; if there are fewer,
// the venue and then the time are added as stops (and left out of the facts below); if there
// are more, the first ones are kept. With only 2 or 1 the route still runs, and with none it
// runs straight from the start dot to the ring.
//
// Print safe: the glows are opaque radial gradients that end exactly on white; every line is
// an opaque stroke; nothing is transparent.
//
// Variation axes (4 variants): the route curving left to right across the middle (even) or
// top to bottom down the left side (odd); 3 stops (0, 1) or 4 stops (2, 3).
import { esc, fitLines, inkOn, leadTone, lineBehind, parseDate, r2, sparkle, themeHex } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
const MX = 72;

/**
 * The stops on the route: the highlights, then the venue and the time, up to `want`.
 * @param {object} copy the event copy
 * @param {number} want 3 or 4
 * @returns {{text: string, caption: string, field: string}[]}
 */
export function routeStops(copy, want) {
  const clean = (v) => (typeof v === 'string' ? v.trim() : '');
  const stops = (Array.isArray(copy.highlights) ? copy.highlights : [])
    .map(clean)
    .filter(Boolean)
    .slice(0, want)
    .map((text) => ({ text, caption: '', field: '' }));
  for (const [field, caption] of [['venue', 'Venue'], ['time', 'Time']]) {
    if (stops.length < want && clean(copy[field])) stops.push({ text: clean(copy[field]), caption, field });
  }
  return stops;
}

/**
 * The colour for theme-coloured type on this concept's light ground (white and its pale
 * glow): the on-light ink, else the primary, else the deep, whichever first holds AA.
 * @param {{onLight: string, primary: string, deep: string, glowLight: string[]}} theme
 */
export function routeInk(theme) {
  return inkOn(['#FFFFFF', theme.glowLight[0]], [theme.onLight, theme.primary, theme.deep]);
}

/** A smooth path through points (Catmull-Rom as cubic Beziers). */
function smooth(pts) {
  if (pts.length < 2) return '';
  let d = `M${r2(pts[0][0])} ${r2(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] ?? pts[i];
    const [p1, p2] = [pts[i], pts[i + 1]];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${r2(c1[0])} ${r2(c1[1])} ${r2(c2[0])} ${r2(c2[1])} ${r2(p2[0])} ${r2(p2[1])}`;
  }
  return d;
}

/** Map contours: `k` closed, gently wavering rings about (cx, cy). */
function contours(cx, cy, k, r0, dr) {
  let out = '';
  for (let j = 0; j < k; j += 1) {
    const pts = [];
    for (let i = 0; i < 180; i += 1) {
      const a = (Math.PI * 2 * i) / 180;
      const wob = 1 + 0.07 * Math.sin(3 * a + j * 0.5) + 0.045 * Math.sin(5 * a + 1.3 + j * 0.3) + 0.03 * Math.cos(2 * a + j);
      const r = (r0 + dr * j) * wob;
      pts.push(`${r2(cx + r * Math.cos(a))},${r2(cy + r * 0.82 * Math.sin(a))}`);
    }
    out += `<polygon class="rt-contour${j % 3 === 2 ? ' rt-contour-b' : ''}" points="${pts.join(' ')}"/>`;
  }
  return out;
}

const GLOW = [[0, 'glow-light-0'], [0.6, 'glow-light-1'], [1, 'white']];
const stopsOf = (stops) =>
  stops.map(([o, v]) => `<stop offset="${o}" style="stop-color: ${v === 'white' ? '#FFFFFF' : `var(--t-${v})`}"/>`).join('');

export const concept = {
  id: 'route',
  name: 'Route',
  idea: 'A dashed route through the agenda stops, ending in a ring that holds the date.',
  templates: ['event'],
  ground: 'light',
  needs: ['highlights (3 or 4)'],
  variants: 4,
  css: `
.flyer { --logo-h: 72px; }
.rt-contour { fill: none; stroke: var(--rt-contour); stroke-width: 2; }
.rt-contour-b { stroke: var(--t-glow-light-0); stroke-width: 4; }
.rt-road { fill: none; stroke: var(--t-tint20); stroke-width: 26; stroke-linecap: round; stroke-linejoin: round; }
.rt-dash { fill: none; stroke: var(--t-primary); stroke-width: 7; stroke-linecap: round; stroke-dasharray: 18 16; }
.rt-start { fill: var(--t-deep); }
.rt-start-ring { fill: #FFFFFF; stroke: var(--t-deep); stroke-width: 4; }
.rt-node-o { fill: #FFFFFF; stroke: var(--t-primary); stroke-width: 4; }
.rt-node { fill: var(--t-deep); }
.rt-num { fill: #FFFFFF; font: 800 22px "Open Sans", sans-serif; letter-spacing: -.02em; }
.rt-halo { fill: none; stroke: var(--t-tint20); stroke-width: 2; }
.rt-ring { fill: #FFFFFF; stroke: var(--t-second); stroke-width: 20; }
.rt-ring-in { fill: none; stroke: var(--t-tint20); stroke-width: 2; }
.rt-spark-2 { fill: var(--t-second); }
.rt-spark-3 { fill: var(--t-third); }
.rt-spark-p { fill: var(--t-primary); }

.rt-layer { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
.rt-logo { position: absolute; left: ${MX}px; top: ${MX}px; }
.rt-head { position: absolute; left: ${MX}px; top: 214px; width: ${W - 2 * MX}px; display: flex; flex-direction: column; align-items: flex-start; text-align: left; color: var(--t-deep); }
.rt-title span { display: block; white-space: nowrap; }
.rt-title span { color: var(--rt-lead); }
.rt-title .rt-tone { color: var(--rt-ink); }
.rt-desc { margin-top: 26px; max-width: 780px; font-size: 28px; line-height: 1.4; text-wrap: pretty; }

.rt-stop { position: absolute; display: flex; flex-direction: column; gap: 6px; color: var(--t-deep); }
.rt-stop b { font-size: 28px; font-weight: 700; line-height: 1.22; text-wrap: balance; }
.rt-stop .label { padding-left: 0; font-size: 16px; color: var(--rt-ink); }
.rt-up { transform: translate(-50%, -100%); align-items: center; text-align: center; }
.rt-down { transform: translateX(-50%); align-items: center; text-align: center; }
.rt-up.rt-l, .rt-down.rt-l { align-items: flex-start; text-align: left; }
.rt-up.rt-r, .rt-down.rt-r { align-items: flex-end; text-align: right; }
.rt-side { transform: translateY(-50%); align-items: flex-start; text-align: left; }
.rt-side b { font-size: 30px; }

.rt-date { position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: var(--t-deep); transform: translate(-50%, -50%); }
.rt-date .label { font-size: 15px; color: var(--rt-ink); }
.rt-day { font-size: 104px; font-weight: 800; letter-spacing: -.05em; line-height: .9; margin: 4px 0 2px; }
.rt-month { font-size: 27px; font-weight: 800; letter-spacing: -.01em; line-height: 1.1; }
.rt-asis { font-size: 30px; font-weight: 800; line-height: 1.1; }

.rt-facts { position: absolute; display: flex; align-items: flex-end; gap: 36px; text-align: left; color: var(--t-deep); }
.rt-fields { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.rt-field { display: flex; flex-direction: column; gap: 5px; }
.rt-field .label { padding-left: 0; font-size: 15px; color: var(--rt-ink); }
.rt-field b { font-size: 25px; font-weight: 700; line-height: 1.25; }
.rt-field span:not(.label) { font-size: 21px; font-weight: 600; line-height: 1.3; }
.rt-qr { flex: none; background: #FFFFFF; border: 3px solid var(--t-tint20); border-radius: 18px; padding: 12px; }
.rt-qr img { width: 124px; height: 124px; image-rendering: pixelated; }
`,
  render(ctx) {
    const c = ctx.copy;
    const across = ctx.variant % 2 === 0;
    const want = ctx.variant < 2 ? 3 : 4;
    const stops = routeStops(c, want);
    const n = stops.length;
    const ink = routeInk(ctx.theme);
    const d = parseDate(c.date);

    // The route: the start dot, the stops, the ring.
    let start;
    let nodes;
    let ring;
    let path;
    let labels;
    if (across) {
      const B = 812;
      const A = 46;
      ring = { x: 852, y: 1128, r: 118 };
      start = [104, B];
      const x0 = n === 1 ? 540 : 256;
      const step = n > 1 ? (864 - x0) / (n - 1) : 0;
      // Counted from the last stop, the sides alternate up and down, so the last label sits
      // above the line, clear of the turn down to the ring. An up stop rides high, a down
      // stop low, so the line weaves between its labels.
      nodes = stops.map((s, i) => {
        const up = (n - 1 - i) % 2 === 0;
        return { ...s, x: x0 + step * i, y: up ? B - A : B + A, up };
      });
      const tail = n ? [[nodes[n - 1].x + 74, 920], [ring.x, ring.y - ring.r]] : [[ring.x, ring.y - ring.r]];
      path = smooth([start, ...nodes.map((p) => [p.x, p.y]), ...tail]);
      const w = n > 1 ? Math.min(380, 2 * step - 64) : 420;
      // A label is centred on its stop; one pushed in from the margin keeps its text on the
      // stop's side, aligned to the edge nearest the stop.
      labels = nodes.map((p) => {
        const left = Math.max(MX + w / 2, Math.min(W - MX - w / 2, p.x));
        const align = left > p.x + 12 ? ' rt-l' : left < p.x - 12 ? ' rt-r' : '';
        const top = p.up ? p.y - 52 : p.y + 52;
        return `<div class="rt-stop ${p.up ? 'rt-up' : 'rt-down'}${align}" style="left: ${r2(left)}px; top: ${top}px; width: ${r2(w)}px">${p.caption ? `<span class="label">${esc(p.caption)}</span>` : ''}<b>${esc(p.text)}</b></div>`;
      });
    } else {
      ring = { x: 196, y: 1134, r: 118 };
      start = [146, 628];
      const y0 = 712;
      const y1 = 944;
      const step = n > 1 ? (y1 - y0) / (n - 1) : 0;
      // The stops ride one long bow out to the right, so the route reads as a curve.
      nodes = stops.map((s, i) => ({ ...s, x: 160 + 84 * Math.sin((Math.PI * (i + 1)) / (n + 1)), y: n === 1 ? (y0 + y1) / 2 : y0 + step * i }));
      path = smooth([start, ...nodes.map((p) => [p.x, p.y]), [ring.x, ring.y - ring.r]]);
      labels = nodes.map((p) => `<div class="rt-stop rt-side" style="left: 318px; top: ${r2(p.y)}px; width: ${W - MX - 318}px">${p.caption ? `<span class="label">${esc(p.caption)}</span>` : ''}<b>${esc(p.text)}</b></div>`);
    }

    // Contours rise in the corner away from the route's start, behind the title.
    const map = across ? contours(1010, 170, 8, 70, 46) : contours(1000, 520, 8, 70, 46);
    const sparks = across
      ? [[ring.x + 132, ring.y - 118, 26, 'rt-spark-3'], [ring.x - 150, ring.y + 96, 12, 'rt-spark-2'], [ring.x + 138, ring.y + 82, 9, 'rt-spark-p'], [1008, 556, 11, 'rt-spark-p']]
      : [[ring.x + 140, ring.y - 112, 26, 'rt-spark-3'], [ring.x - 118, ring.y - 140, 11, 'rt-spark-2'], [ring.x + 128, ring.y + 98, 9, 'rt-spark-p'], [990, 640, 12, 'rt-spark-2']];

    // The contours run behind the title and the description, so they are a shade those hold AA on.
    const contour = lineBehind(ctx.theme, [ink, themeHex(ctx.theme, leadTone(ctx.theme, ink)), ctx.theme.deep], ['tint20', 'glow-light-1', 'tint10']);
    const scene = `<svg class="scene" style="--rt-contour: var(--t-${contour})" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs>
<radialGradient id="rt-glow" cx="0.5" cy="0.5" r="0.5">${stopsOf(GLOW)}</radialGradient>
</defs>
<ellipse fill="url(#rt-glow)" cx="${across ? 1010 : 1000}" cy="${across ? 170 : 520}" rx="640" ry="560"/>
<ellipse fill="url(#rt-glow)" cx="${ring.x}" cy="${ring.y}" rx="330" ry="300"/>
${map}
<circle class="rt-halo" cx="${ring.x}" cy="${ring.y}" r="${ring.r + 62}"/>
<path class="rt-road" d="${path}"/>
<path class="rt-dash" d="${path}"/>
<circle class="rt-start-ring" cx="${start[0]}" cy="${start[1]}" r="18"/>
<circle class="rt-start" cx="${start[0]}" cy="${start[1]}" r="9"/>
${nodes.map((p, i) => `<circle class="rt-node-o" cx="${r2(p.x)}" cy="${r2(p.y)}" r="31"/><circle class="rt-node" cx="${r2(p.x)}" cy="${r2(p.y)}" r="23"/><text class="rt-num" x="${r2(p.x)}" y="${r2(p.y + 8)}" text-anchor="middle">${i + 1}</text>`).join('')}
<circle class="rt-ring" cx="${ring.x}" cy="${ring.y}" r="${ring.r}"/>
<circle class="rt-ring-in" cx="${ring.x}" cy="${ring.y}" r="${ring.r + 20}"/>
${d.day || String(c.date ?? '').trim() ? '' : `<path class="rt-spark-3" d="${sparkle(ring.x, ring.y, 40)}"/>`}
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(x, y, r)}"/>`).join('')}
</svg>`;

    // The title: two tone, the deep then the theme ink.
    const fit = fitLines(c.title, { width: W - 2 * MX, height: 236, max: 118, most: 3 });
    const half = Math.ceil(fit.lines.length / 2);
    const title = fit.lines.map((l, i) => `<span class="${i >= half ? 'rt-tone' : ''}">${esc(l)}</span>`).join('');
    const desc = String(c.description ?? '').trim();

    // The date in the ring: the day and month if the copy has a date we can read, else the
    // date as written, else nothing (a sparkle fills the ring).
    const raw = String(c.date ?? '').trim();
    let date = '';
    if (d.day) {
      date = `${d.weekday ? `<p class="label">${esc(d.weekday)}</p>` : ''}<p class="rt-day">${esc(d.day)}</p>${d.month ? `<p class="rt-month">${esc([d.monthShort, d.year].filter(Boolean).join(' '))}</p>` : ''}`;
    } else if (raw) {
      const f = fitLines(raw, { width: 150, height: 110, max: 40, most: 3, em: 0.6 });
      date = `<p class="rt-asis" style="font-size: ${f.size}px">${f.lines.map(esc).join('<br>')}</p>`;
    }
    const dateHtml = date ? `<div class="rt-date" style="left: ${ring.x}px; top: ${ring.y}px; width: ${2 * ring.r - 50}px">${date}</div>` : '';

    // The facts: time and venue unless they are stops, how to register, the QR.
    const used = new Set(stops.map((s) => s.field));
    const field = (label, value, sub) => (String(value ?? '').trim() ? `<div class="rt-field"><span class="label">${label}</span><b>${esc(value)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>` : '');
    const fields = [
      used.has('time') ? '' : field('Time', c.time),
      used.has('venue') ? '' : field('Venue', c.venue),
      field('Register', c.cta, c.link),
    ].join('');
    const qr = c.qr ? `<div class="rt-qr"><img src="${esc(c.qr)}" alt="QR code"></div>` : '';
    const facts = across
      ? `<div class="rt-facts" style="left: ${MX}px; bottom: 64px; width: ${ring.x - ring.r - 80 - MX}px">${qr}<div class="rt-fields">${fields}</div></div>`
      : `<div class="rt-facts" style="left: ${ring.x + ring.r + 72}px; right: ${MX}px; bottom: 64px; justify-content: space-between"><div class="rt-fields">${fields}</div>${qr}</div>`;

    return `${scene}
<img class="logo rt-logo" src="${esc(ctx.logo)}" alt="Unit logo">
<div class="rt-head" style="--rt-ink: ${ink}; --rt-lead: var(--t-${leadTone(ctx.theme, ink)})">
  <h1 class="hero rt-title" style="font-size: ${fit.size}px">${title}</h1>
  ${desc ? `<p class="rt-desc">${esc(desc)}</p>` : ''}
</div>
<div class="rt-layer" style="--rt-ink: ${ink}">
${labels.join('\n')}
${dateHtml}
${facts}
</div>`;
  },
};
