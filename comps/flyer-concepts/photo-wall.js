// Photo wall (spec 6.2, row 14): the education wall, as a poster. The event's photos fill the
// flyer edge to edge in justified rows, every row the full width and every photo in a row the
// same height, cropped by content (object-fit: cover), never squashed; thin gaps of the dark
// ground run between them. The title tile is one more tile in the wall: a deep panel lit
// from one corner, with fine contour rings, carrying the logo, the date, the two-tone title,
// a rule in the theme's second colour (the one accent), the thanks and the unit.
//
// With five photos or more the tile shares its row with one photo, as in the education wall;
// with fewer, or when three rows would leave a photo alone in its row, the tile spans its row
// as a band. With fewer than four photos the wall composes with fewer rows; with none the
// tile is the whole flyer. Past eight, the first eight photos are used.
//
// Print safe: the tile's light is an opaque radial gradient that ends exactly on the ground,
// --t-deep; the photos are cropped by object-fit, not a mask.
//
// Variation axes (4 variants): two rows of photos (even) or three (odd); the tile first, at
// the top left (0, 1), or last, at the bottom right (2, 3).
import { contrast, darkGlow, esc, fitLines, inkOn, r2, sparkInk, sparkle, str } from '../../engine/pieces/flyer/concepts/parts.js';

const W = 1080;
const H = 1350;
/** The gap between tiles, where the dark ground shows. */
const G = 8;
/** The most photos the wall lays out. */
const MOST = 8;
/** A band tile is never shorter than this. */
const BAND_MIN = 480;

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
 * @param {number} rows the variant's photo rows, 2 or 3
 * @param {boolean} tileFirst the tile at the top left, else at the bottom right
 * @returns {{tile: {x: number, y: number, w: number, h: number, band: boolean}, frames: Array<{x: number, y: number, w: number, h: number, photo: number}>}}
 */
export function wallLayout(n, rows, tileFirst) {
  const count = Math.min(MOST, Math.max(0, Math.floor(n) || 0));
  if (!count) return { tile: { x: 0, y: 0, w: W, h: H, band: true }, frames: [] };
  const R = Math.min(rows, Math.max(1, Math.floor(count / 2)));
  const share = count >= 5 && count - 1 >= 2 * R ? 1 : 0;
  const m = count - share;
  // The rows nearest the tile take the extra photo, so the far rows hold the big ones.
  const sizes = Array.from({ length: R }, (_, i) => Math.floor(m / R) + (i < m % R ? 1 : 0));
  let T;
  if (share) T = R === 2 ? 560 : 500;
  else {
    const c = Math.max(...sizes);
    const natural = (W - (c - 1) * G) / (c * 1.2);
    T = Math.max(BAND_MIN, Math.round(H - R * natural - R * G));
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
      for (const box of split(W, WEIGHTS[row][i % 2])) boxes.push({ x: box.x, y: top, w: box.w, h: bottom - top });
    }
    y = bottom + G;
  });
  // Photos in reading order.
  return { tile, frames: boxes.map((b, photo) => ({ ...b, photo })) };
}

/** Lines that a block of `size` px type wraps to at `width`, roughly. */
const linesFor = (text, size, width, em = 0.5) => (text ? Math.max(1, Math.ceil((text.length * size * em) / width)) : 0);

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

/** The logo's width at the tile's logo height, from the sample logo's 552 x 104. */
const LOGO_W = Math.ceil((64 * 552) / 104);

/**
 * The tile's copy, sized from its box. In a tile (and in a tall band) it stacks: the logo
 * at the top, the unit at the foot, and the date, title, rule and thanks centred between. In
 * a wide band it splits: the logo and the unit along the top, the date, title and rule on the
 * left, the thanks on the right, both standing on one baseline. The rule stays on the dark
 * side of the tile, away from its light.
 * @param {{w: number, h: number}} tile
 * @param {{title?: string, date?: string, thanks?: string, unit?: string, web?: string}} c
 * @param {string} logoSrc
 */
export function tileCopy(tile, c, logoSrc) {
  // Type runs past its line box, so a tile on the flyer's foot keeps more room under it.
  // The flyer's 72 px margin on an outer edge, 56 px on an edge that meets a photo.
  const pad = { left: tile.x === 0 ? 72 : 56, right: tile.x + tile.w >= W ? 72 : 56, top: 56, bottom: tile.y + tile.h >= H ? 76 : 56 };
  const innerW = tile.w - pad.left - pad.right;
  const date = str(c.date);
  const thanks = str(c.thanks);
  const title = str(c.title);
  const foot = [str(c.unit), str(c.web)].filter(Boolean);
  const mode = tile.w > 900 && tile.h < 700 ? 'split' : 'stack';
  const footW = mode === 'split' ? innerW - LOGO_W - 64 : innerW;
  // The unit and the web address on one line with a dot between, or stacked when they do
  // not fit, so no line starts or ends on the dot.
  const stackFoot = foot.length > 1 && linesFor(foot.join('  ·  '), 15, footW, 0.86) > 1;
  const footLines = stackFoot ? foot.reduce((n, f) => n + linesFor(f, 15, footW, 0.86), 0) : foot.length ? 1 : 0;
  const footH = footLines ? footLines * 20 + (footLines - 1) * 6 : 0;
  const footHtml = foot.length ? `<p class="label pw-foot${stackFoot ? ' pw-foot-stack' : ''}" style="max-width: ${footW}px">${foot.map(esc).join(stackFoot ? '<br>' : '<i></i>')}</p>` : '';
  const room = tile.h - pad.top - pad.bottom - 64 - 32 - (mode === 'stack' && footH ? footH + 20 : 0);
  const titleW = mode === 'split' ? Math.round((innerW - 56) * 0.58) : innerW;
  const thanksW = mode === 'split' ? innerW - 56 - titleW : Math.min(innerW, 860);
  const tall = tile.h > 700;
  let thanksSize = tall ? 28 : tile.w > 900 ? 24 : 22;
  let thanksLines = Math.min(6, linesFor(thanks, thanksSize, thanksW));
  const thanksH = () => (thanksLines ? thanksLines * thanksSize * 1.4 : 0);
  const ruleH = 10 + 26 + 22;
  const dateH = date ? 29 : 0;
  // Stacked, everything shares the room; split, the title shares it with the date only.
  const fixed = () => (mode === 'split' ? dateH + 44 : dateH + ruleH + thanksH());
  if (thanksLines && (room - fixed() < 150 || (mode === 'split' && thanksH() > room))) {
    thanksSize = 19;
    thanksLines = Math.min(6, linesFor(thanks, thanksSize, thanksW));
  }
  const fit = title
    ? fitLines(title, { width: titleW, height: Math.max(60, Math.min(tall ? 460 : 300, room - fixed() - 18)), max: tall ? 140 : tile.w > 900 ? 112 : 84, most: 3, lh: 1.02 })
    : null;
  const tone = fit && fit.lines.length > 1 ? fit.lines.length - 1 : 1;
  const titleHtml = fit ? `<h1 class="pw-title" style="font-size: ${fit.size}px">${fit.lines.map((l, i) => `<span${i >= tone ? ' class="pw-tone"' : ''}>${esc(l)}</span>`).join('')}</h1>` : '';
  const dateHtml = date ? `<p class="label pw-date">${esc(date)}</p>` : '';
  const rule = fit || date ? '<i class="pw-rule"></i>' : '';
  const thanksHtml = thanksLines ? `<p class="pw-thanks" style="font-size: ${thanksSize}px">${esc(thanks)}</p>` : '';
  const logo = `<img class="logo" src="${esc(logoSrc)}" alt="Unit logo">`;
  const html = mode === 'split'
    ? `<div class="pw-top">${logo}${footHtml}</div>
<div class="pw-mid"><div class="pw-left">${dateHtml}${titleHtml}${rule}</div>${thanksHtml ? `<div class="pw-right" style="width: ${thanksW}px">${thanksHtml}</div>` : ''}</div>`
    : `${logo}
<div class="pw-mid">${dateHtml}${titleHtml}${rule}${thanksHtml}</div>
${footHtml}`;
  // The box the date and the title stand in, which the contour rings keep out of. Stacked, the
  // copy is centred between the logo and the unit, so its place is estimated from its height;
  // split, the date and title stand on the left, down to the foot of the tile.
  const titleH = fit ? 18 + fit.lines.length * fit.size * 1.02 : 0;
  const titleRun = fit ? Math.max(...fit.lines.map((l) => l.length)) * fit.size * 0.5 + 24 : 0;
  let avoid;
  if (mode === 'split') {
    avoid = { x: tile.x, y: tile.y + pad.top + 64 + 32, w: pad.left + Math.min(titleW, titleRun), h: tile.h };
  } else {
    const midTop = pad.top + 64 + 32;
    const midH = tile.h - pad.top - pad.bottom - 64 - 32 - (footH ? footH + 20 : 0);
    const top = Math.round(midTop + Math.max(0, (midH - (dateH + titleH + ruleH + thanksH())) / 2));
    avoid = { x: tile.x, y: tile.y + top - 8, w: pad.left + Math.min(titleW, titleRun), h: dateH + titleH + 8 };
  }
  return { mode, pad, titleW, html, avoid };
}

export const concept = {
  id: 'photo-wall',
  name: 'Photo wall',
  idea: 'The event photos fill the flyer in justified rows, with the title as one tile of the wall.',
  templates: ['recap'],
  ground: 'dark',
  needs: ['photos'],
  variants: 4,
  css: `
.flyer { --logo-h: 64px; padding: 0; }
.pw-ground { fill: var(--t-deep); }
.pw-contour { fill: none; stroke: var(--pw-contour); stroke-width: 2; }
.pw-spark-white { fill: #FFFFFF; }
.pw-spark-third { fill: var(--t-third); }
.pw-spark-second { fill: var(--t-second); }
.pw-spark-soft { fill: var(--t-on-dark); }

.flyer > .pw-photo { position: absolute; display: block; object-fit: cover; object-position: 50% 42%; background: var(--t-surface-dark); }
.flyer > .pw-tile { position: absolute; display: flex; flex-direction: column; align-items: flex-start; text-align: left; }
.pw-tile .logo { flex: none; }
.pw-mid { flex: 1; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; width: 100%; padding-top: 32px; }
.pw-date { color: var(--pw-soft); padding-left: 0; }
.pw-title { margin-top: 18px; display: flex; flex-direction: column; align-items: flex-start; font-weight: 800; letter-spacing: -.03em; line-height: 1.02; color: #FFFFFF; }
.pw-title span { display: block; white-space: nowrap; }
.pw-title .pw-tone { color: var(--pw-soft); }
.pw-rule { display: block; flex: none; width: 96px; height: 10px; margin: 26px 0 22px; border-radius: 5px; background: var(--t-second); }
.pw-thanks { max-width: 860px; font-weight: 400; line-height: 1.4; color: #FFFFFF; text-wrap: pretty; }
.pw-foot { flex: none; margin-top: 20px; display: flex; align-items: center; gap: 6px 14px; flex-wrap: wrap; font-size: 15px; color: var(--pw-soft); padding-left: 0; }
.pw-top { flex: none; display: flex; align-items: center; justify-content: space-between; width: 100%; }
.pw-top .pw-foot { margin-top: 0; justify-content: flex-end; text-align: right; }
.pw-split .pw-mid { flex-direction: row; align-items: flex-end; justify-content: space-between; padding-top: 32px; }
.pw-left { display: flex; flex-direction: column; align-items: flex-start; }
.pw-right { flex: none; display: flex; flex-direction: column; align-items: flex-start; padding-bottom: 6px; }
.pw-left .pw-rule { margin-bottom: 4px; }
.pw-foot-stack { display: block; line-height: 1.6; }
.pw-top .pw-foot-stack { text-align: right; }
.pw-foot i { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--pw-soft); }
`,
  render(ctx) {
    const c = ctx.copy;
    const t = ctx.theme;
    const ink = wallInks(t);
    const rows = ctx.variant % 2 === 0 ? 2 : 3;
    const tileFirst = ctx.variant < 2;
    const photos = (Array.isArray(c.photos) ? c.photos : []).map(str).filter(Boolean);
    const { tile, frames } = wallLayout(photos.length, rows, tileFirst);

    const copy = tileCopy(tile, c, ctx.logo);
    // The rings run behind the thanks and the unit, so white holds AA on them (teal's border shade does not; its surface shade does).
    const contour = contrast(t.borderDark, '#FFFFFF') >= 4.5 ? 'border-dark' : 'surface-dark';
    const scene = `<svg class="scene" style="--pw-contour: var(--t-${contour})" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
<rect class="pw-ground" x="0" y="0" width="${W}" height="${H}"/>
${tileArt(tile, ink, copy.mode === 'split' ? { x: tile.x + copy.pad.left + copy.titleW + 24, y: tile.y + copy.pad.top + 112 } : null, copy.avoid)}
</svg>`;
    const imgs = frames
      .map((f) => `<img class="pw-photo" src="${esc(photos[f.photo])}" alt="Event photo ${f.photo + 1}" style="left: ${f.x}px; top: ${f.y}px; width: ${f.w}px; height: ${f.h}px">`)
      .join('\n');
    return `${scene}
${imgs}
<div class="pw-tile pw-${copy.mode}" style="left: ${tile.x}px; top: ${tile.y}px; width: ${tile.w}px; height: ${tile.h}px; padding: ${copy.pad.top}px ${copy.pad.right}px ${copy.pad.bottom}px ${copy.pad.left}px; --pw-soft: ${ink.soft}">
${copy.html}
</div>`;
  },
};
