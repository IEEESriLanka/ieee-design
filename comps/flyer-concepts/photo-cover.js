// Photo cover (spec 6.2, row 8): one full-bleed photo with a crisp opaque title band. The
// event photo fills the flyer edge to edge; an opaque band in the theme's deep holds every
// word, so no text ever sits on the photo. Where the band meets the photo runs a thick rule
// in the theme's second colour (the one accent). The band is lit from one corner and
// carries a two-tone title, the standfirst, and the facts as a set of credits beside the QR. When the band is at the foot, the logo hangs from the top
// edge on a deep tab; at the top, the logo heads the band.
//
// Print safe: the band glow is an opaque radial gradient that ends exactly on --t-deep; the
// photo is an <img> cropped by object-fit and, for the close crop, scaled by a transform.
//
// Variation axes (4 variants): the band at the foot (even) or the top (odd); the photo
// cropped wide (0, 1) or close on its focus point (2, 3).
import { contrast, darkGlow, esc, fitLines, inkOn, sparkle } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const MX = 72;

/**
 * The colours this concept sets on the deep band, held to AA: the title's second tone and
 * the labels (the on-dark tint, else the light tint, else white), and the sparkle (the
 * third colour where it shows at 2.5:1 on the deep, else the second).
 * @param {{deep: string, onDark: string, tint20: string, third: string, glowDark: string[]}} t
 */
export function bandInks(t) {
  return {
    tone: inkOn([t.deep, darkGlow(t).hex], [t.onDark, t.tint20, '#FFFFFF']),
    spark: contrast(t.third, t.deep) >= 2.5 ? 'third' : 'second',
  };
}

export const concept = {
  id: 'photo-cover',
  name: 'Photo cover',
  idea: 'One full-bleed photo with a crisp opaque title band; no text ever sits on the photo.',
  templates: ['event'],
  ground: 'dark',
  needs: ['a photo'],
  variants: 4,
  css: `
.flyer { --logo-h: 64px; }
.pc-stack { position: absolute; left: 0; top: 0; width: ${W}px; height: 100%; display: flex; flex-direction: column; }
.pc-photo { position: relative; flex: 1 1 auto; min-height: 520px; overflow: hidden; background: var(--t-surface-dark); }
.pc-photo img { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }
.pc-rule { flex: none; height: 16px; background: var(--t-second); }
.pc-band { position: relative; flex: none; display: flex; flex-direction: column; align-items: flex-start; text-align: left; padding: 0 ${MX}px; color: #FFFFFF; }
.pc-band svg { position: absolute; }
.pc-spark { fill: var(--pc-spark); }
.pc-spark-w { fill: #FFFFFF; }

.pc-tab { position: absolute; left: 56px; top: 0; padding: 52px 34px 40px; background: var(--t-deep); border-radius: 0 0 20px 20px; }
.pc-band .logo { margin-bottom: 58px; }

.pc-title span { display: block; white-space: nowrap; }
.pc-title .pc-tone { color: var(--pc-tone); }
.pc-desc { margin-top: 22px; max-width: 860px; font-size: 27px; line-height: 1.4; text-wrap: pretty; }
.pc-foot { display: flex; align-items: flex-end; justify-content: space-between; gap: 40px; width: 100%; margin-top: 38px; }
.pc-credits { display: grid; grid-template-columns: auto 1fr; column-gap: 26px; row-gap: 12px; align-items: baseline; min-width: 0; }
.pc-credits .label { padding-left: 0; font-size: 15px; color: var(--pc-tone); }
.pc-credits b { font-size: 25px; font-weight: 700; line-height: 1.3; }
.pc-qr { flex: none; background: #FFFFFF; padding: 12px; border-radius: 16px; }
.pc-qr img { width: 128px; height: 128px; image-rendering: pixelated; }
`,
  render(ctx) {
    const c = ctx.copy;
    const foot = ctx.variant % 2 === 0;
    const close = ctx.variant >= 2;
    const ink = bandInks(ctx.theme);
    const glow = darkGlow(ctx.theme);
    const has = (v) => String(v ?? '').trim() !== '';

    // The photo: wide, or close on its focus point (the copy's `photoFocus`, else a little
    // right of centre and above it, where these sample scenes carry their subject).
    const focus = has(c.photoFocus) ? String(c.photoFocus) : '62% 46%';
    const img = has(c.photo)
      ? `<img src="${esc(c.photo)}" alt="" style="object-position: ${esc(focus)};${close ? ` transform: scale(1.5); transform-origin: ${esc(focus)};` : ''}">`
      : '';

    // The title, two tone, fit to the band's width in at most three lines.
    const fit = fitLines(c.title, { width: W - 2 * MX, height: 220, max: 116, most: 3 });
    const half = Math.ceil(fit.lines.length / 2);
    const title = fit.lines.map((l, i) => `<span class="${i >= half ? 'pc-tone' : ''}">${esc(l)}</span>`).join('');
    const desc = String(c.description ?? '').trim();

    // The credits: date, time, venue and how to register, each only if the copy has it.
    const row = (label, value) => (has(value) ? `<span class="label">${label}</span><b>${esc(value)}</b>` : '');
    const credits = [row('Date', c.date), row('Time', c.time), row('Venue', c.venue), row('Join', c.cta)].join('');
    const qr = c.qr ? `<div class="pc-qr"><img src="${esc(c.qr)}" alt="QR code"></div>` : '';
    const footHtml = credits || qr ? `<div class="pc-foot">${credits ? `<div class="pc-credits">${credits}</div>` : '<i></i>'}${qr}</div>` : '';

    // The band, lit from its top corner away from the logo, with a sparkle where the glow is
    // brightest, clear of the QR. No fine rule inside the edge: on the glow it fades in and
    // out and reads as a broken line.
    const pad = foot ? { top: 64, bottom: 64 } : { top: 72, bottom: 60 };
    const glowAt = '88% 0%';
    const sparks = `<svg viewBox="0 0 120 120" width="120" height="120" style="right: 34px; top: ${foot ? 40 : 56}px" aria-hidden="true"><path class="pc-spark" d="${sparkle(60, 60, 30)}"/><path class="pc-spark-w" d="${sparkle(18, 104, 8)}"/></svg>`;
    const band = `<div class="pc-band" style="--pc-tone: ${ink.tone}; --pc-spark: var(--t-${ink.spark}); padding-top: ${pad.top}px; padding-bottom: ${pad.bottom}px; background: radial-gradient(900px 640px at ${glowAt}, var(--t-${glow.core}) 0%, var(--t-${glow.mid}) 40%, var(--t-deep) 100%)">
  ${sparks}
  ${foot ? '' : `<img class="logo" src="${esc(ctx.logo)}" alt="Unit logo">`}
  <h1 class="hero pc-title" style="font-size: ${fit.size}px">${title}</h1>
  ${desc ? `<p class="pc-desc">${esc(desc)}</p>` : ''}
  ${footHtml}
</div>`;
    const photo = `<div class="pc-photo">${img}</div>`;
    const rule = '<i class="pc-rule"></i>';

    return `<div class="pc-stack">${foot ? photo + rule + band : band + rule + photo}</div>
${foot ? `<div class="pc-tab"><img class="logo" src="${esc(ctx.logo)}" alt="Unit logo"></div>` : ''}`;
  },
};
