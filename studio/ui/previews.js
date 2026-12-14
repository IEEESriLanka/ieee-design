// Every treatment side by side. Each preview is an iframe whose srcdoc is the built piece at
// its TRUE pixel size (no sandbox: the piece's fit script must run, and export reads the
// frame's document). Preview scaling is a CSS transform on a wrapper, never on the piece, so
// export captures true size. After each load: whenReady (fonts, images, fit script), then
// inspectPage.

import { whenReady } from '../export.js';
import { inspectPage } from '../../engine/checks.js';
import { esc } from './html.js';


/** "navy-gold" reads as "Navy gold". */
export const treatmentTitle = (id) => {
  const words = String(id).split('-');
  return [words[0][0].toUpperCase() + words[0].slice(1), ...words.slice(1)].join(' ');
};

/**
 * @typedef {{id: string, title?: string, group?: string, concept?: boolean, note: string, omits?: string, ground: 'light'|'dark', html?: string, width: number, height: number, check?: {safeBottom?: number, safeEdge?: number}, error?: string}} PreviewItem
 *   check: the piece's own safe area for inspectPage (buildPiece's check); omits: a concept
 *   card's second line, what the look leaves out of the brief (cut-warning.js omitsNote), '' for none
 * @typedef {{problems: string[], error: string|null, cut: string}} PreviewResult
 *   cut: the fields of the lines the piece left out to fit (its body[data-cut]), '' for none
 */

/** @param {HTMLElement} root the grid that holds the cards */
export function createPreviews(root) {
  /** @type {Map<string, {el: HTMLElement, frame: HTMLIFrameElement, stage: HTMLElement, scaler: HTMLElement, width: number, height: number, html: string|null, result: PreviewResult|null}>} */
  const cards = new Map();
  /** @type {Map<string, HTMLElement>} the group headings, by name */
  const headings = new Map();

  const heading = (name) => {
    let h = headings.get(name);
    if (!h) {
      h = document.createElement('div');
      h.className = 'preview-group';
      h.dataset.group = name;
      h.innerHTML = '<h3 class="preview-group-title"></h3><span class="preview-group-action"></span>';
      h.querySelector('h3').textContent = name;
      headings.set(name, h);
    }
    return h;
  };

  const fit = (c) => {
    const s = c.stage.clientWidth / c.width;
    if (!s) return;
    c.scaler.style.transform = `scale(${s})`;
    c.stage.style.height = `${Math.round(c.height * s)}px`;
  };
  const fitAll = () => cards.forEach(fit);
  // Each stage too: the editor resizes one card's stage (the canvas) without the grid changing.
  // A frame later, so a fit that changes a stage's height never loops the observer.
  const ro = new ResizeObserver(() => requestAnimationFrame(fitAll));
  ro.observe(root);

  function make(item) {
    const el = document.createElement('article');
    el.className = 'treatment card';
    el.dataset.id = item.id;
    el.innerHTML = `<div class="stage"><div class="scaler"><iframe data-treatment="${esc(item.id)}" title="Preview of the ${esc(item.title ?? treatmentTitle(item.id))} treatment" tabindex="-1" scrolling="no"></iframe></div></div>
  <div class="treatment-body">
    <div class="treatment-head"><h3 class="treatment-title">${esc(item.title ?? treatmentTitle(item.id))}</h3><span class="ground-tag"></span></div>
    <p class="note"></p>
    <p class="note note-omits" hidden></p>
    <div class="treatment-status" aria-live="polite"></div>
    <div class="treatment-actions"></div>
    <div class="treatment-variation"></div>
  </div>`;
    ro.observe(el.querySelector('.stage'));
    return {
      el,
      frame: el.querySelector('iframe'),
      stage: el.querySelector('.stage'),
      scaler: el.querySelector('.scaler'),
      width: item.width,
      height: item.height,
      html: null,
      result: null,
    };
  }

  /** Makes the cards match the items, in order, reusing cards whose id stays. */
  function setItems(items) {
    const ids = new Set(items.map((i) => i.id));
    for (const [id, c] of cards) {
      if (!ids.has(id)) {
        c.el.remove();
        cards.delete(id);
      }
    }
    // The nodes in order: a heading before the first card of each group (when items name groups).
    const nodes = [];
    const groups = new Set();
    const seen = new Set();
    for (const item of items) {
      let c = cards.get(item.id);
      if (!c) {
        c = make(item);
        cards.set(item.id, c);
      }
      if (item.group && !seen.has(item.group)) {
        seen.add(item.group);
        nodes.push(heading(item.group));
      }
      if (item.group) groups.add(item.group);
      nodes.push(c.el);
    }
    for (const [name, h] of headings) if (!groups.has(name)) { h.remove(); headings.delete(name); }
    // Keep the order, moving a node only when it is out of place: a moved iframe reloads.
    nodes.forEach((node, i) => {
      const at = root.children[i] ?? null;
      if (at !== node) root.insertBefore(node, at);
    });
    items.forEach((item) => {
      const c = cards.get(item.id);
      c.el.dataset.concept = item.concept ? 'true' : 'false';
      c.el.querySelector('.treatment-title').textContent = item.title ?? treatmentTitle(item.id);
      c.frame.title = `Preview of the ${item.title ?? treatmentTitle(item.id)} treatment`;
      c.width = item.width;
      c.height = item.height;
      c.frame.style.width = `${item.width}px`;
      c.frame.style.height = `${item.height}px`;
      c.scaler.style.width = `${item.width}px`;
      c.scaler.style.height = `${item.height}px`;
      c.el.querySelector('.note').textContent = item.note;
      const omits = c.el.querySelector('.note-omits');
      omits.textContent = item.omits ?? '';
      omits.hidden = !item.omits;
      c.el.querySelector('.ground-tag').textContent = item.ground === 'dark' ? 'Dark ground' : 'Light ground';
      fit(c);
    });
  }

  /** Resolves on the load of the srcdoc document, not the about:blank a new frame starts with. */
  const srcdocLoaded = (frame) => new Promise((resolve) => {
    const on = () => {
      if (frame.contentWindow?.location.href !== 'about:srcdoc') return;
      frame.removeEventListener('load', on);
      resolve();
    };
    frame.addEventListener('load', on);
  });

  /** @returns {Promise<PreviewResult>} */
  async function load(item) {
    const c = cards.get(item.id);
    if (item.error || !item.html) {
      c.html = null;
      c.result = null;
      c.frame.removeAttribute('srcdoc');
      return { problems: [], error: item.error ?? 'this treatment could not be built', cut: '' };
    }
    if (c.html === item.html && c.result) return c.result;
    c.html = item.html;
    c.result = null;
    const loaded = srcdocLoaded(c.frame);
    c.frame.srcdoc = item.html;
    await loaded;
    const doc = c.frame.contentDocument;
    try {
      await whenReady(doc);
      c.result = { problems: inspectPage(doc, item.check), error: null, cut: doc.body.dataset.cut ?? '' };
    } catch (e) {
      c.result = { problems: [], error: `this treatment could not be drawn (${e instanceof Error ? e.message : e})`, cut: '' };
    }
    return c.result;
  }

  return {
    /**
     * @param {PreviewItem[]} items
     * @returns {Promise<PreviewResult[]>}
     */
    async render(items) {
      setItems(items);
      return Promise.all(items.map(load));
    },
    /** @param {string} id */
    frame: (id) => cards.get(id)?.frame ?? null,
    /** The ids of the cards shown, in order. */
    ids: () => [...cards.keys()],
    /** The card's status and actions areas, for main.js to fill. */
    parts: (id) => {
      const el = cards.get(id)?.el;
      return el ? { card: el, status: el.querySelector('.treatment-status'), actions: el.querySelector('.treatment-actions'), variation: el.querySelector('.treatment-variation') } : null;
    },
    clear() {
      cards.forEach((c) => c.el.remove());
      cards.clear();
      headings.forEach((h) => h.remove());
      headings.clear();
    },
  };
}
