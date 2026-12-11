// Split (spec 6.2, row 9): a strong diagonal split between the theme's two colours. The
// primary takes the top of the flyer and the deep the foot, cut by one straight diagonal
// edge-to-edge band in the theme's second colour (the one accent), with a slim echo stripe in
// the primary just below it. The primary carries the logo, a kicker the brief sets and a big
// two-tone title that rides down to the edge; a field of halftone dots in the deep grows
// towards the edge, so the two colours meet like print tone. The deep carries the
// standfirst, the date and the facts (the time and the venue, the call to action and the
// link, set as lines with dot separators) beside the QR, lit from its lower corner.
//
// Print safe: the halftone is opaque dots clipped to the top field; the glow is an opaque
// radial gradient that ends exactly on the foot colour; nothing is transparent.
//
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: the split at the same share of a taller page with a steeper edge, so the top
// field holds a larger title and the foot a larger date, standfirst and facts. A partner
// band (150 px) lifts the foot 64 px clear of it; when the foot's copy needs more room than
// the split leaves it (a band, long copy), the split rises, never so far that the title has
// less than 180 px (story 240) above the edge (`splitLayout`).
//
// Variation axes (4 variants): the edge rising to the right (even) or falling (odd); the
// split at 40 per cent of the height (0, 1), which gives the facts room, or at 55 per cent
// (2, 3), which gives the title room.
import { contrast, darkGlow, fitLines, inkOn, parseDate, r2, sparkle, themeHex } from './parts.js';
import { esc } from '../../../parts.js';
import { INK, linkSegments, toneHtml, toneSize, twoTone } from './type.js';

const W = 1080;
const MX = 72;

const POST = { logoTop: 72, tTop: 204, D: 220, kick: 19, title: [120, 150], desc: 27, date: [118, 72], wd: 17, line: 25, qr: 128, bottom: 64, edge: 30, echo: 10, echoAt: 46, P: 24, glow: 900, footGap: 64 };
const STORY = { logoTop: 120, tTop: 330, D: 280, kick: 22, title: [150, 180], desc: 32, date: [150, 110], wd: 20, line: 30, qr: 168, bottom: 120, edge: 36, echo: 12, echoAt: 56, P: 28, glow: 1200, footGap: 80 };

/**
 * The two fields and the type on them, all held to AA. The top field is the primary where
 * white type holds on it, with the deep below; where it does not (teal), the split moves one
 * step darker: the deep on top and the dark footer colour below. Returns hexes.
 * @param {{primary: string, deep: string, footerDark: string, tint20: string, onDark: string, glowDark: string[]}} t
 */
export function splitSpec(t) {
  const primaryHolds = contrast(t.primary, '#FFFFFF') >= 4.5;
  const top = primaryHolds ? t.primary : t.deep;
  const foot = primaryHolds ? t.deep : t.footerDark;
  const g = darkGlow(t);
  return {
    top,
    foot,
    topVar: primaryHolds ? 'primary' : 'deep',
    footVar: primaryHolds ? 'deep' : 'footer-dark',
    tone: inkOn([top, foot], [t.tint20, t.onDark, '#FFFFFF']),
    label: inkOn([foot, g.hex, themeHex(t, g.mid)], [t.onDark, t.tint20, '#FFFFFF']),
  };
}

/**
 * Where the edge, the title and the foot sit, from the flyer's height, the partner band's (0
 * with none) and the variant. Every y is px from the top of the flyer.
 * @param {number} height 1350 (post) or 1920 (story)
 * @param {number} band the partner band's height, or 0
 * @param {number} variant 0 to 3
 * @param {number} [need] the height the foot's copy needs; the split rises to leave it
 */
export function splitLayout(height, band, variant, need = 0) {
  const story = height > 1350;
  const s = story ? STORY : POST;
  const rising = variant % 2 === 0;
  const high = variant >= 2;
  // A story's high split is at half its height: the taller page leaves the title its room.
  const frac = high ? (story ? 0.5 : 0.55) : 0.4;
  // The edge: through the split height at the centre, D px of fall across the flyer. Over the
  // text column the edge runs from 0.4333 D below that height to as far above it.
  const footBottom = height - (band ? band + 64 : s.bottom);
  const reach = s.D * (0.5 - MX / W);
  const most = footBottom - need - reach - s.footGap;
  const least = s.tTop + (story ? 240 : 180) + 56 + reach;
  const m = Math.round(Math.max(least, Math.min(height * frac, most)));
  const yL = rising ? m + s.D / 2 : m - s.D / 2;
  const yR = rising ? m - s.D / 2 : m + s.D / 2;
  const yAt = (x) => yL + ((yR - yL) * x) / W;
  const hiY = Math.min(yAt(MX), yAt(W - MX));
  const loY = Math.max(yAt(MX), yAt(W - MX));
  const k = s.D / 220;
  const sparks = rising
    ? [[W - 96, loY + (150 - 220) * k, 30, 'sp-spark-3'], [W - 160, loY + (210 - 220) * k, 9, 'sp-spark-w'], [MX + 10, hiY + 90 * k, 11, 'sp-spark-w']]
    : [[96, loY + (150 - 220) * k, 30, 'sp-spark-3'], [160, loY + (210 - 220) * k, 9, 'sp-spark-w'], [W - MX - 10, hiY + 90 * k, 11, 'sp-spark-w']];
  return {
    story, s, rising, high, m, yL, yR, yAt, hiY, loY, sparks,
    titleBottom: Math.round(hiY - 56),
    footTop: Math.round(loY + s.footGap),
    footBottom,
  };
}

/** What the foot's copy needs at a good size: the facts row, the standfirst, the date. */
function footNeed(c, s, story, high) {
  const lineMax = Math.ceil(s.line * 1.35 * 2 + INK * s.line);
  const n = story ? [c.time, c.venue, c.cta, c.link].filter(Boolean).length : (c.time || c.venue ? 1 : 0) + (c.cta || c.link ? 1 : 0);
  const factsH = n ? n * (story ? Math.ceil(s.line * 1.35) : lineMax) + 12 * (n - 1) : 0;
  const rowH = Math.max(c.qr ? s.qr + 24 : 0, factsH);
  const descLines = c.description ? Math.min(story ? 4 : 3, Math.ceil((c.description.length * s.desc * 0.5) / 860)) : 0;
  const descH = descLines ? Math.ceil(descLines * s.desc * 1.4 + INK * s.desc) : 0;
  const dateH = c.date ? Math.ceil(s.wd * 1.3) + 10 + Math.ceil(s.date[high ? 1 : 0] * 0.8 * 0.95) : 0;
  const parts = [rowH, descH, dateH].filter(Boolean).length;
  return rowH + descH + dateH + (story ? 32 : 24) * Math.max(0, parts - 1);
}

function render(cctx) {
  const { copy: c, theme, edit, fit, headline, height: H } = cctx;
  const story = H > 1350;
  const L = splitLayout(H, cctx.band, cctx.variant, footNeed(c, story ? STORY : POST, story, cctx.variant >= 2));
  const { s, yL, yR, yAt } = L;
  const spec = splitSpec(theme);
  const glow = darkGlow(theme);
  const d = parseDate(c.date);
  const lg = cctx.logo({ height: 72, align: 'start' });

  // Halftone: dots in the foot colour that grow towards the edge, clipped to the top field.
  const ny = W / Math.hypot(W, yR - yL); // turns a vertical gap into a distance across the edge
  const P = s.P;
  const near = 22 * (P / 24);
  const far = 250 * (P / 24);
  let dots = '';
  for (let y = P / 2; y < Math.max(yL, yR); y += P) {
    for (let x = (Math.round(y / P) % 2) * (P / 2); x <= W + P; x += P) {
      const dist = (yAt(x) - y) * ny; // distance above the edge, along its normal
      if (dist < near || dist > far) continue;
      const r = r2(9.5 * (P / 24) * (1 - (dist - near) / (far - near)) ** 1.4);
      if (r >= 0.8) dots += `<circle class="sp-dot" cx="${x}" cy="${y}" r="${r}"/>`;
    }
  }

  // The glow lights the foot from its lower corner on the side where the edge is low.
  const glowX = L.rising ? 0.12 : 0.88;
  const top = `0,0 ${W},0 ${W},${r2(yR)} 0,${r2(yL)}`;
  const scene = `<div class="deco sp-scene" aria-hidden="true"><svg style="--sp-top: var(--t-${spec.topVar}); --sp-foot: var(--t-${spec.footVar}); --sp-edge: ${s.edge}px; --sp-echo: ${s.echo}px" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<radialGradient id="sp-glow" gradientUnits="userSpaceOnUse" cx="${r2(W * glowX)}" cy="${H}" r="${s.glow}"><stop offset="0" style="stop-color: var(--t-${glow.core})"/><stop offset="0.45" style="stop-color: var(--t-${glow.mid})"/><stop offset="1" style="stop-color: var(--t-${spec.footVar})"/></radialGradient>
<clipPath id="sp-topclip"><polygon points="${top}"/></clipPath>
</defs>
<rect fill="url(#sp-glow)" x="0" y="0" width="${W}" height="${H}"/>
<polygon class="sp-topfield" points="${top}"/>
<g clip-path="url(#sp-topclip)">${dots}</g>
<line class="sp-echo" x1="-10" y1="${r2(yL + s.echoAt)}" x2="${W + 10}" y2="${r2(yR + s.echoAt)}"/>
<line class="sp-edge" x1="-10" y1="${r2(yL)}" x2="${W + 10}" y2="${r2(yR)}"/>
${L.sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(x, r2(y), r * (story ? 1.2 : 1))}"/>`).join('')}
</svg></div>`;

  // The header: the logo, and a kicker the brief sets opposite it.
  const kicker = c.kicker
    ? `<p class="label sp-kicker" style="max-width: ${Math.max(200, Math.floor(W - 2 * MX - lg.box.width - lg.clear - 24))}px"${edit('kicker')}>${esc(c.kicker)}</p>`
    : '';
  const header = `<header class="top start sp-top" style="padding-top: ${s.logoTop}px; --sp-tone: ${spec.tone}; --sp-kick: ${s.kick}px">${lg.html}${kicker}</header>`;

  // The title fills the top field above the edge's highest point, sitting on the foot of its
  // room so it rides down to the edge.
  const headH = L.titleBottom - s.tTop;
  const room = Math.max(100, headH);
  const tone = twoTone(c, { first: 'sp-l1', second: 'sp-tone' });
  const size = toneSize(tone.lines, { width: W - 2 * MX, height: room, max: s.title[L.high ? 1 : 0], most: 3 });
  const title = fit(room + INK * size, 'hero sp-title', toneHtml(tone, edit, headline), 'h1', undefined, c.accent ? undefined : 'title');
  const head = `<section class="sp-head" style="margin-top: ${s.tTop - s.logoTop - 72}px; height: ${headH}px; --sp-tone: ${spec.tone}; --sp-title: ${size}px">${title}</section>`;

  // The foot: the standfirst, the date as large as the room leaves, then the facts and the QR.
  const footH = L.footBottom - L.footTop;
  const lineMax = Math.ceil(s.line * 1.35 * 2 + INK * s.line);
  const where = [c.time && `<span${edit('time')}>${esc(c.time)}</span>`, c.venue && `<span${edit('venue')}>${esc(c.venue)}</span>`].filter(Boolean);
  const act = [c.cta && `<b${edit('cta')}>${esc(c.cta)}</b>`, c.link && `<span${edit('link')}>${linkSegments(c.link, 'sp-seg')}</span>`].filter(Boolean);
  // Post: two lines with dot separators, as the comp; story: a line each, as it has the room.
  const sep = '<i class="sp-sep"></i>';
  const facts = story
    ? [...where, ...act].map((html) => fit(lineMax, 'sp-line', html, 'p'))
    : [where.length && fit(lineMax, 'sp-line', where.join(sep), 'p'), act.length && fit(lineMax, 'sp-line', act.join(sep), 'p')].filter(Boolean);
  const qrH = c.qr ? s.qr + 24 : 0;
  const factLine = story ? Math.ceil(s.line * 1.35) : lineMax;
  const rowH = Math.max(qrH, facts.length ? facts.length * factLine + 12 * (facts.length - 1) : 0);
  const gap = story ? 32 : 24;
  const dateText = d.day ? [d.day, d.month, d.year].filter(Boolean).join(' ') : c.date ?? '';
  const wdH = d.weekday ? Math.ceil(s.wd * 1.3) + 10 : 0;
  const parts = (c.description ? 1 : 0) + (dateText ? 1 : 0) + (rowH ? 1 : 0);
  const avail = footH - rowH - gap * Math.max(0, parts - 1);
  const descLines = c.description ? Math.min(story ? 4 : 3, Math.ceil((c.description.length * s.desc * 0.5) / 860)) : 0;
  const descMax = descLines ? Math.min(Math.ceil(descLines * s.desc * 1.4 + INK * s.desc), Math.floor(avail * (dateText ? 0.5 : 1))) : 0;
  const dateRoom = avail - descMax - wdH;
  const dateSize = dateText
    ? Math.max(28, Math.min(s.date[L.high ? 1 : 0], fitLines(dateText, { width: W - 2 * MX, height: 1000, max: s.date[L.high ? 1 : 0], most: 1, em: 0.6 }).size, Math.floor((dateRoom - INK * 40) / 0.95)))
    : 0;
  const desc = c.description ? fit(descMax, 'sp-desc', esc(c.description), 'p', undefined, 'description') : '';
  const dateLine = dateText
    ? `<div class="sp-when">${d.weekday ? `<p class="label sp-wd"${edit('date')}>${esc(d.weekday)}</p>` : ''}${fit(Math.ceil(dateSize * 0.95 + INK * dateSize), 'sp-date', esc(dateText), 'p', undefined, 'date').replace('<p class="sp-date"', `<p class="sp-date" style="font-size: ${dateSize}px"`)}</div>`
    : '';
  const qr = c.qr ? `<div class="sp-qr"${edit('qr')}><img src="${esc(c.qr.src)}" alt=""></div>` : '';
  const row = facts.length || qr ? `<div class="sp-row${facts.length ? '' : ' sp-qronly'}">${facts.length ? `<div class="sp-facts">${facts.join('')}</div>` : ''}${qr}</div>` : '';
  const foot = `<section class="sp-foot" style="margin-top: ${L.footTop - L.titleBottom}px; height: ${footH}px; margin-bottom: ${H - 56 - L.footBottom}px; --sp-label: ${spec.label}; --sp-desc: ${s.desc}px; --sp-wd: ${s.wd}px; --sp-line: ${s.line}px; --sp-qr: ${s.qr}px">
  ${desc}
  ${dateLine}
  ${row}
</section>`;

  return `${scene}
${header}
${head}
${foot}
${cctx.partners(lg.box)}`;
}

export const concept = {
  id: 'split',
  name: 'Split',
  idea: "A strong diagonal split between the theme's two colours.",
  templates: ['event'],
  grounds: ['dark'],
  needs: {},
  variants: 4,
  css: `
.flyer > .deco.sp-scene { width: var(--w); height: var(--h); }
.sp-topfield { fill: var(--sp-top); }
.sp-edge { fill: none; stroke: var(--t-second); stroke-width: var(--sp-edge); }
.sp-echo { fill: none; stroke: var(--sp-top); stroke-width: var(--sp-echo); }
.sp-dot { fill: var(--sp-foot); }
.sp-spark-2 { fill: var(--t-second); }
.sp-spark-3 { fill: var(--t-third); }
.sp-spark-w { fill: #FFFFFF; }

.sp-head { flex: none; width: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: flex-start; text-align: left; color: #FFFFFF; }
.flyer.concept > .top.sp-top { align-items: center; }
.sp-kicker { margin-left: auto; padding-left: 32px; text-align: right; font-size: var(--sp-kick); color: var(--sp-tone); text-wrap: balance; }
.sp-title { font-size: var(--sp-title); max-width: 100%; }
.sp-title .sp-tone { color: var(--sp-tone); }

.sp-foot { flex: none; width: 100%; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; text-align: left; color: #FFFFFF; }
.sp-desc { max-width: 840px; font-size: var(--sp-desc); line-height: 1.4; text-wrap: pretty; }
.sp-when { display: flex; flex-direction: column; gap: 10px; max-width: 100%; }
.sp-wd { padding-left: 0; font-size: var(--sp-wd); color: var(--sp-label); }
.sp-date { max-width: 100%; font-weight: 800; letter-spacing: -.035em; line-height: .95; white-space: nowrap; }
.sp-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 40px; width: 100%; }
.sp-qronly { justify-content: flex-end; }
.sp-facts { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.sp-line { max-width: 100%; font-size: var(--sp-line); font-weight: 600; line-height: 1.35; }
.sp-line b { font-weight: 800; }
.sp-seg { white-space: nowrap; }
.sp-sep { display: inline-block; width: .28em; height: .28em; margin: 0 .56em .2em; border-radius: 50%; background: var(--t-second); vertical-align: middle; }
.sp-qr { flex: none; background: #FFFFFF; padding: 12px; border-radius: 16px; }
.sp-qr img { width: var(--sp-qr); height: var(--sp-qr); image-rendering: pixelated; }
`,
  render,
};
