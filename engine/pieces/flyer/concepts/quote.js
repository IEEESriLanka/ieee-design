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
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: the same two layouts with the portrait, the quote mark and the quote set larger
// on the taller page, the tint band lower. A partner band (150 px) lifts the whole scene, the
// band, the portrait and the event, so the event stays clear of it (`quoteLayout`).
//
// Variation axes (4 variants): the quote mark sits at the top left over the quote, on the
// left edge axis, with the portrait at the foot (0, 1); or it stands giant behind the
// portrait at the top, on the centre axis (2, 3). The portrait is round (even) or square
// (odd).
//
// The quote is the brief's `quote`, else the talk's topic. An ordinary photo fills the
// portrait's frame; a cut-out stands in it on the backdrop; with no photo the initials do.
import { backdropCore, fitLines, inkOn, leadTone, r2, sparkle, str } from './parts.js';
import { esc, focalPosition } from '../../../parts.js';
import { INK } from './type.js';
import { factsLine, factsStack, monogramText, photoKind } from './people.js';

const W = 1080;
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
 * Where everything sits, from the flyer's height, the partner band's (0 with none) and the
 * variant. Every y is px from the top of the flyer.
 *
 * Left layout (variants 0, 1): the quote and its mark in the room under the logo; the portrait
 * straddling the tint band's edge with its fine ring; the name beside the portrait under the
 * edge; the event under both, its first line (`eventTop`) clear of the ring's foot.
 * Behind layout (variants 2, 3): the portrait at the top on the centre axis with its rings and
 * the giant mark behind; the quote and the name in the room under it; the event in the band.
 * @param {number} height 1350 (post) or 1920 (story)
 * @param {number} band the partner band's height, or 0
 * @param {number} variant 0 to 3
 */
export function quoteLayout(height, band, variant) {
  const story = height > 1350;
  const behind = variant >= 2;
  // A partner band lifts the scene so the event, up to a two line label and a stacked facts line, ends above it.
  const lift = band ? 150 : 0;
  const logoTop = story ? 120 : 72;
  const logoH = 72;
  if (!behind) {
    const bandY = (story ? 1450 : 960) - lift;
    const s = story ? 350 : 280;
    const port = { x: MX, y: bandY - (story ? 190 : 150), s };
    const ring = { cx: port.x + s / 2, cy: port.y + s / 2, r: s / 2 + 34 };
    const room = { top: story ? 250 : 196, bottom: port.y - (story ? 82 : 66) };
    // The event's first line stands 30 px under the ring's foot (it was 12 in the YP comp, where
    // it grazed the ring), whatever the name column's height.
    const eventTop = port.y + s + 64;
    return {
      story, behind, logoTop, logoH, bandY, port, ring, room, eventTop,
      markR: story ? 42 : 34,
      under: { top: bandY + 22, eventRow: eventTop - (bandY + 22), col: s },
      who: { width: W - MX - (port.x + s + 44), max: story ? 56 : 44 },
      sparks: [[W - 120, (story ? 290 : 214), story ? 32 : 26, 'third'], [W - 70, story ? 760 : 560, story ? 12 : 10, 'p'], [W - 150, bandY - 70, story ? 11 : 9, 'p']],
      glow: { x: W - 40, y: 120, rx: 640, ry: story ? 760 : 560 },
      quote: { max: story ? 100 : 76, most: story ? 8 : 7 },
    };
  }
  // The portrait, its rings and the mark scale with the page and, under a partner band, shrink to
  // 84 per cent (a story 88) so the quote keeps its room. The dotted ring's top stands on the logo's
  // clear space (half the logo's height under it), not in it.
  const k = (story ? 1.28 : 1) * (band ? (story ? 0.88 : 0.84) : 1);
  const bandY = (story ? 1640 : 1096) - lift;
  const s = Math.round(296 * k);
  const rings = { fine: s / 2 + 40 * k, dots: s / 2 + 78 * k };
  const pc = { x: W / 2, y: Math.ceil(logoTop + logoH + 36 + rings.dots + 2) };
  const port = { x: (W - s) / 2, y: Math.round(pc.y - s / 2), s };
  // The giant mark stands at the left margin, centred on the portrait, and is as large as leaves it
  // 20 px clear of the dotted ring (its box never meets the ring).
  const markR = Math.max(30, Math.min(Math.round(74 * k), Math.floor((pc.x - rings.dots - 20 - MX) / 4.25)));
  const room = { top: Math.max(port.y + s + 44, Math.ceil(pc.y + rings.dots + 18)), bottom: bandY - (story ? 44 : 36) };
  return {
    story, behind, logoTop, logoH, bandY, port, pc, rings, room, markR,
    mark: { x: MX, y: Math.round(pc.y - 1.775 * markR) },
    eventTop: bandY + (story ? 54 : 44),
    who: { width: TEXT_W, max: story ? 56 : 44 },
    sparks: [[pc.x + s / 2 + 120 * k, pc.y - 96 * k, 26 * k, 'third'], [pc.x + s / 2 + 70 * k, pc.y + 128 * k, 10 * k, 'p'], [pc.x - s / 2 - 132 * k, pc.y + 112 * k, 9 * k, 'p']],
    glow: { x: pc.x, y: pc.y, rx: 660, ry: Math.round(520 * k) },
    quote: { max: story ? 88 : 68, most: story ? 7 : 6 },
  };
}

/**
 * The quote, split into fitted lines, its last sentence (or last clause) in the second tone.
 * Returns the HTML, the size and the number of lines.
 */
function quoteLines(source, box) {
  // A word of one or two letters stays with the word after it, so no line ends on "I" or "of".
  const text = source.replace(/(^|\s)([^\s]{1,2})\s+(?=\S)/g, '$1$2\u0000');
  const first = fitLines(text, box);
  // Even the lines out: the same number of lines, none longer than the balanced longest by more
  // than 4 per cent, the sum of squares of their gaps from the mean length least (a first line
  // of "Your first" over longer ones reads ragged).
  const words = first.lines.join(' ').split(/\s+/);
  const count = first.lines.length;
  const limit = Math.max(...first.lines.map((l) => l.length)) * 1.04;
  const len = (i, j) => words.slice(i, j).join(' ').length;
  const mean = len(0, words.length) / count;
  const memo = new Map();
  const best = (i, k) => {
    const key = `${i}:${k}`;
    if (memo.has(key)) return memo.get(key);
    let out = { cost: Infinity, cuts: [] };
    if (k === 1) {
      if (len(i, words.length) <= limit) out = { cost: (len(i, words.length) - mean) ** 2, cuts: [words.length] };
    } else {
      for (let j = i + 1; j <= words.length - (k - 1); j += 1) {
        if (len(i, j) > limit) break;
        const rest = best(j, k - 1);
        const cost = (len(i, j) - mean) ** 2 + rest.cost;
        if (cost < out.cost) out = { cost, cuts: [j, ...rest.cuts] };
      }
    }
    memo.set(key, out);
    return out;
  };
  const plan = best(0, count);
  const fitted = { size: first.size, lines: first.lines };
  if (plan.cost < Infinity) {
    let at = 0;
    fitted.lines = plan.cuts.map((c) => { const l = words.slice(at, c).join(' '); at = c; return l; });
  }
  // The tone takes the last sentence; with one sentence, its last clause after a comma,
  // when the toned tail and the lead before it are each a real phrase (three words or more).
  const tokens = (t) => t.split(/\s+/).length;
  const all = tokens(text);
  const sentences = text.split(/(?<=[.!?])\s+/);
  const clauses = text.split(/(?<=,)\s+/);
  const tail = sentences.length > 1 ? sentences[sentences.length - 1] : clauses.length > 1 ? clauses[clauses.length - 1] : '';
  const tailWords = tail ? tokens(tail) : 0;
  const toneFrom = tailWords >= 3 && all - tailWords >= 3 ? all - tailWords : Infinity;
  let n = 0;
  const html = fitted.lines
    .map((line) => {
      const words = line.split(/\s+/).map((w) => {
        const out = esc(w).replace(/\u0000/g, '&nbsp;');
        const tagged = n >= toneFrom ? `<b class="qt-tone">${out}</b>` : out;
        n += 1;
        return tagged;
      });
      return `<span>${words.join(' ')}</span>`;
    })
    .join('');
  return { html, size: fitted.size, lines: fitted.lines.length };
}

/** The portrait: a deep lit backdrop with the cut-out, on a solid lift block; or the photo, or the initials. */
function portrait(cctx, { x, y, s }, round) {
  const { copy: c, edit } = cctx;
  const shape = round ? 'qt-round' : 'qt-square';
  const kind = photoKind(c);
  const name = esc(c.name ?? 'Speaker');
  let inner = '';
  if (kind === 'cutout') {
    inner = `<img src="${esc(c.photo.src)}" alt="${name}"${edit('photo')} style="width: ${r2(s * 1.4)}px; height: ${r2(s * 1.75)}px; left: ${r2(-s * 0.2)}px; top: ${r2(-s * 0.17)}px">`;
  } else if (kind === 'photo') {
    inner = `<img class="qt-cover" src="${esc(c.photo.src)}" alt="${name}"${edit('photo')} style="object-position: ${focalPosition(c.photo, '50% 25%')}">`;
  } else if (monogramText(c.name)) {
    inner = `<b class="qt-mono" style="font-size: ${Math.round(s * 0.36)}px">${monogramText(c.name)}</b>`;
  }
  return `<div class="qt-port ${shape}" style="left: ${x}px; top: ${y}px; width: ${s}px; height: ${s}px"><i class="qt-lift"></i><div class="qt-pic">${inner}</div></div>`;
}

/** The words the poster quotes: the quote, else the talk's topic, and the edit path that holds them. */
const wordsOf = (c) => (str(c.quote) ? [str(c.quote), 'quote'] : [str(c.topic), 'topic']);

/** The quote mark as its own small SVG, for a mark that leads the quote in the flow. */
const markSvg = (r) => `<svg class="qt-mark-lead" viewBox="0 0 ${r2(4.25 * r)} ${r2(3.55 * r)}" width="${r2(4.25 * r)}" height="${r2(3.55 * r)}" aria-hidden="true"><path class="qt-mark" d="${quoteMark(0, 0, r)}"/></svg>`;

/** The page under everything: white, one soft glow, the tint band at the foot; `extra` is drawn on top. */
function ground(L, height, extra) {
  const { glow, bandY } = L;
  return `<div class="deco qt-scene" aria-hidden="true"><svg viewBox="0 0 ${W} ${height}" width="${W}" height="${height}">
<defs><radialGradient id="qt-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" style="stop-color: var(--t-glow-light-0)"/><stop offset="0.45" style="stop-color: var(--t-tint10)"/><stop offset="1" style="stop-color: #FFFFFF"/></radialGradient></defs>
<rect fill="#FFFFFF" x="0" y="0" width="${W}" height="${height}"/>
<ellipse fill="url(#qt-glow)" cx="${glow.x}" cy="${glow.y}" rx="${glow.rx}" ry="${glow.ry}"/>
<rect class="qt-band" x="0" y="${bandY}" width="${W}" height="${height - bandY}"/>
<line class="qt-band-edge" x1="0" y1="${bandY + 1}" x2="${W}" y2="${bandY + 1}"/>
${extra}
</svg></div>`;
}

const sparksSvg = (sparks, spark) => sparks.map(([x, y, r, kind]) => `<path class="qt-spark-${kind === 'third' ? spark : 'p'}" d="${sparkle(r2(x), r2(y), r2(r))}"/>`).join('');

/** The speaker's name, role and affiliation, with their edit tags. The name is a fit box of its own. */
function whoHtml(c, edit, fit, size, width) {
  const name = str(c.name);
  const lines = name ? Math.ceil((name.length * size * 0.6) / width) : 0;
  return {
    name: name ? fit(Math.ceil(Math.min(2, Math.max(1, lines)) * size * 1.1 + INK * size), 'qt-name', esc(name), 'p', undefined, 'name'): '',
    role: c.role ? `<p class="qt-role"${edit('role')}>${esc(c.role)}</p>` : '',
    aff: c.affiliation ? `<p class="qt-aff" data-cut="1" data-cut-field="affiliation"${edit('affiliation')}>${esc(c.affiliation)}</p>` : '',
    lines: Math.min(2, Math.max(1, lines)),
    size,
  };
}

/** The event, as the label and the facts line; '' when the brief has neither. */
function eventHtml(c, edit, cls, stack) {
  const meta = factsLine(c, edit, 'qt-meta', { stack });
  return c.eventTitle || meta ? `<div class="qt-event ${cls}">${c.eventTitle ? `<p class="label qt-label"${edit('eventTitle')}>${esc(c.eventTitle)}</p>` : ''}${meta}</div>` : '';
}

function render(cctx) {
  const { copy: c, theme, edit, fit, height: H } = cctx;
  const round = cctx.variant % 2 === 0;
  const L = quoteLayout(H, cctx.band, cctx.variant);
  const ink = quoteInks(theme);
  const spark = theme.third.toUpperCase() !== theme.second.toUpperCase() ? 'third' : 'p';
  const vars = `--qt-tone: ${ink.tone}; --qt-lead: var(--t-${leadTone(theme, ink.tone)}); --qt-label: ${ink.label}; --qt-core: var(--t-${backdropCore(theme)})`;
  const [words, wordsPath] = wordsOf(c);
  const lg = cctx.logo({ height: L.logoH, align: L.behind ? 'center' : 'start' });
  const story = L.story;
  const stack = factsStack(c, story ? 28 : 24, TEXT_W);
  const header = `<header class="top${L.behind ? '' : ' start'}" style="padding-top: ${L.logoTop}px">${lg.html}</header>`;
  const flowTop = L.logoTop + L.logoH;

  if (!L.behind) {
    const room = L.room;
    const roomH = room.bottom - room.top;
    const lead = 3.55 * L.markR + 34;
    const q = words ? quoteLines(words, { width: TEXT_W, height: roomH - lead, max: L.quote.max, most: L.quote.most, lh: 1.16, em: 0.5 }) : null;
    const quote = q ? fit(Math.ceil(q.lines * q.size * 1.16 + INK * q.size), 'qt-quote', q.html, 'blockquote', undefined, wordsPath): '';
    const scene = ground(L, H, `<circle class="qt-ring" cx="${L.ring.cx}" cy="${L.ring.cy}" r="${L.ring.r}"/>\n${sparksSvg(L.sparks, spark)}`);
    const who = whoHtml(c, edit, fit, Math.max(28, Math.min(L.who.max, Math.floor(L.who.width / (str(c.name).length * 0.6 || 1)))), L.who.width);
    const event = eventHtml(c, edit, 'qt-span', stack);
    return `${scene}
${portrait(cctx, L.port, round)}
${header}
<section class="qt-group qt-left" style="margin-top: ${room.top - flowTop}px; height: ${roomH}px; ${vars}; --qt-size: ${q ? q.size : 0}px">${markSvg(L.markR)}${quote}</section>
<section class="qt-under qt-left" style="margin-top: ${L.under.top - room.bottom}px; grid-template-columns: ${L.under.col}px 1fr; grid-template-rows: minmax(${L.under.eventRow}px, auto) auto; ${vars}; --qt-name: ${who.size}px">
  <div class="qt-who">${who.name}${who.role}${who.aff}</div>
  ${event}
</section>
${cctx.partners(lg.box)}`;
  }

  const roomH = L.room.bottom - L.room.top;
  const name = str(c.name);
  const nameSize = name ? Math.max(30, Math.min(L.who.max, Math.floor(TEXT_W / (name.length * 0.6)))) : 0;
  const who = whoHtml(c, edit, fit, nameSize || 30, TEXT_W);
  const whoH = (name ? 30 + Math.ceil(nameSize * 1.1 * who.lines) : 0) + (c.role ? 36 : 0) + (c.affiliation ? 30 : 0);
  const q = words ? quoteLines(words, { width: TEXT_W, height: roomH - whoH, max: L.quote.max, most: L.quote.most, lh: 1.16, em: 0.5 }) : null;
  const quote = q ? fit(Math.ceil(q.lines * q.size * 1.16 + INK * q.size), 'qt-quote', q.html, 'blockquote', undefined, wordsPath): '';
  const scene = ground(L, H, `<circle class="qt-ring" cx="${L.pc.x}" cy="${L.pc.y}" r="${L.rings.fine}"/>
<circle class="qt-ring-dots" cx="${L.pc.x}" cy="${L.pc.y}" r="${L.rings.dots}"/>
<path class="qt-mark" d="${quoteMark(L.mark.x, L.mark.y, L.markR)}"/>
${sparksSvg(L.sparks, spark)}`);
  const event = eventHtml(c, edit, 'qt-centre', stack);
  return `${scene}
${header}
${portrait(cctx, L.port, round)}
<section class="qt-group qt-centre" style="margin-top: ${L.room.top - flowTop}px; height: ${roomH}px; ${vars}; --qt-size: ${q ? q.size : 0}px; --qt-name: ${who.size}px">
  ${quote}
  ${who.name || who.role || who.aff ? `<div class="qt-who">${who.name}${who.role}${who.aff}</div>` : ''}
</section>
${event ? `<div class="qt-eventwrap" style="margin-top: ${L.eventTop - L.room.bottom}px; ${vars}">${event}</div>` : ''}
${cctx.partners(lg.box)}`;
}

export const concept = {
  id: 'quote',
  name: 'Quote',
  idea: "The speaker's own words are the poster: a bold quote mark, the quote set large, the portrait beside it.",
  templates: ['person'],
  grounds: ['light'],
  needs: { person: { needsPhoto: true, needsQuote: true } },
  variants: 4,
  css: `
.qt-band { fill: var(--t-tint10); }
.qt-band-edge { stroke: var(--t-tint20); stroke-width: 2; }
.qt-ring { fill: none; stroke: var(--t-tint20); stroke-width: 2; }
.qt-ring-dots { fill: none; stroke: var(--t-tint20); stroke-width: 4; stroke-dasharray: 1 14; stroke-linecap: round; }
.qt-mark { fill: var(--t-second); }
.qt-spark-third { fill: var(--t-third); }
.qt-spark-p { fill: var(--t-primary); }

.flyer > .deco.qt-scene { width: var(--w); height: var(--h); }
.qt-left { flex: none; width: 100%; text-align: left; align-items: flex-start; }
.qt-centre { text-align: center; align-items: center; }

.qt-group { flex: none; width: 100%; display: flex; flex-direction: column; justify-content: center; }
.qt-mark-lead { flex: none; margin-bottom: 34px; }
.qt-quote { font-size: var(--qt-size); display: flex; flex-direction: column; font-weight: 600; letter-spacing: -.018em; line-height: 1.16; color: var(--qt-lead); max-width: 100%; }
.qt-quote span { display: block; white-space: nowrap; }
.qt-centre .qt-quote { align-items: center; }
.qt-quote .qt-tone { font-weight: 600; color: var(--qt-tone); }

.flyer > .qt-port { position: absolute; }
.qt-lift { position: absolute; left: 16px; top: 16px; width: 100%; height: 100%; background: var(--t-tint20); }
.qt-pic { position: relative; width: 100%; height: 100%; overflow: hidden; border: 8px solid #FFFFFF; background: radial-gradient(circle at 50% 34%, var(--qt-core) 0%, var(--t-deep) 78%); display: flex; align-items: center; justify-content: center; }
.qt-pic img { position: absolute; display: block; max-width: none; object-fit: contain; object-position: 50% 0; }
.qt-pic img.qt-cover { left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }
.qt-round .qt-lift, .qt-round .qt-pic { border-radius: 50%; }
.qt-square .qt-lift, .qt-square .qt-pic { border-radius: 30px; }
.qt-mono { font-weight: 800; letter-spacing: -.03em; line-height: 1; color: #FFFFFF; }

.qt-who { display: flex; flex-direction: column; min-width: 0; }
.qt-centre .qt-who { align-items: center; margin-top: 30px; }
.qt-under { display: grid; column-gap: 44px; }
.qt-under .qt-who { grid-column: 2; grid-row: 1; color: var(--t-deep); }
.qt-under .qt-event { grid-column: 1 / span 2; grid-row: 2; }
.qt-name { font-size: var(--qt-name); font-weight: 800; letter-spacing: -.02em; line-height: 1.1; color: var(--t-deep); text-wrap: balance; }
.qt-role { margin-top: 8px; font-size: 24px; font-weight: 600; line-height: 1.3; color: var(--qt-label); text-wrap: balance; }
.qt-aff { margin-top: 6px; font-size: 21px; line-height: 1.3; color: var(--t-deep); }

.qt-eventwrap { flex: none; width: 100%; display: flex; justify-content: center; }
.qt-event { display: flex; flex-direction: column; color: var(--t-deep); }
.qt-label { color: var(--qt-label); text-wrap: balance; }
.qt-left .label { padding-left: 0; }
.qt-meta { margin-top: 10px; font-size: 24px; font-weight: 600; line-height: 1.35; color: var(--t-deep); display: flex; align-items: center; gap: 4px 14px; flex-wrap: wrap; }
.qt-centre .qt-meta { justify-content: center; }
.qt-meta i { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--qt-label); }
.qt-meta.stack { flex-direction: column; align-items: flex-start; gap: 4px; }
.qt-centre .qt-meta.stack { align-items: center; }
.qt-meta-row { display: flex; align-items: center; gap: 4px 14px; flex-wrap: wrap; }
.qt-centre .qt-meta-row { justify-content: center; }

.s-story .qt-mark-lead { margin-bottom: 44px; }
.s-story .qt-role { margin-top: 10px; font-size: 30px; }
.s-story .qt-aff { font-size: 26px; }
.s-story .qt-meta { margin-top: 12px; font-size: 28px; }
`,
  render,
};
