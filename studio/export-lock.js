// Holds the export's DOM clone to the layout Chrome drew in the frame. modern-screenshot
// (studio/export.js) rebuilds the frame as a clone that carries each element's computed style
// inline and draws that clone as an SVG image, which lays it out again. Two things let the
// second layout differ from the first:
//
// 1. Lengths that come from layout (width, height, margins, paddings, insets, border widths)
//    come back from getComputedStyle rounded to six significant digits and divided by the
//    zoom the page script set. Set again on the clone and multiplied back, a box can land one
//    layout unit (1/64 px) short of its content, so a row that just fits wraps and a column of
//    fixed height breaks into a second column (Task 14: the LinkedIn action row and column),
//    and a zoomed 4 px border can come back as 3 px.
// 2. Anything else the image measures a shade differently would move a line break unseen.
//
// lockClone puts every such length back at the frame's own layout value, then fixes each
// line of text where the frame broke it (a forced break at each line start and no other
// wrapping) and holds each wrapping flex row that sits on one line to that line. It reads the
// frame and writes only the clone.

const SKIPPED = new Set(['STYLE', 'SCRIPT']);
// Elements the capture replaces with something else (a canvas by an image, an iframe by its
// document); they have no children to pair.
const REPLACED = new Set(['CANVAS', 'IFRAME', 'VIDEO']);
const LAYOUT_LENGTH = /^(width|height|inline-size|block-size|(margin|padding)-(top|right|bottom|left|block-start|block-end|inline-start|inline-end)|top|right|bottom|left|inset-(block|inline)-(start|end))$/;
const BORDER_WIDTH = /^border-(top|right|bottom|left|block-start|block-end|inline-start|inline-end)-width$/;
const SVG_NS = 'http://www.w3.org/2000/svg';
const ATOMIC = new Set(['IMG', 'svg', 'VIDEO', 'CANVAS', 'IFRAME', 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'OBJECT', 'EMBED']);

/** The hidden iframe modern-screenshot adds to the frame while it reads default styles. */
export const isCaptureSandbox = (node) => node.nodeType === 1 && node.tagName === 'IFRAME' && node.id.startsWith('__SANDBOX__');

/**
 * Each frame node beside its clone, in document order, skipping what the capture skips
 * (comments, style and script elements, its own sandbox).
 * @returns {Map<Node, Node>}
 */
function pairNodes(src, clone, map = new Map()) {
  map.set(src, clone);
  if (src.nodeType === 1 && REPLACED.has(src.tagName)) return map;
  let c = clone.firstChild;
  for (let s = src.firstChild; s; s = s.nextSibling) {
    if (s.nodeType === 8 || (s.nodeType === 1 && (SKIPPED.has(s.tagName) || isCaptureSandbox(s)))) continue;
    if (!c || c.nodeType !== s.nodeType || (s.nodeType === 1 && c.localName !== s.localName && !REPLACED.has(s.tagName))) {
      throw new Error(`export: the clone does not match the frame at <${s.nodeName.toLowerCase()}>`);
    }
    pairNodes(s, c, map);
    c = c.nextSibling;
  }
  return map;
}

/** An element's zoom with its ancestors' (currentCSSZoom where the engine has it). */
function zoomOf(el, view) {
  if (typeof el.currentCSSZoom === 'number') return el.currentCSSZoom;
  let z = 1;
  for (let e = el; e; e = e.parentElement) z *= parseFloat(view.getComputedStyle(e).zoom) || 1;
  return z;
}

/**
 * Puts each layout length of the clone back at the frame's value. A length that came from
 * layout is read back as the used length over the zoom, so times the zoom it lies within
 * six-digit rounding of a whole number of layout units (1/64 px; Gecko counts 1/60 px) or,
 * for a border, of device pixels. The length written is that whole number of units over the
 * zoom (when zoomed, a quarter unit more), which lands on the same unit whether the engine
 * truncates or rounds.
 */
function restoreLengths(src, clone, view, unit) {
  const style = clone.style;
  const z = zoomOf(src, view);
  const borderUnit = 1 / (view.devicePixelRatio || 1);
  for (let i = style.length - 1; i >= 0; i--) {
    const name = style.item(i);
    const q = LAYOUT_LENGTH.test(name) ? unit : BORDER_WIDTH.test(name) ? borderUnit : 0;
    if (!q) continue;
    const value = style.getPropertyValue(name);
    if (!/^-?[\d.]+(e-?\d+)?px$/.test(value)) continue;
    // A border of whole device pixels is drawn as given (WebKit reports a border's width
    // before the zoom, already whole, and zooms it again).
    if (q === borderUnit && Math.abs(parseFloat(value) / q - Math.round(parseFloat(value) / q)) < 1e-6) continue;
    // A length the page set (14 px, zoomed to 11.9) is read back as set, off the unit grid:
    // the clone works it out from the same value exactly as the frame did. Only a length that
    // came from layout sits on the grid, give or take the six digits it was read back with.
    const v = parseFloat(value);
    const units = (v * z) / q;
    const sixDigits = 0.5 * 10 ** (Math.floor(Math.log10(Math.abs(v) || 1)) - 5);
    if (Math.abs(units - Math.round(units)) > (sixDigits * z) / q + 1e-3) continue;
    const used = Math.round(units) * q;
    // Unzoomed, a whole number of units is written exactly, which every engine keeps however
    // it rounds. Zoomed, the product can fall a hair short and be cut to the unit below, so a
    // quarter unit more, away from zero.
    const nudge = z === 1 ? 0 : q / 4;
    const exact = used === 0 ? 0 : (used + Math.sign(used) * nudge) / z;
    style.setProperty(name, `${exact}px`, style.getPropertyPriority(name));
  }
}

/** The element whose inline content holds a node: the nearest ancestor that is not inline. */
function containerOf(el, display) {
  while (el && (display(el) === 'inline' || display(el) === 'contents')) el = el.parentElement;
  return el;
}

const isAtomicInline = (el, d) => d.startsWith('inline-') || (d === 'inline' && ATOMIC.has(el.tagName));

/**
 * The text and atomic inline boxes of each inline formatting context in the frame, in order,
 * each with its rect, plus where the frame already forces a break (a br).
 * @returns {Map<Element, Array<{node: Node, offset?: number, rect?: DOMRect, br?: true}>>}
 */
function inlineContent(doc, display) {
  const groups = new Map();
  const add = (container, item) => {
    if (!groups.has(container)) groups.set(container, []);
    groups.get(container).push(item);
  };
  const range = doc.createRange();
  // An svg is one box in its line; nothing inside it is text of the page.
  const inSvg = (n) => n.parentElement?.namespaceURI === SVG_NS;
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (inSvg(n) || (n.nodeType === 1 && (SKIPPED.has(n.tagName) || isCaptureSandbox(n) || display(n) === 'none'))
      ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 1) {
      const d = display(n);
      if (n.tagName === 'BR') add(containerOf(n.parentElement, display), { node: n, br: true });
      else if (isAtomicInline(n, d)) {
        const rect = n.getBoundingClientRect();
        if (rect.width || rect.height) add(containerOf(n.parentElement, display), { node: n, rect });
      }
      continue;
    }
    const text = n.data;
    if (!/\S/.test(text)) continue;
    const container = containerOf(n.parentElement, display);
    range.selectNodeContents(n);
    const fragments = [...range.getClientRects()].filter((r) => r.width || r.height);
    if (!fragments.length) continue;
    // Every fragment at one height: the node sits on one line. In doubt, every character is read.
    const oneLine = fragments.every((r) => !lower(fragments[0], r) && !lower(r, fragments[0]));
    const first = text.search(/\S/);
    const last = text.length - 1 - [...text].reverse().findIndex((c) => /\S/.test(c));
    // A newline the page keeps (pre, pre-wrap, pre-line) is a break of its own.
    const keepsNewlines = /^(pre|pre-wrap|pre-line|break-spaces)$/.test(doc.defaultView.getComputedStyle(n.parentElement).whiteSpace);
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '\n' && keepsNewlines) add(container, { node: n, br: true });
      if (!/\S/.test(text[i])) continue;
      // On one line, its first and last characters place the whole node.
      if (oneLine && i !== first && i !== last) continue;
      range.setStart(n, i);
      range.setEnd(n, i + 1);
      const rect = range.getClientRects()[0];
      if (rect) add(container, { node: n, offset: i, rect });
    }
  }
  return groups;
}

/** Whether b sits lower than a by more than a quarter of the smaller height. */
const lower = (a, b) => (b.top + b.height / 2) - (a.top + a.height / 2) > Math.min(a.height, b.height) / 4;

/**
 * Whether b, the next box after a in the text, starts a new line, in left-to-right text: it
 * starts before a ends and sits lower (a vowel sign drawn before its letter starts before
 * the letter ends but is not lower; a smaller face on the same line is lower but starts
 * where a ends).
 */
const newLine = (a, b) => b.left < a.right - 0.5 && lower(a, b);

/** The frame's line breaks for one inline formatting context: the item that starts each line after the first, unless a br already forces it. */
function lineStarts(items) {
  const starts = [];
  let prev = null;
  let forced = false;
  for (const item of items) {
    if (item.br) { forced = true; continue; }
    if (prev && newLine(prev.rect, item.rect) && !forced) starts.push(item);
    forced = false;
    prev = item;
  }
  return starts;
}

/** The node to put a break before so that it starts the line item starts, outside any inline box that starts with it. */
function breakPoint(item, container) {
  let node = item.node;
  const atStart = (n) => {
    for (let s = n.previousSibling; s; s = s.previousSibling) {
      if (s.nodeType === 1 && !SKIPPED.has(s.tagName)) return false;
      if (s.nodeType === 3 && /\S/.test(s.data)) return false;
    }
    return true;
  };
  if (item.offset > 0 && /\S/.test(node.data.slice(0, item.offset))) return { node, offset: item.offset };
  while (node.parentElement && node.parentElement !== container && atStart(node)) node = node.parentElement;
  return { node, offset: 0 };
}

/** Stops wrapping in the clone of an element (text-wrap-mode, or white-space where that is all there is). */
function noWrap(clone, src, view) {
  if (view.CSS?.supports?.('text-wrap-mode', 'nowrap')) {
    clone.style.setProperty('text-wrap-mode', 'nowrap', 'important');
    return;
  }
  const ws = view.getComputedStyle(src).whiteSpace;
  if (ws === 'normal') clone.style.setProperty('white-space', 'nowrap', 'important');
  else if (ws === 'pre-wrap') clone.style.setProperty('white-space', 'pre', 'important');
}

/**
 * Fixes every line of text in the clone where the frame broke it: a br at each line start
 * and no other wrapping. Text that is itself an item of a flex or grid box and runs over
 * several lines is first given an element of its own, so the breaks stay inside its item.
 */
function lockLines(doc, map, view, display) {
  // Every line start is found before the clone changes.
  const edits = [];
  for (const [container, items] of inlineContent(doc, display)) {
    if (/flex|grid/.test(display(container))) {
      // The only inline content of a flex or grid box is its text, each text node an item of
      // its own; one that runs over several lines gets the span.
      const nodes = new Set(items.filter((i) => !i.br).map((i) => i.node));
      const wraps = [...nodes].map((node) => ({ node, starts: lineStarts(items.filter((i) => i.node === node)) })).filter((w) => w.starts.length);
      edits.push({ container, items, starts: [], wraps });
    } else {
      edits.push({ container, items, starts: lineStarts(items), wraps: [] });
    }
  }
  for (const { container, items, starts, wraps } of edits) {
    const clone = map.get(container);
    if (!clone?.style) continue;
    noWrap(clone, container, view);
    // An inline box inside that sets its own wrapping would wrap again; hold it too.
    for (const { node } of items) {
      for (let el = node.parentElement; el && el !== container; el = el.parentElement) {
        const c = map.get(el);
        if (c?.style && (c.style.getPropertyValue('text-wrap-mode') || c.style.getPropertyValue('white-space'))) noWrap(c, el, view);
      }
    }
    for (const item of [...starts].reverse()) {
      const at = breakPoint(item, container);
      if (at.offset > 0) insertBreak(map.get(at.node), at.offset);
      else map.get(at.node).before(map.get(at.node).ownerDocument.createElement('br'));
    }
    for (const { node, starts: own } of wraps) {
      // A span around the text, in the clone only, standing in for its anonymous item.
      const text = map.get(node);
      const span = text.ownerDocument.createElement('span');
      text.replaceWith(span);
      span.append(text);
      for (const item of [...own].reverse()) insertBreak(text, item.offset);
    }
  }
}

/** Splits a clone text node and puts a br before the part from offset on. */
function insertBreak(text, offset) {
  const tail = text.splitText(offset);
  tail.before(text.ownerDocument.createElement('br'));
}

/**
 * Holds each wrapping flex box whose items the frame set on one line to that line, so the
 * clone cannot move an item to a second line. The items share one line when their spans
 * across it all meet (items on a second line start where the first line ends). A box that
 * wraps onto several lines, or that this cannot tell, keeps wrapping, on the lengths
 * restoreLengths put back. (With align-content other than normal or stretch, a wrapping box
 * on one line does not fill its height as a box that never wraps does, so it is left as is.)
 */
function lockFlexRows(doc, map, view) {
  for (const el of doc.body.querySelectorAll('*')) {
    const cs = view.getComputedStyle(el);
    if (!/flex/.test(cs.display) || cs.flexWrap !== 'wrap' || !/^(normal|stretch)$/.test(cs.alignContent)) continue;
    const row = cs.flexDirection.startsWith('row');
    const spans = [...el.children]
      .filter((c) => !SKIPPED.has(c.tagName) && !isCaptureSandbox(c))
      .filter((c) => {
        const s = view.getComputedStyle(c);
        return s.display !== 'none' && s.position !== 'absolute' && s.position !== 'fixed';
      })
      .map((c) => c.getBoundingClientRect())
      .map((r) => (row ? [r.top, r.bottom] : [r.left, r.right]));
    const oneLine = !spans.length || Math.max(...spans.map((s) => s[0])) < Math.min(...spans.map((s) => s[1])) - 0.5;
    const clone = map.get(el);
    if (oneLine && clone?.style) clone.style.setProperty('flex-wrap', 'nowrap', 'important');
  }
}

/**
 * Holds the capture's clone of the frame's document to the layout the frame drew.
 * modern-screenshot calls it once with the clone of doc.documentElement (onCloneNode).
 * @param {Document} doc the frame's document, laid out and ready (whenReady)
 * @param {Element} clone the capture's clone of doc.documentElement
 */
export function lockClone(doc, clone) {
  const view = doc.defaultView;
  const map = pairNodes(doc.documentElement, clone);
  const unit = /Firefox\//.test(view.navigator.userAgent) ? 1 / 60 : 1 / 64;
  const displays = new Map();
  const display = (el) => {
    if (!displays.has(el)) displays.set(el, view.getComputedStyle(el).display);
    return displays.get(el);
  };
  for (const [src, c] of map) if (src.nodeType === 1 && c.style) restoreLengths(src, c, view, unit);
  lockFlexRows(doc, map, view);
  lockLines(doc, map, view, display);
}
