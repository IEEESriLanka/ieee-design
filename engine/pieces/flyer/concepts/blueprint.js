// Blueprint (spec 6.2, row 5): drafting grid and dimension lines; for technical workshops
// and build nights. The flyer is a drawing sheet: a fine drafting grid on the deep ground,
// lit from the upper right, a sheet border with zone marks, a construction drawing of a
// link (two bosses, their tangents and centre lines), and the title measured by a dimension
// line whose arrowheads are the one accent in the theme's second colour. The facts sit in
// the sheet's title block, ruled like a drawing's, with the QR in its last cell; each cell
// is marked by its icon. A kicker the brief sets stands top right, where a sheet carries its
// number.
//
// White type stands on the glow, so any glow stop that fails AA with white (teal's brightest
// shades) is held to the dark glow's core (`whiteStops`), and the secondary type turns white
// where the theme's on-dark would fall under AA on it (`softInk`). The major grid lines and the
// centre lines run behind the type, so they hold AA with white too (teal's border shade does
// not; its surface shade does).
//
// Print safe: the grid is opaque lines in two fixed shades between --t-deep and the
// border shade (a grid needs both directions, and two opaque gradient layers would hide
// one another, so it is drawn as SVG lines); the glow is an opaque radial gradient that
// ends exactly on --t-deep; the title block is an opaque deep panel.
//
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: a taller sheet with more zones, a larger construction drawing in the band the
// extra height opens above the title, a larger title, and a deeper title block with a larger
// QR. A partner band (150 px) lifts the title block 64 px clear of it, the sheet's border ends
// above it, and the drawing gives up the height.
//
// Variation axes (4 variants): a 40 px grid (0, 1) or a 60 px grid (2, 3); the dimension
// line horizontal over the title (even) or vertical beside it (odd).
import { contrast, fitLines, r2, softInk, whiteStops } from './parts.js';
import { esc, icon } from '../../../parts.js';
import { INK, linkSegments, toneHtml, toneSize, twoTone } from './type.js';

const W = 1080;
const MX = 72;
const SHEET = 36; // the sheet border's inset

const stopsOf = (stops) => stops.map(([o, v]) => `<stop offset="${o}" style="stop-color: var(--t-${v})"/>`).join('');
const GLOW = [[0, 'glow-dark-0'], [0.35, 'glow-dark-3'], [0.65, 'glow-dark-2'], [1, 'deep']];

/** The drafting grid: minor lines every `g`, major every `major`, from the margin, down to `bottom`. */
function grid(g, major, bottom) {
  let minor = '';
  let maj = '';
  for (let x = MX % g; x <= W; x += g) {
    const line = `M${x} ${SHEET}V${bottom}`;
    if ((x - MX) % major === 0) maj += line;
    else minor += line;
  }
  for (let y = MX % g; y <= bottom; y += g) {
    const line = `M${SHEET} ${y}H${W - SHEET}`;
    if ((y - MX) % major === 0) maj += line;
    else minor += line;
  }
  return `<path class="bp-minor" d="${minor}"/><path class="bp-major" d="${maj}"/>`;
}

/**
 * The sheet border with its zone marks: numbers along the top (and the foot, when nothing
 * covers it), letters up the sides, one zone letter for about every 183 px of height.
 */
function sheet(bottom, footMarks) {
  const zx = 6;
  const zy = Math.max(7, Math.round((bottom - SHEET) / 183));
  let ticks = '';
  let marks = '';
  for (let i = 1; i < zx; i += 1) {
    const x = r2(SHEET + ((W - 2 * SHEET) * i) / zx);
    ticks += `M${x} ${SHEET}V${SHEET + 14}M${x} ${bottom}V${bottom - 14}`;
  }
  for (let i = 0; i < zx; i += 1) {
    const x = r2(SHEET + ((W - 2 * SHEET) * (i + 0.5)) / zx);
    marks += `<text x="${x}" y="${SHEET - 12}">${i + 1}</text>${footMarks ? `<text x="${x}" y="${bottom + 24}">${i + 1}</text>` : ''}`;
  }
  for (let i = 1; i < zy; i += 1) {
    const y = r2(SHEET + ((bottom - SHEET) * i) / zy);
    ticks += `M${SHEET} ${y}H${SHEET + 14}M${W - SHEET} ${y}H${W - SHEET - 14}`;
  }
  for (let i = 0; i < zy; i += 1) {
    const y = r2(SHEET + ((bottom - SHEET) * (i + 0.5)) / zy + 5);
    const ch = String.fromCharCode(65 + i);
    marks += `<text x="${SHEET / 2}" y="${y}">${ch}</text><text x="${W - SHEET / 2}" y="${y}">${ch}</text>`;
  }
  return `<rect class="bp-sheet" x="${SHEET}" y="${SHEET}" width="${W - 2 * SHEET}" height="${bottom - SHEET}"/>
<path class="bp-sheet" d="${ticks}"/><g class="bp-zone">${marks}</g>`;
}

/**
 * A dimension line that measures the title exactly: it is laid out in the page beside the
 * title's own box, so its arrowheads land on the title's edges whatever the copy. The
 * label is the event's time, set in a break at the line's middle (no label without one). A
 * vertical line is only as long as the title is high, so the label steps down in size to fit
 * between the arrowheads, and past that it keeps its first part ("2.00 PM" of "2.00 PM TO
 * 5.00 PM"), so the line never runs through it.
 */
function dimension(label, vertical, titleH, edit) {
  const head = (rot) => `<svg class="bp-head" viewBox="-1 -1 34 24" width="34" height="24" style="transform: rotate(${rot}deg)" aria-hidden="true"><polygon class="bp-arrow" points="0,11 32,0 32,22"/></svg>`;
  let text = String(label ?? '').trim();
  let style = '';
  if (vertical && text) {
    // The line's length less its two arrowheads and a short run of line at each end.
    const room = titleH - 4 - 48 - 28;
    const sizes = [[17, 0.22, 16], [15, 0.14, 12], [13, 0.1, 10]];
    const need = (t, [size, track, pad]) => t.length * size * (0.6 + track) + 2 * pad;
    const fits = (t) => sizes.find((sz) => need(t, sz) <= room);
    if (!fits(text)) text = text.split(/\s+to\s+/i)[0];
    const [size, track, pad] = fits(text) ?? sizes[sizes.length - 1];
    style = ` style="font-size: ${size}px; letter-spacing: ${track}em; padding: ${pad}px 0"`;
  }
  const mid = text ? `<i class="bp-run"></i><span class="bp-dim-label"${style}${edit('time')}>${esc(text)}</span><i class="bp-run"></i>` : '<i class="bp-run"></i>';
  return `<div class="bp-dim bp-dim-${vertical ? 'v' : 'h'}">
  <i class="bp-ext bp-ext-a"></i><i class="bp-ext bp-ext-b"></i>
  ${head(vertical ? 90 : 0)}${mid}${head(vertical ? -90 : 180)}
</div>`;
}

/**
 * The construction drawing: a link, a drafting class's first exercise. Two bosses on one
 * centre line joined by their outer tangents, each with a bore; dash-dot centre lines
 * through both, a 45 degree radius on the large boss and centre marks at the bores.
 */
function construction(c1, rA, c2, rB, markCls, ext) {
  const nx = (rA - rB) / (c2.x - c1.x);
  const ny = Math.sqrt(1 - nx * nx);
  const tangent = (sy) => `M${r2(c1.x + rA * nx)} ${r2(c1.y + sy * rA * ny)}L${r2(c2.x + rB * nx)} ${r2(c2.y + sy * rB * ny)}`;
  const k = rB * Math.SQRT1_2;
  const cross = (p, a) => `M${p.x - a} ${p.y}H${p.x + a}M${p.x} ${p.y - a}V${p.y + a}`;
  return `<circle class="bp-draw" cx="${c1.x}" cy="${c1.y}" r="${rA}"/>
<circle class="bp-draw" cx="${c2.x}" cy="${c2.y}" r="${rB}"/>
<path class="bp-draw" d="${tangent(-1)}${tangent(1)}"/>
<circle class="bp-draw-dash" cx="${c1.x}" cy="${c1.y}" r="${r2(rA * 0.45)}"/>
<circle class="bp-draw-dash" cx="${c2.x}" cy="${c2.y}" r="${r2(rB * 0.62)}"/>
<circle class="bp-draw" cx="${c2.x}" cy="${c2.y}" r="${r2(rB * 0.2)}"/>
<path class="bp-centre" d="M${c1.x - rA - ext} ${c1.y}H${c2.x + rB + ext}M${c1.x} ${c1.y - rA - ext}V${c1.y + rA + ext}M${c2.x} ${c2.y - rB - ext}V${c2.y + rB + ext}"/>
<path class="bp-draw" d="M${c2.x} ${c2.y}L${r2(c2.x + k)} ${r2(c2.y - k)}"/>
<path class="${markCls}" d="${cross(c2, 14)}${cross(c1, 10)}"/>`;
}

function render(cctx) {
  const { copy: c, theme, edit, fit, headline, height: H } = cctx;
  const story = H > 1350;
  const g = cctx.variant < 2 ? 40 : 60;
  const major = g === 40 ? 200 : 240;
  const vertical = cctx.variant % 2 === 1;
  const third = contrast(theme.third, theme.deep) >= 2.5 ? 'bp-mark-3' : 'bp-mark-2';
  const soft = softInk(theme);
  const line = contrast(theme.borderDark, '#FFFFFF') >= 4.5 ? 'border-dark' : 'surface-dark';

  const logoTop = story ? 120 : 72;
  const lg = cctx.logo({ height: 64, align: 'start' });
  const kicker = c.kicker
    ? `<p class="label bp-kicker" style="max-width: ${Math.max(200, Math.floor(W - 2 * MX - lg.box.width - lg.clear - 24))}px"${edit('kicker')}>${esc(c.kicker)}</p>`
    : '';
  const header = `<header class="top start bp-top" style="padding-top: ${logoTop}px; --bp-soft: ${soft}">${lg.html}${kicker}</header>`;

  // The title block's cells: the date, the time, the venue and how to register, two to a row,
  // and the QR in a column of its own.
  const rowH = story ? 165 : 130;
  const cells = [
    c.date && ['calendar', fitVal('date', esc(c.date))],
    c.time && ['clock', fitVal('time', esc(c.time))],
    c.venue && ['pin', fitVal('venue', esc(c.venue))],
    (c.cta || c.link) && ['arrow', fitVal(undefined, `${c.cta ? `<b${edit('cta')}>${esc(c.cta)}</b>` : ''}${c.link ? `<span class="bp-sub"${edit('link')}>${linkSegments(c.link, 'bp-seg')}</span>` : ''}`, ' bp-reg')],
  ].filter(Boolean);
  const rows = Math.max(1, Math.ceil(cells.length / 2));
  const qrSize = story ? 190 : 150;
  const blockH = Math.max(rows * rowH, c.qr ? qrSize + 60 : 0);
  // Each value fills its cell's height at most, shrinking only when it must (a long venue).
  function fitVal(path, html, cls = '') {
    return fit(rowH - (story ? 52 : 40), `bp-val${cls}`, html, 'div', undefined, path);
  }
  const cols = cells.length > 1 ? 2 : 1;
  const block = cells.length || c.qr
    ? `<section class="bp-block" style="height: ${blockH}px; grid-template-columns: ${cols === 2 ? '1.3fr 1fr' : '1fr'}${c.qr ? ' auto' : ''}; grid-template-rows: repeat(${rows}, 1fr)">
  ${cells.map(([glyph, html], i) => {
    const last = Math.floor(i / cols) === rows - 1;
    const edge = (i % cols === cols - 1 || i === cells.length - 1) && !c.qr;
    return `<div class="bp-cell${last ? ' bp-last' : ''}${edge ? ' bp-edge' : ''}">${icon(glyph)}${html}</div>`;
  }).join('\n  ')}
  ${c.qr ? `<div class="bp-qrcell" style="grid-row: 1 / span ${rows}; grid-column: ${cols + 1}"><div class="bp-qr"${edit('qr')}><img src="${esc(c.qr.src)}" alt=""></div></div>` : ''}
</section>`
    : '';

  // Where things stand: the block on the foot (64 px above a partner band), the copy 64 px
  // over it, the title measured above the description, the drawing in the band left above.
  const blockBottom = H - (cctx.band ? cctx.band + 64 : story ? 120 : 72);
  const blockTop = blockBottom - (block ? blockH : 0);
  const copyBottom = blockTop - (block ? 64 : 0);
  const left = vertical ? MX + 64 : MX;
  const width = W - MX - left;
  const descFs = story ? 32 : 28;
  const descLines = c.description ? Math.min(story ? 5 : 4, Math.ceil((c.description.length * descFs * 0.5) / (story ? 860 : 760))) : 0;
  const descMax = descLines ? Math.ceil(descLines * descFs * 1.42 + INK * descFs) : 0;
  const zone = logoTop + lg.box.height + lg.clear;
  const bandTop = zone + 8;
  const dimGap = vertical ? 40 : 100;
  // The title takes up to its full budget, leaving the drawing at least 200 px (story 300).
  const titleBudget = Math.max(120, Math.min(story ? 470 : 330, copyBottom - (descMax ? descMax + 30 : 0) - dimGap - bandTop - (story ? 300 : 200)));
  const tl = twoTone(c, { first: 'bp-l1', second: 'bp-tone' });
  const size = toneSize(tl.lines, { width, height: titleBudget, max: story ? 156 : 132, most: 3 });
  const titleLines = tl.lines.reduce((n, l) => n + fitLines(l.text.replace(/\u00a0/g, '_'), { width, height: titleBudget, max: size, most: 3, lh: 0.96 }).lines.length, 0);
  const titleH = Math.min(titleBudget, Math.round(titleLines * size * 0.96));
  const titleTop = copyBottom - (descMax ? descMax + 30 : 0) - titleH;
  const title = fit(titleBudget + INK * size, 'hero bp-title', toneHtml(tl, edit, headline), 'h1', undefined, c.accent ? undefined : 'title');
  const desc = c.description ? fit(descMax, 'bp-desc', esc(c.description), 'p', undefined, 'description') : '';

  // The construction drawing fills the band between the logo and the dimension line.
  const bandBottom = titleTop - dimGap;
  const half = Math.floor((bandBottom - bandTop) / 2);
  const rB = Math.max(60, Math.min(story ? 210 : 170, half - 8));
  const ext = Math.max(12, Math.min(44, half - rB));
  const rA = Math.round(rB * 0.56);
  const cy = Math.round((bandTop + bandBottom) / 2);
  const c2 = { x: W - MX - 64 - rB, y: cy };
  const c1 = { x: MX + 110 + rA, y: cy };

  const sheetBottom = cctx.band ? H - cctx.band - 24 : H - SHEET;
  const scene = `<div class="deco bp-scene" aria-hidden="true"><svg style="--bp-line: var(--t-${line})" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs><radialGradient id="bp-glow">${stopsOf(whiteStops(theme, GLOW))}</radialGradient></defs>
<ellipse fill="url(#bp-glow)" cx="${c2.x}" cy="${cy}" rx="760" ry="${story ? 860 : 700}"/>
${grid(g, major, sheetBottom)}
${sheet(sheetBottom, !cctx.band)}
${construction(c1, rA, c2, rB, third, ext)}
</svg></div>`;

  const copy = `<section class="bp-copy" style="padding-left: ${left - MX}px; margin-bottom: ${block ? 64 : H - 56 - blockBottom}px; --bp-soft: ${soft}; --bp-title: ${size}px">
  <div class="bp-measure">
    ${dimension(c.time, vertical, titleH, edit)}
    ${title}
  </div>
  ${desc}
</section>`;
  const foot = block.replace('<section class="bp-block" style="', `<section class="bp-block" style="margin-bottom: ${H - 56 - blockBottom}px; `);

  return `${scene}
${header}
${copy}
${foot}
${cctx.partners(lg.box)}`;
}

export const concept = {
  id: 'blueprint',
  name: 'Blueprint',
  idea: 'Drafting grid and dimension lines; for technical workshops and build nights.',
  templates: ['event'],
  grounds: ['dark'],
  needs: {},
  variants: 4,
  css: `
.flyer > .deco.bp-scene { width: var(--w); height: var(--h); }
.bp-minor { fill: none; stroke: var(--t-surface-dark); stroke-width: 1; }
.bp-major { fill: none; stroke: var(--bp-line); stroke-width: 1.5; }
.bp-sheet { fill: none; stroke: var(--t-on-dark); stroke-width: 2; }
.bp-zone text { fill: var(--t-on-dark); font-family: "Open Sans", sans-serif; font-size: 13px; font-weight: 700; text-anchor: middle; letter-spacing: .1em; }
.bp-draw { fill: none; stroke: var(--t-on-dark); stroke-width: 1.5; }
.bp-draw-dash { fill: none; stroke: var(--t-on-dark); stroke-width: 1.5; stroke-dasharray: 10 8; }
.bp-centre { fill: none; stroke: var(--bp-line); stroke-width: 1.5; stroke-dasharray: 34 8 6 8; }
.bp-mark-3 { fill: none; stroke: var(--t-third); stroke-width: 3; }
.bp-mark-2 { fill: none; stroke: var(--t-second); stroke-width: 3; }
.bp-arrow { fill: var(--t-second); stroke: var(--t-on-dark); stroke-width: 1.5; stroke-linejoin: round; }

.flyer.concept > .top.bp-top { align-items: center; }
.bp-kicker { margin-left: auto; padding-left: 32px; text-align: right; color: var(--bp-soft); text-wrap: balance; }

.bp-copy { flex: 1 1 auto; width: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: flex-start; text-align: left; }
.bp-measure { position: relative; max-width: 100%; }
.bp-dim { position: absolute; display: flex; align-items: center; }
.bp-dim-h { left: 0; right: 0; top: -58px; height: 20px; flex-direction: row; }
.bp-dim-v { top: 4px; bottom: 0; left: -66px; width: 20px; flex-direction: column; }
.bp-head { flex: none; display: block; }
.bp-run { flex: 1; display: block; background: var(--t-on-dark); }
.bp-dim-h .bp-run { height: 2px; }
.bp-dim-v .bp-run { width: 2px; }
.bp-dim-label { flex: none; padding: 0 16px; font-size: 17px; font-weight: 700; letter-spacing: .22em; text-transform: uppercase; line-height: 1; color: var(--bp-soft); white-space: nowrap; }
.bp-dim-v .bp-dim-label { padding: 16px 0; writing-mode: vertical-rl; transform: rotate(180deg); }
.bp-ext { position: absolute; display: block; background: var(--t-on-dark); }
.bp-dim-h .bp-ext { top: -6px; width: 1.5px; height: 50px; }
.bp-dim-h .bp-ext-a { left: -1px; }
.bp-dim-h .bp-ext-b { right: -1px; }
.bp-dim-v .bp-ext { left: -6px; height: 1.5px; width: 62px; }
.bp-dim-v .bp-ext-a { top: -1px; }
.bp-dim-v .bp-ext-b { bottom: -1px; }
.bp-title { display: block; font-size: var(--bp-title); color: #FFFFFF; max-width: 100%; }
.bp-title .bp-tone { color: var(--bp-soft); }
.bp-desc { margin-top: 30px; max-width: 760px; font-size: 28px; line-height: 1.42; color: #FFFFFF; text-wrap: pretty; }

.bp-block { flex: none; width: 100%; display: grid; background: var(--t-deep); border: 2px solid var(--t-on-dark); text-align: left; }
.bp-cell { display: flex; align-items: flex-start; gap: 14px; padding: 20px 24px; min-width: 0; border-right: 1.5px solid var(--t-border-dark); border-bottom: 1.5px solid var(--t-border-dark); }
.bp-cell.bp-last { border-bottom: 0; }
.bp-cell.bp-edge { border-right: 0; }
.bp-cell .icon { flex: none; width: 24px; height: 24px; margin-top: 3px; stroke: var(--t-on-dark); stroke-width: 2; }
.bp-val { min-width: 0; font-size: 24px; font-weight: 700; line-height: 1.28; color: #FFFFFF; text-wrap: balance; }
.bp-reg { display: flex; flex-direction: column; gap: 6px; }
.bp-reg b { font-weight: 700; text-wrap: balance; }
.bp-sub { font-size: .8em; font-weight: 600; line-height: 1.3; color: var(--t-on-dark); }
.bp-seg { white-space: nowrap; }
.bp-qrcell { display: flex; align-items: center; justify-content: center; padding: 20px; }
.bp-qr { background: #FFFFFF; padding: 10px; }
.bp-qr img { width: 150px; height: 150px; image-rendering: pixelated; }

.s-story .bp-kicker { font-size: 22px; }
.s-story .bp-desc { max-width: 860px; font-size: 32px; }
.s-story .bp-cell { padding: 26px 28px; gap: 16px; }
.s-story .bp-cell .icon { width: 28px; height: 28px; }
.s-story .bp-val { font-size: 28px; }
.s-story .bp-dim-label { font-size: 20px; }
.s-story .bp-qr img { width: 190px; height: 190px; }
`,
  render,
};
