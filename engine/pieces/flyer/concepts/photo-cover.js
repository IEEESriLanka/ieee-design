// Photo cover (spec 6.2, row 8): one full-bleed photo with a crisp opaque title band. The
// event's photo (its background image, `copy.photo` from runtime.js conceptCopy) fills the
// flyer edge to edge; an opaque band in the theme's deep holds every word, so no text ever
// sits on the photo. Where the band meets the photo runs a thick rule in the theme's second
// colour (the one accent), with a sparkle on it. The band is lit from one corner and carries
// a kicker the brief sets, a two-tone title, the standfirst, and the facts as a set of credits
// (each with the engine's line icon) beside the QR. When the band is at the foot, the logo
// hangs from the top edge on a deep tab; at the top, the logo heads the band. Without a photo
// (the treatment needs one, so the studio offers it once a background image is added) the
// photo's place holds the theme's own art: a deep panel lit by its glow, with fine rings.
//
// On a recap flyer the first photo is the cover and the band holds the title (two-tone, with the
// brief's own headline as the kicker when it sets one), the thanks as the standfirst, and the
// event's name and the date as the credits; there is no QR.
//
// Print safe: the band glow and the art are opaque radial gradients that end exactly on
// --t-deep; the photo is an <img> cropped by object-fit (the close crop is the same image set
// half as large again, never a transform or a mask).
//
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: a taller photo, a deeper band with a larger title, standfirst, credits and
// QR. The band takes the height its copy needs and the photo the rest, never less than 420 px
// (story 760); a partner band (150 px) lifts the band's copy 64 px clear of it, or, with the
// band at the top, covers the photo's foot (`coverBand`).
//
// Variation axes (4 variants): the band at the foot (even) or the top (odd); the photo
// cropped wide (0, 1) or close on its focus point (2, 3).
import { contrast, darkGlow, fitLines, inkOn, r2, sparkle, themeHex } from './parts.js';
import { esc, icon } from '../../../parts.js';
import { INK, linkSegments, toneHtml, toneSize, twoTone } from './type.js';

const W = 1080;
const MX = 72;

const POST = { pad: 64, padTop: 72, padBottom: 60, logo: 64, tab: [52, 34, 40], title: 116, titleMax: 300, desc: 27, kick: 19, val: 25, qr: 128, rule: 16, minPhoto: 420, gapT: 22, gapF: 38, logoGap: 58, bottom: 64, spark: 30 };
const STORY = { pad: 96, padTop: 110, padBottom: 84, logo: 72, tab: [96, 40, 48], title: 150, titleMax: 470, desc: 32, kick: 22, val: 30, qr: 168, rule: 20, minPhoto: 760, gapT: 28, gapF: 52, logoGap: 76, bottom: 120, spark: 38 };

/**
 * The colours this concept sets on the deep band, held to AA: the title's second tone, the
 * kicker and the icons (the on-dark tint, else the light tint, else white); and the sparkle
 * on the rule (the third colour where it shows on the deep and on the rule, else white).
 * @param {{deep: string, onDark: string, tint20: string, second: string, third: string, glowDark: string[]}} t
 */
export function bandInks(t) {
  const g = darkGlow(t);
  return {
    tone: inkOn([t.deep, g.hex, themeHex(t, g.mid)], [t.onDark, t.tint20, '#FFFFFF']),
    spark: contrast(t.third, t.deep) >= 2.5 && contrast(t.third, t.second) >= 1.5 ? 'third' : 'white',
  };
}

const ART = [[0, 'glow-dark-0'], [0.45, 'glow-dark-3'], [0.75, 'glow-dark-2'], [1, 'deep']];

/**
 * Where the band, the rule and the two sparkles sit, from the flyer's height, the partner
 * band's (0 with none), the variant and the height of the band's copy. Every y is px from the
 * top of the flyer. The sparkles are `[x, y, radius, class]`: a large one on the rule, a small
 * one in the band's margin on the photo side.
 * @param {number} height 1350 (post) or 1920 (story)
 * @param {number} band the partner band's height, or 0
 * @param {number} variant 0 to 3
 * @param {number} copyH the height of the band's copy box
 */
export function coverGeometry(height, band, variant, copyH) {
  const s = height > 1350 ? STORY : POST;
  const foot = variant % 2 === 0;
  const footBottom = height - (band ? band + 64 : s.bottom);
  const copyTop0 = s.padTop + s.logo + s.logoGap;
  const copyTop = foot ? footBottom - copyH : copyTop0;
  const bandTop = foot ? copyTop - s.pad : 0;
  const bandBottom = foot ? height : copyTop + copyH + s.padBottom;
  const ruleTop = foot ? bandTop - s.rule : bandBottom;
  const photo = foot ? { t: 0, b: ruleTop } : { t: ruleTop + s.rule, b: height - band };
  const ry = ruleTop + s.rule / 2;
  const small = foot ? ruleTop + s.rule + 30 : ruleTop - 30;
  const sparks = [[W - 120, ry, s.spark, 'pc-spark'], [W - 64, small, 8, 'pc-spark-w']];
  return { s, foot, copyTop, bandTop, bandBottom, ruleTop, photo, sparks };
}

/** The recap brief as this concept reads it: the first photo is the cover, the thanks the standfirst. */
function recapCopy(r) {
  const out = { title: r.title, date: r.date, eventTitle: r.eventTitle, photo: r.photos?.[0] };
  if (r.headline) out.kicker = r.headline;
  if (r.thanks) out.description = r.thanks;
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined && v !== ''));
}

function render(cctx) {
  const { theme, edit, fit, headline, height: H, band } = cctx;
  const recap = cctx.template === 'recap';
  const c = recap ? recapCopy(cctx.copy) : cctx.copy;
  const story = H > 1350;
  const s = story ? STORY : POST;
  const foot = cctx.variant % 2 === 0;
  const close = cctx.variant >= 2;
  const ink = bandInks(theme);
  const glow = darkGlow(theme);
  const lg = cctx.logo({ height: s.logo, align: 'start' });

  // What the band's copy needs besides the title: the kicker, the standfirst and the credits
  // (date, time, venue, call to action, link) beside the QR.
  const kickH = c.kicker ? Math.ceil(s.kick * 1.3) + 14 : 0;
  const descW = story ? 900 : 860;
  const descLines = c.description ? Math.min(story ? 4 : 3, Math.ceil((c.description.length * s.desc * 0.5) / descW)) : 0;
  const descMax = descLines ? Math.ceil(descLines * s.desc * 1.4 + INK * s.desc) : 0;
  const rowMax = (n) => Math.ceil(s.val * 1.3 * n + INK * s.val);
  // A credit takes one line, the venue up to two, by an estimate of its width; the layout
  // counts line boxes, the fit boxes allow the descenders' ink too.
  const creditW = W - 2 * MX - (c.qr ? s.qr + 24 + 40 : 0) - s.val * 1.08 - 18;
  const linesOf = (text, most) => Math.max(1, Math.min(most, Math.ceil((String(text).length * s.val * 0.56) / creditW)));
  const rows = [
    c.date && ['calendar', esc(c.date), 'date', 1, 1],
    c.eventTitle && ['ribbon', esc(c.eventTitle), 'eventTitle', 2, linesOf(c.eventTitle, 2)],
    c.time && ['clock', esc(c.time), 'time', 1, 1],
    c.venue && ['pin', esc(c.venue), 'venue', 2, linesOf(c.venue, 2)],
    c.cta && ['arrow', esc(c.cta), 'cta', 1, 1],
    c.link && ['link', linkSegments(c.link, 'pc-seg'), 'link', 1, 1],
  ].filter(Boolean);
  const creditsH = rows.reduce((h, r) => h + Math.ceil(s.val * 1.3 * r[4]), 0) + 12 * Math.max(0, rows.length - 1);
  const qrH = c.qr ? s.qr + 24 : 0;
  const footRow = Math.max(creditsH, qrH);
  const descH = descLines ? Math.ceil(descLines * s.desc * 1.4) : 0;
  const fixed = kickH + (descH ? s.gapT + descH : 0) + (footRow ? s.gapF + footRow : 0);

  // The band's copy box: from the foot up (band at the foot), or from under the logo down.
  const footBottom = H - (band ? band + 64 : s.bottom);
  const copyTop0 = s.padTop + s.logo + s.logoGap;
  const room = foot
    ? footBottom - s.pad - s.rule - s.minPhoto - fixed
    : H - band - s.minPhoto - s.rule - s.padBottom - copyTop0 - fixed;
  const titleMax = Math.max(100, Math.min(s.titleMax, room));
  const tone = twoTone(c, { first: 'pc-l1', second: 'pc-tone' });
  const width = W - 2 * MX;
  const size = toneSize(tone.lines, { width, height: titleMax, max: s.title, most: 3 });
  const lines = tone.lines.reduce((n, l) => n + fitLines(l.text.replace(/\u00a0/g, '_'), { width, height: titleMax, max: size, most: 3, lh: 0.96 }).lines.length, 0);
  const titleH = Math.min(titleMax, Math.ceil(lines * size * 0.96));
  const copyH = fixed + titleH;
  const { copyTop, bandTop, bandBottom, ruleTop, photo, sparks: sparkAt } = coverGeometry(H, band, cctx.variant, copyH);

  // The photo, wide or close on its focus point; else the theme's art, as close.
  const fx = c.photo?.focal?.x ?? 0.62;
  const fy = c.photo?.focal?.y ?? 0.46;
  const pos = `${r2(fx * 100)}% ${r2(fy * 100)}%`;
  const ph = photo.b - photo.t;
  const zoom = close ? 1.5 : 1;
  const img = c.photo
    ? `<img src="${esc(c.photo.src)}" alt="" style="${close ? `left: ${r2(-50 * fx)}%; top: ${r2(-50 * fy)}%; width: 150%; height: 150%` : 'left: 0; top: 0; width: 100%; height: 100%'}; object-position: ${pos}"${recap ? '' : edit('background')}>`
    : `<svg viewBox="0 0 ${W} ${ph}" width="${W}" height="${ph}" aria-hidden="true">
<defs><radialGradient id="pc-art" gradientUnits="userSpaceOnUse" cx="${r2(W * fx)}" cy="${r2(ph * fy)}" r="${r2(Math.max(W, ph) * 0.8 * zoom)}">${ART.map(([o, v]) => `<stop offset="${o}" style="stop-color: var(--t-${v})"/>`).join('')}</radialGradient></defs>
<rect fill="url(#pc-art)" x="0" y="0" width="${W}" height="${ph}"/>
${[0.16, 0.28, 0.4, 0.52].map((k) => `<circle class="pc-art-ring" cx="${r2(W * fx)}" cy="${r2(ph * fy)}" r="${r2(Math.max(W, ph) * k * zoom)}"/>`).join('')}
</svg>`;
  const photoHtml = `<div class="deco ${c.photo ? 'pc-photo' : 'pc-photo pc-art'}" style="top: ${photo.t}px; height: ${ph}px">${img}</div>`;

  // The band behind the copy, lit from its top corner away from the logo; the rule where it
  // meets the photo, a sparkle on the rule and a small one in the band's margin.
  const bandBg = `<i class="deco pc-bandbg" style="top: ${bandTop}px; height: ${bandBottom - bandTop}px; background: radial-gradient(${story ? 1100 : 900}px ${story ? 820 : 640}px at 88% 0%, var(--t-${glow.core}) 0%, var(--t-${glow.mid}) 40%, var(--t-deep) 100%)"></i>`;
  const rule = `<i class="deco pc-rule" style="top: ${ruleTop}px; height: ${s.rule}px"></i>`;
  const sparks = `<div class="deco pc-sparks" aria-hidden="true" style="top: 0; height: ${H}px; --pc-spark: ${ink.spark === 'white' ? '#FFFFFF' : 'var(--t-third)'}"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${sparkAt.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(x, y, r)}"/>`).join('')}</svg></div>`;
  const tab = foot ? `<i class="deco pc-tab" style="width: ${lg.box.width + 2 * s.tab[1]}px; height: ${s.tab[0] + lg.box.height + s.tab[2]}px"></i>` : '';

  const header = foot
    ? `<header class="top start pc-top" style="padding: ${s.tab[0]}px 0 0 ${56 + s.tab[1] - MX}px">${lg.html}</header>`
    : `<header class="top start pc-top" style="padding-top: ${s.padTop}px">${lg.html}</header>`;

  // The copy: the kicker, the two-tone title, the standfirst, the credits and the QR.
  const kicker = c.kicker ? `<p class="label pc-kicker"${edit(recap ? 'headline' : 'kicker')}>${esc(c.kicker)}</p>` : '';
  const title = fit(titleH + INK * size + 4, 'hero pc-title', toneHtml(tone, edit, headline), 'h1', undefined, c.accent ? undefined : 'title');
  const desc = c.description ? fit(descMax, 'pc-desc', esc(c.description), 'p', undefined, recap ? 'thanks' : 'description') : '';
  const credits = rows.length
    ? `<div class="pc-credits">${rows.map(([glyph, html, path, most]) => `${icon(glyph)}${fit(rowMax(most), 'pc-cv', html, 'p', undefined, path)}`).join('')}</div>`
    : '';
  const qr = c.qr ? `<div class="pc-qr"${edit('qr')}><img src="${esc(c.qr.src)}" alt=""></div>` : '';
  const footHtml = credits || qr ? `<div class="pc-foot${credits ? '' : ' pc-qronly'}">${credits}${qr}</div>` : '';
  const headerBottom = foot ? s.tab[0] + lg.box.height : s.padTop + lg.box.height;
  const copy = `<section class="pc-copy${foot ? ' pc-at-foot' : ''}" style="margin-top: ${copyTop - headerBottom}px; height: ${copyH}px; --pc-tone: ${ink.tone}; --pc-title: ${size}px; --pc-desc: ${s.desc}px; --pc-desc-w: ${descW}px; --pc-kick: ${s.kick}px; --pc-val: ${s.val}px; --pc-qr: ${s.qr}px; --pc-gap-t: ${s.gapT}px; --pc-gap-f: ${s.gapF}px">${kicker}${title}${desc}${footHtml}</section>`;

  return `${photoHtml}
${bandBg}
${rule}
${tab}
${sparks}
${header}
${copy}
${cctx.partners(lg.box)}`;
}

export const concept = {
  id: 'photo-cover',
  name: 'Photo cover',
  idea: 'One full-bleed photo with a crisp opaque title band; no text ever sits on the photo.',
  templates: ['event', 'recap'],
  grounds: ['dark'],
  needs: { event: { needsPhoto: true }, recap: { needsPhotos: 1 } },
  variants: 4,
  css: `
.flyer > .deco.pc-photo { left: 0; width: var(--w); overflow: hidden; background: var(--t-surface-dark); }
.pc-photo img { position: absolute; display: block; object-fit: cover; }
.pc-art-ring { fill: none; stroke: var(--t-border-dark); stroke-width: 1.5; }
.flyer > .deco.pc-bandbg { display: block; left: 0; width: var(--w); }
.flyer > .deco.pc-rule { display: block; left: 0; width: var(--w); background: var(--t-second); }
.flyer > .deco.pc-tab { display: block; left: 56px; top: 0; background: var(--t-deep); border-radius: 0 0 20px 20px; }
.flyer > .deco.pc-sparks { left: 0; width: var(--w); }
.pc-spark { fill: var(--pc-spark); }
.pc-spark-w { fill: #FFFFFF; }

.pc-copy { flex: none; width: 100%; display: flex; flex-direction: column; align-items: flex-start; text-align: left; color: #FFFFFF; }
.pc-copy.pc-at-foot { justify-content: flex-end; }
.pc-kicker { padding-left: 0; margin-bottom: 14px; font-size: var(--pc-kick); color: var(--pc-tone); }
.pc-title { font-size: var(--pc-title); color: #FFFFFF; max-width: 100%; }
.pc-title .pc-tone { color: var(--pc-tone); }
.pc-desc { margin-top: var(--pc-gap-t); max-width: var(--pc-desc-w); font-size: var(--pc-desc); line-height: 1.4; text-wrap: pretty; }
.pc-foot { display: flex; align-items: flex-end; justify-content: space-between; gap: 40px; width: 100%; margin-top: var(--pc-gap-f); }
.pc-qronly { justify-content: flex-end; }
.pc-credits { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 18px; row-gap: 12px; align-items: start; min-width: 0; }
.pc-credits .icon { width: calc(var(--pc-val) * 1.08); height: calc(var(--pc-val) * 1.08); margin-top: calc(var(--pc-val) * .1); stroke: var(--pc-tone); stroke-width: 2.2; }
.pc-cv { min-width: 0; font-size: var(--pc-val); font-weight: 700; line-height: 1.3; text-wrap: balance; }
.pc-seg { white-space: nowrap; }
.pc-qr { flex: none; background: #FFFFFF; padding: 12px; border-radius: 16px; }
.pc-qr img { width: var(--pc-qr); height: var(--pc-qr); image-rendering: pixelated; }
`,
  render,
};
