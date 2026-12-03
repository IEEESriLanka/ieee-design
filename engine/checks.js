// In-page layout checks: copy that does not fit and blocks that collide.
// Ported from the ieee.lk flyer renderer (handbook/flyer/render.mjs, layoutProblems).
// Pure DOM: takes the template iframe's Document, needs no Node API.

/**
 * Default for opts.safeBottom. The checked floor sits safeBottom - 8 px above the bottom band
 * (the template already keeps 8 px clear), matching the ieee.lk renderer. So the default
 * clearance checked is 48 px, not 56.
 */
export const SAFE_BOTTOM = 56;

// Sub-pixel rounding and font hinting can add a pixel or two; never flag those.
const TOLERANCE = 2;

/**
 * Report layout problems in a rendered template document.
 *
 * Reads layout, so it does not wait for anything itself: the caller must await
 * whenReady (studio/export.js) first, so fonts and images are settled.
 *
 * @param {Document} doc The template document (its root block is `.flyer` or `.piece`, else the body).
 * @param {{safeBottom?: number}} [opts] safeBottom defaults to SAFE_BOTTOM; the checked floor
 *   sits safeBottom - 8 px above the bottom band (the template already keeps 8 px clear),
 *   matching the ieee.lk renderer.
 * @returns {string[]} One plain-language message per problem; empty when clean.
 */
export function inspectPage(doc, { safeBottom = SAFE_BOTTOM } = {}) {
  // The ieee.lk code is handed SAFE_BOTTOM - 8, so the same floor is kept here (see JSDoc).
  const safe = safeBottom - 8;
  const view = doc.defaultView;
  const style = (el) => view.getComputedStyle(el);
  const out = [];

  for (const el of doc.querySelectorAll('[data-fit]')) {
    if (el.scrollHeight > Number(el.dataset.fit) + TOLERANCE || el.scrollWidth > el.clientWidth + TOLERANCE) {
      out.push(`text in .${el.className.split(' ')[0]} is too long to fit; shorten it`);
    }
  }

  const main = doc.querySelector('.flyer, .piece') || doc.body;
  // Messages name the flyer as before; any other piece is a page.
  const what = main.matches('.flyer') || main === doc.body ? 'flyer' : 'page';
  const H = main.clientHeight;
  const W = main.clientWidth;
  const label = (el) => `.${el.className.split(' ')[0] || el.tagName.toLowerCase()}`;
  const band = main.querySelector(':scope > .partners, :scope > .strip');
  const floor = (band ? band.getBoundingClientRect().top : H) - safe;
  const flow = [...main.children].filter((el) => style(el).position !== 'absolute' && el.getBoundingClientRect().height > 0);
  const grows = (el) => parseFloat(style(el).flexGrow) > 0 && el.children.length;
  let prev = null;
  for (const el of flow) {
    const box = el.getBoundingClientRect();
    // A block that grows to fill space (the award stack) is judged by its content.
    const r = grows(el)
      ? { left: box.left, right: box.right, top: box.top, bottom: Math.max(...[...el.children].map((c) => c.getBoundingClientRect().bottom)) }
      : box;
    const fullBleed = /\b(wall-area|navy-band|thanks-head|partners|strip)\b/.test(el.className);
    if (r.right > W + 1 || r.left < -1) out.push(`${label(el)} runs off the side of the ${what}; shorten the copy`);
    if (!fullBleed && r.bottom > floor + 1) out.push(`${label(el)} runs into the bottom of the ${what}; shorten the copy or drop an optional field`);
    // A child that spills out of the top of its block (a photo taller than its stage)
    // collides with the block above just as much as the block itself would.
    const top = Math.min(r.top, ...[...el.children].map((c) => c.getBoundingClientRect().top));
    if (prev && top < prev.getBoundingClientRect().bottom - 1) out.push(`${label(el)} overlaps ${label(prev)}; shorten the copy`);
    if (/\b(thanks-head|navy-band|excard-text)\b/.test(el.className) && el.scrollHeight > el.clientHeight + TOLERANCE) out.push(`${label(el)} is too full; shorten the copy`);
    prev = el;
  }
  for (const el of main.querySelectorAll('.wall-tile, .excard-text')) {
    if (el.scrollHeight > el.clientHeight + TOLERANCE) out.push(`${label(el)} is too full; shorten the title`);
  }
  return out;
}
