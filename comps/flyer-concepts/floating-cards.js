// Floating cards (spec 6.2, row 7): the Finance Portal look. A pale tinted ground with soft
// glow pooled in a top corner, the title set large on it, and a cluster of cards floating
// over the lower half: a tall deep feature card that carries the date, lit from within and
// crowned by a bar in the theme's second colour (the one accent), overlapping two white
// cards, one with what to expect and one with how to register. A fine ring arc and sparkles
// sit behind the cluster.
//
// Print safe: the glows are opaque radial gradients that end exactly on the ground colour
// (the tint on the page, the deep in the feature card). Each card floats on a solid block in
// the light tint, 2 px proud of the card and dropped below it, never a shadow.
//
// Variation axes (4 variants): the feature card on the right (0, 2) or the left (1, 3); the
// glow pooled at the top left (0, 1) or the top right (2, 3).
import { darkGlow, esc, fitLines, inkOn, leadTone, lineBehind, parseDate, r2, sparkle, themeHex } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
const MX = 72;

/**
 * The theme-coloured type this concept sets, each held to AA on its ground: the title's
 * second tone on the tinted page, the labels on the white cards, the labels in the deep
 * feature card.
 * @param {{onLight: string, primary: string, deep: string, tint10: string, tint20: string, onDark: string, glowLight: string[], glowDark: string[]}} t
 */
export function cardInks(t) {
  return {
    tone: inkOn([t.tint10, t.glowLight[0]], [t.onLight, t.primary, t.deep]),
    label: inkOn(['#FFFFFF'], [t.onLight, t.primary, t.deep]),
    dark: inkOn([t.deep, darkGlow(t).hex], [t.tint20, t.onDark, '#FFFFFF']),
  };
}

/** A web address that breaks only after a slash, never inside a word or at a hyphen. */
const linkHtml = (link) => String(link).split(/(?<=\/)/).map((part) => `<i>${esc(part)}</i>`).join('<wbr>');

const TICK = '<svg class="fc-tick" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><circle cx="16" cy="16" r="16"/><path d="M9.5 16.5l4.5 4.5 8.5-9.5"/></svg>';

export const concept = {
  id: 'floating-cards',
  name: 'Floating cards',
  idea: 'The Finance Portal look: soft glows, floating white cards and a deep feature card with the date.',
  templates: ['event'],
  ground: 'light',
  needs: [],
  variants: 4,
  css: `
.flyer { --logo-h: 72px; }
.fc-ring { fill: none; stroke: var(--fc-ring); stroke-width: 2; }
.fc-ring-b { fill: none; stroke: var(--t-glow-light-0); stroke-width: 5; }
.fc-spark-2 { fill: var(--t-second); }
.fc-spark-3 { fill: var(--t-third); }
.fc-spark-p { fill: var(--t-primary); }

.fc-layer { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
.fc-logo { position: absolute; left: ${MX}px; top: ${MX}px; }
.fc-head { position: absolute; left: ${MX}px; top: 214px; width: ${W - 2 * MX}px; display: flex; flex-direction: column; align-items: flex-start; text-align: left; color: var(--t-deep); }
.fc-title span { display: block; white-space: nowrap; }
.fc-title span { color: var(--fc-lead); }
.fc-title .fc-tone { color: var(--fc-tone); }
.fc-desc { margin-top: 24px; max-width: 820px; font-size: 28px; line-height: 1.4; text-wrap: pretty; }

/* A floating card: the solid lift block, then the card over it. */
.fc-float { position: absolute; }
.fc-lift { position: absolute; left: -2px; right: -2px; top: 8px; bottom: -12px; border-radius: 34px; background: var(--t-tint20); }
.fc-card { position: relative; border-radius: 32px; background: #FFFFFF; color: var(--t-deep); text-align: left; display: flex; flex-direction: column; align-items: flex-start; }
.fc-card .label { padding-left: 0; font-size: 16px; color: var(--fc-label); }

.fc-list { list-style: none; display: flex; flex-direction: column; gap: 22px; margin-top: 26px; }
.fc-list li { display: flex; align-items: flex-start; gap: 18px; font-size: 28px; font-weight: 600; line-height: 1.25; }
.fc-tick { flex: none; margin-top: 1px; }
.fc-tick circle { fill: var(--t-primary); }
.fc-tick path { fill: none; stroke: #FFFFFF; stroke-width: 3.5; stroke-linecap: round; stroke-linejoin: round; }
.fc-text { margin-top: 18px; font-size: 26px; line-height: 1.4; }

.fc-reg { display: flex; align-items: center; gap: 28px; width: 100%; }
.fc-qr { flex: none; border: 3px solid var(--t-tint20); border-radius: 18px; padding: 10px; }
.fc-qr img { width: 132px; height: 132px; image-rendering: pixelated; }
.fc-act { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.fc-act b { font-size: 27px; font-weight: 800; line-height: 1.2; letter-spacing: -.005em; }
.fc-act b { text-wrap: balance; }
.fc-act span:not(.label) { font-size: 20px; font-weight: 600; line-height: 1.3; }
.fc-act span i { font-style: normal; white-space: nowrap; }

/* The feature card: deep, lit from its upper corner, the second-colour bar across its top. */
.fc-feature { position: relative; border-radius: 32px; overflow: hidden; color: #FFFFFF; text-align: left; display: flex; flex-direction: column; align-items: flex-start; }
.fc-bar { position: absolute; left: 0; right: 0; top: 0; height: 18px; background: var(--t-second); }
.fc-feature .label { padding-left: 0; font-size: 17px; color: var(--fc-dark); }
.fc-day { font-size: 236px; font-weight: 800; letter-spacing: -.06em; line-height: .8; margin: 22px 0 14px -10px; }
.fc-asis { font-size: 64px; font-weight: 800; letter-spacing: -.02em; line-height: 1.02; margin: 20px 0 6px; }
.fc-month { font-size: 46px; font-weight: 800; letter-spacing: -.02em; line-height: 1.05; }
.fc-rule { display: block; width: 100%; height: 2px; margin-top: auto; background: var(--t-border-dark); }
.fc-facts { display: flex; flex-direction: column; gap: 22px; margin-top: 30px; }
.fc-fact { display: flex; flex-direction: column; gap: 6px; }
.fc-fact b { font-size: 27px; font-weight: 700; line-height: 1.28; }
`,
  render(ctx) {
    const c = ctx.copy;
    const right = ctx.variant % 2 === 0;
    const glowLeft = ctx.variant < 2;
    const ink = cardInks(ctx.theme);
    const glow = darkGlow(ctx.theme);
    const d = parseDate(c.date);
    const raw = String(c.date ?? '').trim();
    const has = (v) => String(v ?? '').trim() !== '';
    const highlights = (Array.isArray(c.highlights) ? c.highlights : []).map((h) => String(h ?? '').trim()).filter(Boolean).slice(0, 4);
    const desc = String(c.description ?? '').trim();

    // The cluster: the feature card and a column of two white cards it overlaps.
    const top = 604;
    const bottom = H - 62;
    const fw = 440;
    const cw = 540;
    const feat = { x: right ? W - MX - fw : MX, y: top, w: fw, h: bottom - top };
    const colX = right ? MX : W - MX - cw;

    // The glow pools in one top corner. One pool only: two opaque glows that overlap show
    // a seam where the upper one ends.
    const gx = glowLeft ? 120 : W - 120;
    const ringC = { x: right ? feat.x + 70 : feat.x + fw - 70, y: feat.y + 20 };
    const sparks = right
      ? [[W - 66, feat.y - 46, 28, 'fc-spark-3'], [W - 40, feat.y + 330, 12, 'fc-spark-2'], [W - 40, 300, 10, 'fc-spark-p'], [colX + cw - 130, top - 4, 9, 'fc-spark-p']]
      : [[W - 66, feat.y - 10, 28, 'fc-spark-3'], [40, feat.y + 330, 12, 'fc-spark-2'], [W - 40, 300, 10, 'fc-spark-p'], [feat.x + fw + 150, top - 4, 9, 'fc-spark-p']];
    // The ring runs behind the title and the description, so it is a shade they hold AA on.
    const ring = lineBehind(ctx.theme, [ink.tone, themeHex(ctx.theme, leadTone(ctx.theme, ink.tone)), ctx.theme.deep], ['tint20', 'glow-light-1', 'tint10']);
    const scene = `<svg class="scene" style="--fc-ring: var(--t-${ring})" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs>
<radialGradient id="fc-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" style="stop-color: var(--t-glow-light-0)"/><stop offset="0.5" style="stop-color: var(--t-glow-light-0)"/><stop offset="1" style="stop-color: var(--t-tint10)"/></radialGradient>
</defs>
<rect fill="var(--t-tint10)" x="0" y="0" width="${W}" height="${H}"/>
<ellipse fill="url(#fc-glow)" cx="${gx}" cy="40" rx="900" ry="720"/>
<circle class="fc-ring" cx="${ringC.x}" cy="${ringC.y}" r="330"/>
<circle class="fc-ring-b" cx="${ringC.x}" cy="${ringC.y}" r="420"/>
${sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(x, y, r)}"/>`).join('')}
</svg>`;

    const fit = fitLines(c.title, { width: W - 2 * MX, height: 236, max: 116, most: 3 });
    const half = Math.ceil(fit.lines.length / 2);
    const title = fit.lines.map((l, i) => `<span class="${i >= half ? 'fc-tone' : ''}">${esc(l)}</span>`).join('');

    // White card one: what to expect, or the description when there are no highlights.
    const expect = highlights.length
      ? `<span class="label">What to expect</span><ul class="fc-list">${highlights.map((h) => `<li>${TICK}<span>${esc(h)}</span></li>`).join('')}</ul>`
      : desc ? `<span class="label">About</span><p class="fc-text">${esc(desc)}</p>` : '';
    const headDesc = highlights.length ? desc : '';

    // White card two: how to register, with the QR.
    const qr = c.qr ? `<div class="fc-qr"><img src="${esc(c.qr)}" alt="QR code"></div>` : '';
    const register = has(c.cta) || has(c.link) || qr
      ? `<div class="fc-reg">${qr}<div class="fc-act"><span class="label">${qr ? 'Scan to register' : 'Register'}</span>${has(c.cta) ? `<b>${esc(c.cta)}</b>` : ''}${has(c.link) ? `<span>${linkHtml(c.link)}</span>` : ''}</div></div>`
      : '';

    // The feature card: the date, then the time and the venue at its foot.
    let date = '';
    if (d.day) {
      date = `${d.weekday ? `<span class="label">${esc(d.weekday)}</span>` : ''}<p class="fc-day">${esc(d.day)}</p>${d.month ? `<p class="fc-month">${esc([d.month, d.year].filter(Boolean).join(' '))}</p>` : ''}`;
    } else if (raw) {
      const f = fitLines(raw, { width: fw - 104, height: 200, max: 64, most: 3, em: 0.6 });
      date = `<span class="label">Date</span><p class="fc-asis" style="font-size: ${f.size}px">${f.lines.map(esc).join('<br>')}</p>`;
    }
    const fact = (label, value) => (has(value) ? `<div class="fc-fact"><span class="label">${label}</span><b>${esc(value)}</b></div>` : '');
    const facts = fact('Time', c.time) + fact('Venue', c.venue);

    const pad = 46;
    const cardOne = expect
      ? `<div class="fc-float" style="left: ${colX}px; top: ${top + 36}px; width: ${cw}px; z-index: 1"><i class="fc-lift"></i><div class="fc-card" style="padding: ${pad}px ${right ? pad + 30 : pad}px ${pad}px ${right ? pad : pad + 30}px">${expect}</div></div>`
      : '';
    const cardTwo = register
      ? `<div class="fc-float" style="left: ${colX}px; bottom: ${H - bottom}px; width: ${cw}px; z-index: 1"><i class="fc-lift"></i><div class="fc-card" style="padding: 38px ${right ? pad + 30 : pad}px 38px ${right ? pad : pad + 30}px">${register}</div></div>`
      : '';
    const feature = `<div class="fc-float" style="left: ${feat.x}px; top: ${feat.y}px; width: ${feat.w}px; height: ${feat.h}px; z-index: 2"><i class="fc-lift"></i><div class="fc-feature" style="height: ${feat.h}px; padding: 62px 52px 48px; background: radial-gradient(${r2(feat.w * 1.5)}px ${r2(feat.h * 0.9)}px at ${right ? '18%' : '82%'} 8%, var(--t-${glow.core}) 0%, var(--t-${glow.mid}) 45%, var(--t-deep) 100%)"><i class="fc-bar"></i>${date}${facts ? `<i class="fc-rule"></i><div class="fc-facts">${facts}</div>` : ''}</div></div>`;

    return `${scene}
<img class="logo fc-logo" src="${esc(ctx.logo)}" alt="Unit logo">
<div class="fc-head" style="--fc-tone: ${ink.tone}; --fc-lead: var(--t-${leadTone(ctx.theme, ink.tone)})">
  <h1 class="hero fc-title" style="font-size: ${fit.size}px">${title}</h1>
  ${headDesc ? `<p class="fc-desc">${esc(headDesc)}</p>` : ''}
</div>
<div class="fc-layer" style="--fc-label: ${ink.label}; --fc-dark: ${ink.dark}">
${cardOne}
${cardTwo}
${feature}
</div>`;
  },
};
