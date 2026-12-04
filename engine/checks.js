// In-page layout checks: copy that does not fit and blocks that collide.
// Ported from the ieee.lk flyer renderer (handbook/flyer/render.mjs, layoutProblems).
// Pure DOM: takes the template iframe's Document, needs no Node API. Also a short word left
// alone on a line of a headline.

import { HEADLINE_MARK, shortWord } from './headline-mark.js';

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
 * @param {{safeBottom?: number, safeEdge?: number, loneWords?: boolean}} [opts] safeBottom defaults to SAFE_BOTTOM;
 *   the checked floor sits safeBottom - 8 px above the bottom band (the template already keeps
 *   8 px clear), matching the ieee.lk renderer. safeEdge, when given (the LinkedIn card's 60),
 *   also holds every line of text, the logo and the partner logos that far inside every edge
 *   of the root block; without it nothing more is checked. loneWords, on unless set false,
 *   also reports a short word alone on a line of a headline (loneWords below), so in the studio
 *   it blocks a download like any other problem. No piece turns it off.
 * @returns {string[]} One plain-language message per problem; empty when clean.
 */
export function inspectPage(doc, { safeBottom = SAFE_BOTTOM, safeEdge, loneWords: lone = true } = {}) {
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
  if (safeEdge) out.push(...edgeProblems(main, safeEdge, what));
  if (lone) out.push(...loneWords(main));
  return out;
}

/**
 * Headline lines that hold one short word (shortWord: LONE_WORD_MAX letters or digits or
 * fewer, counted as graphemes, the test headline() binds by; engine/headline-mark.js) alone, in
 * a headline of two or more words. A word broken across lines counts on each line it reaches,
 * never as a short word alone. A headline is the element marked data-headline, or the one that
 * holds text headline() marked (HEADLINE_MARK): its [data-fit] box, else the block that
 * holds the text. A word inside [data-accent-line], a line the design sets on its own on
 * purpose (the approved flyer's accent year), is never reported.
 */
function loneWords(main) {
  const doc = main.ownerDocument;
  const view = doc.defaultView;
  const blockOf = (el) => {
    while (el.parentElement && /^(inline|contents)$/.test(view.getComputedStyle(el).display)) el = el.parentElement;
    return el;
  };
  const found = new Set(main.querySelectorAll('[data-headline]'));
  const marks = doc.createTreeWalker(main, 128 /* NodeFilter.SHOW_COMMENT */);
  for (let n = marks.nextNode(); n; n = marks.nextNode()) {
    if (n.data !== HEADLINE_MARK || !n.parentElement) continue;
    found.add(n.parentElement.closest('[data-headline], [data-fit]') ?? blockOf(n.parentElement));
  }
  // A headline inside another is read with it. In page order.
  const titles = [...found]
    .filter((t) => ![...found].some((o) => o !== t && o.contains(t)))
    .sort((a, b) => (a.compareDocumentPosition(b) & 4 /* Node.DOCUMENT_POSITION_FOLLOWING */ ? -1 : 1));
  const range = doc.createRange();
  const out = [];
  for (const title of titles) {
    const words = [];
    let count = 0;
    const walker = doc.createTreeWalker(title, 4 /* NodeFilter.SHOW_TEXT */);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (t.parentElement.closest('svg, script, style')) continue;
      const exempt = Boolean(t.parentElement.closest('[data-accent-line]'));
      for (const m of t.data.matchAll(/\S+/g)) {
        range.setStart(t, m.index);
        range.setEnd(t, m.index + m[0].length);
        // One rect per line the word reaches (a word broken across lines has several).
        const parts = [];
        for (const r of range.getClientRects()) {
          if (!r.width || !r.height) continue;
          if (!parts.length || newLine(parts[parts.length - 1], r)) parts.push(r);
        }
        if (!parts.length) continue;
        count++;
        for (const rect of parts) words.push({ text: m[0], rect, exempt, part: parts.length > 1 });
      }
    }
    if (count < 2) continue;
    const lines = [];
    for (const w of words) {
      const line = lines[lines.length - 1];
      const prev = line?.[line.length - 1].rect;
      if (prev && !newLine(prev, w.rect)) line.push(w);
      else lines.push([w]);
    }
    for (const [w, ...rest] of lines) {
      if (rest.length || w.exempt || w.part || !shortWord(w.text)) continue;
      out.push(`"${w.text}" sits alone on a line of the headline in .${title.className.split(' ')[0] || title.tagName.toLowerCase()}; reword or shorten the headline so it sits with another word`);
    }
  }
  return out;
}

/** Whether b, the word after a, starts a new line: it starts before a ends and sits lower (as studio/export-lock.js reads lines). */
function newLine(a, b) {
  const lower = (b.top + b.height / 2) - (a.top + a.height / 2) > Math.min(a.height, b.height) / 4;
  return b.left < a.right - 0.5 && lower;
}

/**
 * Text, the logo and partner logos closer than `edge` px to any side of the root block. A
 * text rect is the font's content area, which overhangs a tight line-height, so it is clipped
 * to the block that holds the text. A unit logo shifted onto the column by its own transparent
 * margin (data-inset, set by the page script) is judged by its visible mark.
 */
function edgeProblems(main, edge, what) {
  const doc = main.ownerDocument;
  const view = doc.defaultView;
  const R = main.getBoundingClientRect();
  const sideOf = (r) => {
    if (r.left < R.left + edge - TOLERANCE) return 'left';
    if (r.right > R.right - edge + TOLERANCE) return 'right';
    if (r.top < R.top + edge - TOLERANCE) return 'top';
    if (r.bottom > R.bottom - edge + TOLERANCE) return 'bottom';
    return null;
  };
  const where = (side) => `inside the ${edge} px safe area at the ${side} of the ${what}`;
  const blockOf = (el) => {
    while (el.parentElement && view.getComputedStyle(el).display.startsWith('inline')) el = el.parentElement;
    return el.getBoundingClientRect();
  };
  const out = [];
  const walker = doc.createTreeWalker(main, 4 /* NodeFilter.SHOW_TEXT */);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || n.parentElement.closest('script, style')) continue;
    const range = doc.createRange();
    range.selectNodeContents(n);
    const block = blockOf(n.parentElement);
    for (const r of range.getClientRects()) {
      if (!r.width || !r.height) continue;
      const side = sideOf({ left: r.left, right: r.right, top: Math.max(r.top, block.top), bottom: Math.min(r.bottom, block.bottom) });
      if (side) {
        out.push(`"${n.textContent.trim().slice(0, 30)}" sits ${where(side)}; shorten the copy`);
        break;
      }
    }
  }
  for (const el of main.querySelectorAll('.logo, .partner')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const inset = Number(el.dataset.inset ?? 0) * r.width;
    const side = sideOf({ left: r.left + inset, right: r.right, top: r.top, bottom: r.bottom });
    if (side) out.push(`${el.classList.contains('partner') ? 'a partner logo' : 'the logo'} sits ${where(side)}`);
  }
  return out;
}
