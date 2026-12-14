// Spotlight (spec 6.2, row 1): light beams from above onto the title. A dark stage. A beam
// falls from above the top edge onto the title, brightest at the lamp and fading to the ground
// at the floor line; the title stands in a halo of spill light; the lit pool on the stage
// apron below carries the facts. The stage's floor line is the one line in the theme's second
// colour; a sparkle in the third colour (or the second, where the third is too faint to show
// on the lit beam) completes the theme's set.
//
// Print safe: every beam, halo and pool is an opaque gradient that ends exactly on the
// ground, --t-deep. Layers are painted dimmest first, and each is at least as bright as the
// layers beneath it wherever they overlap, so no seam shows: halo, fill beam, main beam, core.
// Where white type stands on a light (teal's brightest shades fail AA with white), every stop
// from half way down the beam is held to the dark glow's core (`whiteStops`), and the
// secondary type turns white where the theme's on-dark would fall under AA (`softInk`).
//
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition, not a stretch: the same beam scene, with the extra height spent on air above the
// title (the beams fall further through an empty dark before they reach it, with two more
// sparkles in that air), a taller stage, and a larger date block on a deeper apron. A partner
// band (150 px) lifts the floor, the facts and the call to action clear of it (`eventLayout`).
//
// Variation axes (4 variants): the main beam comes from the left (even) or the right (odd);
// one beam (0, 1) or two (2, 3), the second a dimmer fill light from the other side.
//
// The person render: the beams fall on the speaker's cut-out, which stands in a halo of spill
// light with a fine dotted ring and one arc round it; the lit pool on the apron carries the
// name, the role, the talk and the event (`personLayout`, `personBody`). A cut-out stands free;
// an ordinary photo stands in an arch of its own; with no photo the speaker's initials stand in
// the halo. Same four variations as the event.
import { contrast, darkGlow, fitLines, r2, softInk, sparkle, whiteStops } from './parts.js';
import { cutHeadline, esc, focalPosition, icon } from '../../../parts.js';
import { factsLine, factsStack, linesFor, monogramText, photoKind } from './people.js';

const W = 1080;
const MX = 72;
const TEXT_W = W - 2 * MX;
const NBSP = '\u00a0';
// The page script fits a box by its scrollHeight, which counts the last line's descenders
// where they hang below a tight line box (Open Sans is 1.36 em from ascender to descender);
// a fit box's limit is its line boxes plus that much of its size.
const INK = 0.2;

const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k });
const pt = (p) => `${r2(p.x)},${r2(p.y)}`;
const stopsOf = (stops) => stops.map(([o, v]) => `<stop offset="${r2(o)}" style="stop-color: var(--t-${v})"/>`).join('');

/**
 * Where the event render puts things, from the flyer's height and the partner band's (0 when
 * there are no partners). Every y is px from the top of the flyer.
 * @param {number} height 1350 (post) or 1920 (story)
 * @param {number} [band] the partner band's height, or 0
 */
export function eventLayout(height, band = 0) {
  const story = height > 1350;
  const logoTop = story ? 120 : 72;
  const logoH = 72;
  // The stage: from stageTop to 24 px above the floor line. In a story it starts lower, so
  // the beams cross more air before they reach the title.
  const stageTop = story ? 430 : 216;
  const floor = story ? 1130 : band ? 746 : 800;
  const stageH = floor - 24 - stageTop;
  // The beams aim at the title's upper part, a little above the stage's middle.
  const target = { x: 540, y: Math.round(stageTop + 0.38 * stageH) };
  return {
    story,
    logoTop,
    logoH,
    stageTop,
    stageH,
    floor,
    target,
    lamp: { x: 140, y: -330 },
    halo: { cy: target.y + 10, rx: 620, ry: story ? 450 : 380 },
    pool: { rx: 560, ry: story ? 380 : 250 },
    rings: { rx: 486, ry: story ? 340 : 236 },
    factsGap: story ? 66 : 50,
    // The call to action ends this far above the bottom edge, or 64 px above the band.
    actBottom: band ? band + 64 : story ? 124 : 80,
    titleMax: story ? 168 : 150,
    descMax: story ? 182 : 130,
  };
}

/**
 * One beam: a wedge from the lamp S through the target T, `w0` half wide at S and `w1` at
 * T, filled along its axis with `stops` from S to the point where the axis meets the floor,
 * then the ground beyond (the last stop is always deep).
 */
function beam(id, S, T, floorY, { w0, w1, stops }) {
  const len = Math.hypot(T.x - S.x, T.y - S.y);
  const d = { x: (T.x - S.x) / len, y: (T.y - S.y) / len };
  const n = { x: -d.y, y: d.x };
  const fade = (floorY - S.y) / d.y;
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

/**
 * The scene behind the copy: halo, beams and sparkles, down to the floor line. Decoration, so
 * it sits in a .deco layer the page checks read as art.
 * @param {object} o
 * @param {ReturnType<typeof eventLayout>} o.L the layout
 * @param {number} o.H the flyer's height
 * @param {object} o.theme the theme's palette, for the stops white type stands on
 * @param {'left'|'right'} o.side where the main beam comes from
 * @param {number} o.beams 1 or 2
 * @param {Array<[number, number, number, string]>} o.sparks x, y, arm and class, for a left beam
 */
function scene({ L, H, theme, side, beams, sparks }) {
  const flip = (p) => (side === 'left' ? p : { x: W - p.x, y: p.y });
  // The type stands from half way down the beam, so the stops from there are held for white.
  const lit = (stops) => (t) => whiteStops(theme, stops(t), 0.5 * t);
  const S1 = flip(L.lamp);
  const main = beam('sl-main', S1, L.target, L.floor, { w0: 30, w1: L.wide ?? 280, stops: lit(MAIN) });
  const core = beam('sl-core', S1, L.target, L.floor, { w0: 8, w1: 84, stops: lit(CORE) });
  let fill = null;
  if (beams === 2) {
    const S2 = flip({ x: W - L.lamp.x + 200, y: L.lamp.y - 40 });
    fill = beam('sl-fill', S2, { x: L.target.x, y: L.halo.cy }, L.floor, { w0: 14, w1: 120, stops: lit(FILL) });
  }
  const layers = [fill, main, core].filter(Boolean);
  const sparkles = sparks
    .map(([x, y, r, cls]) => {
      const p = flip({ x, y });
      return `<path class="${cls}" d="${sparkle(r2(p.x), r2(p.y), r)}"/>`;
    })
    .join('');
  // The person render's fine ring: a dotted circle and one arc, round the speaker.
  const ring = L.ring
    ? `<circle class="sl-dots" cx="540" cy="${L.ring.cy}" r="${L.ring.r + 44}"/><path class="sl-arc" d="${side === 'left' ? arc(540, L.ring.cy, L.ring.r, 28, 292) : arc(540, L.ring.cy, L.ring.r, 68, 332)}"/>`
    : '';
  return `<div class="deco sl-scene" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>${layers.map((l) => l.grad).join('')}<radialGradient id="sl-halo">${stopsOf(whiteStops(theme, HALO))}</radialGradient></defs>
<ellipse fill="url(#sl-halo)" cx="540" cy="${L.halo.cy}" rx="${L.halo.rx}" ry="${L.halo.ry}"/>
${layers.map((l) => l.shape).join('')}
${ring}${sparkles}
</svg></div>`;
}

/** An open arc on (cx, cy) radius r, from a0 to a1 degrees (0 is up, clockwise). */
function arc(cx, cy, r, a0, a1) {
  const at = (a) => ({ x: cx + r * Math.sin((a * Math.PI) / 180), y: cy - r * Math.cos((a * Math.PI) / 180) });
  const large = (((a1 - a0) % 360) + 360) % 360 > 180 ? 1 : 0;
  return `M${pt(at(a0))}A${r} ${r} 0 ${large} 1 ${pt(at(a1))}`;
}

/** The stage apron from the floor line down: a lit pool under the title and two floor rings. */
function apron(L, H, theme) {
  const h = H - L.floor;
  return `<div class="deco sl-apron" style="top: ${L.floor}px" aria-hidden="true"><svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}">
<defs><radialGradient id="sl-pool">${stopsOf(whiteStops(theme, POOL))}</radialGradient></defs>
<rect class="sl-floor" x="0" y="0" width="${W}" height="${h}"/>
<ellipse fill="url(#sl-pool)" cx="540" cy="0" rx="${L.pool.rx}" ry="${L.pool.ry}"/>
${L.rings ? `<ellipse class="sl-floor-ring" cx="540" cy="0" rx="${L.rings.rx}" ry="${L.rings.ry}"/>
<ellipse class="sl-floor-dots" cx="540" cy="0" rx="${L.rings.rx + 44}" ry="${L.rings.ry + 40}"/>
` : ''}<line class="sl-floor-line" x1="0" y1="1" x2="${W}" y2="1"/>
</svg></div>`;
}

/** "Saturday, 13 March 2027" as ["Saturday", "13 March 2027"]; with no weekday, ["", text]. */
function dayAndDate(text) {
  const m = /^\s*([A-Za-z]+),\s*(.+)$/.exec(text ?? '');
  return m ? [m[1], m[2]] : ['', text ?? ''];
}

/**
 * The big sparkle: the third where it is a colour of its own and shows (2.2:1) on both the
 * deep and the beam's lit core, else the second on the same terms (the WIE blue and the SIGHT
 * red sink into the beam; the second shows), else white.
 */
function sparkClass(theme) {
  const lit = darkGlow(theme).hex;
  const shows = (c) => contrast(c, theme.deep) >= 2.2 && contrast(c, lit) >= 2.2;
  if (theme.third.toUpperCase() === theme.second.toUpperCase()) return 'sl-spark';
  if (shows(theme.third)) return 'sl-spark-3';
  return shows(theme.second) ? 'sl-spark-2' : 'sl-spark';
}

/**
 * The two-tone title: the title cut where the bound headline may break, nearest its balance
 * point (the first part white, the second in the soft ink), or with an accent, the title then
 * the accent. A title bound whole stays one tone.
 * @returns {{lines: Array<{text: string, cls: string, edit?: string, own?: boolean}>, joint: string}}
 */
function titleLines(c) {
  // The accent is a line of its own on purpose (data-accent-line), as in the classic treatments.
  if (c.accent) return { lines: [{ text: c.title ?? '', cls: 'sl-l1', edit: 'title' }, { text: c.accent, cls: 'sl-tone', edit: 'accent', own: true }], joint: ' ' };
  const cut = cutHeadline(c.title ?? '', { atBreak: true });
  const lines = [{ text: cut.first, cls: 'sl-l1' }];
  if (cut.second) lines.push({ text: cut.second, cls: 'sl-tone' });
  return { lines, joint: cut.joint };
}

/**
 * The title's starting size: the largest at which each tone line, balanced over up to three
 * lines of its own, fits the column and its share of the height. The page script shrinks it
 * further if the browser's lines come out longer.
 */
function titleSize(lines, height, max) {
  // A bound run (no-break spaces) is one word that cannot be broken.
  const sizes = lines.map((l) => fitLines(l.text.replace(/\u00a0/g, '_'), { width: TEXT_W, height: height / lines.length, max, most: 3, lh: 0.96 }).size);
  return Math.max(24, Math.min(max, ...sizes));
}

function eventBody(cctx, side, beams) {
  const { copy: c, theme, edit, fit, headline, height: H } = cctx;
  const L = eventLayout(H, cctx.band);
  const soft = `--sl-soft: ${softInk(theme)}`;
  const lg = cctx.logo({ height: L.logoH });

  // The stage: kicker (when the brief sets one), the two-tone title, the description.
  const kicker = c.kicker ? `<p class="label sl-kicker"${edit('kicker')}>${esc(c.kicker)}</p>` : '';
  const desc = c.description ? fit(L.descMax, 'sl-desc', esc(c.description), 'p', undefined, 'description') : '';
  const gaps = (kicker ? 1 : 0) + (desc ? 1 : 0);
  const titleMax = L.stageH - (kicker ? (L.story ? 30 : 26) : 0) - (desc ? L.descMax : 0) - gaps * (L.story ? 40 : 32);
  const { lines, joint } = titleLines(c);
  const size = titleSize(lines, titleMax, L.titleMax);
  const tone = lines
    .map((l) => `<span class="${l.cls}"${l.own ? ' data-accent-line' : ''}${edit(l.edit)}>${headline(l.text)}</span>`)
    .join(joint === NBSP ? '&nbsp;' : '<br>');
  const title = fit(titleMax + INK * size, 'hero sl-title', tone, 'h1', undefined, c.accent ? undefined : 'title');

  // The facts on the apron: the weekday and time as a label, the date large, the venue.
  const [day, date] = dayAndDate(c.date);
  const when = [day && `<span${edit('date')}>${esc(day)}</span>`, c.time && `<span${edit('time')}>${esc(c.time)}</span>`].filter(Boolean).join('  ·  ');
  const facts = [
    when && `<p class="label sl-when">${when}</p>`,
    // One line, shrunk to fit the column when a long month runs wide.
    date && fit((L.story ? 100 : 70) * (1.05 + INK), 'sl-date', esc(date), 'p', undefined, 'date'),
    c.venue && `<p class="sl-venue"${edit('venue')}>${esc(c.venue)}</p>`,
  ].filter(Boolean).join('\n  ');

  // The call to action either side of the QR code.
  const cta = c.cta ? `<div class="sl-cta"${edit('cta')}><span>${esc(c.cta)}</span>${icon('arrow')}</div>` : '';
  // A link breaks only after a slash, so a long one takes two lines rather than push the QR
  // off the centre axis.
  const segs = c.link ? c.link.split(/(?<=\/)/).map((p) => `<span class="sl-seg">${esc(p)}</span>`).join('<wbr>') : '';
  const link = c.link ? `<div class="sl-link">${icon('link')}<span${edit('link')}>${segs}</span></div>` : '';
  const qr = c.qr ? `<div class="sl-qr"${edit('qr')}><img src="${esc(c.qr.src)}" alt=""></div>` : '';
  const both = cta && link && qr;

  // Sparkles above and below the title band only (a long title runs the full width); in a
  // story two more hang in the air the beams cross on their way down.
  const sparks = [
    [930, L.stageTop + 36, L.story ? 28 : 24, sparkClass(theme)],
    [136, L.floor - 78, 11, 'sl-spark'],
    [992, L.floor - 96, 8, 'sl-spark-dim'],
    [92, L.stageTop + 46, 8, 'sl-spark-dim'],
    ...(L.story ? [[214, L.stageTop - 150, 12, 'sl-spark'], [868, L.stageTop - 92, 8, 'sl-spark-dim']] : []),
  ];
  const stageMargin = L.stageTop - (L.logoTop + L.logoH);
  return `${scene({ L, H, theme, side, beams, sparks })}
${apron(L, H, theme)}
<header class="top" style="padding-top: ${L.logoTop}px">${lg.html}</header>
<section class="sl-stage" style="margin-top: ${stageMargin}px; height: ${L.stageH}px; --sl-title: ${size}px; ${soft}">
  ${kicker}${title}${desc}
</section>
${facts ? `<section class="sl-facts" style="margin-top: ${24 + L.factsGap}px; ${soft}">
  ${facts}
</section>` : ''}
${cta || link || qr ? `<section class="sl-act${both ? ' both' : ''}" style="margin-bottom: ${L.actBottom - 56}px; ${soft}">${cta}${qr}${link}</section>` : ''}
${cctx.partners(lg.box)}`;
}

/**
 * Where the person render puts things, from the flyer's height and the partner band's (0 when
 * there are no partners). The speaker's figure is a 4:5 box from `figTop`, standing on the floor
 * line and reaching a little below it (the apron covers its foot), so the sample cut-out's head
 * sits at 32.5 per cent of the figure's height, where the beams aim. Every y is px from the top
 * of the flyer.
 * @param {number} height 1350 (post) or 1920 (story)
 * @param {number} [band] the partner band's height, or 0
 */
export function personLayout(height, band = 0) {
  const story = height > 1350;
  const logoTop = story ? 120 : 72;
  const logoH = 72;
  const figTop = story ? 330 : 196;
  const floor = story ? (band ? 1130 : 1230) : band ? 740 : 846;
  const foot = story ? 70 : 50;
  const figH = floor + foot - figTop;
  const figW = Math.round(figH * 0.8);
  const k = figH / 700;
  const target = { x: 540, y: Math.round(figTop + 0.3 * figH) };
  const cy = Math.round(figTop + 0.37 * figH);
  return {
    story,
    logoTop,
    logoH,
    figTop,
    figH,
    figW,
    k,
    floor,
    target,
    lamp: { x: 150, y: -300 },
    wide: Math.round(240 * Math.max(1, k)),
    halo: { cy, rx: Math.round(400 * k), ry: Math.round(400 * k) },
    ring: { cy, r: Math.round(300 * k) },
    pool: { rx: 560, ry: story ? 380 : 250 },
    rings: null,
    textTop: floor + (story ? 44 : 34),
    // The copy ends this far above the bottom edge, or above the partner band.
    textBottom: height - (band ? band + 56 : story ? 96 : 64),
    nameMax: story ? 120 : 92,
  };
}

/**
 * The person render's sparkles, as x, y, arm and class for a left beam: the post's four, set
 * round the speaker and scaled with the figure.
 * @param {ReturnType<typeof personLayout>} L
 * @param {object} theme
 */
export function personSparks(L, theme) {
  const base = [[868, 268, 22, sparkClass(theme)], [140, 520, 12, 'sl-spark'], [960, 700, 9, 'sl-spark-dim'], [205, 300, 8, 'sl-spark-dim']];
  return base.map(([x, y, r0, cls]) => {
    const r = Math.round(r0 * (L.story ? 1.25 : 1));
    // Scaled with the figure, then kept on the page, off the margin, and above the floor.
    const at = Math.round(540 + (x - 540) * L.k);
    return [Math.min(1080 - 24 - r, Math.max(24 + r, at)), Math.min(L.floor - 24 - r, Math.round(L.target.y + (y - 420) * L.k)), r, cls];
  });
}

/** The speaker: a free cut-out, an ordinary photo in an arch, or the initials in the halo. */
function figure(cctx, L) {
  const { copy: c, edit } = cctx;
  const kind = photoKind(c);
  const name = c.name ?? 'Speaker';
  if (kind === 'cutout') {
    return `<img class="sl-cutout" src="${esc(c.photo.src)}" alt="${esc(name)}"${edit('photo')} style="left: ${540 - L.figW / 2}px; top: ${L.figTop}px; width: ${L.figW}px; height: ${L.figH}px">`;
  }
  if (kind === 'photo') {
    // An ordinary photo has a background, so it stands in an arch on the floor, its crown at the head.
    const w = Math.round(L.figW * 0.9);
    const top = L.figTop + Math.round(L.figH * 0.1);
    return `<div class="sl-arch" style="left: ${540 - w / 2}px; top: ${top}px; width: ${w}px; height: ${L.floor - top}px; border-radius: ${w / 2}px ${w / 2}px 0 0"><img src="${esc(c.photo.src)}" alt="${esc(name)}"${edit('photo')} style="object-position: ${focalPosition(c.photo, '50% 25%')}"></div>`;
  }
  const mono = monogramText(c.name);
  return mono ? `<p class="deco sl-mono" style="left: 140px; width: 800px; top: ${L.ring.cy - Math.round(130 * L.k)}px; height: ${Math.round(260 * L.k)}px; font-size: ${Math.round(250 * L.k)}px">${mono}</p>` : '';
}

function personBody(cctx, side, beams) {
  const { copy: c, theme, edit, fit, height: H } = cctx;
  const L = personLayout(H, cctx.band);
  const soft = `--sl-soft: ${softInk(theme)}`;
  const lg = cctx.logo({ height: L.logoH });
  const story = L.story;
  const W_TEXT = 880;

  // What the copy under the floor line needs besides the name, so the name takes the rest.
  const sizes = story ? { role: 32, topic: 52, label: 22, meta: 28, kick: 22 } : { role: 26, topic: 40, label: 19, meta: 24, kick: 19 };
  const roleLines = c.role ? Math.min(2, linesFor(c.role, sizes.role, W_TEXT, 0.5)) : 0;
  const topicLines = c.topic ? Math.min(2, linesFor(c.topic, sizes.topic, W_TEXT, 0.44)) : 0;
  const stack = factsStack(c, sizes.meta, TEXT_W);
  const metaLines = [c.date, c.time, c.venue].some(Boolean) ? (stack ? 2 : 1) : 0;
  const rest = (c.kicker ? Math.ceil(sizes.kick * 1.3) + 18 : 0)
    + (roleLines ? 16 + Math.ceil(roleLines * sizes.role * 1.3) : 0)
    + (topicLines ? (story ? 44 : 34) + Math.ceil(topicLines * sizes.topic * 1.2) : 0)
    + (c.eventTitle ? (story ? 52 : 40) + Math.ceil(sizes.label * 1.3 * 2) : 0)
    + (metaLines ? 12 + Math.ceil(metaLines * sizes.meta * 1.3) : 0);
  const nameRoom = Math.max(70, L.textBottom - L.textTop - rest);
  const fitted = c.name ? fitLines(c.name, { width: TEXT_W, height: nameRoom, max: L.nameMax, most: 2, lh: 1, em: 0.6 }) : null;

  // A full flyer leaves out the kicker, then the event's name, before it shrinks the copy (data-cut).
  const kicker = c.kicker ? `<p class="label sl-kicker" data-cut="1" data-cut-field="kicker"${edit('kicker')}>${esc(c.kicker)}</p>` : '';
  const name = fitted ? fit(nameRoom, 'sl-name', esc(c.name), 'h1', undefined, 'name') : '';
  const role = c.role ? `<p class="sl-role"${edit('role')}>${esc(c.role)}</p>` : '';
  const topic = c.topic ? fit(Math.ceil(2 * sizes.topic * 1.2 + INK * sizes.topic), 'sl-topic', esc(c.topic), 'p', undefined, 'topic') : '';
  const label = c.eventTitle ? `<p class="label sl-when" data-cut="2" data-cut-field="eventTitle"${edit('eventTitle')}>${esc(c.eventTitle)}</p>` : '';
  const meta = factsLine(c, edit, 'sl-meta', { stack });

  const sparks = personSparks(L, theme);
  const textMargin = L.textTop - (L.logoTop + L.logoH);
  return `${scene({ L, H, theme, side, beams, sparks })}
${figure(cctx, L)}
${apron(L, H, theme)}
<header class="top" style="padding-top: ${L.logoTop}px">${lg.html}</header>
<section class="sl-person" style="margin-top: ${textMargin}px; ${soft}; --sl-name: ${fitted ? fitted.size : 0}px">
  ${kicker}${name}${role}${topic}${label}${meta}
</section>
${cctx.partners(lg.box)}`;
}

export const concept = {
  id: 'spotlight',
  name: 'Spotlight',
  idea: 'Light beams from above onto the title or the speaker.',
  templates: ['event', 'person'],
  grounds: ['dark'],
  needs: {},
  variants: 4,
  css: `
.sl-spark { fill: #FFFFFF; }
.sl-spark-3 { fill: var(--t-third); }
.sl-spark-2 { fill: var(--t-second); }
.sl-spark-dim { fill: var(--t-on-dark); }

.flyer > .deco.sl-scene { width: var(--w); height: var(--h); }
.flyer > .deco.sl-apron { left: 0; }
.sl-floor { fill: var(--t-deep); }
.sl-floor-line { stroke: var(--t-second); stroke-width: 2; }
.sl-floor-ring { fill: none; stroke: var(--t-border-dark); stroke-width: 2; }
.sl-floor-dots { fill: none; stroke: var(--t-border-dark); stroke-width: 3; stroke-dasharray: 1 12; stroke-linecap: round; }

.sl-stage { flex: none; width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 32px; }
.sl-kicker { color: var(--sl-soft); }
.sl-title { font-size: var(--sl-title); color: #FFFFFF; max-width: 100%; }
.sl-title .sl-tone { color: var(--sl-soft); }
.sl-desc { font-size: 29px; line-height: 1.42; color: #FFFFFF; max-width: 780px; text-wrap: balance; }

.sl-facts { flex: none; width: 100%; display: flex; flex-direction: column; align-items: center; }
.sl-when { color: var(--sl-soft); }
.sl-date { margin-top: 12px; font-size: 70px; font-weight: 800; letter-spacing: -.025em; line-height: 1.05; }
.sl-venue { margin-top: 10px; font-size: 27px; font-weight: 600; line-height: 1.3; max-width: 860px; text-wrap: balance; }

.sl-act { flex: none; width: 100%; margin-top: auto; padding-top: 36px; display: flex; align-items: center; justify-content: center; gap: 40px; }
.sl-act.both { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 32px; }
.sl-cta, .sl-link { display: flex; align-items: center; gap: 12px; font-size: 25px; font-weight: 700; line-height: 1.25; }
.sl-act.both .sl-cta { justify-content: flex-end; text-align: right; }
.sl-act.both .sl-link { justify-content: flex-start; text-align: left; }
.sl-cta span { text-wrap: balance; }
.sl-seg { white-space: nowrap; }
.sl-act .icon { width: 28px; height: 28px; stroke: var(--sl-soft); stroke-width: 2.2; }
.sl-qr { flex: none; background: #FFFFFF; padding: 12px; border-radius: 14px; }
.sl-qr img { width: 128px; height: 128px; image-rendering: pixelated; }


.sl-arc { fill: none; stroke: var(--t-on-dark); stroke-width: 2.5; stroke-linecap: round; }
.sl-dots { fill: none; stroke: var(--t-border-dark); stroke-width: 3; stroke-dasharray: 1 13; stroke-linecap: round; }

.flyer > .sl-cutout { position: absolute; display: block; max-width: none; object-fit: contain; object-position: 50% 100%; }
.flyer > .sl-arch { position: absolute; overflow: hidden; border: 6px solid #FFFFFF; border-bottom: 0; box-sizing: border-box; background: var(--t-deep); }
.sl-arch img { display: block; width: 100%; height: 100%; object-fit: cover; }
.flyer > .deco.sl-mono { position: absolute; display: flex; align-items: center; justify-content: center; font-weight: 800; letter-spacing: -.04em; line-height: 1; color: #FFFFFF; }

.sl-person { flex: none; width: 100%; display: flex; flex-direction: column; align-items: center; }
.sl-person .sl-kicker { margin-bottom: 18px; color: var(--sl-soft); }
.sl-name { font-size: var(--sl-name); font-weight: 800; letter-spacing: -.03em; line-height: 1; color: #FFFFFF; text-wrap: balance; }
.sl-role { margin-top: 16px; max-width: 880px; font-size: 26px; font-weight: 600; line-height: 1.3; color: var(--sl-soft); text-wrap: balance; }
.sl-topic { margin-top: 34px; max-width: 880px; font-size: 40px; font-weight: 300; line-height: 1.2; color: #FFFFFF; text-wrap: balance; }
.sl-person .sl-when { margin-top: 40px; max-width: 880px; color: var(--sl-soft); text-wrap: balance; }
.sl-meta { margin-top: 12px; display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px 16px; font-size: 24px; font-weight: 600; line-height: 1.3; }
.sl-meta i { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--sl-soft); }
.sl-meta.stack { flex-direction: column; gap: 4px; }
.sl-meta-row { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px 16px; }

.s-story .sl-person .sl-kicker { font-size: 22px; }
.s-story .sl-role { font-size: 32px; }
.s-story .sl-topic { margin-top: 44px; font-size: 52px; }
.s-story .sl-person .sl-when { margin-top: 52px; font-size: 22px; }
.s-story .sl-meta { font-size: 28px; }
.s-story .sl-stage { gap: 40px; }
.s-story .sl-act { padding-top: 48px; }
.s-story .sl-kicker { font-size: 22px; }
.s-story .sl-desc { font-size: 32px; max-width: 840px; }
.s-story .sl-when { font-size: 22px; }
.s-story .sl-date { margin-top: 16px; font-size: 100px; }
.s-story .sl-venue { margin-top: 14px; font-size: 32px; }
.s-story .sl-cta, .s-story .sl-link { font-size: 28px; }
.s-story .sl-qr { padding: 14px; border-radius: 16px; }
.s-story .sl-qr img { width: 172px; height: 172px; }
`,
  render(cctx) {
    const side = cctx.variant % 2 === 0 ? 'left' : 'right';
    const beams = cctx.variant >= 2 ? 2 : 1;
    return cctx.template === 'person' ? personBody(cctx, side, beams) : eventBody(cctx, side, beams);
  },
};
