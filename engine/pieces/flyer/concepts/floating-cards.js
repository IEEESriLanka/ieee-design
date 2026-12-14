// Floating cards (spec 6.2, row 7): the Finance Portal look. A pale tinted ground with soft
// glow pooled in a top corner, the title set large on it, and a cluster of cards floating
// over the lower half: a tall deep feature card that carries the date, lit from within and
// crowned by a bar in the theme's second colour (the one accent), overlapping two white
// cards, one with what to expect (the highlights, ticked; else the description) and one with
// how to register (the QR, the call to action and the link). A fine ring arc and sparkles sit
// behind the cluster. The facts carry the engine's line icons, never an invented caption.
//
// Print safe: the glows are opaque radial gradients that end exactly on the ground colour
// (the tint on the page, the deep in the feature card). Each card floats on a solid block in
// the light tint, 2 px proud of the card and dropped below it, never a shadow.
//
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: a taller head with a larger title, a deeper cluster with wider cards, a larger
// date numeral and larger type on every card. A partner band (150 px) lifts the cluster's
// foot 64 px clear of it; the cluster starts a little higher and the date numeral gives up
// what height is left (`cardsLayout`).
//
// Variation axes (4 variants): the feature card on the right (0, 2) or the left (1, 3); the
// glow pooled at the top left (0, 1) or the top right (2, 3).
import { darkGlow, fitLines, inkOn, leadTone, lineBehind, parseDate, r2, sparkle, themeHex } from './parts.js';
import { esc, icon } from '../../../parts.js';
import { INK, linkSegments, toneHtml, toneSize, twoTone } from './type.js';

const W = 1080;
const MX = 72;

const POST = { logoTop: 72, headTop: 214, top: 604, bottom: 62, fw: 440, cw: 540, pad: 46, padY: 38, list: 28, text: 26, act: 27, sub: 20, qr: 132, day: 236, month: 46, wd: 17, fact: 27, kick: 19, title: 116, desc: 28, ring: [330, 420], tick: 32 };
const STORY = { logoTop: 120, headTop: 330, top: 880, bottom: 120, fw: 480, cw: 560, pad: 54, padY: 46, list: 33, text: 30, act: 31, sub: 23, qr: 164, day: 300, month: 56, wd: 20, fact: 31, kick: 22, title: 150, desc: 32, ring: [420, 530], tick: 38 };

/**
 * The theme-coloured type this concept sets, each held to AA on its ground: the title's
 * second tone on the tinted page, the labels and icons on the white cards, the labels in the
 * deep feature card.
 * @param {{onLight: string, primary: string, deep: string, tint10: string, tint20: string, onDark: string, glowLight: string[], glowDark: string[]}} t
 */
export function cardInks(t) {
  const g = darkGlow(t);
  return {
    tone: inkOn([t.tint10, t.glowLight[0]], [t.onLight, t.primary, t.deep]),
    label: inkOn(['#FFFFFF'], [t.onLight, t.primary, t.deep]),
    dark: inkOn([t.deep, g.hex, themeHex(t, g.mid)], [t.tint20, t.onDark, '#FFFFFF']),
  };
}

/**
 * Where the cluster sits, from the flyer's height, the partner band's (0 with none) and the
 * variant: the head above it, the feature card, the column of white cards, the ring and the
 * sparkles. Every y is px from the top of the flyer.
 * @param {number} height 1350 (post) or 1920 (story)
 * @param {number} band the partner band's height, or 0
 * @param {number} variant 0 to 3
 */
export function cardsLayout(height, band, variant) {
  const story = height > 1350;
  const s = story ? STORY : POST;
  const right = variant % 2 === 0;
  const glowLeft = variant < 2;
  const bottom = height - (band ? band + 64 : s.bottom);
  const top = s.top - (band ? (story ? 60 : 60) : 0);
  // In a story the feature card floats lower than the white cards' column, staggered, so its
  // numeral and facts fill it.
  const drop = story ? (band ? 100 : 140) : 0;
  const feat = { x: right ? W - MX - s.fw : MX, y: top + drop, w: s.fw, h: bottom - top - drop };
  const colX = right ? MX : W - MX - s.cw;
  // The white cards run under the feature card; their text keeps 32 px clear of its edge.
  const overlap = right ? colX + s.cw - feat.x : feat.x + s.fw - colX;
  const ringC = { x: right ? feat.x + 70 : feat.x + s.fw - 70, y: feat.y + 20 };
  const sy = story ? 420 : 300;
  // Sparkles in the side margins, or in the gap between the head and the cards.
  const gapY = story ? top - 28 : top - 4;
  const sparks = right
    ? [[W - 44, feat.y - 46, 28, 'fc-spark-3'], [W - 40, feat.y + 330, 12, 'fc-spark-2'], [W - 40, sy, 10, 'fc-spark-p'], [colX + s.cw - 130, gapY, 9, 'fc-spark-p']]
    : [[W - 44, story ? top - 30 : feat.y - 10, 28, 'fc-spark-3'], [40, feat.y + 330, 12, 'fc-spark-2'], [W - 40, sy, 10, 'fc-spark-p'], [feat.x + s.fw + 150, gapY, 9, 'fc-spark-p']];
  const headBottom = top - (story ? 56 : 40);
  const oneTop = top + (story ? 0 : 36);
  return {
    story, s, right, glowLeft, top, bottom, feat, colX, overlap, ringC, sparks, headBottom, oneTop,
    boxes: { head: { l: MX, t: s.headTop, r: W - MX, b: headBottom }, feature: { l: feat.x, t: feat.y, r: feat.x + feat.w, b: feat.y + feat.h }, column: { l: colX, t: oneTop, r: colX + s.cw, b: bottom } },
  };
}

const TICK = '<svg class="fc-tick" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16"/><path d="M9.5 16.5l4.5 4.5 8.5-9.5"/></svg>';

function render(cctx) {
  const { copy: c, theme, edit, fit, headline, height: H } = cctx;
  const L = cardsLayout(H, cctx.band, cctx.variant);
  const { s, right, feat, colX, top, bottom, story } = L;
  const ink = cardInks(theme);
  const glow = darkGlow(theme);
  const d = parseDate(c.date);
  const lg = cctx.logo({ height: 72, align: 'start' });
  const highlights = (Array.isArray(c.highlights) ? c.highlights : [])
    .map((h, i) => ({ text: String(h ?? '').trim(), i }))
    .filter((h) => h.text)
    .slice(0, 4);

  // The glow pools in one top corner. One pool only: two opaque glows that overlap show a
  // seam where the upper one ends. The ring runs behind the title and the description, so it
  // is a shade they hold AA on.
  const gx = L.glowLeft ? 120 : W - 120;
  const ring = lineBehind(theme, [ink.tone, themeHex(theme, leadTone(theme, ink.tone)), theme.deep], ['tint20', 'glow-light-1', 'tint10']);
  const scene = `<div class="deco fc-scene" aria-hidden="true"><svg style="--fc-ring: var(--t-${ring})" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<radialGradient id="fc-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" style="stop-color: var(--t-glow-light-0)"/><stop offset="0.5" style="stop-color: var(--t-glow-light-0)"/><stop offset="1" style="stop-color: var(--t-tint10)"/></radialGradient>
</defs>
<rect fill="var(--t-tint10)" x="0" y="0" width="${W}" height="${H}"/>
<ellipse fill="url(#fc-glow)" cx="${gx}" cy="40" rx="900" ry="${story ? 1000 : 720}"/>
<circle class="fc-ring" cx="${L.ringC.x}" cy="${L.ringC.y}" r="${s.ring[0]}"/>
<circle class="fc-ring-b" cx="${L.ringC.x}" cy="${L.ringC.y}" r="${s.ring[1]}"/>
${L.sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(x, y, r)}"/>`).join('')}
</svg></div>`;

  const header = `<header class="top start fc-top" style="padding-top: ${s.logoTop}px">${lg.html}</header>`;

  // The head: a kicker the brief sets, the two-tone title, and the description when the
  // highlights take the first card.
  const headDesc = highlights.length ? c.description : '';
  const headH = L.headBottom - s.headTop;
  const kickH = c.kicker ? Math.ceil(s.kick * 1.3) + 16 : 0;
  const descW = story ? 900 : 820;
  const descLines = headDesc ? Math.min(story ? 4 : 3, Math.ceil((headDesc.length * s.desc * 0.5) / descW)) : 0;
  const descMax = descLines ? Math.min(Math.ceil(descLines * s.desc * 1.4 + INK * s.desc), Math.floor(headH * 0.4)) : 0;
  const titleMax = Math.max(80, headH - kickH - (descMax ? descMax + 24 : 0));
  const tone = twoTone(c, { first: 'fc-l1', second: 'fc-tone' });
  const size = toneSize(tone.lines, { width: W - 2 * MX, height: titleMax, max: s.title, most: 3 });
  const kicker = c.kicker ? `<p class="label fc-kicker"${edit('kicker')}>${esc(c.kicker)}</p>` : '';
  const title = fit(titleMax + INK * size, 'hero fc-title', toneHtml(tone, edit, headline), 'h1', undefined, c.accent ? undefined : 'title');
  const desc = headDesc ? fit(descMax, 'fc-desc', esc(headDesc), 'p', undefined, 'description') : '';
  const head = `<section class="fc-head" style="margin-top: ${s.headTop - s.logoTop - 72}px; height: ${headH}px; --fc-tone: ${ink.tone}; --fc-lead: var(--t-${leadTone(theme, ink.tone)}); --fc-title: ${size}px; --fc-desc: ${s.desc}px; --fc-desc-w: ${descW}px; --fc-kick: ${s.kick}px">${kicker}${title}${desc}</section>`;

  // White card two: how to register, with the QR, at the cluster's foot.
  const qr = c.qr ? `<div class="fc-qr"${edit('qr')}><img src="${esc(c.qr.src)}" alt=""></div>` : '';
  const actMax = Math.ceil((c.cta ? s.act * 1.2 * 2 : 0) + (c.link ? s.sub * 1.3 * 2 : 0) + (c.cta && c.link ? 8 : 0) + INK * s.act);
  const act = c.cta || c.link
    ? `<div class="fc-act">${icon('arrow')}${fit(actMax, 'fc-actv', `${c.cta ? `<b${edit('cta')}>${esc(c.cta)}</b>` : ''}${c.link ? `<span class="fc-sub"${edit('link')}>${linkSegments(c.link, 'fc-seg')}</span>` : ''}`, 'div')}</div>`
    : '';
  const qrBox = c.qr ? s.qr + 2 * 10 + 6 : 0;
  // Post: the QR beside the call to action; story: the QR above it, so the text keeps the
  // card's width.
  const actH = act ? actMax + s.act * 1.12 + 8 : 0;
  const twoH = act || qr ? 2 * s.padY + (story ? qrBox + (qrBox && actH ? 28 : 0) + actH : Math.max(qrBox, actH)) : 0;
  const inset = (side) => ((right ? side === 'r' : side === 'l') ? L.overlap + 32 : s.pad);
  const cardTwo = twoH
    ? `<div class="fc-float" style="left: ${colX - MX}px; bottom: 0; width: ${s.cw}px; z-index: 1"><i class="fc-lift"></i><div class="fc-card fc-reg" style="padding: ${s.padY}px ${inset('r')}px ${s.padY}px ${inset('l')}px">${qr}${act}</div></div>`
    : '';

  // White card one: what to expect (the highlights, ticked), or the description when there
  // are none. It takes the height card two leaves.
  const oneMax = bottom - L.oneTop - (twoH ? twoH + (story ? 44 : 36) : 0) - 2 * s.pad;
  let expect = '';
  if (highlights.length) {
    expect = fit(oneMax, 'fc-list', highlights.map((h) => `<li>${TICK}<span${edit(`highlights[${h.i}]`)}>${esc(h.text)}</span></li>`).join(''), 'ul');
  } else if (c.description) {
    expect = fit(oneMax, 'fc-text', esc(c.description), 'p', undefined, 'description');
  }
  const cardOne = expect
    ? `<div class="fc-float" style="left: ${colX - MX}px; top: ${L.oneTop - top}px; width: ${s.cw}px; z-index: 1"><i class="fc-lift"></i><div class="fc-card" style="padding: ${s.pad}px ${inset('r')}px ${s.pad}px ${inset('l')}px">${expect}</div></div>`
    : '';

  // The feature card: the date, then the time and the venue at its foot. The numeral takes
  // the height the month, the facts and the padding leave, up to its full size.
  const fp = { t: story ? 72 : 62, b: story ? 56 : 48, x: story ? 56 : 52 };
  const innerW = feat.w - 2 * fp.x;
  const factLines = (c.time ? 1 : 0) + (c.venue ? 2 : 0);
  const factMax = (n) => Math.ceil(s.fact * 1.28 * n + INK * s.fact);
  const factsH = factLines ? factMax(c.time ? 1 : 0) + factMax(c.venue ? 2 : 0) + (c.time && c.venue ? 22 : 0) + 32 : 0;
  const monthText = [d.month, d.year].filter(Boolean).join(' ');
  const monthLines = monthText ? fitLines(monthText, { width: innerW, height: 1000, max: s.month, most: 1 }).size < s.month ? 2 : 1 : 0;
  const monthMax = monthLines ? Math.ceil(s.month * 1.05 * monthLines + INK * s.month) : 0;
  const wdH = d.weekday ? Math.ceil(s.wd * 1.3) : 0;
  const room = feat.h - fp.t - fp.b - wdH - monthMax - factsH - 36 - 24;
  const day = Math.max(120, Math.min(s.day, Math.floor(room / 0.8)));
  let date = '';
  if (d.day && d.month) {
    date = `${d.weekday ? `<p class="label fc-wd"${edit('date')}>${esc(d.weekday)}</p>` : ''}<p class="fc-day" style="font-size: ${day}px"${edit('date')}>${esc(d.day)}</p>${monthText ? fit(monthMax, 'fc-month', esc(monthText), 'p', undefined, 'date') : ''}`;
  } else if (c.date) {
    date = fit(Math.max(120, room * 0.6), 'fc-asis', esc(c.date), 'p', undefined, 'date');
  }
  const fact = (glyph, value, path, n) => `<div class="fc-fact">${icon(glyph)}${fit(factMax(n), 'fc-fv', esc(value), 'p', undefined, path)}</div>`;
  const facts = (c.time ? fact('clock', c.time, 'time', 1) : '') + (c.venue ? fact('pin', c.venue, 'venue', 2) : '');
  const lit = `radial-gradient(${r2(feat.w * 1.5)}px ${r2(feat.h * 0.9)}px at ${right ? '18%' : '82%'} 8%, var(--t-${glow.core}) 0%, var(--t-${glow.mid}) 45%, var(--t-deep) 100%)`;
  const feature = `<div class="fc-float" style="left: ${feat.x - MX}px; top: ${feat.y - top}px; width: ${feat.w}px; height: ${feat.h}px; z-index: 2"><i class="fc-lift"></i><div class="fc-feature" style="height: ${feat.h}px; padding: ${fp.t}px ${fp.x}px ${fp.b}px; background: ${lit}"><i class="fc-bar"></i>${date}${facts ? `<i class="fc-rule"></i><div class="fc-facts">${facts}</div>` : ''}</div></div>`;

  const cluster = `<section class="fc-cluster" style="height: ${bottom - top}px; margin-top: ${top - L.headBottom}px; margin-bottom: ${H - 56 - bottom}px; --fc-label: ${ink.label}; --fc-dark: ${ink.dark}; --fc-list: ${s.list}px; --fc-text: ${s.text}px; --fc-act: ${s.act}px; --fc-subk: ${r2(s.sub / s.act)}; --fc-qr: ${s.qr}px; --fc-wd: ${s.wd}px; --fc-month: ${s.month}px; --fc-fact: ${s.fact}px; --fc-tick: ${r2(s.tick / s.list)}em">
${cardOne}
${cardTwo}
${feature}
</section>`;

  return `${scene}
${header}
${head}
${cluster}
${cctx.partners(lg.box)}`;
}

export const concept = {
  id: 'floating-cards',
  name: 'Floating cards',
  idea: 'The Finance Portal look: soft glows, floating white cards and a deep feature card with the date.',
  templates: ['event'],
  grounds: ['light'],
  needs: {},
  variants: 4,
  css: `
.flyer > .deco.fc-scene { width: var(--w); height: var(--h); }
.fc-ring { fill: none; stroke: var(--fc-ring); stroke-width: 2; }
.fc-ring-b { fill: none; stroke: var(--t-glow-light-0); stroke-width: 5; }
.fc-spark-2 { fill: var(--t-second); }
.fc-spark-3 { fill: var(--t-third); }
.fc-spark-p { fill: var(--t-primary); }

.fc-head { flex: none; width: 100%; display: flex; flex-direction: column; align-items: flex-start; text-align: left; color: var(--t-deep); }
.fc-kicker { padding-left: 0; margin-bottom: 16px; font-size: var(--fc-kick); color: var(--fc-tone); }
.fc-title { font-size: var(--fc-title); color: var(--fc-lead); max-width: 100%; }
.fc-title .fc-tone { color: var(--fc-tone); }
.fc-desc { margin-top: 24px; max-width: var(--fc-desc-w); font-size: var(--fc-desc); line-height: 1.4; text-wrap: pretty; }

.fc-cluster { flex: none; width: 100%; }
/* A floating card: the solid lift block, then the card over it. */
.fc-float { position: absolute; }
.fc-lift { position: absolute; left: -2px; right: -2px; top: 8px; bottom: -12px; border-radius: 34px; background: var(--t-tint20); }
.fc-card { position: relative; border-radius: 32px; background: #FFFFFF; color: var(--t-deep); text-align: left; display: flex; flex-direction: column; align-items: flex-start; }

.fc-list { list-style: none; display: flex; flex-direction: column; gap: .78em; font-size: var(--fc-list); max-width: 100%; }
.fc-list li { display: flex; align-items: flex-start; gap: .64em; font-weight: 600; line-height: 1.25; }
.fc-tick { flex: none; width: var(--fc-tick); height: var(--fc-tick); margin-top: .06em; }
.fc-tick circle { fill: var(--t-primary); }
.fc-tick path { fill: none; stroke: #FFFFFF; stroke-width: 3.5; stroke-linecap: round; stroke-linejoin: round; }
.fc-text { max-width: 100%; font-size: var(--fc-text); line-height: 1.4; text-wrap: pretty; }

.fc-card.fc-reg { flex-direction: row; align-items: center; gap: 28px; }
.s-story .fc-card.fc-reg { flex-direction: column; align-items: flex-start; }
.fc-qr { flex: none; border: 3px solid var(--t-tint20); border-radius: 18px; padding: 10px; }
.fc-qr img { width: var(--fc-qr); height: var(--fc-qr); image-rendering: pixelated; }
.fc-act { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; min-width: 0; }
.fc-act .icon { width: calc(var(--fc-act) * 1.12); height: calc(var(--fc-act) * 1.12); stroke: var(--fc-label); stroke-width: 2.2; }
.fc-actv { display: flex; flex-direction: column; gap: 8px; min-width: 0; max-width: 100%; font-size: var(--fc-act); }
.fc-actv b { font-weight: 800; line-height: 1.2; letter-spacing: -.005em; text-wrap: balance; }
.fc-sub { font-size: calc(var(--fc-subk) * 1em); font-weight: 600; line-height: 1.3; color: var(--t-deep); }
.fc-seg { white-space: nowrap; }

/* The feature card: deep, lit from its upper corner, the second-colour bar across its top. */
.fc-feature { position: relative; border-radius: 32px; overflow: hidden; color: #FFFFFF; text-align: left; display: flex; flex-direction: column; align-items: flex-start; }
.fc-bar { position: absolute; left: 0; right: 0; top: 0; height: 18px; background: var(--t-second); }
.fc-wd { padding-left: 0; font-size: var(--fc-wd); color: var(--fc-dark); }
.fc-day { font-weight: 800; letter-spacing: -.06em; line-height: .8; margin: 22px 0 14px -.04em; }
.fc-month { max-width: 100%; font-size: var(--fc-month); font-weight: 800; letter-spacing: -.02em; line-height: 1.05; text-wrap: balance; }
.fc-asis { max-width: 100%; margin-top: 12px; font-size: calc(var(--fc-month) * 1.3); font-weight: 800; letter-spacing: -.02em; line-height: 1.02; text-wrap: balance; }
.fc-rule { display: block; flex: none; width: 100%; height: 2px; margin-top: auto; background: var(--t-border-dark); }
.fc-facts { display: flex; flex-direction: column; gap: 22px; margin-top: 30px; width: 100%; }
.fc-fact { display: flex; align-items: flex-start; gap: 14px; min-width: 0; }
.fc-fact .icon { flex: none; width: calc(var(--fc-fact) * 1.12); height: calc(var(--fc-fact) * 1.12); margin-top: calc(var(--fc-fact) * .1); stroke: var(--fc-dark); stroke-width: 2.2; }
.fc-fv { min-width: 0; font-size: var(--fc-fact); font-weight: 700; line-height: 1.28; text-wrap: balance; }
`,
  render,
};
