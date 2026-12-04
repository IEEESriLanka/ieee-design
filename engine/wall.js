// A full-bleed photo wall: justified rows that fill the whole box edge to edge, with even
// gutters and no frames. Ported from the ieee.lk flyer engine (handbook/flyer/images.mjs,
// wallLayout). Plain ES module, no Node or DOM APIs.
//
// Rows are cut greedily at a target height, then every row is stretched to fill the box
// exactly; photos are cropped (object-fit: cover), so a row's stretch costs a little crop,
// never a gap.

/**
 * @param {number[]} aspects width / height of each photo, in order
 * @param {{width: number, height: number, gutter?: number, reserve?: {width: number, height: number}|null}} box
 *   `reserve` keeps a tile free at the top left of the first row (the title tile).
 * @returns {{photos: {index: number, x: number, y: number, w: number, h: number}[], tile: {x: number, y: number, w: number, h: number}|null}}
 */
export function wallLayout(aspects, { width, height, gutter = 8, reserve = null } = {}) {
  if (!aspects.length) return { photos: [], tile: null };
  const availFor = (r) => width - (r.first && reserve ? reserve.width + gutter : 0) - gutter * (r.items.length - 1);
  const sumOf = (r) => r.items.reduce((s, k) => s + aspects[k], 0);
  const rowsFor = (target) => {
    const rows = [];
    let row = [];
    let first = true;
    for (let i = 0; i < aspects.length; i++) {
      row.push(i);
      const r = { items: row, first };
      if (sumOf(r) * target >= availFor(r)) {
        rows.push(r);
        row = [];
        first = false;
      }
    }
    if (row.length) {
      // A short last row would leave giant photos; fold it into the row before.
      if (rows.length && row.length < 2) rows[rows.length - 1].items.push(...row);
      else rows.push({ items: row, first });
    }
    return rows;
  };
  // Choose the target row height whose natural total height is closest to the box.
  let best = null;
  for (let target = 140; target <= 900; target += 10) {
    const rows = rowsFor(target);
    if (reserve && rows.length && !rows[0].first) continue;
    const natural = rows.reduce((total, r) => total + availFor(r) / sumOf(r), 0) + gutter * (rows.length - 1);
    const score = Math.abs(natural - height);
    if (!best || score < best.score) best = { rows, score };
  }
  const { rows } = best;
  // Natural heights, then stretched to fill the height exactly.
  const naturalHeights = rows.map((r) => availFor(r) / sumOf(r));
  if (reserve && naturalHeights[0] < reserve.height) naturalHeights[0] = reserve.height;
  const fill = height - gutter * (rows.length - 1);
  const fixed = reserve ? naturalHeights[0] : 0;
  const scale = (fill - fixed) / (naturalHeights.reduce((s, h) => s + h, 0) - fixed || 1);
  const heights = naturalHeights.map((h, i) => (reserve && i === 0 ? h : h * scale));

  const rects = [];
  let y = 0;
  let tile = null;
  rows.forEach((r, ri) => {
    const h = Math.round(ri === rows.length - 1 ? height - y : heights[ri]);
    if (ri === 0 && reserve) tile = { x: 0, y: 0, w: reserve.width, h };
    let x = r.first && reserve ? reserve.width + gutter : 0;
    const avail = width - x - gutter * (r.items.length - 1);
    const sum = sumOf(r);
    r.items.forEach((k, j) => {
      const w = j === r.items.length - 1 ? width - x : Math.round((aspects[k] / sum) * avail);
      rects.push({ index: k, x, y, w, h });
      x += w + gutter;
    });
    y += h + gutter;
  });
  return { photos: rects, tile };
}
