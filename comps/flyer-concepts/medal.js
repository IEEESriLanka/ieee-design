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
// Variation axes (4 variants): a medal on its ribbon (even) or a rosette (odd); the detail
// above the award name on the centre axis (0, 1), or beside it, on the right, with the copy
// on the left edge axis (2, 3). Beside, the medal's ribbon falls from the top edge.
import { alsoLine, darkGlow, esc, featuredAward, fitLines, inkOn, r2, sparkInk, sparkle, str } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
const MX = 72;
const TEXT_W = W - 2 * MX;
/** Where the copy must end: above the footer line. */
const COPY_END = 1232;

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
 * Where the detail stands and where the copy goes, for a variant. `kind` is 'medal' or
 * 'rosette'; `beside` puts the detail on the right with the copy in a left column.
 * @param {number} variant
 */
export function medalLayout(variant) {
  const kind = variant % 2 === 0 ? 'medal' : 'rosette';
  const beside = variant >= 2;
  if (!beside) {
    const d = kind === 'medal'
      ? { cx: 540, R: 146, ribbon: { y0: 236, w: 150, h: 104, v: 48 } }
      : { cx: 540, cy: 462, R: 160 };
    if (d.ribbon) d.cy = d.ribbon.y0 + d.ribbon.h + d.ribbon.v + 16 + d.R;
    const bottom = kind === 'medal' ? d.cy + d.R : d.cy + d.R * 1.5;
    return { kind, beside, ...d, copy: { x: MX, w: TEXT_W, top: Math.round(bottom + 38), bottom: COPY_END } };
  }
  const d = kind === 'medal'
    ? { cx: 834, R: 184, ribbon: { y0: -12, w: 172, h: 300, v: 58 } }
    : { cx: 834, cy: 476, R: 190 };
  if (d.ribbon) d.cy = d.ribbon.y0 + d.ribbon.h + d.ribbon.v + 16 + d.R;
  const right = d.cx - d.R - 40;
  // The detail stands high on the right; the copy settles to the foot of a left column, so
  // the two make one diagonal.
  return { kind, beside, ...d, copy: { x: MX, w: right - MX, top: 236, bottom: COPY_END } };
}

/** A small seeded generator, so the confetti lands in the same places on every render. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    // The Numerical Recipes LCG constants.
    s = (Math.imul(s, 0x19660d) + 0x3c6ef35f) >>> 0;
    return s / 2 ** 32;
  };
}

const inside = (x, y, boxes, pad = 0) => boxes.some((b) => x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad);

/** A point on a circle, at a degrees (0 is up, clockwise). */
const at = (cx, cy, r, a) => ({ x: cx + r * Math.sin((a * Math.PI) / 180), y: cy - r * Math.cos((a * Math.PI) / 180) });

/** Fine rays from the detail, each stopped short of the copy and the logo. */
function rays(d, keepOut) {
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

/** Confetti round the detail in the theme's colours, kept clear of the copy and the logo. */
function confetti(seed, keepOut, colours) {
  const rand = rng(seed);
  const pieces = [];
  for (let i = 0; i < 220 && pieces.length < 22; i += 1) {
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

/** The medal itself (or the rosette's button): lift, sheen, milled edge, enamel band, face. */
function disc(id, cx, cy, R, year, body) {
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
<text class="md-year" x="${cx}" y="${r2(cy + yearSize * 0.36)}" text-anchor="middle" style="font-size: ${yearSize}px">${esc(year)}</text>`
    : `<path class="md-star" d="${sparkle(cx, cy, faceR * 0.46)}"/>`;
  return `<circle class="md-lift" cx="${cx + 10}" cy="${cy + 12}" r="${R}"/>
<circle fill="url(#md-metal)" cx="${cx}" cy="${cy}" r="${R}"/>
<circle class="md-mill" cx="${cx}" cy="${cy}" r="${R - 7}"/>
<circle class="md-band" cx="${cx}" cy="${cy}" r="${R - 16}"/>
<circle fill="url(#md-face)" cx="${cx}" cy="${cy}" r="${faceR}"/>
<circle class="md-face-ring" cx="${cx}" cy="${cy}" r="${faceR - 8}"/>
${label ? `<path id="${id}" d="${top}" fill="none"/><text class="md-band-text" style="font-size: ${size}px"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(label)}</textPath></text>` : ''}
${stars}
${laurel(cx, cy, faceR * 0.76)}
${centre}`;
}

/** The detail: a medal on its ribbon, or a rosette with its tails. */
function detailArt(d, year, body) {
  if (d.kind === 'medal') return `${ribbonArt(d)}\n${disc('md-band-path', d.cx, d.cy, d.R, year, body)}`;
  const { cx, cy, R } = d;
  return `${tailsArt(d)}
<circle class="md-lift" cx="${cx + 10}" cy="${cy + 12}" r="${R}"/>
${pleats(cx, cy, R, R * 0.9, 40, 'md-ribbon')}
${pleats(cx, cy, R * 0.86, R * 0.77, 40, 'md-stripe', 4.5)}
${disc('md-band-path', cx, cy, R * 0.68, year, body)}`;
}

/** Lines that a block of `size` px type wraps to at `width`, roughly. */
const linesFor = (text, size, width, em = 0.53) => (text ? Math.max(1, Math.ceil((text.length * size * em) / width)) : 0);

export const concept = {
  id: 'medal',
  name: 'Medal',
  idea: 'The honour itself, drawn: a medal on its ribbon or a rosette, in a burst of light; the award name is the hero.',
  templates: ['award'],
  ground: 'dark',
  needs: [],
  variants: 4,
  css: `
.flyer { --logo-h: 72px; }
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

.flyer > .md-body { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
.md-logo { position: absolute; left: ${MX}px; right: ${MX}px; top: 64px; display: flex; justify-content: center; }
.md-start .md-logo { justify-content: flex-start; }
.md-kick { position: absolute; left: ${MX}px; right: ${MX}px; top: 182px; display: flex; align-items: center; justify-content: center; gap: 26px; }
.md-kick i { display: block; flex: none; width: 92px; height: 2px; background: var(--t-border-dark); }
.md-kick .label { color: var(--md-soft); }
.md-start .md-kick { justify-content: flex-start; }
.md-start .md-kick i:first-child { display: none; }
.md-start .md-kick .label { padding-left: 0; }

.md-copy { position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.md-start .md-copy { align-items: flex-start; justify-content: flex-end; text-align: left; }
.md-hero { display: flex; flex-direction: column; align-items: inherit; color: #FFFFFF; line-height: 1.04; }
.md-hero span { display: block; white-space: nowrap; }
.md-hero .md-tone { color: var(--md-soft); }
.md-div { display: flex; align-items: center; gap: 18px; margin-top: 26px; }
.md-div i { display: block; flex: none; width: 64px; height: 2px; background: var(--t-border-dark); }
.md-div .label { font-size: 16px; color: var(--md-soft); }
.md-start .md-div i:first-child { display: none; }
.md-start .md-div .label { padding-left: 0; }
.md-recipient { margin-top: 10px; font-weight: 700; letter-spacing: -.01em; line-height: 1.15; color: #FFFFFF; text-wrap: balance; }
.md-title { margin-top: 18px; color: var(--md-soft); text-wrap: balance; }
.md-start .md-title { padding-left: 0; }
.md-also { margin-top: 14px; max-width: 900px; font-size: 22px; line-height: 1.36; color: #FFFFFF; text-wrap: balance; }
.md-also b { font-weight: 700; color: var(--md-soft); margin-right: 6px; }
.md-start .md-also b { display: block; margin-right: 0; }
.md-foot { position: absolute; left: ${MX}px; right: ${MX}px; bottom: 66px; display: flex; align-items: center; justify-content: center; gap: 18px; font-size: 16px; color: var(--md-soft); }
.md-start .md-foot { justify-content: flex-start; padding-left: 0; }
.md-foot i { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--md-soft); }
`,
  render(ctx) {
    const c = ctx.copy;
    const t = ctx.theme;
    const ink = medalInks(t);
    const d = medalLayout(ctx.variant);
    const a = featuredAward(c);
    const body = str(c.awardingBody);
    const kicker = str(c.kicker);
    const foot = [str(c.unit), str(c.web)].filter(Boolean);

    // The copy: the award name (the hero), then the recipient, the title and the others.
    const box = d.copy;
    const avail = box.bottom - box.top;
    const alsoText = alsoLine(a.others);
    // Beside the medal the copy column is narrow, so the label stands on its own line and the
    // honours wrap under it; centred, the label runs on into the line.
    const alsoLines = alsoText
      ? Math.min(4, d.beside ? 1 + linesFor(alsoText, 22, box.w, 0.55) : linesFor(`Also honoured ${alsoText}`, 22, Math.min(900, box.w), 0.55))
      : 0;
    const most = d.beside ? 2 : 1;
    const recipientSize = a.recipient ? Math.max(26, Math.min(d.beside ? 40 : 44, Math.floor((box.w * most) / (a.recipient.length * 0.6)))) : 0;
    const recipientLines = a.recipient ? linesFor(a.recipient, recipientSize, box.w, 0.6) : 0;
    const titleLines = a.label ? linesFor(a.label, 19, box.w, 0.9) : 0;
    const rest = (a.recipient ? 26 + 21 + 10 + recipientLines * recipientSize * 1.15 : 0)
      + (titleLines ? 18 + titleLines * 25 : 0)
      + (alsoLines ? 14 + alsoLines * 30 : 0);
    const heroBox = { width: box.w, height: Math.min(d.beside ? 420 : 300, avail - rest), max: d.beside ? 92 : 100, most: d.beside ? 5 : 3, lh: 1.04 };
    const fit = a.award ? fitLines(a.award, heroBox) : null;
    // The award stays the hero: the recipient is never more than three quarters of its size.
    const nameSize = fit && recipientSize ? Math.max(20, Math.min(recipientSize, Math.floor(fit.size * 0.75))) : recipientSize;
    const tone = fit && fit.lines.length > 1 ? fit.lines.length - 1 : 1;
    const hero = fit ? fit.lines.map((l, i) => `<span${i >= tone ? ' class="md-tone"' : ''}>${esc(l)}</span>`).join('') : '';
    const kickHtml = kicker ? `<p class="md-kick"><i></i><span class="label">${esc(kicker)}</span><i></i></p>` : '';

    // Everything the scene keeps clear of: the logo, the kicker and the copy block.
    const used = (fit ? fit.size * 1.04 * fit.lines.length : 0) + rest;
    const copyTop = box.top + Math.max(0, d.beside ? avail - used : (avail - used) / 2);
    const logoBox = d.beside ? { x: MX - 20, y: 40, w: 440, h: 170 } : { x: 300, y: 40, w: 480, h: 170 };
    const textBox = { x: box.x - 10, y: copyTop - 20, w: box.w + 20, h: Math.min(box.bottom, copyTop + used + 30) - copyTop + 20 };
    const footBox = { x: 0, y: H - 120, w: W, h: 120 };
    const detailBox = d.kind === 'medal'
      ? { x: d.cx - d.R - 30, y: Math.min(d.ribbon.y0, d.cy - d.R) - 20, w: 2 * d.R + 60, h: d.cy + d.R + 50 - Math.min(d.ribbon.y0, d.cy - d.R) }
      : { x: d.cx - d.R - 40, y: d.cy - d.R - 30, w: 2 * d.R + 80, h: d.R * 2.6 + 30 };
    const keepRays = [logoBox, textBox, footBox, ...(kicker ? [{ x: d.beside ? MX : 300, y: 160, w: d.beside ? 420 : 480, h: 50 }] : [])];
    const own = t.third.toUpperCase() !== t.second.toUpperCase();
    const colours = [own ? 'third' : 'soft', 'primary', 'second', 'soft', own ? 'third' : 'second', 'primary'];
    const sparks = d.beside
      ? [[d.cx - d.R - 26, d.cy - d.R - 40, 22, `md-spark-${ink.spark}`], [d.cx + d.R + 34, d.cy + d.R * 0.2, 12, 'md-spark-white'], [d.cx + d.R * 0.7, d.cy + d.R + 60, 9, 'md-spark-soft']]
      : [[d.cx - d.R - 80, d.cy - d.R * 0.5, 24, `md-spark-${ink.spark}`], [d.cx + d.R + 74, d.cy - d.R * 0.8, 12, 'md-spark-white'], [d.cx + d.R + 98, d.cy + d.R * 0.4, 9, 'md-spark-soft'], [d.cx - d.R - 52, d.cy + d.R * 0.62, 9, 'md-spark-soft']];
    const glowR = d.R + 300;
    const vars = `--md-soft: ${ink.soft}; --md-stripe: ${ink.stripe === 'third' ? 'var(--t-third)' : '#FFFFFF'}; --md-face: ${ink.face}`;
    const scene = `<svg class="scene" style="${vars}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs>
<radialGradient id="md-glow" cx="${d.cx}" cy="${d.cy}" r="${glowR}" gradientUnits="userSpaceOnUse"><stop offset="0" style="stop-color: var(--t-${ink.glow.core})"/><stop offset="0.42" style="stop-color: var(--t-${ink.glow.mid})"/><stop offset="1" style="stop-color: var(--t-deep)"/></radialGradient>
<linearGradient id="md-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color: #FFFFFF"/><stop offset="0.5" style="stop-color: var(--t-tint20)"/><stop offset="1" style="stop-color: var(--t-primary)"/></linearGradient>
<radialGradient id="md-face" cx="0.38" cy="0.3" r="0.8"><stop offset="0" style="stop-color: #FFFFFF"/><stop offset="0.55" style="stop-color: var(--t-tint10)"/><stop offset="1" style="stop-color: var(--t-tint20)"/></radialGradient>
</defs>
<rect class="md-ground" x="0" y="0" width="${W}" height="${H}"/>
<circle fill="url(#md-glow)" cx="${d.cx}" cy="${d.cy}" r="${glowR}"/>
${rays(d, keepRays)}
<circle class="md-dots" cx="${d.cx}" cy="${d.cy}" r="${d.R + 36}"/>
${confetti(11 + ctx.variant * 37, [...keepRays, detailBox, { x: d.cx - d.R - 50, y: d.cy - d.R - 50, w: 2 * d.R + 100, h: 2 * d.R + 100 }], colours)}
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(r2(x), r2(y), r)}"/>`).join('')}
${detailArt(d, a.year, body)}
</svg>`;

    return `${scene}
<div class="md-body${d.beside ? ' md-start' : ''}" style="${vars}">
<div class="md-logo"><img class="logo" src="${esc(ctx.logo)}" alt="Unit logo"></div>
${kickHtml}
<div class="md-copy" style="left: ${box.x}px; width: ${box.w}px; top: ${box.top}px; height: ${avail}px">
  ${fit ? `<h1 class="hero md-hero" style="font-size: ${fit.size}px">${hero}</h1>` : ''}
  ${a.recipient ? `<p class="md-div"><i></i><span class="label">Awarded to</span><i></i></p><p class="md-recipient" style="font-size: ${nameSize}px">${esc(a.recipient)}</p>` : ''}
  ${a.label ? `<p class="label md-title">${esc(a.label)}</p>` : ''}
  ${alsoLines ? `<p class="md-also"><b>Also honoured</b> ${esc(alsoText)}</p>` : ''}
</div>
${foot.length ? `<p class="label md-foot">${foot.map(esc).join('<i></i>')}</p>` : ''}
</div>`;
  },
};
