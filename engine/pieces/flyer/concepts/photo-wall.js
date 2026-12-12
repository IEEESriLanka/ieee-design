// Photo wall (spec 6.2, row 14): the education wall, as a poster. The event's photos fill the
// flyer edge to edge in justified rows, every row the full width and every photo in a row the
// same height, cropped by content (object-fit: cover), never squashed; thin gaps of the dark
// ground run between them. The title tile is one more tile in the wall: a deep panel lit
// from one corner, with fine contour rings, carrying the logo, the date, the two-tone title,
// a rule in the theme's second colour (the one accent) and the thanks.
//
// With five photos or more the tile shares its row with one photo, as in the education wall;
// with fewer, or when the rows would leave a photo alone in its row, the tile spans its row
// as a band. With fewer than four photos the wall composes with fewer rows; with none the
// tile is the whole flyer. Past eight, the first eight photos are used.
//
// Print safe: the tile's light is an opaque radial gradient that ends exactly on the ground,
// --t-deep; the photos are cropped by object-fit, not a mask.
//
// Sizes: the post (1080 x 1350) is the approved comp. The story (1080 x 1920) is its own
// composition: one more row of photos (three or four), a taller title tile with larger type.
// A partner band (150 px) takes the foot of the page; the wall fills the rest (`wallLayout`).
//
// Variation axes (4 variants): two photo rows (even) or three (odd) on a post, three or four
// on a story; the tile first, at the top left (0, 1), or last, at the bottom right (2, 3).
//
// The tile's copy is in the flow of the flyer, as every concept's: the logo, then the copy
// block. No invented labels: the date stands as the brief writes it, the headline only when
// the brief sets one.
import { contrast, darkGlow, esc, inkOn, r2, sparkInk, sparkle } from './parts.js';
import { focalPosition } from '../../../parts.js';
import { heroLines, wrapLines } from './awards.js';
import { INK } from './type.js';

const W = 1080;
/** The gap between tiles, where the dark ground shows. */
const G = 8;
/** The most photos the wall lays out. */
const MOST = 8;
const MX = 72;

/**
 * The type colours, each held to AA on the deep and on every shade of the tile's light:
 * white for the title and the thanks, `soft` for the title's second tone and the labels.
 * `mid` is the shade the rule meets. `spark` is the sparkle colour (`sparkInk`: the third where
 * it shows on the deep, the second where the third is too faint, else white).
 * @param {{deep: string, second: string, third: string, onDark: string, tint20: string, glowDark: string[]}} t
 */
export function wallInks(t) {
  const glow = darkGlow(t);
  const hex = (n) => (n === 'deep' ? t.deep : t.glowDark[Number(n.split('-').pop())]);
  const stops = [t.deep, hex(glow.core), hex(glow.mid)];
  return {
    glow,
    stops,
    mid: hex(glow.mid),
    soft: inkOn(stops, [t.onDark, t.tint20, '#FFFFFF']),
    spark: sparkInk(t),
  };
}

/** Boxes for items across `width` with gaps, from weights, rounded so they fill it exactly. */
function split(width, weights) {
  const free = width - (weights.length - 1) * G;
  const total = weights.reduce((s, w) => s + w, 0);
  const out = [];
  let acc = 0;
  let x = 0;
  for (const w of weights) {
    acc += w;
    const end = Math.round((free * acc) / total);
    out.push({ x: x + out.length * G, w: end - x });
    x = end;
  }
  return out;
}

// Weights for a row of 1 to 4 photos, two of each so neighbouring rows do not line up.
const WEIGHTS = {
  1: [[1], [1]],
  2: [[1.2, 0.8], [0.84, 1.16]],
  3: [[1.14, 0.82, 1.04], [0.9, 1.18, 0.92]],
  4: [[1.08, 0.88, 1.1, 0.94], [0.92, 1.12, 0.94, 1.02]],
};

/**
 * The wall: the title tile and a frame for each photo used, as boxes on the flyer. Every
 * row spans the full width; the photo rows share one height.
 * @param {number} n how many photos there are
 * @param {number} rows the variant's photo rows (2 or 3 on a post, 3 or 4 on a story)
 * @param {boolean} tileFirst the tile at the top left, else at the bottom right
 * @param {number} [height] the wall's height: the flyer's less the partner band's
 * @param {number} [pageHeight] the flyer's height, 1350 (post) or 1920 (story); defaults to `height`
 * @returns {{tile: {x: number, y: number, w: number, h: number, band: boolean}, frames: Array<{x: number, y: number, w: number, h: number, photo: number}>}}
 */
export function wallLayout(n, rows, tileFirst, height = 1350, pageHeight = height) {
  const H = height;
  const story = pageHeight > 1350;
  const count = Math.min(MOST, Math.max(0, Math.floor(n) || 0));
  if (!count) return { tile: { x: 0, y: 0, w: W, h: H, band: true }, frames: [] };
  const R = Math.min(rows, Math.max(1, Math.floor(count / 2)));
  // When the photos are too few for the rows asked, the odd variant keeps the rows its variant
  // would otherwise share and swaps the weights of its rows, so the two still differ.
  const phase = rows > R && rows % 2 === (story ? 0 : 1) ? 1 : 0;
  const share = count >= 5 && count - 1 >= 2 * R ? 1 : 0;
  const m = count - share;
  // The rows nearest the tile take the extra photo, so the far rows hold the big ones.
  const sizes = Array.from({ length: R }, (_, i) => Math.floor(m / R) + (i < m % R ? 1 : 0));
  const bandMin = story ? 640 : 480;
  let T;
  if (share) T = story ? (R <= 3 ? 700 : 640) : R === 2 ? 560 : 500;
  else {
    const c = Math.max(...sizes);
    const natural = (W - (c - 1) * G) / (c * (story ? 0.95 : 1.2));
    T = Math.max(bandMin, Math.round(H - R * natural - R * G));
  }
  const h = (H - T - R * G) / R;

  // Rows top to bottom: the tile row, then the photo rows (tile first), or the reverse.
  const order = tileFirst ? ['tile', ...sizes] : [...[...sizes].reverse(), 'tile'];
  const boxes = [];
  let tile = null;
  let y = 0;
  order.forEach((row, i) => {
    const top = Math.round(y);
    const bottom = i === order.length - 1 ? H : Math.round(y + (row === 'tile' ? T : h));
    if (row === 'tile') {
      if (share) {
        const [a, b] = split(W, tileFirst ? [1.2, 0.94] : [0.94, 1.2]);
        const tileBox = tileFirst ? a : b;
        const photoBox = tileFirst ? b : a;
        tile = { x: tileBox.x, y: top, w: tileBox.w, h: bottom - top, band: false };
        boxes.push({ x: photoBox.x, y: top, w: photoBox.w, h: bottom - top });
      } else tile = { x: 0, y: top, w: W, h: bottom - top, band: true };
    } else {
      for (const box of split(W, WEIGHTS[row][(i + phase) % 2])) boxes.push({ x: box.x, y: top, w: box.w, h: bottom - top });
    }
    y = bottom + G;
  });
  // Photos in reading order.
  return { tile, frames: boxes.map((b, photo) => ({ ...b, photo })) };
}

/**
 * The tile's art: its light from the bottom right corner (away from the copy, which starts at
 * the top left), contour rings round that corner, and a sparkle at the top right, or at
 * `spot` when the copy runs along the top. The rings leave out `avoid`, the box the date and the
 * title stand in, so no ring runs behind them.
 */
function tileArt(tile, ink, spot, avoid) {
  const { x, y, w, h } = tile;
  const corner = { x: x + w, y: y + h };
  const diag = Math.hypot(w, h);
  const rings = [0.22, 0.34, 0.46, 0.58, 0.7].map((k) => `<circle class="pw-contour" cx="${r2(corner.x)}" cy="${r2(corner.y)}" r="${r2(diag * k)}"/>`).join('');
  const spark = spot ?? { x: x + w - 64, y: y + 64 };
  const small = spot ? { x: spark.x - 2, y: spark.y + 40 } : { x: spark.x - 44, y: spark.y + 34 };
  return `<defs><clipPath id="pw-tile-clip"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>
<clipPath id="pw-ring-clip"><path clip-rule="evenodd" d="M${x} ${y}H${x + w}V${y + h}H${x}ZM${r2(avoid.x)} ${r2(avoid.y)}H${r2(avoid.x + avoid.w)}V${r2(avoid.y + avoid.h)}H${r2(avoid.x)}Z"/></clipPath>
<radialGradient id="pw-light" cx="${r2(corner.x)}" cy="${r2(corner.y)}" r="${r2(diag * 0.9)}" gradientUnits="userSpaceOnUse"><stop offset="0" style="stop-color: var(--t-${ink.glow.core})"/><stop offset="0.45" style="stop-color: var(--t-${ink.glow.mid})"/><stop offset="1" style="stop-color: var(--t-deep)"/></radialGradient></defs>
<rect fill="url(#pw-light)" x="${x}" y="${y}" width="${w}" height="${h}"/>
<g clip-path="url(#pw-tile-clip)"><g clip-path="url(#pw-ring-clip)">${rings}</g></g>
<path class="pw-spark-${ink.spark}" d="${sparkle(r2(spark.x), r2(spark.y), 18)}"/>
<path class="pw-spark-soft" d="${sparkle(r2(small.x), r2(small.y), 8)}"/>`;
}

/**
 * The tile's copy, sized from its box. In a tile (and in a tall band) it stacks: the logo at
 * the top and the date, title, rule and thanks centred under it. In a wide band it splits: the
 * date, title and rule on the left, the thanks on the right, both standing on one baseline.
 * The rule stays on the dark side of the tile, away from its light. Returns the geometry the
 * flow needs (`left`, `width`, `top`, `height`: the copy block's box on the flyer), and the
 * copy block's inner html.
 * @param {{x: number, y: number, w: number, h: number}} tile
 * @param {object} c the recap copy (title, headline, thanks, eventTitle, date)
 * @param {{story: boolean, pageHeight: number, band: number, logoH: number, edit: (p?: string) => string, fit: Function}} o
 */
export function tileCopy(tile, c, { story, pageHeight, band, logoH, edit, fit }) {
  const k = story ? 1.3 : 1;
  // The flyer's margin on an outer edge, 56 px on an edge that meets a photo; a tile at the
  // top starts its logo where every concept does (72, a story 120).
  const atTop = tile.y === 0;
  const atFoot = tile.y + tile.h >= pageHeight - band;
  const pad = {
    left: tile.x === 0 ? MX : 56,
    right: tile.x + tile.w >= W ? MX : 56,
    top: atTop ? (story ? 120 : 72) : story ? 72 : 56,
    bottom: atFoot ? (band ? 56 : story ? 96 : 76) : story ? 72 : 56,
  };
  const innerW = tile.w - pad.left - pad.right;
  const mode = tile.w > 900 && tile.h < (story ? 900 : 700) ? 'split' : 'stack';
  const gap = Math.round(32 * (story ? 1.2 : 1));
  const room = tile.h - pad.top - logoH - gap - pad.bottom;
  const titleW = mode === 'split' ? Math.round((innerW - 56) * 0.58) : innerW;
  const thanksW = mode === 'split' ? innerW - 56 - titleW : Math.min(innerW, 860);
  const tall = room > (story ? 800 : 480);
  let thanksSize = Math.round((tall ? 28 : tile.w > 900 ? 24 : 22) * k);
  let thanksLines = Math.min(7, wrapLines(c.thanks, thanksSize, thanksW, 0.55));
  const thanksH = () => (thanksLines ? Math.ceil(thanksLines * thanksSize * 1.4) : 0);
  const ruleH = 10 + 26 + 22;
  const dateSize = Math.round(19 * k);
  const dateH = c.date || c.headline ? Math.ceil(dateSize * 1.3) : 0;
  const subSize = Math.round(26 * k);
  const subLines = c.eventTitle ? Math.min(2, wrapLines(c.eventTitle, subSize, titleW, 0.52)) : 0;
  const subH = subLines ? 14 + Math.ceil(subLines * subSize * 1.3) : 0;
  // Stacked, everything shares the room; split, the title shares it with the date only.
  const dateUnderH = c.headline && c.date ? 14 + Math.ceil(subSize * 1.3) : 0;
  const fixed = () => (mode === 'split' ? dateH + 62 + subH + dateUnderH : dateH + ruleH + thanksH() + subH + dateUnderH);
  if (thanksLines && (room - fixed() < 150 || (mode === 'split' && thanksH() > room))) {
    thanksSize = Math.round(19 * k);
    thanksLines = Math.min(7, wrapLines(c.thanks, thanksSize, thanksW, 0.55));
  }
  const titleRoom = Math.max(60, Math.min(tall ? Math.round(460 * k) : 300, room - fixed() - 18));
  const fitted = c.title ? heroLines(c.title, { width: titleW, height: titleRoom, max: Math.round((tall ? 140 : tile.w > 900 ? 112 : 84) * (story ? 1.15 : 1)), most: 3, lh: 1.02 }) : null;
  const tone = fitted && fitted.lines.length > 1 ? fitted.lines.length - 1 : fitted ? fitted.lines.length : 0;
  const titleHtml = fitted
    ? fit(titleRoom + INK * fitted.size, 'pw-title', fitted.lines.map((l, i) => `<span${i >= tone ? ' class="pw-tone"' : ''}>${esc(l)}</span>`).join(''), 'h1', undefined, 'title').replace('>', ` style="font-size: ${fitted.size}px">`)
    : '';
  const dateHtml = c.headline
    ? `<p class="label pw-date" style="font-size: ${dateSize}px"${edit('headline')}>${esc(c.headline)}</p>`
    : c.date ? `<p class="label pw-date" style="font-size: ${dateSize}px"${edit('date')}>${esc(c.date)}</p>` : '';
  // A headline takes the label's place, so the date joins the event's name under the title.
  const dateUnder = c.headline && c.date ? `<p class="pw-sub" data-cut="1" data-cut-field="date" style="font-size: ${subSize}px"${edit('date')}>${esc(c.date)}</p>` : '';
  const subHtml = c.eventTitle ? `<p class="pw-sub" data-cut="2" data-cut-field="eventTitle" style="font-size: ${subSize}px"${edit('eventTitle')}>${esc(c.eventTitle)}</p>` : '';
  const rule = fitted || c.date ? '<i class="pw-rule"></i>' : '';
  // The thanks is a fit box: it takes the lines estimated for it, and shrinks rather than run on.
  const thanksHtml = thanksLines
    ? fit(thanksH() + Math.ceil(INK * thanksSize), 'pw-thanks', esc(c.thanks), 'p', undefined, 'thanks').replace('>', ` style="font-size: ${thanksSize}px">`)
    : '';
  const html = mode === 'split'
    ? `<div class="pw-left">${dateHtml}${titleHtml}${dateUnder}${subHtml}${rule}</div>${thanksHtml ? `<div class="pw-right" style="width: ${thanksW}px">${thanksHtml}</div>` : ''}`
    : `${dateHtml}${titleHtml}${dateUnder}${subHtml}${rule}${thanksHtml}`;
  // The box the date and the title stand in, which the contour rings keep out of. Stacked, the
  // copy is centred between the logo and the foot, so its place is estimated from its height;
  // split, the date and title stand on the left, down to the foot of the tile.
  const titleH = fitted ? 18 + fitted.lines.length * fitted.size * 1.02 : 0;
  const titleRun = fitted ? Math.max(...fitted.lines.map((l) => l.length)) * fitted.size * 0.5 + 24 : 0;
  const midTop = pad.top + logoH + gap;
  let avoid;
  if (mode === 'split') {
    avoid = { x: tile.x, y: tile.y + midTop, w: pad.left + Math.min(titleW, titleRun), h: tile.h };
  } else {
    const used = dateH + titleH + subH + dateUnderH + ruleH + thanksH();
    const top = Math.round(midTop + Math.max(0, (room - used) / 2));
    avoid = { x: tile.x, y: tile.y + top - 8, w: pad.left + Math.min(titleW, titleRun), h: dateH + titleH + subH + 8 };
  }
  return {
    mode,
    pad,
    titleW,
    gap,
    box: { left: tile.x + pad.left, width: innerW, top: tile.y + pad.top, height: room },
    html,
    avoid,
  };
}

export const concept = {
  id: 'photo-wall',
  name: 'Photo wall',
  idea: 'The event photos fill the flyer in justified rows, with the title as one tile of the wall.',
  templates: ['recap'],
  grounds: ['dark'],
  needs: { recap: { needsPhotos: 3 } },
  variants: 4,
  css: `
.pw-ground { fill: var(--t-deep); }
.pw-contour { fill: none; stroke: var(--pw-contour); stroke-width: 2; }
.pw-spark-white { fill: #FFFFFF; }
.pw-spark-third { fill: var(--t-third); }
.pw-spark-second { fill: var(--t-second); }
.pw-spark-soft { fill: var(--t-on-dark); }

.flyer > .deco.pw-wall { width: var(--w); height: var(--h); }
.pw-wall > svg { position: absolute; left: 0; top: 0; }
.pw-wall > .pw-photo { position: absolute; display: block; object-fit: cover; background: var(--t-surface-dark); }
.flyer.concept > .top.pw-top { padding-bottom: 0; }
.pw-copy { flex: none; align-self: flex-start; display: flex; flex-direction: column; align-items: flex-start; justify-content: safe center; text-align: left; }
.pw-copy.pw-split { flex-direction: row; align-items: safe flex-end; justify-content: space-between; }
.pw-date { color: var(--pw-soft); padding-left: 0; }
.pw-title { margin-top: 18px; display: flex; flex-direction: column; align-items: flex-start; max-width: 100%; font-weight: 800; letter-spacing: -.03em; line-height: 1.02; color: #FFFFFF; }
.pw-title span { display: block; white-space: nowrap; }
.pw-title .pw-tone { color: var(--pw-soft); }
.pw-sub { margin-top: 14px; font-weight: 600; line-height: 1.3; color: var(--pw-soft); text-wrap: balance; }
.pw-rule { display: block; flex: none; width: 96px; height: 10px; margin: 26px 0 22px; border-radius: 5px; background: var(--t-second); }
.pw-thanks { max-width: 860px; font-weight: 400; line-height: 1.4; color: #FFFFFF; text-wrap: pretty; }
.pw-left { display: flex; flex-direction: column; align-items: flex-start; }
.pw-right { flex: none; display: flex; flex-direction: column; align-items: flex-start; padding-bottom: 6px; }
.pw-left .pw-rule { margin-bottom: 4px; }
`,
  render(cctx) {
    const { copy: c, theme: t, edit, fit, height: H, band } = cctx;
    const story = H > 1350;
    const ink = wallInks(t);
    const rows = (cctx.variant % 2 === 0 ? 2 : 3) + (story ? 1 : 0);
    const tileFirst = cctx.variant < 2;
    const photos = Array.isArray(c.photos) ? c.photos : [];
    const wallH = H - band;
    const { tile, frames } = wallLayout(photos.length, rows, tileFirst, wallH, H);

    const lg = cctx.logo({ height: 64, align: 'start' });
    const copy = tileCopy(tile, c, { story, pageHeight: H, band, logoH: lg.box.height, edit, fit });
    // The rings run behind the thanks, so white holds AA on them (teal's border shade does not; its surface shade does).
    const contour = contrast(t.borderDark, '#FFFFFF') >= 4.5 ? 'border-dark' : 'surface-dark';
    const art = tileArt(tile, ink, copy.mode === 'split' ? { x: tile.x + copy.pad.left + copy.titleW + 24, y: tile.y + copy.pad.top + 112 } : null, copy.avoid);
    const imgs = frames
      .map((f) => {
        const p = photos[f.photo];
        return `<img class="pw-photo" src="${esc(p.src)}" alt="" style="left: ${f.x}px; top: ${f.y}px; width: ${f.w}px; height: ${f.h}px; object-position: ${focalPosition(p, '50% 42%')}">`;
      })
      .join('\n');
    const wall = `<div class="deco pw-wall" style="--pw-contour: var(--t-${contour})" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<rect class="pw-ground" x="0" y="0" width="${W}" height="${H}"/>
${art}
</svg>
${imgs}
</div>`;

    // The logo on the tile, then the copy block in the tile's box, in the flow.
    const logoLeft = tile.x + copy.pad.left - MX;
    const header = `<header class="top start pw-top" style="padding: ${copy.pad.top}px 0 0 ${logoLeft}px">${lg.html}</header>`;
    const section = `<section class="pw-copy pw-${copy.mode}" style="margin-top: ${copy.gap}px; margin-left: ${copy.box.left - MX}px; width: ${copy.box.width}px; height: ${copy.box.height}px; --pw-soft: ${ink.soft}">
${copy.html}
</section>`;
    return `${wall}
${header}
${section}
${cctx.partners(lg.box)}`;
  },
};
