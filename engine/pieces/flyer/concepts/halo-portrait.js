// Halo portrait (spec 6.2, row 10): the R10 appointment poster. A dark ground framed by a
// fine inset line; the year stands behind the scene as a giant outlined numeral; the person's
// cut-out rises in a lit halo, the bust clipped by the halo's circle so it reads as a
// medallion while the head stays free above its centre line. One ring arc in the theme's
// second colour (the one accent) wraps the circle from an upper corner down round the
// bust, led by a bead. Fine rings and sparkles sit behind. Under the halo, on the centre
// axis: the name, the role, the talk and the event.
//
// Print safe: the halo is an opaque radial gradient that ends exactly on the ground,
// --t-deep. The bust's circle is a clip path, not a mask. The numeral is an opaque stroke.
//
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: the halo, the figure and the ring 30 per cent larger on a taller page, so the
// speaker stands lower with air above them and the copy is set larger below. A partner band
// (150 px) shrinks the figure and the halo (to 84 per cent on a post, 88 on a story) and lifts
// the scene, so the copy keeps its room above the band (`haloLayout`).
//
// Variation axes (4 variants): the arc comes from the upper left (even) or the upper right
// (odd); the halo is tight round the head (0, 1) or wide (2, 3).
//
// With an ordinary photo (no cut-out) the photo fills the halo's circle; with no photo the
// initials stand in it. The row needs a cut-out, so the studio offers the look only with one.
//
// This module draws the person flyer and the award flyer. On an award flyer the award name is
// the hero under the halo (two-tone, in a fit box), the recipient stands in the halo and under
// the name, second and never more than three quarters of the hero's size, with the citation,
// the awarding body and year, the other honours and the title below; the year is the numeral.
// The recipient's cut-out is the portrait (an ordinary photo fills the halo, no photo gives
// their initials), as for a speaker.
import { darkGlow, fitLines, inkOn, r2, sparkInk, sparkle } from './parts.js';
import { esc, focalPosition } from '../../../parts.js';
import { INK } from './type.js';
import { factsLine, factsStack, linesFor, monogramText, photoKind, yearOf } from './people.js';
import { AWARD_CSS, awardBlock, awardOf } from './awards.js';

const W = 1080;
const MX = 72;
const TEXT_W = W - 2 * MX;

// The sample cut-out, at the placeholder's 4:5, has its head centred at (50%, 32.5%) of the
// image, with a radius of 18.75% of its width: at post scale a head 111 px in radius.
const CUT_W = 592;
const CUT_H = 740;
const HEAD = 0.325;

/**
 * The type colours, each held to AA on the deep and on the halo's brightest shade: white for
 * the hero, `soft` for the role and the labels. `spark` is the sparkle's colour (`sparkInk`):
 * the third where it is a colour of its own that shows on the deep (2.2:1, which lets the
 * SIGHT red show on navy), the second where the third is too faint (the WIE blue on purple),
 * else white.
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

/**
 * Where the halo, the figure and the copy sit, from the flyer's height, the partner band's (0
 * with none) and the variant. Every y is px from the top of the flyer; the figure's head is at
 * (540, `head`).
 * @param {number} height 1350 (post) or 1920 (story)
 * @param {number} band the partner band's height, or 0
 * @param {number} variant 0 to 3
 */
export function haloLayout(height, band, variant) {
  const story = height > 1350;
  const wide = variant >= 2;
  const k = story ? (band ? 1.15 : 1.3) : band ? 0.84 : 1;
  const head = story ? (band ? 600 : 640) : band ? 390 : 424;
  const ring = {
    cx: 540,
    cy: Math.round(head + (wide ? 140 : 110) * k),
    r: Math.round((wide ? 280 : 236) * k),
  };
  const cut = { w: Math.round(CUT_W * k), h: Math.round(CUT_H * k) };
  cut.left = Math.round(540 - cut.w / 2);
  cut.top = Math.round(head - HEAD * cut.h);
  const logoTop = story ? 120 : 72;
  return {
    story,
    k,
    head,
    ring,
    cut,
    logoTop,
    logoH: 72,
    // The copy runs from under the halo's dotted ring to the bottom safe area, or the band.
    copyTop: ring.cy + ring.r + (story ? 70 : 46),
    copyEnd: height - (band ? band + 56 : story ? 96 : 64),
    // The numeral's baseline and size, behind the halo.
    year: { y: ring.cy + Math.round(70 * k), size: story ? 480 : Math.round(430 * Math.min(k, 1)) },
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

/** The sparkles round the halo: x, y, arm and class, for a left arc, mirrored for a right one. */
export function haloSparks(L, side, ink) {
  const { ring, k } = L;
  const flip = (x) => (side === 'left' ? x : W - x);
  const s = L.story ? 1.25 : 1;
  return [
    [flip(ring.cx - ring.r - 74 * k), ring.cy - ring.r * 0.62, 24 * s, `hp-spark-${ink.spark}`],
    [flip(ring.cx + ring.r + 66 * k), ring.cy - ring.r * 0.84, 12 * s, 'hp-spark-white'],
    [flip(ring.cx + ring.r + 96 * k), ring.cy + ring.r * 0.3, 8 * s, 'hp-spark-soft'],
    [flip(ring.cx - ring.r - 44 * k), ring.cy + ring.r * 0.46, 9 * s, 'hp-spark-soft'],
  ].map(([x, y, r, cls]) => [r2(x), r2(y), r2(r), cls]);
}

/**
 * The scene behind the portrait: frame line, numeral, halo, dotted ring and sparkles. With no
 * photo, the halo's own gradient fills the circle over the numeral, so the initials stand
 * clear of its outline.
 */
function scene(L, side, year, ink, clear, height) {
  const { cx, cy, r } = L.ring;
  const sparks = haloSparks(L, side, ink);
  // The numeral is set once, in the defs, OFF px below the page, and drawn through <use> moved up
  // into place: a text box spans the font's ascent, about 0.36 em above the cap height, so a
  // <text> drawn in place would claim the logo's clear space though its ink starts below it
  // (as Big date's numerals; tests/concepts.test.mjs holds the ink below it). The source carries
  // its font as attributes (the export's clone drops the styles of an element it never draws);
  // the outline comes from the drawn <use> and is inherited.
  const OFF = 4000;
  const defsText = year
    ? `<text id="hp-yeartext" x="540" y="${L.year.y + OFF}" text-anchor="middle" font-family="Open Sans, sans-serif" font-weight="800" font-size="${L.year.size}" textLength="${year.length >= 4 ? 960 : year.length * 240}" lengthAdjust="spacingAndGlyphs">${esc(year)}</text>`
    : '';
  const numeral = year ? `<use class="hp-year" href="#hp-yeartext" transform="translate(0 -${OFF})"/>` : '';
  return `<div class="deco hp-scene" aria-hidden="true"><svg viewBox="0 0 ${W} ${height}" width="${W}" height="${height}">
<defs><radialGradient id="hp-halo" cx="${cx}" cy="${cy}" r="${r + 200}" gradientUnits="userSpaceOnUse"><stop offset="0" style="stop-color: var(--t-${ink.glow.core})"/><stop offset="0.46" style="stop-color: var(--t-${ink.glow.mid})"/><stop offset="1" style="stop-color: var(--t-deep)"/></radialGradient>${defsText}</defs>
<rect class="hp-ground" x="0" y="0" width="${W}" height="${height}"/>
<circle fill="url(#hp-halo)" cx="${cx}" cy="${cy}" r="${r + 200}"/>
${numeral}
${clear ? `<circle fill="url(#hp-halo)" cx="${cx}" cy="${cy}" r="${r}"/>` : ''}
<circle class="hp-dots" cx="${cx}" cy="${cy}" r="${r + 38}"/>
<circle class="hp-ring" cx="${cx}" cy="${cy}" r="${r}"/>
<rect class="hp-frame" x="24" y="24" width="${W - 48}" height="${height - 48}" rx="30"/>
${sparks.map(([x, y, s, cls]) => `<path class="${cls}" d="${sparkle(x, y, s)}"/>`).join('')}
</svg></div>`;
}

/** Over the cut-out: the accent arc with its bead. It keeps to the side and the foot of the
 * circle, so it never crosses the head. */
function fore(L, side, height) {
  const { r } = L.ring;
  // From the upper corner, down the side and under the bust.
  const [a0, a1, cw] = side === 'left' ? [318, 148, false] : [42, 212, true];
  const bead = at(L.ring, r, a0);
  const tip = at(L.ring, r + 34, a0 - (side === 'left' ? 10 : -10));
  return `<div class="deco hp-fore" aria-hidden="true"><svg viewBox="0 0 ${W} ${height}" width="${W}" height="${height}">
<path class="hp-arc" d="${arcPath(L.ring, r, a0, a1, cw)}"/>
<circle class="hp-bead" cx="${r2(bead.x)}" cy="${r2(bead.y)}" r="10"/>
<path class="hp-spark-white" d="${sparkle(r2(tip.x), r2(tip.y), 10)}"/>
</svg></div>`;
}

/**
 * The speaker: a cut-out clipped to the halo's circle below its centre line and free above it;
 * an ordinary photo filling the circle; or the initials in it.
 */
function figure(cctx, L, who = cctx.copy.name) {
  const { copy: c, edit } = cctx;
  const { ring, cut } = L;
  const kind = photoKind(c);
  const alt = esc(who ?? 'Portrait');
  if (kind === 'cutout') {
    const cx = ring.cx - cut.left;
    const cy = ring.cy - cut.top;
    const r = ring.r;
    const clip = `M${cx - r} -40L${cx + r} -40L${cx + r} ${cy}A${r} ${r} 0 0 1 ${cx - r} ${cy}Z`;
    return `<img class="hp-cut" src="${esc(c.photo.src)}" alt="${alt}"${edit('photo')} style="left: ${cut.left}px; top: ${cut.top}px; width: ${cut.w}px; height: ${cut.h}px; clip-path: path('${clip}')">`;
  }
  if (kind === 'photo') {
    return `<div class="hp-disc" style="left: ${ring.cx - ring.r}px; top: ${ring.cy - ring.r}px; width: ${2 * ring.r}px; height: ${2 * ring.r}px"><img src="${esc(c.photo.src)}" alt="${alt}"${edit('photo')} style="object-position: ${focalPosition(c.photo, '50% 25%')}"></div>`;
  }
  const mono = monogramText(who);
  return mono
    ? `<p class="deco hp-mono" style="left: ${ring.cx - ring.r}px; top: ${ring.cy - ring.r}px; width: ${2 * ring.r}px; height: ${2 * ring.r}px; font-size: ${Math.round(ring.r * 0.86)}px">${mono}</p>`
    : '';
}

const DIVIDER = `<div class="hp-div"><i></i><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path class="hp-spark-soft" d="${sparkle(12, 12, 11)}"/></svg><i></i></div>`;

function personRender(cctx) {
  const { copy: c, theme, edit, fit, height: H } = cctx;
  const side = cctx.variant % 2 === 0 ? 'left' : 'right';
  const L = haloLayout(H, cctx.band, cctx.variant);
  const ink = haloInks(theme);
  const lg = cctx.logo({ height: L.logoH });
  const story = L.story;
  const year = yearOf(c);

  // What the copy needs besides the name, so the name takes the rest of the room.
  const sz = story ? { role: 32, topic: 44, label: 22, meta: 27, kick: 21 } : { role: 26, topic: 34, label: 19, meta: 23, kick: 18 };
  const roleLines = c.role ? Math.min(2, linesFor(c.role, sz.role, TEXT_W, 0.5)) : 0;
  const topicLines = c.topic ? Math.min(2, linesFor(c.topic, sz.topic, 860, 0.46)) : 0;
  const stack = factsStack(c, sz.meta, TEXT_W);
  const metaLines = c.date || c.time || c.venue ? (stack ? 2 : 1) : 0;
  const hasEvent = Boolean(c.eventTitle || metaLines);
  const rest = (c.kicker ? Math.ceil(sz.kick * 1.3) + 22 : 0)
    + (roleLines ? 14 + Math.ceil(roleLines * sz.role * 1.3) : 0)
    + (topicLines ? 18 + Math.ceil(topicLines * sz.topic * 1.25) : 0)
    + (hasEvent ? 24 + 24 + 22 : 0)
    + (c.eventTitle ? Math.ceil(sz.label * 1.3) + 4 : 0)
    + (metaLines ? 8 + Math.ceil(metaLines * sz.meta * 1.35) : 0);
  const avail = L.copyEnd - L.copyTop;
  const nameRoom = Math.max(64, Math.min(story ? 280 : 200, avail - rest));
  const name = c.name ? fitLines(c.name, { width: TEXT_W, height: nameRoom, max: story ? 124 : 96, most: 2, lh: 1.04, em: 0.6 }) : null;

  // A full flyer leaves out the kicker, then the event's name, before it shrinks the copy (data-cut).
  const kicker = c.kicker ? `<p class="hp-kick" data-cut="1" data-cut-field="kicker"><i></i><span class="label"${edit('kicker')}>${esc(c.kicker)}</span><i></i></p>` : '';
  const title = name ? fit(nameRoom + INK * name.size, 'hp-name', name.lines.map(esc).join('<br>'), 'h1', undefined, 'name') : '';
  const role = c.role ? `<p class="hp-role"${edit('role')}>${esc(c.role)}</p>` : '';
  const topic = c.topic ? fit(Math.ceil(2 * sz.topic * 1.25 + INK * sz.topic), 'hp-topic', esc(c.topic), 'p', undefined, 'topic') : '';
  const event = c.eventTitle ? `<p class="label hp-event" data-cut="2" data-cut-field="eventTitle"${edit('eventTitle')}>${esc(c.eventTitle)}</p>` : '';
  const meta = factsLine(c, edit, 'hp-meta', { stack });

  const margin = L.copyTop - (L.logoTop + L.logoH);
  return `${scene(L, side, year, ink, photoKind(c) === 'none', H)}
${figure(cctx, L)}
${fore(L, side, H)}
<header class="top" style="padding-top: ${L.logoTop}px">${lg.html}</header>
<section class="hp-copy" style="margin-top: ${margin}px; --hp-soft: ${ink.soft}; --hp-name: ${name ? name.size : 0}px">
  ${kicker}${title}${role}${topic}${hasEvent ? DIVIDER : ''}${event}${meta}
</section>
${cctx.partners(lg.box)}`;
}


/**
 * The award flyer: the halo and the numeral as for a speaker, and under the halo the award name
 * as the hero, then the recipient, the citation, the awarding body and year, the other honours
 * and the title. The year is the numeral; the kicker, the title and the other honours are the
 * lines a full flyer leaves out first.
 */
function awardRender(cctx) {
  const { copy: c, theme, edit, height: H } = cctx;
  const side = cctx.variant % 2 === 0 ? 'left' : 'right';
  const L = haloLayout(H, cctx.band, cctx.variant);
  const ink = haloInks(theme);
  const lg = cctx.logo({ height: L.logoH });
  const a = awardOf(c);
  const story = L.story;
  const kickH = c.kicker ? Math.ceil((story ? 21 : 18) * 1.3) + (story ? 30 : 22) : 0;
  const room = L.copyEnd - L.copyTop - kickH;
  const block = awardBlock(cctx, a, { width: TEXT_W, room, heroMax: story ? 124 : 96, most: 3, divider: DIVIDER, body: true });
  const kicker = c.kicker ? `<p class="hp-kick" data-cut="3" data-cut-field="kicker"><i></i><span class="label"${edit('kicker')}>${esc(c.kicker)}</span><i></i></p>` : '';
  const margin = L.copyTop - (L.logoTop + L.logoH);
  const year = a.year;
  return `${scene(L, side, year, ink, photoKind(c) === 'none', H)}
${figure(cctx, L, a.recipient)}
${fore(L, side, H)}
<header class="top" style="padding-top: ${L.logoTop}px">${lg.html}</header>
<section class="hp-copy hp-award" style="margin-top: ${margin}px; --hp-soft: ${ink.soft}; --aw-hero: #FFFFFF; --aw-tone: ${ink.soft}; --aw-who: #FFFFFF; --aw-soft: ${ink.soft}">
  ${kicker}${block.html}
</section>
${cctx.partners(lg.box)}`;
}

export const concept = {
  id: 'halo-portrait',
  name: 'Halo portrait',
  idea: 'The person rises in a lit halo, wrapped by one ring arc, the year a giant outline behind.',
  templates: ['person', 'award'],
  grounds: ['dark'],
  needs: { person: { needsCutout: true }, award: { needsCutout: true } },
  variants: 4,
  css: `
.hp-ground { fill: var(--t-deep); }
.hp-frame { fill: none; stroke: var(--t-border-dark); stroke-width: 2; }
.hp-year { fill: none; stroke: var(--t-border-dark); stroke-width: 3; }
.hp-dots { fill: none; stroke: var(--t-border-dark); stroke-width: 3; stroke-dasharray: 1 13; stroke-linecap: round; }
.hp-ring { fill: none; stroke: var(--t-border-dark); stroke-width: 2; }
.hp-arc { fill: none; stroke: var(--t-second); stroke-width: 7; stroke-linecap: round; }
.hp-bead { fill: var(--t-second); }
.hp-spark-white { fill: #FFFFFF; }
.hp-spark-third { fill: var(--t-third); }
.hp-spark-second { fill: var(--t-second); }
.hp-spark-soft { fill: var(--t-on-dark); }

.flyer > .deco.hp-scene, .flyer > .deco.hp-fore { width: var(--w); height: var(--h); }
.flyer > .hp-cut { position: absolute; display: block; max-width: none; object-fit: contain; object-position: 50% 0; }
.flyer > .hp-disc { position: absolute; overflow: hidden; border-radius: 50%; }
.hp-disc img { display: block; width: 100%; height: 100%; object-fit: cover; }
.flyer > .deco.hp-mono { position: absolute; display: flex; align-items: center; justify-content: center; font-weight: 800; letter-spacing: -.04em; line-height: 1; color: #FFFFFF; }

.hp-copy { flex: none; width: 100%; display: flex; flex-direction: column; align-items: center; }
.hp-kick { display: flex; align-items: center; justify-content: center; gap: 26px; margin-bottom: 22px; }
.hp-kick i, .hp-div i { display: block; flex: none; width: 92px; height: 2px; background: var(--t-border-dark); }
.hp-kick .label { color: var(--hp-soft); }
.hp-name { font-size: var(--hp-name); font-weight: 800; letter-spacing: -.03em; line-height: 1.04; color: #FFFFFF; text-wrap: balance; }
.hp-role { margin-top: 14px; max-width: 900px; font-size: 26px; font-weight: 600; line-height: 1.3; color: var(--hp-soft); text-wrap: balance; }
.hp-topic { margin-top: 18px; max-width: 860px; font-size: 34px; font-weight: 300; line-height: 1.25; color: #FFFFFF; text-wrap: balance; }
.hp-div { display: flex; align-items: center; gap: 16px; margin-top: 24px; }
.hp-div i { width: 120px; }
.hp-event { margin-top: 22px; max-width: 900px; color: var(--hp-soft); text-wrap: balance; }
.hp-meta { margin-top: 8px; display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 4px 14px; font-size: 23px; font-weight: 600; line-height: 1.35; }
.hp-meta i { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--hp-soft); }
.hp-meta.stack { flex-direction: column; gap: 4px; }
.hp-meta-row { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 4px 14px; }

.s-story .hp-kick { margin-bottom: 30px; }
.s-story .hp-role { margin-top: 20px; font-size: 32px; }
.s-story .hp-topic { margin-top: 24px; font-size: 44px; }
.s-story .hp-div { margin-top: 34px; }
.s-story .hp-event { margin-top: 30px; font-size: 22px; }
.s-story .hp-meta { margin-top: 10px; font-size: 27px; }
${AWARD_CSS}
.hp-award { align-items: center; }
`,
  render(cctx) {
    return cctx.template === 'award' ? awardRender(cctx) : personRender(cctx);
  },
};
