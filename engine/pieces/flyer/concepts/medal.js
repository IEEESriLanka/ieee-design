// Medal (spec 6.2, row 13): the honour itself, drawn. A medal on its ribbon, or a pleated
// rosette with two tails, stands in a burst of light on the dark ground: an opaque glow, fine
// rays and a dotted ring, with confetti and sparkles in the theme's colours. The ribbon (or
// the rosette's pleats and tails) is the one accent, in the theme's second colour, striped
// with the third. The medal's enamel band carries the awarding body and its face the year
// inside a laurel. The award name is the hero, the recipient second. There is no photo: the
// medal is decoration drawn in theme colours, not a logo.
//
// Print safe: the glow is an opaque radial gradient that ends exactly on the ground, --t-deep;
// the medal's sheen is an opaque linear gradient; the lift is a solid offset disc.
//
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: the medal (or rosette) drawn a third larger on a taller ribbon, the copy set
// larger under it; beside the medal the left column centres on it instead of settling to the
// foot. A partner band (150 px) lifts the copy's floor (`medalLayout`).
//
// Variation axes (4 variants): a medal on its ribbon (even) or a rosette (odd); the detail
// above the award name on the centre axis (0, 1), or beside it, on the right, with the copy
// on the left edge axis (2, 3). Beside, the medal's ribbon falls from the top edge.
//
// The comp's "Awarded to" and "Also honoured" labels are gone (no concept invents a label).
import { darkGlow, esc, inkOn, r2, rng, sparkInk, sparkle, str } from './parts.js';
import { AWARD_CSS, awardBlock, awardOf } from './awards.js';

const W = 1080;
const MX = 72;
const TEXT_W = W - 2 * MX;

/**
 * The type colours, each held to AA on the deep and on every glow shade the copy can meet:
 * white for the hero, `soft` for its second tone and the labels. `spark` is the sparkle
 * colour (`sparkInk`: the third where it shows on the deep, the second where the third is too
 * faint, else white);
 * `stripe` is the ribbon's centre stripe (the third, or white when the third is the second);
 * `face` is the year on the medal's light face.
 * @param {{deep: string, second: string, third: string, onDark: string, tint20: string, footerDark: string, glowDark: string[]}} t
 */
export function medalInks(t) {
  const glow = darkGlow(t);
  const hex = (n) => (n === 'deep' ? t.deep : t.glowDark[Number(n.split('-').pop())]);
  const stops = [t.deep, hex(glow.core), hex(glow.mid)];
  const own = t.third.toUpperCase() !== t.second.toUpperCase();
  return {
    glow,
    stops,
    soft: inkOn(stops, [t.onDark, t.tint20, '#FFFFFF']),
    spark: sparkInk(t),
    stripe: own ? 'third' : 'white',
    face: inkOn(['#FFFFFF', t.tint20], [t.deep, t.footerDark]),
  };
}

/**
 * Where the detail stands and where the copy goes, for a variant and size. `kind` is 'medal'
 * or 'rosette'; `beside` puts the detail on the right with the copy in a left column. `top` is
 * the least y the copy may take (under the logo and the kicker), `bottom` where it must end
 * (above the foot, or the partner band).
 * @param {number} variant
 * @param {number} [height] 1350 (post) or 1920 (story)
 * @param {number} [band] the partner band's height, or 0
 */
export function medalLayout(variant, height = 1350, band = 0) {
  const kind = variant % 2 === 0 ? 'medal' : 'rosette';
  const beside = variant >= 2;
  const story = height > 1350;
  const bottom = height - (band ? band + 56 : 72);
  if (!beside) {
    const d = kind === 'medal'
      ? (story ? { cx: 540, R: 196, ribbon: { y0: 340, w: 200, h: 150, v: 64 } } : { cx: 540, R: 146, ribbon: { y0: 236, w: 150, h: 104, v: 48 } })
      : (story ? { cx: 540, cy: 640, R: 214 } : { cx: 540, cy: 462, R: 160 });
    if (d.ribbon) d.cy = d.ribbon.y0 + d.ribbon.h + d.ribbon.v + 16 + d.R;
    const low = kind === 'medal' ? d.cy + d.R : d.cy + d.R * 1.5;
    return { kind, beside, story, ...d, copy: { x: MX, w: TEXT_W, top: Math.round(low + (story ? 56 : 38)), bottom } };
  }
  const d = kind === 'medal'
    ? (story ? { cx: 834, R: 200, ribbon: { y0: -12, w: 206, h: 720, v: 66 } } : { cx: 834, R: 184, ribbon: { y0: -12, w: 172, h: 300, v: 58 } })
    : (story ? { cx: 834, cy: 980, R: 210 } : { cx: 834, cy: 476, R: 190 });
  if (d.ribbon) d.cy = d.ribbon.y0 + d.ribbon.h + d.ribbon.v + 16 + d.R;
  const right = d.cx - d.R - 40;
  // The detail stands high on the right; the copy settles to the foot of a left column (post), or
  // centres on the detail (story), so the two make one diagonal.
  return { kind, beside, story, ...d, copy: { x: MX, w: right - MX, top: story ? 340 : 236, bottom: story ? Math.min(bottom, 1700) : bottom } };
}

const inside = (x, y, boxes, pad = 0) => boxes.some((b) => x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad);

/** Confetti round the detail in the theme's colours, kept clear of the copy and the logo. */
function confetti(seed, keepOut, colours, H) {
  const rand = rng(seed);
  const pieces = [];
  for (let i = 0; i < 260 && pieces.length < (H > 1350 ? 30 : 22); i += 1) {
    const x = 34 + rand() * (W - 68);
    const y = 34 + rand() * (H - 140);
    if (inside(x, y, keepOut, 22) || pieces.some((p) => Math.hypot(p.x - x, p.y - y) < 70)) continue;
    const colour = colours[pieces.length % colours.length];
    const kind = rand();
    const angle = Math.round(rand() * 180 - 90);
    pieces.push({
      x,
      y,
      svg: kind < 0.3
        ? `<circle class="md-c-${colour}" cx="${r2(x)}" cy="${r2(y)}" r="${kind < 0.15 ? 5 : 7}"/>`
        : `<rect class="md-c-${colour}" x="${r2(x - 5)}" y="${r2(y - 12)}" width="10" height="24" rx="3" transform="rotate(${angle} ${r2(x)} ${r2(y)})"/>`,
    });
  }
  return pieces.map((p) => p.svg).join('');
}

/** A point on a circle, at a degrees (0 is up, clockwise). */
const at = (cx, cy, r, a) => ({ x: cx + r * Math.sin((a * Math.PI) / 180), y: cy - r * Math.cos((a * Math.PI) / 180) });

/** Fine rays from the detail, each stopped short of the copy and the logo. */
function rays(d, keepOut, H) {
  const out = [];
  for (let i = 0; i < 40; i += 1) {
    const a = i * 9 + 4.5;
    const r0 = d.R + 56;
    const r1 = r0 + (i % 2 ? 150 : 250);
    let end = r0;
    for (let r = r0; r <= r1; r += 6) {
      const p = at(d.cx, d.cy, r, a);
      if (p.x < 0 || p.x > W || p.y < 0 || p.y > H || inside(p.x, p.y, keepOut, 24)) break;
      end = r;
    }
    if (end - r0 < 40) continue;
    const p0 = at(d.cx, d.cy, r0, a);
    const p1 = at(d.cx, d.cy, end, a);
    out.push(`<line class="md-ray" x1="${r2(p0.x)}" y1="${r2(p0.y)}" x2="${r2(p1.x)}" y2="${r2(p1.y)}"/>`);
  }
  return out.join('');
}

/** The ribbon a medal hangs from: a band with a V foot, striped, and its pin bar. */
function ribbonArt(d) {
  const { y0, w, h, v } = d.ribbon;
  const x0 = d.cx - w / 2;
  const x1 = d.cx + w / 2;
  const foot = y0 + h;
  const tip = foot + v;
  // The foot of the V under a vertical line at x.
  const vy = (x) => foot + v * (1 - Math.abs(x - d.cx) / (w / 2));
  const band = (a, b, cls) => `<path class="${cls}" d="M${r2(a)} ${y0}L${r2(b)} ${y0}L${r2(b)} ${r2(vy(b))}${a < d.cx && b > d.cx ? `L${d.cx} ${tip}` : ''}L${r2(a)} ${r2(vy(a))}Z"/>`;
  const s = w * 0.11;
  const p = w * 0.035;
  const pin = y0 > 0 ? `<rect fill="url(#md-metal)" x="${x0 - 12}" y="${y0 - 14}" width="${w + 24}" height="24" rx="6"/>` : '';
  return `${band(x0, x1, 'md-ribbon')}
${band(d.cx - s - p * 2, d.cx - s - p, 'md-pin')}${band(d.cx + s + p, d.cx + s + p * 2, 'md-pin')}
${band(d.cx - s, d.cx + s, `md-stripe`)}
<path class="md-fold" d="M${x0} ${foot}L${d.cx} ${tip}L${x1} ${foot}"/>
${pin}
<circle class="md-jump" cx="${d.cx}" cy="${tip + 6}" r="11"/>`;
}

/** The rosette's tails: two striped ribbons falling from behind the pleats, V-notched. */
function tailsArt(d) {
  const { cx, cy, R } = d;
  const len = R * 1.5;
  const w = R * 0.5;
  return [-17, 17].map((tilt) => {
    const a = (tilt * Math.PI) / 180;
    // Along the tail (u) and across it (s), the tail falling at `tilt` from straight down.
    const pt = (u, s) => ({ x: cx + u * Math.sin(a) + s * Math.cos(a), y: cy + u * Math.cos(a) - s * Math.sin(a) });
    const poly = (s0, s1, notch) => {
      const pts = [pt(0, s0), pt(len, s0), ...(notch ? [pt(len - w * 0.42, (s0 + s1) / 2)] : []), pt(len, s1), pt(0, s1)];
      return pts.map((p, i) => `${i ? 'L' : 'M'}${r2(p.x)} ${r2(p.y)}`).join('') + 'Z';
    };
    const s = w * 0.12;
    return `<path class="md-ribbon" d="${poly(-w / 2, w / 2, true)}"/>
<path class="md-stripe" d="${poly(-s, s, false)}"/>`;
  }).join('\n');
}

/** A pleated ring: a star polygon of n points between radii ro and ri. */
function pleats(cx, cy, ro, ri, n, cls, turn = 0) {
  const pts = [];
  for (let i = 0; i < n * 2; i += 1) {
    const p = at(cx, cy, i % 2 ? ri : ro, (i * 180) / n + turn);
    pts.push(`${i ? 'L' : 'M'}${r2(p.x)} ${r2(p.y)}`);
  }
  return `<path class="${cls}" d="${pts.join('')}Z"/>`;
}

/** Two sprays of laurel round the face: a stem up each side from the foot, leaves in pairs. */
function laurel(cx, cy, r) {
  const out = [];
  const leaf = r * 0.15;
  for (const side of [-1, 1]) {
    const a0 = 180 + side * 24;
    const a1 = 180 + side * 146;
    const p0 = at(cx, cy, r, a0);
    const p1 = at(cx, cy, r, a1);
    out.push(`<path class="md-stem" d="M${r2(p0.x)} ${r2(p0.y)}A${r2(r)} ${r2(r)} 0 0 ${side > 0 ? 1 : 0} ${r2(p1.x)} ${r2(p1.y)}"/>`);
    for (let i = 0; i < 6; i += 1) {
      const a = 180 + side * (34 + i * 21);
      // The heading the stem grows along, from the foot up the side.
      const heading = a + side * 90;
      for (const [off, tilt] of [[1, -1], [-1, 1]]) {
        const p = at(cx, cy, r + off * leaf * 0.62, a);
        const rot = heading + side * tilt * 34;
        out.push(`<ellipse class="md-leaf" cx="${r2(p.x)}" cy="${r2(p.y)}" rx="${r2(leaf * 0.36)}" ry="${r2(leaf)}" transform="rotate(${r2(rot)} ${r2(p.x)} ${r2(p.y)})"/>`);
      }
    }
  }
  return out.join('');
}

/**
 * Whether the awarding body fits on the medal's enamel band at the smallest type size (10 px):
 * the letters, with their spacing, along the band's upper arc. A longer name is left off the
 * band (and set in the copy under the hero instead) rather than run off its end.
 * @param {number} R the medal's radius
 * @param {string} body
 */
export function bandFits(R, body) {
  const label = str(body);
  if (!label) return false;
  const band = Math.max(22, R * 0.17);
  const textR = R - 16 - band / 2;
  return Math.PI * textR * 0.86 / (label.length * 0.86) >= 10;
}

/** The medal itself (or the rosette's button): lift, sheen, milled edge, enamel band, face. */
function disc(id, cx, cy, R, year, body, yearTag = '') {
  const band = Math.max(22, R * 0.17);
  const faceR = R - 16 - band;
  const textR = R - 16 - band / 2;
  const top = `M${r2(cx - textR)} ${r2(cy)}A${r2(textR)} ${r2(textR)} 0 0 1 ${r2(cx + textR)} ${r2(cy)}`;
  const label = str(body).toUpperCase();
  const arc = Math.PI * textR * 0.86;
  const size = label ? Math.max(10, Math.min(15, Math.floor(arc / (label.length * 0.86)))) : 0;
  const stars = [-38, 0, 38].map((a) => {
    const p = at(cx, cy, textR, 180 + a);
    return `<path class="md-band-star" d="${sparkle(r2(p.x), r2(p.y), band * 0.3)}"/>`;
  }).join('');
  const yearSize = Math.round(faceR * 0.44);
  const centre = year
    ? `<path class="md-star" d="${sparkle(cx, r2(cy - faceR * 0.42), faceR * 0.16)}"/>
<text class="md-year" font-family="Open Sans, sans-serif" font-weight="800"${yearTag} x="${cx}" y="${r2(cy + yearSize * 0.36)}" text-anchor="middle" style="font-size: ${yearSize}px">${esc(year)}</text>`
    : `<path class="md-star" d="${sparkle(cx, cy, faceR * 0.46)}"/>`;
  return `<circle class="md-lift" cx="${cx + 10}" cy="${cy + 12}" r="${R}"/>
<circle fill="url(#md-metal)" cx="${cx}" cy="${cy}" r="${R}"/>
<circle class="md-mill" cx="${cx}" cy="${cy}" r="${R - 7}"/>
<circle class="md-band" cx="${cx}" cy="${cy}" r="${R - 16}"/>
<circle fill="url(#md-face)" cx="${cx}" cy="${cy}" r="${faceR}"/>
<circle class="md-face-ring" cx="${cx}" cy="${cy}" r="${faceR - 8}"/>
${label ? `<path id="${id}" d="${top}" fill="none"/><text class="md-band-text" font-family="Open Sans, sans-serif" font-weight="700" style="font-size: ${size}px"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(label)}</textPath></text>` : ''}
${stars}
${laurel(cx, cy, faceR * 0.76)}
${centre}`;
}

/** The detail: a medal on its ribbon, or a rosette with its tails. */
function detailArt(d, year, body, yearTag = '') {
  if (d.kind === 'medal') return `${ribbonArt(d)}\n${disc('md-band-path', d.cx, d.cy, d.R, year, body, yearTag)}`;
  const { cx, cy, R } = d;
  return `${tailsArt(d)}
<circle class="md-lift" cx="${cx + 10}" cy="${cy + 12}" r="${R}"/>
${pleats(cx, cy, R, R * 0.9, 40, 'md-ribbon')}
${pleats(cx, cy, R * 0.86, R * 0.77, 40, 'md-stripe', 4.5)}
${disc('md-band-path', cx, cy, R * 0.68, year, body, yearTag)}`;
}

export const concept = {
  id: 'medal',
  name: 'Medal',
  idea: 'The honour itself, drawn: a medal on its ribbon or a rosette, in a burst of light; the award name is the hero.',
  templates: ['award'],
  grounds: ['dark'],
  needs: {},
  variants: 4,
  css: `
.md-ground { fill: var(--t-deep); }
.md-ray { stroke: var(--t-border-dark); stroke-width: 2; stroke-linecap: round; }
.md-dots { fill: none; stroke: var(--t-border-dark); stroke-width: 3; stroke-dasharray: 1 13; stroke-linecap: round; }
.md-ring { fill: none; stroke: var(--t-border-dark); stroke-width: 2; }
.md-ribbon { fill: var(--t-second); }
.md-stripe { fill: var(--md-stripe); }
.md-pin { fill: #FFFFFF; }
.md-fold { fill: none; stroke: var(--t-deep); stroke-width: 2; stroke-linejoin: round; }
.md-jump { fill: none; stroke: var(--t-on-dark); stroke-width: 5; }
.md-lift { fill: var(--t-footer-dark); }
.md-mill { fill: none; stroke: var(--t-primary); stroke-width: 4; stroke-dasharray: 2 5; }
.md-band { fill: var(--t-deep); }
.md-band-text { font-weight: 700; letter-spacing: .2em; fill: var(--t-on-dark); }
.md-band-star { fill: var(--t-on-dark); }
.md-face-ring { fill: none; stroke: var(--t-primary); stroke-width: 2; }
.md-leaf { fill: var(--t-primary); }
.md-stem { fill: none; stroke: var(--t-primary); stroke-width: 3; stroke-linecap: round; }
.md-star { fill: var(--t-primary); }
.md-year { font-weight: 800; letter-spacing: -.03em; fill: var(--md-face); }
.md-c-primary { fill: var(--t-primary); }
.md-c-second { fill: var(--t-second); }
.md-c-third { fill: var(--t-third); }
.md-c-soft { fill: var(--t-on-dark); }
.md-spark-white { fill: #FFFFFF; }
.md-spark-third { fill: var(--t-third); }
.md-spark-second { fill: var(--t-second); }
.md-spark-soft { fill: var(--t-on-dark); }

.flyer > .deco.md-scene { width: var(--w); height: var(--h); }
.md-kick { flex: none; width: 100%; display: flex; align-items: center; justify-content: center; gap: 26px; }
.md-kick i { display: block; flex: none; width: 92px; height: 2px; background: var(--t-border-dark); }
.md-kick .label { color: var(--md-soft); }
.md-start .md-kick, .md-kick.md-start { justify-content: flex-start; }
.md-kick.md-start .label { padding-left: 0; }

.md-copy { flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.md-copy.md-start { align-self: flex-start; align-items: flex-start; text-align: left; justify-content: flex-end; }
.md-copy.md-mid { justify-content: center; }
.md-copy.md-start .aw-label { padding-left: 0; }
.md-copy .aw-rule { margin-left: 0; margin-right: 0; }
${AWARD_CSS}
`,
  render(cctx) {
    const { copy: c, theme: t, edit, height: H } = cctx;
    const story = H > 1350;
    const ink = medalInks(t);
    const d = medalLayout(cctx.variant, H, cctx.band);
    const a = awardOf(c);
    const bandR = d.kind === 'medal' ? d.R : d.R * 0.68;
    const onBand = bandFits(bandR, a.body);
    const body = onBand ? a.body : '';
    const lg = cctx.logo({ height: 72, align: d.beside ? 'start' : 'center' });
    const logoTop = story ? 120 : 72;
    const logoBottom = logoTop + lg.box.height;
    const kickTop = logoBottom + (story ? 48 : 42);
    const kickH = story ? 30 : 24;
    const kickerHtml = c.kicker
      ? `<p class="md-kick${d.beside ? ' md-start' : ''}" data-cut="3" data-cut-field="kicker" style="margin-top: ${kickTop - logoBottom}px; height: ${kickH}px">${d.beside ? '' : '<i></i>'}<span class="label" style="font-size: ${story ? 21 : 19}px; line-height: ${kickH}px"${edit('kicker')}>${esc(c.kicker)}</span><i></i></p>`
      : '';
    const above = c.kicker ? kickTop + kickH : logoBottom;

    // The copy: the award name (the hero), then the recipient, the citation and the others.
    const box = d.copy;
    const top = Math.max(box.top, above + 24);
    const avail = box.bottom - top;
    const block = awardBlock(cctx, a, { width: box.w, room: avail, heroMax: d.beside ? (story ? 100 : 92) : (story ? 132 : 100), most: d.beside ? 5 : 3, body: !onBand });
    const used = Math.min(avail, block.used);
    const settle = d.beside && !story;
    const copyTop = top + (settle ? avail - used : (avail - used) / 2);

    // Everything the scene keeps clear of: the logo, the kicker and the copy block.
    const logoBox = d.beside ? { x: MX - 20, y: 40, w: 440, h: logoBottom + 36 - 40 } : { x: 300, y: 40, w: 480, h: logoBottom + 36 - 40 };
    const textBox = { x: box.x - 10, y: copyTop - 20, w: box.w + 20, h: Math.min(box.bottom, copyTop + used + 30) - copyTop + 20 };
    const footBox = { x: 0, y: H - (cctx.band ? cctx.band + 60 : 120), w: W, h: cctx.band ? cctx.band + 60 : 120 };
    const detailBox = d.kind === 'medal'
      ? { x: d.cx - d.R - 30, y: Math.min(d.ribbon.y0, d.cy - d.R) - 20, w: 2 * d.R + 60, h: d.cy + d.R + 50 - Math.min(d.ribbon.y0, d.cy - d.R) }
      : { x: d.cx - d.R - 40, y: d.cy - d.R - 30, w: 2 * d.R + 80, h: d.R * 2.6 + 30 };
    const keepRays = [logoBox, textBox, footBox, ...(c.kicker ? [{ x: d.beside ? MX : 300, y: kickTop - 12, w: d.beside ? 420 : 480, h: kickH + 24 }] : [])];
    const own = t.third.toUpperCase() !== t.second.toUpperCase();
    const colours = [own ? 'third' : 'soft', 'primary', 'second', 'soft', own ? 'third' : 'second', 'primary'];
    const sparks = d.beside
      ? [[d.cx - d.R - 26, d.cy - d.R - 40, 22, `md-spark-${ink.spark}`], [d.cx + d.R + 34, d.cy + d.R * 0.2, 12, 'md-spark-white'], [d.cx + d.R * 0.7, d.cy + d.R + 60, 9, 'md-spark-soft']]
      : [[d.cx - d.R - 80, d.cy - d.R * 0.5, 24, `md-spark-${ink.spark}`], [d.cx + d.R + 74, d.cy - d.R * 0.8, 12, 'md-spark-white'], [d.cx + d.R + 98, d.cy + d.R * 0.4, 9, 'md-spark-soft'], [d.cx - d.R - 52, d.cy + d.R * 0.62, 9, 'md-spark-soft']];
    const glowR = d.R + 300;
    const vars = `--md-soft: ${ink.soft}; --md-stripe: ${ink.stripe === 'third' ? 'var(--t-third)' : '#FFFFFF'}; --md-face: ${ink.face}`;
    const scene = `<div class="deco md-scene" style="${vars}" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<radialGradient id="md-glow" cx="${d.cx}" cy="${d.cy}" r="${glowR}" gradientUnits="userSpaceOnUse"><stop offset="0" style="stop-color: var(--t-${ink.glow.core})"/><stop offset="0.42" style="stop-color: var(--t-${ink.glow.mid})"/><stop offset="1" style="stop-color: var(--t-deep)"/></radialGradient>
<linearGradient id="md-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color: #FFFFFF"/><stop offset="0.5" style="stop-color: var(--t-tint20)"/><stop offset="1" style="stop-color: var(--t-primary)"/></linearGradient>
<radialGradient id="md-face" cx="0.38" cy="0.3" r="0.8"><stop offset="0" style="stop-color: #FFFFFF"/><stop offset="0.55" style="stop-color: var(--t-tint10)"/><stop offset="1" style="stop-color: var(--t-tint20)"/></radialGradient>
</defs>
<rect class="md-ground" x="0" y="0" width="${W}" height="${H}"/>
<circle fill="url(#md-glow)" cx="${d.cx}" cy="${d.cy}" r="${glowR}"/>
${rays(d, keepRays, H)}
<circle class="md-dots" cx="${d.cx}" cy="${d.cy}" r="${d.R + 36}"/>
${confetti(11 + cctx.variant * 37, [...keepRays, detailBox, { x: d.cx - d.R - 50, y: d.cy - d.R - 50, w: 2 * d.R + 100, h: 2 * d.R + 100 }], colours, H)}
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(r2(x), r2(y), r)}"/>`).join('')}
${detailArt(d, a.year, body, a.yearSet ? edit('year') : '')}
</svg></div>`;

    const mode = d.beside ? (story ? ' md-start md-mid' : ' md-start') : '';
    return `${scene}
<header class="top${d.beside ? ' start' : ''}" style="padding-top: ${logoTop}px">${lg.html}</header>
${kickerHtml}
<section class="md-copy${mode}" style="margin-top: ${r2(top - above)}px; height: ${avail}px; width: ${box.w}px; ${vars}; --aw-hero: #FFFFFF; --aw-tone: ${ink.soft}; --aw-who: #FFFFFF; --aw-soft: ${ink.soft}">
${block.html}
</section>
${cctx.partners(lg.box)}`;
  },
};
