// Halo portrait (spec 6.2, row 10): the R10 appointment poster. A dark ground framed by a
// fine inset line; the year stands behind the scene as a giant outlined numeral; the person's
// cut-out rises in a lit halo, the bust clipped by the halo's circle so it reads as a
// medallion while the head stays free above its centre line. One ring arc in the theme's
// second colour (the one accent) wraps the circle from an upper corner down round the
// bust, led by a bead. Fine rings and sparkles sit behind. Under the halo, on the centre
// axis: the name (person) or the award name (award, the hero, with the recipient second).
//
// Print safe: the halo is an opaque radial gradient that ends exactly on the ground,
// --t-deep. The bust's circle is a clip path, not a mask. The numeral is an opaque stroke.
//
// Variation axes (4 variants): the arc comes from the upper left (even) or the upper right
// (odd); the halo is tight round the head (0, 1) or wide (2, 3).
import { alsoLine, darkGlow, esc, featuredAward, fitLines, initials, inkOn, parseDate, r2, sparkInk, sparkle, str } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
const MX = 72;
const TEXT_W = W - 2 * MX;
/** Where the copy under the halo must end: above the footer line. */
const COPY_END = 1232;

// The cut-out, at the placeholder's 4:5. Its head is centred at (50%, 32.5%) of the image,
// with a radius of 18.75% of its width, so the head sits at (540, 410), 111 px in radius.
const CUT = { left: 244, top: 170, w: 592, h: 740 };
const RINGS = {
  tight: { cx: 540, cy: 520, r: 236 },
  wide: { cx: 540, cy: 566, r: 306 },
};

/**
 * The type colours, each held to AA on the deep and on the halo's brightest shade: white for
 * the hero, `soft` for the second tone, the role and the labels. `spark` is the sparkle's
 * colour (`sparkInk`): the third where it is a colour of its own that shows on the deep (2.2:1,
 * which lets the SIGHT red show on navy), the second where the third is too faint (the WIE
 * blue on purple), else white.
 * @param {{deep: string, second: string, third: string, onDark: string, tint20: string, glowDark: string[]}} t
 */
export function haloInks(t) {
  const glow = darkGlow(t);
  return {
    glow,
    soft: inkOn([t.deep, glow.hex], [t.onDark, t.tint20, '#FFFFFF']),
    spark: sparkInk(t),
  };
}

/** A point on a circle, at a degrees (0 is up, clockwise). */
const at = (c, r, a) => ({ x: c.cx + r * Math.sin((a * Math.PI) / 180), y: c.cy - r * Math.cos((a * Math.PI) / 180) });

/** An open arc from a0 to a1 degrees, clockwise when `cw`. */
function arcPath(c, r, a0, a1, cw) {
  const p0 = at(c, r, a0);
  const p1 = at(c, r, a1);
  const span = cw ? (((a1 - a0) % 360) + 360) % 360 : (((a0 - a1) % 360) + 360) % 360;
  return `M${r2(p0.x)} ${r2(p0.y)}A${r} ${r} 0 ${span > 180 ? 1 : 0} ${cw ? 1 : 0} ${r2(p1.x)} ${r2(p1.y)}`;
}

/**
 * The scene behind the portrait: frame line, numeral, halo, dotted ring and sparkles. With
 * no photo, the halo's own gradient fills the circle over the numeral, so the initials stand
 * clear of its outline.
 */
function scene(ring, side, year, ink, clear) {
  const { cx, cy, r } = ring;
  const flip = (x) => (side === 'left' ? x : W - x);
  const sparks = [
    [flip(cx - r - 74), cy - r * 0.62, 24, `hp-spark-${ink.spark}`],
    [flip(cx + r + 66), cy - r * 0.84, 12, 'hp-spark-white'],
    [flip(cx + r + 96), cy + r * 0.3, 8, 'hp-spark-soft'],
    [flip(cx - r - 44), cy + r * 0.46, 9, 'hp-spark-soft'],
  ];
  const numeral = year
    ? `<text class="hp-year" x="540" y="${cy + 70}" text-anchor="middle" textLength="${year.length >= 4 ? 960 : year.length * 240}" lengthAdjust="spacingAndGlyphs">${esc(year)}</text>`
    : '';
  return `<svg class="scene" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs><radialGradient id="hp-halo" cx="${cx}" cy="${cy}" r="${r + 200}" gradientUnits="userSpaceOnUse"><stop offset="0" style="stop-color: var(--t-${ink.glow.core})"/><stop offset="0.46" style="stop-color: var(--t-${ink.glow.mid})"/><stop offset="1" style="stop-color: var(--t-deep)"/></radialGradient></defs>
<rect class="hp-ground" x="0" y="0" width="${W}" height="${H}"/>
<circle fill="url(#hp-halo)" cx="${cx}" cy="${cy}" r="${r + 200}"/>
${numeral}
${clear ? `<circle fill="url(#hp-halo)" cx="${cx}" cy="${cy}" r="${r}"/>` : ''}
<circle class="hp-dots" cx="${cx}" cy="${cy}" r="${r + 38}"/>
<circle class="hp-ring" cx="${cx}" cy="${cy}" r="${r}"/>
<rect class="hp-frame" x="24" y="24" width="${W - 48}" height="${H - 48}" rx="30"/>
${sparks.map(([x, y, s, cls]) => `<path class="${cls}" d="${sparkle(r2(x), r2(y), s)}"/>`).join('')}
</svg>`;
}

/** Over the cut-out: the accent arc with its bead. It keeps to the side and the foot of the
 * circle, so it never crosses the head. */
function fore(ring, side) {
  const { r } = ring;
  // From the upper corner, down the side and under the bust.
  const [a0, a1, cw] = side === 'left' ? [318, 148, false] : [42, 212, true];
  const bead = at(ring, r, a0);
  const tip = at(ring, r + 34, a0 - (side === 'left' ? 10 : -10));
  return `<svg class="scene hp-fore" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<path class="hp-arc" d="${arcPath(ring, r, a0, a1, cw)}"/>
<circle class="hp-bead" cx="${r2(bead.x)}" cy="${r2(bead.y)}" r="10"/>
<path class="hp-spark-white" d="${sparkle(r2(tip.x), r2(tip.y), 10)}"/>
</svg>`;
}

/** The cut-out, clipped to the halo's circle below its centre line and free above it. */
function cutout(src, alt, ring) {
  const cx = ring.cx - CUT.left;
  const cy = ring.cy - CUT.top;
  const { r } = ring;
  const clip = `M${cx - r} -40L${cx + r} -40L${cx + r} ${cy}A${r} ${r} 0 0 1 ${cx - r} ${cy}Z`;
  return `<img class="hp-cut" src="${esc(src)}" alt="${esc(alt)}" style="left: ${CUT.left}px; top: ${CUT.top}px; width: ${CUT.w}px; height: ${CUT.h}px; clip-path: path('${clip}')">`;
}

/** With no photo, the initials stand in the halo, or a sparkle when there are none. */
function monogram(name, ring) {
  const text = initials(name);
  if (!text) {
    return `<svg class="scene" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><path class="hp-spark-white" d="${sparkle(ring.cx, ring.cy, ring.r * 0.42)}"/></svg>`;
  }
  const size = Math.round(ring.r * 0.86);
  return `<p class="hp-mono" style="left: ${ring.cx - ring.r}px; top: ${ring.cy - ring.r}px; width: ${2 * ring.r}px; height: ${2 * ring.r}px; font-size: ${size}px">${esc(text)}</p>`;
}

const DIVIDER = `<div class="hp-div"><i></i><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path class="hp-spark-soft" d="${sparkle(12, 12, 11)}"/></svg><i></i></div>`;

/** The line of short facts, with dots between: date, time, venue. */
const metaLine = (parts) => {
  const kept = parts.map(str).filter(Boolean);
  return kept.length ? `<p class="hp-meta">${kept.map((p) => `<span>${esc(p)}</span>`).join('<i></i>')}</p>` : '';
};

/** Lines that a centred block of `size` px type wraps to at `width`, roughly. */
const linesFor = (text, size, width, em = 0.53) => (text ? Math.max(1, Math.ceil((text.length * size * em) / width)) : 0);

function personCopy(c, top) {
  const avail = COPY_END - top;
  const role = str(c.role);
  const topic = str(c.topic);
  const d = parseDate(c.date);
  const date = d.day ? [d.weekday, d.day, d.month, d.year].filter(Boolean).join(' ') : str(c.date);
  const meta = metaLine([date, c.time, c.venue]);
  const event = str(c.eventTitle);
  // Everything but the name, in px, so the name takes what is left.
  const topicSize = 32;
  const topicLines = Math.min(2, linesFor(topic, topicSize, 860, 0.5));
  const rest = (role ? 14 + 34 * linesFor(role, 26, TEXT_W) : 0)
    + (topicLines ? 18 + topicLines * 40 : 0)
    + ((event || meta) ? 24 + 24 + 22 : 0)
    + (event ? 25 : 0)
    + (meta ? 8 + 30 : 0);
  const name = str(c.name);
  const fit = name ? fitLines(name, { width: TEXT_W, height: Math.min(200, avail - rest), max: 96, most: 2, lh: 1.04, em: 0.6 }) : null;
  return `<div class="hp-copy" style="top: ${top}px; height: ${avail}px">
  ${fit ? `<h1 class="hp-name" style="font-size: ${fit.size}px">${fit.lines.map(esc).join('<br>')}</h1>` : ''}
  ${role ? `<p class="hp-role">${esc(role)}</p>` : ''}
  ${topicLines ? `<p class="hp-topic">${esc(topic)}</p>` : ''}
  ${event || meta ? DIVIDER : ''}
  ${event ? `<p class="label hp-event">${esc(event)}</p>` : ''}
  ${meta}
</div>`;
}

function awardCopy(a, top) {
  const avail = COPY_END - top;
  const alsoText = alsoLine(a.others);
  const alsoLines = alsoText ? Math.min(2, linesFor(`Also honoured ${alsoText}`, 22, 900, 0.55)) : 0;
  const recipientSize = a.recipient ? Math.min(42, Math.floor(TEXT_W / (a.recipient.length * 0.58))) : 0;
  const rest = (a.recipient ? 24 + 22 + 22 + recipientSize * 1.15 : 0)
    + (a.label ? 16 + 25 : 0)
    + (alsoLines ? 16 + alsoLines * 30 : 0);
  const fit = a.award ? fitLines(a.award, { width: TEXT_W, height: Math.min(300, avail - rest), max: 100, most: 3, lh: 1.04 }) : null;
  const tone = fit && fit.lines.length > 1 ? fit.lines.length - 1 : 1;
  const hero = fit ? fit.lines.map((l, i) => `<span${i >= tone ? ' class="hp-tone"' : ''}>${esc(l)}</span>`).join('') : '';
  return `<div class="hp-copy" style="top: ${top}px; height: ${avail}px">
  ${fit ? `<h1 class="hero hp-award" style="font-size: ${fit.size}px">${hero}</h1>` : ''}
  ${a.recipient ? `${DIVIDER}<p class="hp-recipient" style="font-size: ${recipientSize}px">${esc(a.recipient)}</p>` : ''}
  ${a.label ? `<p class="label hp-event">${esc(a.label)}</p>` : ''}
  ${alsoLines ? `<p class="hp-also"><b>Also honoured</b> ${esc(alsoText)}</p>` : ''}
</div>`;
}

export const concept = {
  id: 'halo-portrait',
  name: 'Halo portrait',
  idea: 'The person rises in a lit halo, wrapped by one ring arc, the year a giant outline behind.',
  templates: ['person', 'award'],
  ground: 'dark',
  needs: ['cut-out'],
  variants: 4,
  css: `
.flyer { --logo-h: 72px; }
.hp-ground { fill: var(--t-deep); }
.hp-frame { fill: none; stroke: var(--t-border-dark); stroke-width: 2; }
.hp-year { font-size: 430px; font-weight: 800; fill: none; stroke: var(--t-border-dark); stroke-width: 3; }
.hp-dots { fill: none; stroke: var(--t-border-dark); stroke-width: 3; stroke-dasharray: 1 13; stroke-linecap: round; }
.hp-ring { fill: none; stroke: var(--t-border-dark); stroke-width: 2; }
.hp-arc { fill: none; stroke: var(--t-second); stroke-width: 7; stroke-linecap: round; }
.hp-bead { fill: var(--t-second); }
.hp-spark-white { fill: #FFFFFF; }
.hp-spark-third { fill: var(--t-third); }
.hp-spark-second { fill: var(--t-second); }
.hp-spark-soft { fill: var(--t-on-dark); }

.logo-slot { padding: 60px 0 0; }
.flyer > .hp-body { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
.hp-kick { position: absolute; left: ${MX}px; right: ${MX}px; top: 176px; display: flex; align-items: center; justify-content: center; gap: 26px; }
.hp-kick i, .hp-div i { display: block; flex: none; width: 92px; height: 2px; background: var(--t-border-dark); }
.hp-kick .label { color: var(--hp-soft); }

.flyer > .hp-cut { position: absolute; max-width: none; object-fit: contain; object-position: 50% 0; }
.hp-mono { position: absolute; display: flex; align-items: center; justify-content: center; font-weight: 800; letter-spacing: -.04em; line-height: 1; color: #FFFFFF; }

.hp-copy { position: absolute; left: ${MX}px; right: ${MX}px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.hp-name { font-weight: 800; letter-spacing: -.03em; line-height: 1.04; color: #FFFFFF; }
.hp-role { margin-top: 14px; font-size: 26px; font-weight: 600; line-height: 1.3; color: var(--hp-soft); text-wrap: balance; }
.hp-topic { margin-top: 18px; max-width: 860px; font-size: 32px; font-weight: 300; line-height: 1.25; color: #FFFFFF; text-wrap: balance; }
.hp-div { display: flex; align-items: center; gap: 16px; margin-top: 24px; }
.hp-div i { width: 120px; }
.hp-event { margin-top: 22px; color: var(--hp-soft); text-wrap: balance; }
.hp-meta { margin-top: 8px; font-size: 22px; font-weight: 600; line-height: 1.35; display: flex; align-items: center; justify-content: center; gap: 14px; flex-wrap: wrap; }
.hp-meta i, .hp-foot i { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--hp-soft); }

.hp-award { display: flex; flex-direction: column; align-items: center; color: #FFFFFF; line-height: 1.04; }
.hp-award span { display: block; white-space: nowrap; }
.hp-award .hp-tone { color: var(--hp-soft); }
.hp-recipient { margin-top: 22px; font-weight: 700; letter-spacing: -.01em; line-height: 1.15; color: #FFFFFF; white-space: nowrap; }
.hp-also { margin-top: 16px; max-width: 900px; font-size: 22px; line-height: 1.36; color: #FFFFFF; text-wrap: balance; }
.hp-also b { font-weight: 700; color: var(--hp-soft); margin-right: 6px; }

.hp-foot { position: absolute; left: ${MX}px; right: ${MX}px; bottom: 66px; display: flex; align-items: center; justify-content: center; gap: 18px; font-size: 16px; color: var(--hp-soft); }
`,
  render(ctx) {
    const c = ctx.copy;
    const side = ctx.variant % 2 === 0 ? 'left' : 'right';
    const ring = ctx.variant < 2 ? RINGS.tight : RINGS.wide;
    const ink = haloInks(ctx.theme);
    const award = ctx.template === 'award' ? featuredAward(c) : null;
    const year = award ? award.year : parseDate(c.date).year;
    const photo = award ? award.photo : str(c.photo);
    const who = award ? award.recipient : str(c.name);
    const kicker = str(c.kicker);
    const top = ring.cy + ring.r + 46;
    const foot = [str(c.unit), str(c.web)].filter(Boolean);
    return `${scene(ring, side, year, ink, !photo)}
${photo ? cutout(photo, who || 'Portrait', ring) : monogram(who, ring)}
${fore(ring, side)}
<div class="logo-slot"><img class="logo" src="${esc(ctx.logo)}" alt="Unit logo"></div>
<div class="hp-body" style="--hp-soft: ${ink.soft}">
${kicker ? `<p class="hp-kick"><i></i><span class="label">${esc(kicker)}</span><i></i></p>` : ''}
${award ? awardCopy(award, top) : personCopy(c, top)}
${foot.length ? `<p class="label hp-foot">${foot.map(esc).join('<i></i>')}</p>` : ''}
</div>`;
  },
};
