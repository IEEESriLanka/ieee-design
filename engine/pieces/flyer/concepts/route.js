// Route (spec 6.2, row 6): a dashed route through the agenda stops, ending in a ring. The
// flyer is a trail map: contour lines rise in a top corner behind the title, a road in the
// light tint carries the dashed route in the primary from a start dot through numbered stops,
// and the route ends in a ring in the theme's second colour, the one accent, which holds the
// date. The ring sits on a pale glow with a fine halo; sparkles in the second and third
// colours sit at its edge, never on a label.
//
// Stops (`routeStops`): the event's highlights, as many as the variant asks for (3 or 4); with
// fewer, the venue and then the time are added as stops (and left out of the facts). With no
// highlights, the date, the venue and the call to action are the stops. The facts at the foot
// carry what is not a stop: the time, the venue, the call to action and the link, each with
// the engine's line icon, and the QR.
//
// Print safe: the glows are opaque radial gradients that end exactly on white; every line is
// an opaque stroke; nothing is transparent.
//
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: a taller head with a larger title, a deeper weave between the stops, larger
// stops, ring and facts. A partner band (150 px) lifts the foot 64 px clear of it, and the
// ring and the stop labels come down a size so the head keeps its room (`routeLayout`).
//
// Variation axes (4 variants): the route curving left to right across the middle (even) or
// top to bottom down the left side (odd); 3 stops (0, 1) or 4 stops (2, 3).
import { fitLines, inkOn, leadTone, lineBehind, parseDate, r2, sparkle, themeHex } from './parts.js';
import { esc, icon } from '../../../parts.js';
import { INK, linkSegments, toneHtml, toneSize, twoTone } from './type.js';

const W = 1080;
const MX = 72;
const LH = 1.22;

/** The sizes the layout and the type take, by size and whether a partner band is drawn. */
const POST = { logoTop: 72, headTop: 214, nodeR: 31, ring: 118, ringFoot: 40, label: 28, side: 30, A: 46, gap: 52, span: 232, title: 118, desc: 28, kick: 19, val: 25, sub: 21, qr: 124, day: 104, month: 27, wd: 15, bottom: 64, road: 26, dash: 7, num: 22 };
const STORY = { logoTop: 120, headTop: 330, nodeR: 36, ring: 150, ringFoot: 48, label: 34, side: 36, A: 80, gap: 62, span: 380, title: 150, desc: 32, kick: 22, val: 28, sub: 23, qr: 148, day: 132, month: 34, wd: 18, bottom: 120, road: 32, dash: 9, num: 26 };
const sizes = (story, band) => (story
  ? (band ? { ...STORY, ring: 132, label: 32, side: 34, A: 64, gap: 58, span: 340, day: 116, month: 30 } : STORY)
  : (band ? { ...POST, ring: 96, ringFoot: 34, label: 25, side: 28, A: 38, gap: 46, span: 180, day: 84, month: 23, wd: 14 } : POST));

const clean = (v) => (typeof v === 'string' ? v.trim() : '');
/** The longest venue or time, in characters, that pads the highlights as a stop. */
export const PAD_MAX = 40;

/**
 * The stops on the route, each with the brief field it shows (its edit path): the highlights
 * first, up to `want`; with fewer, the venue and then the time, each only if it is short
 * enough for a stop's label (PAD_MAX characters; a longer one stays in the facts, where it has
 * the room); with no highlights at all, the date, the venue and the call to action (whichever
 * the brief has).
 * @param {object} copy the event copy
 * @param {number} want 3 or 4
 * @returns {{text: string, field: string}[]}
 */
export function routeStops(copy, want) {
  const stops = (Array.isArray(copy.highlights) ? copy.highlights : [])
    .map((h, i) => ({ text: clean(h), field: `highlights[${i}]` }))
    .filter((s) => s.text)
    .slice(0, want);
  const add = (fields, most, longest = Infinity) => {
    for (const field of fields) {
      const text = clean(copy[field]);
      if (stops.length < most && text && text.length <= longest) stops.push({ text, field });
    }
  };
  if (stops.length) add(['venue', 'time'], want, PAD_MAX);
  else add(['date', 'venue', 'cta'], 3);
  return stops;
}

/**
 * The colour for theme-coloured type on this concept's light ground (white and its pale
 * glow): the on-light ink, else the primary, else the deep, whichever first holds AA.
 * @param {{onLight: string, primary: string, deep: string, glowLight: string[]}} theme
 */
export function routeInk(theme) {
  return inkOn(['#FFFFFF', theme.glowLight[0], theme.glowLight[1]], [theme.onLight, theme.primary, theme.deep]);
}

/**
 * Where the route's parts sit, from the flyer's height, the partner band's (0 with none), the
 * variant and the number of stops. Boxes are {l, t, r, b} in px from the flyer's top left.
 * The head (kicker, title, description), the map (the stop labels) and the foot (the facts
 * and the date in the ring) stack down the page; the stops and the ring are drawn in the art.
 * @param {number} height 1350 (post) or 1920 (story)
 * @param {number} band the partner band's height, or 0
 * @param {number} variant 0 to 3
 * @param {number} n the number of stops, 0 to 4
 * @param {number} [need] the height the head's copy needs; in a story, the height the head
 *   does not need goes to the weave between the stops (up to 70 px more swing each way), so
 *   no empty band opens under the head
 */
export function routeLayout(height, band, variant, n, need = Infinity) {
  const story = height > 1350;
  const s = sizes(story, band);
  const across = variant % 2 === 0;
  const zone = s.logoTop + 72 + 36;
  const footBottom = height - (band ? band + 64 : s.bottom);
  const R = s.ring;
  let ring;
  let start;
  let nodes;
  let labels;
  let headBottom;
  let sparks;
  let facts;
  if (across) {
    ring = { x: story ? 840 : 852, y: footBottom - (R + s.ringFoot), r: R };
    const footTop = ring.y - R - 10;
    const labelH = Math.ceil(2 * s.label * LH + INK * s.label);
    const room = footTop - 12 - 2 * (s.A + s.gap + labelH) - (story ? 50 : 28) - s.headTop;
    const A = s.A + (story ? Math.max(0, Math.min(70, (room - need - 60) / 2)) : 0);
    const B = footTop - 12 - (A + s.gap + labelH);
    headBottom = B - A - s.gap - labelH - (story ? 50 : 28);
    start = [104, B];
    const x0 = n === 1 ? 540 : 256;
    const xN = story ? 840 : 864;
    const step = n > 1 ? (xN - x0) / (n - 1) : 0;
    // Counted from the last stop, the sides alternate up and down, so the last label sits
    // above the line, clear of the turn down to the ring. An up stop rides high, a down stop
    // low, so the line weaves between its labels.
    nodes = Array.from({ length: n }, (_, i) => {
      const up = (n - 1 - i) % 2 === 0;
      return { x: x0 + step * i, y: up ? B - A : B + A, up };
    });
    const w = n > 1 ? Math.min(story ? 420 : 380, 2 * step - 64) : 420;
    // A label is centred on its stop; one pushed in from the margin keeps its text on the
    // stop's side, aligned to the edge nearest the stop.
    labels = nodes.map((p) => {
      const cx = Math.max(MX + w / 2, Math.min(W - MX - w / 2, p.x));
      const t = p.up ? p.y - s.gap - labelH : p.y + s.gap;
      return { l: cx - w / 2, r: cx + w / 2, t, b: t + labelH, up: p.up, align: cx > p.x + 12 ? 'l' : cx < p.x - 12 ? 'r' : 'c' };
    });
    facts = { l: MX, r: ring.x - R - 60, t: footTop, b: footBottom };
    sparks = [
      [ring.x + R + 14, ring.y - R + 6, 26, 'rt-spark-3'],
      [ring.x - R - 34, ring.y + R - 24, 12, 'rt-spark-2'],
      [ring.x + R + 22, ring.y + R - 40, 9, 'rt-spark-p'],
      [W - 36, B - A - s.gap - 24, 11, 'rt-spark-p'],
    ];
  } else {
    ring = { x: story ? 210 : 196, y: footBottom - (R + (story ? 40 : 34)), r: R };
    const footTop = ring.y - R - 10;
    const step = n > 1 ? s.span / (n - 1) : 0;
    const sideH = Math.min(Math.ceil(2 * s.side * LH + INK * s.side), n > 1 ? Math.floor(step - 6) : Infinity);
    const y1 = footTop - 12 - Math.ceil(Math.max(sideH, 2 * s.nodeR) / 2);
    const y0 = y1 - s.span;
    start = [ring.x - 50, y0 - (story ? 110 : 84)];
    headBottom = start[1] - 18 - (story ? 60 : 40);
    // The stops ride one long bow out to the right, so the route reads as a curve.
    nodes = Array.from({ length: n }, (_, i) => ({
      x: (story ? 176 : 160) + (story ? 100 : 84) * Math.sin((Math.PI * (i + 1)) / (n + 1)),
      y: n === 1 ? (y0 + y1) / 2 : y0 + step * i,
    }));
    const lx = story ? 340 : 318;
    labels = nodes.map((p) => ({ l: lx, r: W - MX, t: p.y - sideH / 2, b: p.y + sideH / 2, side: true }));
    facts = { l: ring.x + R + 60, r: W - MX, t: footTop, b: footBottom };
    sparks = [
      [ring.x + R + 26, ring.y - R + 8, 26, 'rt-spark-3'],
      [ring.x - R + 10, ring.y - R - 26, 11, 'rt-spark-2'],
      [ring.x + R + 12, ring.y + R - 24, 9, 'rt-spark-p'],
      [W - 50, start[1] + 10, 12, 'rt-spark-2'],
    ];
  }
  const footTop = ring.y - R - 10;
  const date = { l: ring.x - (R - 25), r: ring.x + (R - 25), t: ring.y - (R - 20), b: ring.y + (R - 20) };
  return {
    story, across, s, zone, nodeR: s.nodeR, ring, start, nodes, labels, sparks, date, facts,
    head: { l: MX, r: W - MX, t: s.headTop, b: headBottom },
    map: { l: MX, r: W - MX, t: headBottom, b: footTop },
    foot: { l: MX, r: W - MX, t: footTop, b: footBottom },
  };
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

/** The icon a stop that is not a highlight carries, by its field. */
const GLYPH = { date: 'calendar', time: 'clock', venue: 'pin', cta: 'arrow' };

const GLOW = [[0, 'glow-light-0'], [0.6, 'glow-light-1'], [1, 'white']];
const stopsOf = (stops) =>
  stops.map(([o, v]) => `<stop offset="${o}" style="stop-color: ${v === 'white' ? '#FFFFFF' : `var(--t-${v})`}"/>`).join('');

/** The trail map behind the copy: glows, contours, the road and route, the stops, the ring. */
function scene({ L, H, theme, ink, path, dated }) {
  const { s, ring, start, nodes, story } = L;
  const centre = L.across ? { x: 1010, y: story ? 250 : 170 } : { x: 1000, y: L.head.b - 60 };
  const map = contours(centre.x, centre.y, story ? 9 : 8, story ? 80 : 70, story ? 52 : 46);
  // The contours run behind the title and the copy, so they are a shade those hold AA on.
  const contour = lineBehind(theme, [ink, themeHex(theme, leadTone(theme, ink)), theme.deep], ['tint20', 'glow-light-1', 'tint10']);
  const dot = story ? 22 : 18;
  return `<div class="deco rt-scene" aria-hidden="true"><svg style="--rt-contour: var(--t-${contour}); --rt-road: ${s.road}px; --rt-dash: ${s.dash}px" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<radialGradient id="rt-glow" cx="0.5" cy="0.5" r="0.5">${stopsOf(GLOW)}</radialGradient>
</defs>
<ellipse fill="url(#rt-glow)" cx="${centre.x}" cy="${centre.y}" rx="${story ? 700 : 640}" ry="${story ? 700 : 560}"/>
<ellipse fill="url(#rt-glow)" cx="${ring.x}" cy="${ring.y}" rx="${story ? 400 : 330}" ry="${story ? 360 : 300}"/>
${map}
<circle class="rt-halo" cx="${ring.x}" cy="${ring.y}" r="${ring.r + (story ? 70 : 62)}"/>
<path class="rt-road" d="${path}"/>
<path class="rt-dash" d="${path}"/>
<circle class="rt-start-ring" cx="${start[0]}" cy="${start[1]}" r="${dot}"/>
<circle class="rt-start" cx="${start[0]}" cy="${start[1]}" r="${dot / 2}"/>
${nodes.map((p, i) => `<circle class="rt-node-o" cx="${r2(p.x)}" cy="${r2(p.y)}" r="${s.nodeR}"/><circle class="rt-node" cx="${r2(p.x)}" cy="${r2(p.y)}" r="${s.nodeR - 8}"/><text class="rt-num" x="${r2(p.x)}" y="${r2(p.y + s.num * 0.36)}" text-anchor="middle" font-family="Open Sans, sans-serif" font-weight="800" font-size="${s.num}">${i + 1}</text>`).join('')}
<circle class="rt-ring" cx="${ring.x}" cy="${ring.y}" r="${ring.r}"/>
<circle class="rt-ring-in" cx="${ring.x}" cy="${ring.y}" r="${ring.r + 20}"/>
${dated ? '' : `<path class="rt-spark-3" d="${sparkle(ring.x, ring.y, 40)}"/>`}
${L.sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(x, y, r)}"/>`).join('')}
</svg></div>`;
}

function render(cctx) {
  const { copy: c, theme, edit, fit, headline, height: H } = cctx;
  const want = cctx.variant < 2 ? 3 : 4;
  const stops = routeStops(c, want);

  // The head: a kicker the brief sets, the two-tone title (the deep, then the theme ink), the
  // description. Its type is set in the head's full room; what it needs of that room decides
  // how far a story's route swings (routeLayout).
  const L0 = routeLayout(H, cctx.band, cctx.variant, stops.length);
  const s = L0.s;
  const room = L0.head.b - L0.head.t;
  const kickH = c.kicker ? Math.ceil(s.kick * 1.3) + 16 : 0;
  const descW = L0.story ? 880 : 820;
  const descLines = c.description ? Math.min(L0.story ? 4 : 3, Math.ceil((c.description.length * s.desc * 0.5) / descW)) : 0;
  const descMax = descLines ? Math.min(Math.ceil(descLines * s.desc * 1.4 + INK * s.desc), Math.floor(room * 0.4)) : 0;
  const tone = twoTone(c, { first: 'rt-l1', second: 'rt-tone' });
  const width = W - 2 * MX;
  const size = toneSize(tone.lines, { width, height: Math.max(80, room - kickH - (descMax ? descMax + 26 : 0)), max: s.title, most: 3 });
  const titleLines = tone.lines.reduce((n, l) => n + fitLines(l.text.replace(/\u00a0/g, '_'), { width, height: 10000, max: size, most: 3, lh: 0.96 }).lines.length, 0);
  const need = kickH + Math.ceil(titleLines * size * 0.96 + INK * size) + (descMax ? descMax + 26 : 0);
  const L = routeLayout(H, cctx.band, cctx.variant, stops.length, need);
  const { ring, across } = L;
  const ink = routeInk(theme);
  const lead = leadTone(theme, ink);
  const lg = cctx.logo({ height: 72, align: 'start' });
  const d = parseDate(c.date);

  // The route: the start dot, the stops, the ring.
  const pts = [L.start, ...L.nodes.map((p) => [p.x, p.y])];
  if (across && L.nodes.length) {
    const last = L.nodes[L.nodes.length - 1];
    pts.push([last.x + 74, L.start[1] + (ring.y - ring.r - L.start[1]) * 0.55]);
  }
  pts.push([ring.x, ring.y - ring.r]);
  const path = smooth(pts);

  const header = `<header class="top start rt-top" style="padding-top: ${s.logoTop}px">${lg.html}</header>`;

  const headH = L.head.b - L.head.t;
  const titleMax = Math.max(80, headH - kickH - (descMax ? descMax + 26 : 0));
  const kicker = c.kicker ? `<p class="label rt-kicker"${edit('kicker')}>${esc(c.kicker)}</p>` : '';
  const title = fit(titleMax + INK * size, 'hero rt-title', toneHtml(tone, edit, headline), 'h1', undefined, c.accent ? undefined : 'title');
  const desc = c.description ? fit(descMax, 'rt-desc', esc(c.description), 'p', undefined, 'description') : '';
  const head = `<section class="rt-head" style="margin-top: ${L.head.t - s.logoTop - 72}px; height: ${headH}px; --rt-ink: ${ink}; --rt-lead: var(--t-${lead}); --rt-title: ${size}px; --rt-desc: ${s.desc}px; --rt-desc-w: ${descW}px; --rt-kick: ${s.kick}px">${kicker}${title}${desc}</section>`;

  // The map: each stop's label beside its stop.
  const labels = L.labels.map((b, i) => {
    const { text, field } = stops[i];
    const h = Math.floor(b.b - b.t);
    const cls = b.side ? 'rt-side' : `${b.up ? 'rt-up' : 'rt-down'} rt-a-${b.align}`;
    // A stop that is not a highlight shows what it is by the engine's icon, never a caption.
    // The icon is bound to the first word, so a balanced wrap never leaves it alone.
    const [first, ...rest] = text.split(/\s+/);
    const html = GLYPH[field] ? `<span class="rt-nw">${icon(GLYPH[field])}${esc(first)}</span>${rest.length ? ` ${esc(rest.join(' '))}` : ''}` : esc(text);
    return `<div class="rt-stop ${cls}" style="left: ${r2(b.l - MX)}px; top: ${r2(b.t - L.map.t)}px; width: ${r2(b.r - b.l)}px; height: ${h}px">${fit(h, 'rt-val', html, 'p', undefined, field)}</div>`;
  });
  const map = `<section class="rt-map" style="height: ${L.map.b - L.map.t}px; --rt-ink: ${ink}; --rt-label: ${s.label}px; --rt-side: ${s.side}px">${labels.join('')}</section>`;

  // The facts: what is not a stop, each with its icon, and the QR. The fields share the
  // foot's height: the time a line, the venue two, the call to action and the link the rest.
  const used = new Set(stops.map((x) => x.field));
  const footH = L.foot.b - L.foot.t;
  const line = (fs, lh, n) => Math.ceil(fs * lh * n + INK * fs);
  const time = c.time && !used.has('time') ? line(s.val, 1.25, 1) : 0;
  const venue = c.venue && !used.has('venue') ? line(s.val, 1.25, 2) : 0;
  const cta = Boolean(c.cta && !used.has('cta'));
  const regLeft = footH - 8 - time - venue - 16 * ((time ? 1 : 0) + (venue ? 1 : 0));
  const regH = Math.min(regLeft, (cta ? s.val * 1.25 * 2 : 0) + (c.link ? s.sub * 1.3 * 2 : 0) + (cta && c.link ? 4 : 0) + INK * s.val);
  const row = (glyph, html, path, max, tag = 'p', cls = '') => `<div class="rt-field">${icon(glyph)}${fit(max, `rt-fv${cls}`, html, tag, undefined, path)}</div>`;
  const fields = [
    time ? row('clock', esc(c.time), 'time', time) : '',
    venue ? row('pin', esc(c.venue), 'venue', venue) : '',
    cta || c.link ? row(cta ? 'arrow' : 'link', `${cta ? `<b${edit('cta')}>${esc(c.cta)}</b>` : ''}${c.link ? `<span class="rt-sub"${edit('link')}>${linkSegments(c.link, 'rt-seg')}</span>` : ''}`, undefined, regH, 'div', ' rt-reg') : '',
  ].join('');
  const qr = c.qr ? `<div class="rt-qr"${edit('qr')}><img src="${esc(c.qr.src)}" alt=""></div>` : '';
  const fieldsHtml = fields ? `<div class="rt-fields">${fields}</div>` : '';
  const factsHtml = fieldsHtml || qr
    ? `<div class="rt-facts" style="width: ${L.facts.r - L.facts.l}px">${across ? qr + fieldsHtml : fieldsHtml + qr}</div>`
    : '';

  // The date in the ring: the weekday, the day and the month if the date reads as one, else
  // the date as written, else nothing (a sparkle fills the ring).
  let date = '';
  if (d.day && d.month) {
    date = `${d.weekday ? `<p class="label rt-wd"${edit('date')}>${esc(d.weekday)}</p>` : ''}<p class="rt-day"${edit('date')}>${esc(d.day)}</p>${d.month ? `<p class="rt-month"${edit('date')}>${esc([d.monthShort, d.year].filter(Boolean).join(' '))}</p>` : ''}`;
  } else if (c.date) {
    date = fit(Math.round(ring.r * 0.9), 'rt-asis', esc(c.date), 'p', undefined, 'date');
  }
  const db = L.date;
  const dateHtml = date ? `<div class="rt-date" style="left: ${db.l - MX}px; top: ${db.t - L.foot.t}px; width: ${db.r - db.l}px; height: ${db.b - db.t}px">${date}</div>` : '';
  const foot = `<section class="rt-foot rt-f-${across ? 'across' : 'down'}" style="height: ${footH}px; margin-bottom: ${H - 56 - L.foot.b}px; --rt-ink: ${ink}; --rt-val: ${s.val}px; --rt-subk: ${r2(s.sub / s.val)}; --rt-qr: ${s.qr}px; --rt-day: ${s.day}px; --rt-month: ${s.month}px; --rt-wd: ${s.wd}px">${factsHtml}${dateHtml}</section>`;

  return `${scene({ L, H, theme, ink, path, dated: Boolean(date) })}
${header}
${head}
${map}
${foot}
${cctx.partners(lg.box)}`;
}

export const concept = {
  id: 'route',
  name: 'Route',
  idea: 'A dashed route through the agenda stops, ending in a ring that holds the date.',
  templates: ['event'],
  grounds: ['light'],
  needs: {},
  variants: 4,
  css: `
.flyer > .deco.rt-scene { width: var(--w); height: var(--h); }
.rt-contour { fill: none; stroke: var(--rt-contour); stroke-width: 2; }
.rt-contour-b { stroke: var(--t-glow-light-0); stroke-width: 4; }
.rt-road { fill: none; stroke: var(--t-tint20); stroke-width: var(--rt-road); stroke-linecap: round; stroke-linejoin: round; }
.rt-dash { fill: none; stroke: var(--t-primary); stroke-width: var(--rt-dash); stroke-linecap: round; stroke-dasharray: 18 16; }
.rt-start { fill: var(--t-deep); }
.rt-start-ring { fill: #FFFFFF; stroke: var(--t-deep); stroke-width: 4; }
.rt-node-o { fill: #FFFFFF; stroke: var(--t-primary); stroke-width: 4; }
.rt-node { fill: var(--t-deep); }
.rt-num { fill: #FFFFFF; letter-spacing: -.02em; }
.rt-halo { fill: none; stroke: var(--t-tint20); stroke-width: 2; }
.rt-ring { fill: #FFFFFF; stroke: var(--t-second); stroke-width: 20; }
.rt-ring-in { fill: none; stroke: var(--t-tint20); stroke-width: 2; }
.rt-spark-2 { fill: var(--t-second); }
.rt-spark-3 { fill: var(--t-third); }
.rt-spark-p { fill: var(--t-primary); }
.s-story .rt-dash { stroke-dasharray: 22 19; }
.s-story .rt-ring { stroke-width: 24; }

.rt-head { flex: none; width: 100%; display: flex; flex-direction: column; align-items: flex-start; text-align: left; color: var(--t-deep); }
.rt-kicker { padding-left: 0; margin-bottom: 16px; font-size: var(--rt-kick); color: var(--rt-ink); }
.rt-title { font-size: var(--rt-title); color: var(--rt-lead); max-width: 100%; }
.rt-title .rt-tone { color: var(--rt-ink); }
.rt-desc { margin-top: 26px; max-width: var(--rt-desc-w); font-size: var(--rt-desc); line-height: 1.4; text-wrap: pretty; }

.rt-map { flex: none; width: 100%; }
.rt-stop { position: absolute; display: flex; flex-direction: column; color: var(--t-deep); }
.rt-val { max-width: 100%; font-size: var(--rt-label); font-weight: 700; line-height: ${LH}; text-wrap: balance; }
.rt-up { justify-content: flex-end; }
.rt-down { justify-content: flex-start; }
.rt-a-c { align-items: center; text-align: center; }
.rt-a-l { align-items: flex-start; text-align: left; }
.rt-a-r { align-items: flex-end; text-align: right; }
.rt-side { justify-content: center; align-items: flex-start; text-align: left; }
.rt-side .rt-val { font-size: var(--rt-side); }
.rt-nw { white-space: nowrap; }
.flyer.concept .rt-val .icon { display: inline-block; width: .9em; height: .9em; margin-right: .3em; vertical-align: -.1em; stroke: var(--rt-ink); stroke-width: 2.2; }

.rt-foot { flex: none; width: 100%; display: flex; align-items: flex-end; color: var(--t-deep); text-align: left; }
.rt-f-down { justify-content: flex-end; }
.rt-facts { display: flex; align-items: flex-end; gap: 32px; }
.rt-f-down .rt-facts { justify-content: space-between; }
.rt-fields { display: flex; flex-direction: column; gap: 16px; min-width: 0; flex: 0 1 auto; }
.rt-field { display: flex; align-items: flex-start; gap: 14px; min-width: 0; }
.rt-field .icon { flex: none; width: calc(var(--rt-val) * 1.12); height: calc(var(--rt-val) * 1.12); margin-top: calc(var(--rt-val) * .06); stroke: var(--rt-ink); stroke-width: 2.2; }
.rt-fv { min-width: 0; font-size: var(--rt-val); font-weight: 700; line-height: 1.25; text-wrap: balance; }
.rt-reg { display: flex; flex-direction: column; gap: 4px; }
.rt-reg b { font-weight: 800; }
.rt-sub { font-size: calc(var(--rt-subk) * 1em); font-weight: 600; line-height: 1.3; }
.rt-seg { white-space: nowrap; }
.rt-qr { flex: none; background: #FFFFFF; border: 3px solid var(--t-tint20); border-radius: 18px; padding: 12px; }
.rt-qr img { width: var(--rt-qr); height: var(--rt-qr); image-rendering: pixelated; }

.rt-date { position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: var(--t-deep); }
.rt-wd { font-size: var(--rt-wd); color: var(--rt-ink); }
.rt-day { font-size: var(--rt-day); font-weight: 800; letter-spacing: -.05em; line-height: .9; margin: 4px 0 2px; }
.rt-month { font-size: var(--rt-month); font-weight: 800; letter-spacing: -.01em; line-height: 1.1; }
.rt-asis { max-width: 100%; font-size: calc(var(--rt-month) * 1.1); font-weight: 800; line-height: 1.1; text-wrap: balance; }
`,
  render,
};
