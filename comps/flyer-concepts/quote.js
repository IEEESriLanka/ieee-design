// Quote (spec 6.2, row 11): the speaker's own words are the poster. A light page; a bold
// opening quote mark in the theme's second colour (the one accent); the quote set large, its
// last sentence in the theme's tone; the speaker's portrait on a deep lit backdrop, floating
// on a solid tint block; the event on a tint band at the foot. Fine rings and sparkles in
// the third colour sit behind the portrait.
//
// Print safe: the glow is an opaque radial gradient that ends exactly on the white page;
// the portrait floats on a solid block, never a shadow; it is cropped by overflow and a
// border radius, not a mask.
//
// Variation axes (4 variants): the quote mark sits at the top left over the quote, on the
// left edge axis, with the portrait at the foot (0, 1); or it stands giant behind the
// portrait at the top, on the centre axis (2, 3). The portrait is round (even) or square
// (odd).
import { backdropCore, esc, fitLines, initials, inkOn, leadTone, parseDate, r2, sparkle, str } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
const MX = 72;
const TEXT_W = W - 2 * MX;

/**
 * The type colours, each held to AA on its ground: the quote's second tone on the white page
 * and the labels on the white page and the tint band. The lead tone is `leadTone`'s.
 * @param {{onLight: string, primary: string, deep: string, tint10: string}} t
 */
export function quoteInks(t) {
  return {
    tone: inkOn(['#FFFFFF'], [t.onLight, t.primary, t.deep]),
    label: inkOn(['#FFFFFF', t.tint10], [t.onLight, t.primary, t.deep]),
  };
}

/**
 * An opening quote mark, two commas whose balls sit on the baseline and whose tails rise and
 * curl to the right. (x, y) is the top left of its box; r is a ball's radius. The box is
 * 4.25 r wide and 3.55 r high.
 */
export function quoteMark(x, y, r) {
  const comma = (cx) => {
    const cy = y + 2.55 * r;
    const p = (dx, dy) => `${r2(cx + dx * r)} ${r2(cy + dy * r)}`;
    return `M${p(-1, 0)}C${p(-1, -1.35)} ${p(-0.62, -2.3)} ${p(0.55, -2.55)}L${p(0.85, -2.2)}C${p(0.12, -1.95)} ${p(-0.2, -1.45)} ${p(0.05, -0.999)}A${r} ${r} 0 1 1 ${p(-1, 0)}Z`;
  };
  return comma(x + r) + comma(x + 3.25 * r);
}

/**
 * The quote, split into fitted lines, its last sentence (or last clause) in the second tone.
 * Returns the HTML, the size and the number of lines.
 */
function quoteLines(text, box) {
  const fit = fitLines(text, box);
  // The tone takes the last sentence; with one sentence, its last clause after a comma,
  // when the toned tail and the lead before it are each a real phrase (three words or more).
  const all = text.split(/\s+/).length;
  const sentences = text.split(/(?<=[.!?])\s+/);
  const clauses = text.split(/(?<=,)\s+/);
  const tail = sentences.length > 1 ? sentences[sentences.length - 1] : clauses.length > 1 ? clauses[clauses.length - 1] : '';
  const tailWords = tail ? tail.split(/\s+/).length : 0;
  const toneFrom = tailWords >= 3 && all - tailWords >= 3 ? all - tailWords : Infinity;
  let n = 0;
  const html = fit.lines
    .map((line) => {
      const words = line.split(/\s+/).map((w) => {
        const out = n >= toneFrom ? `<b class="qt-tone">${esc(w)}</b>` : esc(w);
        n += 1;
        return out;
      });
      return `<span>${words.join(' ')}</span>`;
    })
    .join('');
  return { html, size: fit.size, lines: fit.lines.length };
}

/** The portrait: a deep lit backdrop with the cut-out, on a solid lift block; or initials. */
function portrait(c, { x, y, s, round }) {
  const shape = round ? 'qt-round' : 'qt-square';
  const photo = str(c.photo);
  const name = str(c.name);
  const inner = photo
    ? `<img src="${esc(photo)}" alt="${esc(name || 'Speaker')}" style="width: ${r2(s * 1.4)}px; height: ${r2(s * 1.75)}px; left: ${r2(-s * 0.2)}px; top: ${r2(-s * 0.17)}px">`
    : initials(name) ? `<b class="qt-mono" style="font-size: ${Math.round(s * 0.36)}px">${esc(initials(name))}</b>` : '';
  return `<div class="qt-port ${shape}" style="left: ${x}px; top: ${y}px; width: ${s}px; height: ${s}px"><i class="qt-lift"></i><div class="qt-pic">${inner}</div></div>`;
}

/** Date, time and venue as one line of short facts. */
function metaLine(c) {
  const d = parseDate(c.date);
  const date = d.day ? [d.weekday, d.day, d.month, d.year].filter(Boolean).join(' ') : str(c.date);
  const kept = [date, c.time, c.venue].map(str).filter(Boolean);
  return kept.length ? `<p class="qt-meta">${kept.map((p) => `<span>${esc(p)}</span>`).join('<i></i>')}</p>` : '';
}

/** The words the poster quotes: the quote, else the talk's topic. */
const wordsOf = (c) => str(c.quote) || str(c.topic);

/** The quote mark as its own small SVG, for a mark that leads the quote in the flow. */
const markSvg = (r) => `<svg class="qt-mark-lead" viewBox="0 0 ${r2(4.25 * r)} ${r2(3.55 * r)}" width="${r2(4.25 * r)}" height="${r2(3.55 * r)}" aria-hidden="true"><path class="qt-mark" d="${quoteMark(0, 0, r)}"/></svg>`;

/** The page under everything: white, one soft glow, the tint band at the foot. */
function ground(glow, band, extra) {
  return `<svg class="scene" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs><radialGradient id="qt-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" style="stop-color: var(--t-glow-light-0)"/><stop offset="0.45" style="stop-color: var(--t-tint10)"/><stop offset="1" style="stop-color: #FFFFFF"/></radialGradient></defs>
<rect fill="#FFFFFF" x="0" y="0" width="${W}" height="${H}"/>
<ellipse fill="url(#qt-glow)" cx="${glow.x}" cy="${glow.y}" rx="${glow.rx}" ry="${glow.ry}"/>
<rect class="qt-band" x="0" y="${band}" width="${W}" height="${H - band}"/>
<line class="qt-band-edge" x1="0" y1="${band + 1}" x2="${W}" y2="${band + 1}"/>
${extra}
</svg>`;
}

const sparksSvg = (sparks) => sparks.map(([x, y, r, cls]) => `<path class="${cls}" d="${sparkle(r2(x), r2(y), r)}"/>`).join('');

/** The event and the footer: the event title as a label, then the facts. */
function eventHtml(c, cls, style = '') {
  const event = str(c.eventTitle);
  const meta = metaLine(c);
  return event || meta ? `<div class="qt-event ${cls}"${style}>${event ? `<p class="label qt-label">${esc(event)}</p>` : ''}${meta}</div>` : '';
}
const footHtml = (c, cls) => {
  const foot = [str(c.unit), str(c.web)].filter(Boolean);
  return foot.length ? `<p class="label qt-foot ${cls}">${foot.map(esc).join('<i></i>')}</p>` : '';
};

/**
 * The mark at the top left over the quote, on the left edge axis. The mark and the quote
 * stand together in the middle of the room between the logo and the portrait; the portrait
 * straddles the band edge, the speaker's name beside it, the event under both.
 */
function leftLayout(ctx, ink, round) {
  const c = ctx.copy;
  const band = 960;
  const s = 280;
  const port = { x: MX, y: band - 150, s, round };
  const words = wordsOf(c);
  const markR = 34;
  const room = { top: 178, bottom: port.y - 66 };
  const lead = 3.55 * markR + 34;
  const q = words ? quoteLines(words, { width: TEXT_W, height: room.bottom - room.top - lead, max: 76, most: 7, lh: 1.16, em: 0.5 }) : null;
  const sparks = [[W - 120, 214, 26, `qt-spark-${ink.spark}`], [W - 70, 560, 10, 'qt-spark-p'], [W - 150, band - 70, 9, 'qt-spark-p']];
  const scene = ground({ x: W - 40, y: 120, rx: 640, ry: 560 }, band, `<circle class="qt-ring" cx="${port.x + s / 2}" cy="${port.y + s / 2}" r="${s / 2 + 34}"/>\n${sparksSvg(sparks)}`);
  const name = str(c.name);
  const role = str(c.role);
  const aff = str(c.affiliation);
  const whoW = W - MX - (port.x + s + 44);
  const nameSize = name ? Math.max(28, Math.min(44, Math.floor(whoW / (name.length * 0.6)))) : 0;
  return `${scene}
<div class="qt-logo"><img class="logo" src="${esc(ctx.logo)}" alt="Unit logo"></div>
<div class="qt-group qt-left" style="top: ${room.top}px; height: ${room.bottom - room.top}px">${markSvg(markR)}${q ? `<blockquote class="qt-quote" style="font-size: ${q.size}px">${q.html}</blockquote>` : ''}</div>
${portrait(c, port)}
<div class="qt-under qt-left" style="top: ${band + 22}px; grid-template-columns: ${s}px 1fr; grid-template-rows: minmax(${port.y + s + 64 - band - 22}px, auto) auto">
  <div class="qt-who">
    ${name ? `<p class="qt-name" style="font-size: ${nameSize}px">${esc(name)}</p>` : ''}
    ${role ? `<p class="qt-role">${esc(role)}</p>` : ''}
    ${aff ? `<p class="qt-aff">${esc(aff)}</p>` : ''}
  </div>
  ${eventHtml(c, 'qt-span')}
</div>
${footHtml(c, 'qt-left')}`;
}

/**
 * The mark giant behind the portrait at the top, on the centre axis. The quote and the
 * speaker's name stand together in the middle of the room between the rings and the band.
 */
function behindLayout(ctx, ink, round) {
  const c = ctx.copy;
  const band = 1096;
  const s = 296;
  const port = { x: (W - s) / 2, y: 222, s, round };
  const pc = { x: W / 2, y: port.y + s / 2 };
  const markR = 74;
  // The mark stands behind the portrait's upper left, its tails above the portrait's top.
  const mark = { x: port.x - 2.55 * markR, y: port.y - 0.62 * markR };
  const rings = { fine: s / 2 + 40, dots: s / 2 + 78 };
  const words = wordsOf(c);
  const name = str(c.name);
  const role = str(c.role);
  const whoH = (name ? 30 + 50 : 0) + (role ? 36 : 0);
  const room = { top: Math.max(port.y + s + 44, pc.y + rings.dots + 18), bottom: band - 36 };
  const q = words ? quoteLines(words, { width: TEXT_W, height: room.bottom - room.top - whoH, max: 68, most: 6, lh: 1.16, em: 0.5 }) : null;
  const sparks = [[pc.x + s / 2 + 120, pc.y - 96, 26, `qt-spark-${ink.spark}`], [pc.x + s / 2 + 70, pc.y + 128, 10, 'qt-spark-p'], [pc.x - s / 2 - 132, pc.y + 112, 9, 'qt-spark-p']];
  const scene = ground({ x: pc.x, y: pc.y, rx: 660, ry: 520 }, band, `<circle class="qt-ring" cx="${pc.x}" cy="${pc.y}" r="${rings.fine}"/>
<circle class="qt-ring-dots" cx="${pc.x}" cy="${pc.y}" r="${rings.dots}"/>
<path class="qt-mark" d="${quoteMark(mark.x, mark.y, markR)}"/>
${sparksSvg(sparks)}`);
  const nameSize = name ? Math.max(30, Math.min(44, Math.floor(TEXT_W / (name.length * 0.6)))) : 0;
  return `${scene}
<div class="qt-logo qt-logo-c"><img class="logo" src="${esc(ctx.logo)}" alt="Unit logo"></div>
${portrait(c, port)}
<div class="qt-group qt-centre" style="top: ${room.top}px; height: ${room.bottom - room.top}px">
  ${q ? `<blockquote class="qt-quote" style="font-size: ${q.size}px">${q.html}</blockquote>` : ''}
  ${name || role ? `<div class="qt-who">${name ? `<p class="qt-name" style="font-size: ${nameSize}px">${esc(name)}</p>` : ''}${role ? `<p class="qt-role">${esc(role)}</p>` : ''}</div>` : ''}
</div>
${eventHtml(c, 'qt-centre', ` style="top: ${band + 44}px"`)}
${footHtml(c, 'qt-centre')}`;
}

export const concept = {
  id: 'quote',
  name: 'Quote',
  idea: "The speaker's own words are the poster: a bold quote mark, the quote set large, the portrait beside it.",
  templates: ['person'],
  ground: 'light',
  needs: ['quote', 'photo (a cut-out)'],
  variants: 4,
  css: `
.flyer { --logo-h: 72px; }
.qt-band { fill: var(--t-tint10); }
.qt-band-edge { stroke: var(--t-tint20); stroke-width: 2; }
.qt-ring { fill: none; stroke: var(--t-tint20); stroke-width: 2; }
.qt-ring-dots { fill: none; stroke: var(--t-tint20); stroke-width: 4; stroke-dasharray: 1 14; stroke-linecap: round; }
.qt-mark { fill: var(--t-second); }
.qt-spark-third { fill: var(--t-third); }
.qt-spark-p { fill: var(--t-primary); }

.flyer > .qt-layer { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
.qt-logo { position: absolute; left: ${MX}px; right: ${MX}px; top: 64px; display: flex; justify-content: flex-start; }
.qt-logo-c { justify-content: center; }
.qt-left { position: absolute; left: ${MX}px; right: ${MX}px; text-align: left; align-items: flex-start; }
.qt-centre { position: absolute; left: ${MX}px; right: ${MX}px; text-align: center; align-items: center; }

.qt-group { display: flex; flex-direction: column; justify-content: center; }
.qt-mark-lead { flex: none; margin-bottom: 34px; }
.qt-quote { display: flex; flex-direction: column; font-weight: 600; letter-spacing: -.018em; line-height: 1.16; color: var(--qt-lead); }
.qt-quote span { display: block; white-space: nowrap; }
.qt-quote .qt-tone { font-weight: 600; color: var(--qt-tone); }

.qt-port { position: absolute; }
.qt-lift { position: absolute; left: 16px; top: 16px; width: 100%; height: 100%; background: var(--t-tint20); }
.qt-pic { position: relative; width: 100%; height: 100%; overflow: hidden; border: 8px solid #FFFFFF; background: radial-gradient(circle at 50% 34%, var(--qt-core) 0%, var(--t-deep) 78%); display: flex; align-items: center; justify-content: center; }
.qt-pic img { position: absolute; display: block; max-width: none; object-fit: contain; object-position: 50% 0; }
.qt-round .qt-lift, .qt-round .qt-pic { border-radius: 50%; }
.qt-square .qt-lift, .qt-square .qt-pic { border-radius: 30px; }
.qt-mono { font-weight: 800; letter-spacing: -.03em; line-height: 1; color: #FFFFFF; }

.qt-who { display: flex; flex-direction: column; }
.qt-centre .qt-who { align-items: center; margin-top: 30px; }
.qt-under { display: grid; column-gap: 44px; }
.qt-under .qt-who { grid-column: 2; grid-row: 1; }
.qt-under .qt-span { grid-column: 1 / span 2; grid-row: 2; }
.qt-name { font-weight: 800; letter-spacing: -.02em; line-height: 1.1; color: var(--t-deep); text-wrap: balance; }
.qt-role { margin-top: 8px; font-size: 24px; font-weight: 600; line-height: 1.3; color: var(--qt-label); text-wrap: balance; }
.qt-aff { margin-top: 6px; font-size: 21px; line-height: 1.3; color: var(--t-deep); }

.qt-event { display: flex; flex-direction: column; }
.qt-centre.qt-event { position: absolute; }
.qt-label { color: var(--qt-label); }
.qt-left .label { padding-left: 0; }
.qt-meta { margin-top: 10px; font-size: 24px; font-weight: 600; line-height: 1.35; color: var(--t-deep); display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.qt-centre .qt-meta { justify-content: center; }
.qt-meta i, .qt-foot i { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--qt-label); }
.qt-foot { bottom: 64px; display: flex; flex-direction: row; align-items: center; gap: 18px; font-size: 16px; color: var(--t-deep); }
.qt-foot.qt-centre { justify-content: center; }
`,
  render(ctx) {
    const behind = ctx.variant >= 2;
    const round = ctx.variant % 2 === 0;
    const t = ctx.theme;
    const ink = quoteInks(t);
    const spark = t.third.toUpperCase() !== t.second.toUpperCase() ? 'third' : 'p';
    const vars = `--qt-tone: ${ink.tone}; --qt-lead: var(--t-${leadTone(t, ink.tone)}); --qt-label: ${ink.label}; --qt-core: var(--t-${backdropCore(t)})`;
    const body = behind ? behindLayout(ctx, { ...ink, spark }, round) : leftLayout(ctx, { ...ink, spark }, round);
    return `<div class="qt-layer" style="${vars}">${body}</div>`;
  },
};
