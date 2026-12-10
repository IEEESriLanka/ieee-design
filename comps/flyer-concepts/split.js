// Split (spec 6.2, row 9): a strong diagonal split between the theme's two colours. The
// primary takes the top of the flyer and the deep the foot, cut by one straight diagonal
// edge-to-edge band in the theme's second colour (the one accent), with a slim echo stripe in
// the primary just below it. The primary carries the logo and a big two-tone title; a field
// of halftone dots in the deep grows towards the edge, so the two colours meet like print
// tone. The deep carries the standfirst, the date and the facts, lit from its lower corner.
//
// Print safe: the halftone is opaque dots clipped to the top field; the glow is an opaque
// radial gradient that ends exactly on the foot colour; nothing is transparent.
//
// Variation axes (4 variants): the edge rising to the right (even) or falling (odd); the
// split at 40 per cent of the height (0, 1), which gives the facts room, or at 55 per cent
// (2, 3), which gives the title room.
import { contrast, darkGlow, esc, fitLines, inkOn, parseDate, r2, sparkle } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
const MX = 72;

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
  return {
    top,
    foot,
    topVar: primaryHolds ? 'primary' : 'deep',
    footVar: primaryHolds ? 'deep' : 'footer-dark',
    tone: inkOn([top], [t.tint20, t.onDark, '#FFFFFF']),
    label: inkOn([foot, darkGlow(t).hex], [t.onDark, t.tint20, '#FFFFFF']),
  };
}

export const concept = {
  id: 'split',
  name: 'Split',
  idea: "A strong diagonal split between the theme's two colours.",
  templates: ['event'],
  ground: 'dark',
  needs: [],
  variants: 4,
  css: `
.flyer { --logo-h: 72px; }
.sp-edge { fill: none; stroke: var(--t-second); stroke-width: 30; }
.sp-echo { fill: none; stroke: var(--sp-top); stroke-width: 10; }
.sp-dot { fill: var(--sp-foot); }
.sp-spark-2 { fill: var(--t-second); }
.sp-spark-3 { fill: var(--t-third); }
.sp-spark-w { fill: #FFFFFF; }

.sp-logo { position: absolute; left: ${MX}px; top: ${MX}px; }
.sp-title { position: absolute; left: ${MX}px; width: ${W - 2 * MX}px; text-align: left; color: #FFFFFF; }
.sp-title span { display: block; white-space: nowrap; }
.sp-title .sp-tone { color: var(--sp-tone); }

.sp-foot { position: absolute; left: ${MX}px; right: ${MX}px; bottom: 64px; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; text-align: left; color: #FFFFFF; }
.sp-desc { max-width: 840px; font-size: 27px; line-height: 1.4; text-wrap: pretty; }
.sp-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 40px; width: 100%; }
.sp-facts { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.sp-facts .label { padding-left: 0; font-size: 16px; color: var(--sp-label); }
.sp-when { display: flex; flex-direction: column; gap: 10px; }
.sp-when .label { padding-left: 0; font-size: 17px; color: var(--sp-label); }
.sp-date { font-weight: 800; letter-spacing: -.035em; line-height: .95; white-space: nowrap; }
.sp-line { font-size: 25px; font-weight: 600; line-height: 1.35; }
.sp-line b { font-weight: 800; }
.sp-dotsep { display: inline-block; width: 7px; height: 7px; margin: 0 14px 5px; border-radius: 50%; background: var(--t-second); vertical-align: middle; }
.sp-qr { flex: none; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.sp-qr span { display: block; background: #FFFFFF; padding: 12px; border-radius: 16px; }
.sp-qr img { width: 128px; height: 128px; image-rendering: pixelated; }
`,
  render(ctx) {
    const c = ctx.copy;
    const rising = ctx.variant % 2 === 0;
    const frac = ctx.variant < 2 ? 0.4 : 0.55;
    const spec = splitSpec(ctx.theme);
    const glow = darkGlow(ctx.theme);
    const d = parseDate(c.date);
    const has = (v) => String(v ?? '').trim() !== '';

    // The edge: through the split height at the centre, 220 px of fall across the flyer.
    const m = Math.round(H * frac);
    const D = 220;
    const yL = rising ? m + D / 2 : m - D / 2;
    const yR = rising ? m - D / 2 : m + D / 2;
    const yAt = (x) => yL + ((yR - yL) * x) / W;
    const hiY = Math.min(yAt(MX), yAt(W - MX)); // the edge's highest point over the text column
    const loY = Math.max(yAt(MX), yAt(W - MX)); // and its lowest

    // Halftone: dots in the foot colour that grow towards the edge, clipped to the top field.
    const ny = W / Math.hypot(W, yR - yL); // turns a vertical gap into a distance across the edge
    let dots = '';
    const P = 24;
    for (let y = P / 2; y < Math.max(yL, yR); y += P) {
      for (let x = (Math.round(y / P) % 2) * (P / 2); x <= W + P; x += P) {
        const dist = (yAt(x) - y) * ny; // distance above the edge, along its normal
        if (dist < 22 || dist > 250) continue;
        const r = r2(9.5 * (1 - (dist - 22) / 228) ** 1.4);
        if (r >= 0.8) dots += `<circle class="sp-dot" cx="${x}" cy="${y}" r="${r}"/>`;
      }
    }

    // The glow lights the foot from its lower corner on the side where the edge is low.
    const glowX = rising ? 0.12 : 0.88;
    const sparks = rising
      ? [[W - 96, loY + 150 - D, 30, 'sp-spark-3'], [W - 160, loY + 210 - D, 9, 'sp-spark-w'], [MX + 10, hiY - 130 + D, 11, 'sp-spark-w']]
      : [[96, loY + 150 - D, 30, 'sp-spark-3'], [160, loY + 210 - D, 9, 'sp-spark-w'], [W - MX - 10, hiY - 130 + D, 11, 'sp-spark-w']];
    const scene = `<svg class="scene" style="--sp-top: var(--t-${spec.topVar}); --sp-foot: var(--t-${spec.footVar})" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs>
<radialGradient id="sp-glow" gradientUnits="userSpaceOnUse" cx="${r2(W * glowX)}" cy="${H}" r="900"><stop offset="0" style="stop-color: var(--t-${glow.core})"/><stop offset="0.45" style="stop-color: var(--t-${glow.mid})"/><stop offset="1" style="stop-color: var(--sp-foot)"/></radialGradient>
<clipPath id="sp-topclip"><polygon points="0,0 ${W},0 ${W},${yR} 0,${yL}"/></clipPath>
</defs>
<rect fill="url(#sp-glow)" x="0" y="0" width="${W}" height="${H}"/>
<polygon style="fill: var(--sp-top)" points="0,0 ${W},0 ${W},${yR} 0,${yL}"/>
<g clip-path="url(#sp-topclip)">${dots}</g>
<line class="sp-echo" x1="-10" y1="${r2(yL + 46)}" x2="${W + 10}" y2="${r2(yR + 46)}"/>
<line class="sp-edge" x1="-10" y1="${r2(yL)}" x2="${W + 10}" y2="${r2(yR)}"/>
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(x, y, r)}"/>`).join('')}
</svg>`;

    // The title fills the top field above the edge's highest point.
    const tTop = 204;
    const room = Math.max(120, hiY - 56 - tTop);
    const fit = fitLines(c.title, { width: W - 2 * MX, height: room, max: frac < 0.5 ? 120 : 150, most: 3 });
    const half = Math.ceil(fit.lines.length / 2);
    const title = fit.lines.map((l, i) => `<span class="${i >= half ? 'sp-tone' : ''}">${esc(l)}</span>`).join('');
    const titleH = fit.lines.length * fit.size * 0.96;
    // Sit the title on the foot of its room, so it rides down to the edge.
    const titleY = Math.max(tTop, Math.round(hiY - 56 - titleH));

    // The foot: the standfirst, then the date and the facts with the QR.
    const raw = String(c.date ?? '').trim();
    // The date runs the full width of the foot, as large as the split leaves room for.
    const dateText = d.day ? [d.day, d.month, d.year].filter(Boolean).join(' ') : raw;
    const dateSize = dateText ? fitLines(dateText, { width: W - 2 * MX, height: 200, max: frac < 0.5 ? 118 : 72, most: 1, em: 0.6 }).size : 0;
    const dateLine = dateText
      ? `<div class="sp-when">${d.weekday || !d.day ? `<span class="label">${esc(d.weekday || 'Date')}</span>` : ''}<p class="sp-date" style="font-size: ${dateSize}px">${esc(dateText)}</p></div>`
      : '';
    const sep = '<i class="sp-dotsep"></i>';
    const where = [c.time, c.venue].filter(has).map(esc).join(sep);
    const facts = [
      where ? `<p class="sp-line">${where}</p>` : '',
      has(c.cta) || has(c.link) ? `<p class="sp-line">${[has(c.cta) ? `<b>${esc(c.cta)}</b>` : '', has(c.link) ? esc(c.link) : ''].filter(Boolean).join(sep)}</p>` : '',
    ].join('');
    const qr = c.qr ? `<div class="sp-qr"><span><img src="${esc(c.qr)}" alt="QR code"></span></div>` : '';
    const desc = String(c.description ?? '').trim();
    const footTop = Math.round(loY + 64);

    return `${scene}
<img class="logo sp-logo" src="${esc(ctx.logo)}" alt="Unit logo">
<h1 class="hero sp-title" style="--sp-tone: ${spec.tone}; top: ${titleY}px; font-size: ${fit.size}px">${title}</h1>
<div class="sp-foot" style="--sp-label: ${spec.label}; top: ${footTop}px">
  ${desc ? `<p class="sp-desc">${esc(desc)}</p>` : '<i></i>'}
  ${dateLine}
  <div class="sp-row"><div class="sp-facts">${facts}</div>${qr}</div>
</div>`;
  },
};
