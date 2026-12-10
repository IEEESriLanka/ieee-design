// Blueprint (spec 6.2, row 5): drafting grid and dimension lines; for technical workshops
// and build nights. The flyer is a drawing sheet: a fine drafting grid on the deep ground,
// lit from the upper right, a sheet border with zone marks, a construction drawing of a
// link (two bosses, their tangents and centre lines), and the title measured by a
// dimension line whose arrowheads are the one accent in the theme's second colour. The
// facts sit in the sheet's title block, ruled like a drawing's, with the QR in its last
// cell.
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
// Variation axes (4 variants): a 40 px grid (0, 1) or a 60 px grid (2, 3); the dimension
// line horizontal over the title (even) or vertical beside it (odd).
import { contrast, esc, fitLines, r2, softInk, whiteStops } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
const MX = 72;
const SHEET = 36; // the sheet border's inset

const stopsOf = (stops) => stops.map(([o, v]) => `<stop offset="${o}" style="stop-color: var(--t-${v})"/>`).join('');
const GLOW = [[0, 'glow-dark-0'], [0.35, 'glow-dark-3'], [0.65, 'glow-dark-2'], [1, 'deep']];

/** The drafting grid: minor lines every `g`, major every `major`, from the margin. */
function grid(g, major) {
  let minor = '';
  let maj = '';
  for (let x = MX % g; x <= W; x += g) {
    const line = `M${x} ${SHEET}V${H - SHEET}`;
    if ((x - MX) % major === 0) maj += line;
    else minor += line;
  }
  for (let y = MX % g; y <= H; y += g) {
    const line = `M${SHEET} ${y}H${W - SHEET}`;
    if ((y - MX) % major === 0) maj += line;
    else minor += line;
  }
  return `<path class="bp-minor" d="${minor}"/><path class="bp-major" d="${maj}"/>`;
}

/** The sheet border with its zone marks: numbers along the top and foot, letters up the sides. */
function sheet() {
  const zx = 6;
  const zy = 7;
  let ticks = '';
  let marks = '';
  for (let i = 1; i < zx; i += 1) {
    const x = r2(SHEET + ((W - 2 * SHEET) * i) / zx);
    ticks += `M${x} ${SHEET}V${SHEET + 14}M${x} ${H - SHEET}V${H - SHEET - 14}`;
  }
  for (let i = 0; i < zx; i += 1) {
    const x = r2(SHEET + ((W - 2 * SHEET) * (i + 0.5)) / zx);
    marks += `<text x="${x}" y="${SHEET - 12}">${i + 1}</text><text x="${x}" y="${H - SHEET + 24}">${i + 1}</text>`;
  }
  for (let i = 1; i < zy; i += 1) {
    const y = r2(SHEET + ((H - 2 * SHEET) * i) / zy);
    ticks += `M${SHEET} ${y}H${SHEET + 14}M${W - SHEET} ${y}H${W - SHEET - 14}`;
  }
  for (let i = 0; i < zy; i += 1) {
    const y = r2(SHEET + ((H - 2 * SHEET) * (i + 0.5)) / zy + 5);
    const ch = String.fromCharCode(65 + i);
    marks += `<text x="${SHEET / 2}" y="${y}">${ch}</text><text x="${W - SHEET / 2}" y="${y}">${ch}</text>`;
  }
  return `<rect class="bp-sheet" x="${SHEET}" y="${SHEET}" width="${W - 2 * SHEET}" height="${H - 2 * SHEET}"/>
<path class="bp-sheet" d="${ticks}"/><g class="bp-zone">${marks}</g>`;
}

/**
 * A dimension line that measures the title exactly: it is laid out in the page beside the
 * title's own box, so its arrowheads land on the title's edges whatever the copy. The
 * label is the event's time, set in a break at the line's middle. A vertical line is only as
 * long as the title is high, so the label steps down in size to fit between the arrowheads,
 * and past that it keeps its first part ("2.00 PM" of "2.00 PM TO 5.00 PM"), so the line
 * never runs through it.
 */
function dimension(label, vertical, titleH) {
  const head = (rot) => `<svg class="bp-head" viewBox="-1 -1 34 24" width="34" height="24" style="transform: rotate(${rot}deg)" aria-hidden="true"><polygon class="bp-arrow" points="0,11 32,0 32,22"/></svg>`;
  let text = String(label ?? '');
  let style = '';
  if (vertical) {
    // The line's length less its two arrowheads and a short run of line at each end.
    const room = titleH - 4 - 48 - 28;
    const sizes = [[17, 0.22, 16], [15, 0.14, 12], [13, 0.1, 10]];
    const need = (t, [size, track, pad]) => t.length * size * (0.6 + track) + 2 * pad;
    const fits = (t) => sizes.find((sz) => need(t, sz) <= room);
    if (!fits(text)) text = text.split(/\s+to\s+/i)[0];
    const [size, track, pad] = fits(text) ?? sizes[sizes.length - 1];
    style = ` style="font-size: ${size}px; letter-spacing: ${track}em; padding: ${pad}px 0"`;
  }
  return `<div class="bp-dim bp-dim-${vertical ? 'v' : 'h'}" aria-hidden="true">
  <i class="bp-ext bp-ext-a"></i><i class="bp-ext bp-ext-b"></i>
  ${head(vertical ? 90 : 0)}<i class="bp-run"></i><span class="bp-dim-label"${style}>${esc(text)}</span><i class="bp-run"></i>${head(vertical ? -90 : 180)}
</div>`;
}

/**
 * The construction drawing: a link, a drafting class's first exercise. Two bosses on one
 * centre line joined by their outer tangents, each with a bore; dash-dot centre lines
 * through both, a 45 degree radius on the large boss and centre marks at the bores.
 */
function construction(c1, rA, c2, rB, markCls) {
  const nx = (rA - rB) / (c2.x - c1.x);
  const ny = Math.sqrt(1 - nx * nx);
  const tangent = (sy) => `M${r2(c1.x + rA * nx)} ${r2(c1.y + sy * rA * ny)}L${r2(c2.x + rB * nx)} ${r2(c2.y + sy * rB * ny)}`;
  const k = rB * Math.SQRT1_2;
  const ext = 44;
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

export const concept = {
  id: 'blueprint',
  name: 'Blueprint',
  idea: 'Drafting grid and dimension lines; for technical workshops and build nights.',
  templates: ['event'],
  ground: 'dark',
  needs: [],
  variants: 4,
  css: `
.flyer { --logo-h: 64px; }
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
.bp-measure { position: relative; }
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

.bp-logo { position: absolute; left: 72px; top: 72px; }
.bp-sheetno { position: absolute; right: 72px; top: 90px; color: var(--bp-soft); padding-left: 0; }
.bp-copy { position: absolute; display: flex; flex-direction: column; justify-content: flex-end; align-items: flex-start; text-align: left; }
.bp-title { display: flex; flex-direction: column; align-items: flex-start; color: #FFFFFF; }
.bp-title span { display: block; white-space: nowrap; }
.bp-title .bp-tone { color: var(--bp-soft); }
.bp-desc { margin-top: 30px; font-size: 28px; line-height: 1.42; color: #FFFFFF; max-width: 760px; text-wrap: pretty; }

.bp-block { position: absolute; left: 72px; right: 72px; bottom: 72px; display: grid; grid-template-columns: 1.3fr 1fr auto; grid-template-rows: auto auto; background: var(--t-deep); border: 2px solid var(--t-on-dark); text-align: left; }
.bp-cell { display: flex; flex-direction: column; justify-content: center; gap: 8px; padding: 20px 24px; min-width: 0; border-right: 1.5px solid var(--t-border-dark); border-bottom: 1.5px solid var(--t-border-dark); }
.bp-cell.bp-r2 { border-bottom: 0; }
.bp-cell .label { padding-left: 0; font-size: 15px; color: var(--t-on-dark); }
.bp-cell b { font-size: 24px; font-weight: 700; line-height: 1.28; color: #FFFFFF; text-wrap: balance; }
.bp-cell span { font-size: 19px; font-weight: 600; line-height: 1.3; color: var(--t-on-dark); }
.bp-qrcell { grid-row: 1 / span 2; grid-column: 3; display: flex; align-items: center; justify-content: center; padding: 20px; }
.bp-qr { background: #FFFFFF; padding: 10px; }
.bp-qr img { width: 150px; height: 150px; image-rendering: pixelated; }
`,
  render(ctx) {
    const c = ctx.copy;
    const g = ctx.variant < 2 ? 40 : 60;
    const major = g === 40 ? 200 : 240;
    const vertical = ctx.variant % 2 === 1;
    const third = contrast(ctx.theme.third, ctx.theme.deep) >= 2.5 ? 'bp-mark-3' : 'bp-mark-2';

    // The copy is set on the left margin (or past the vertical dimension) and sits on the
    // title block; the title is measured by the dimension line.
    const blockTop = H - 72 - 250;
    const left = vertical ? MX + 64 : MX;
    const width = W - MX - left;
    const fit = fitLines(c.title, { width, height: 330, max: 132, most: 3 });
    const half = Math.ceil(fit.lines.length / 2);
    const title = fit.lines.map((l, i) => `<span class="${i >= half ? 'bp-tone' : ''}">${esc(l)}</span>`).join('');
    const descLines = Math.ceil((c.description.length * 28 * 0.5) / 760);
    const copyBottom = blockTop - 64;
    const titleH = Math.round(fit.lines.length * fit.size * 0.96);
    const titleTop = copyBottom - (30 + descLines * 40) - titleH;
    // The construction drawing fills the band between the logo and the dimension line.
    const bandTop = 176;
    const bandBottom = titleTop - (vertical ? 40 : 100);
    const rB = Math.max(110, Math.min(170, Math.floor((bandBottom - bandTop) / 2) - 8));
    const rA = Math.round(rB * 0.56);
    const cy = Math.round((bandTop + bandBottom) / 2);
    const c2 = { x: W - MX - 64 - rB, y: cy };
    const c1 = { x: MX + 110 + rA, y: cy };

    const scene = `<svg class="scene" style="--bp-line: var(--t-${contrast(ctx.theme.borderDark, '#FFFFFF') >= 4.5 ? 'border-dark' : 'surface-dark'})" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<defs><radialGradient id="bp-glow">${stopsOf(whiteStops(ctx.theme, GLOW))}</radialGradient></defs>
<ellipse fill="url(#bp-glow)" cx="${c2.x}" cy="${cy}" rx="760" ry="700"/>
${grid(g, major)}
${sheet()}
${construction(c1, rA, c2, rB, third)}
</svg>`;

    const qr = c.qr ? `<div class="bp-qr"><img src="${esc(c.qr)}" alt="QR code"></div>` : '';
    const cell = (label, value, sub, cls = '') => `<div class="bp-cell ${cls}"><span class="label">${label}</span><b>${esc(value)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;

    return `${scene}
<img class="logo bp-logo" src="${esc(ctx.logo)}" alt="Unit logo">
<p class="label bp-sheetno" style="--bp-soft: ${softInk(ctx.theme)}">Sheet 1 of 1</p>
<div class="bp-copy" style="--bp-soft: ${softInk(ctx.theme)}; left: ${left}px; width: ${width}px; top: ${titleTop}px; height: ${copyBottom - titleTop}px">
  <div class="bp-measure">
    ${dimension(c.time, vertical, titleH)}
    <h1 class="hero bp-title" style="font-size: ${fit.size}px">${title}</h1>
  </div>
  <p class="bp-desc">${esc(c.description)}</p>
</div>
<div class="bp-block" style="height: 250px">
  ${cell('Date', c.date)}
  ${cell('Time', c.time)}
  <div class="bp-qrcell">${qr}</div>
  ${cell('Venue', c.venue, '', 'bp-r2')}
  ${cell('Register', c.cta, c.link, 'bp-r2')}
</div>`;
  },
};
