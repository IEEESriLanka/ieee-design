// Multi-page preview cards for Studio Documents mode.
// Renders each document treatment inside a true-width iframe, awaits pagination (dataset.ready)
// and fonts/images, measures every page with inspectDocument(), and stacks all paginated sheets
// cleanly at scale so the volunteer previews exact page breaks before saving a vector PDF.

import { inspectDocument } from '../../engine/documents/checks.js';
import { esc } from './html.js';
import { treatmentTitle } from './previews.js';

const PREVIEW_PAGE_GAP_PX = 20;

const PREVIEW_STYLE = `<style data-studio-preview>
  html, body { background: #DCE3EC !important; padding: 0 !important; }
  .doc-pages { display: flex !important; flex-direction: column !important; gap: ${PREVIEW_PAGE_GAP_PX}px !important; }
  .doc-page { box-shadow: none !important; outline: 1px solid #C5D2DF; }
</style>`;

export function createDocumentPreviews(root) {
  /** @type {Map<string, {el: HTMLElement, frame: HTMLIFrameElement, stage: HTMLElement, scaler: HTMLElement, width: number, height: number, rawHtml: string|null, result: any}>} */
  const cards = new Map();

  const fit = (c) => {
    const s = c.stage.clientWidth / c.width;
    if (!s) return;
    c.scaler.style.transform = `scale(${s})`;
    c.stage.style.height = `${Math.round(c.height * s)}px`;
  };
  new ResizeObserver(() => cards.forEach(fit)).observe(root);

  function make(item) {
    const el = document.createElement('article');
    el.className = 'treatment card doc-treatment';
    el.dataset.id = item.id;
    el.innerHTML = `<div class="stage doc-stage"><div class="scaler"><iframe data-treatment="${esc(item.id)}" title="Preview of the ${esc(item.title || treatmentTitle(item.id))} treatment" tabindex="-1" scrolling="no"></iframe></div></div>
  <div class="treatment-body">
    <div class="treatment-head"><h3 class="treatment-title">${esc(item.title || treatmentTitle(item.id))}</h3><span class="ground-tag"></span></div>
    <p class="note"></p>
    <div class="treatment-status" aria-live="polite"></div>
    <div class="treatment-actions"></div>
  </div>`;
    return {
      el,
      frame: el.querySelector('iframe'),
      stage: el.querySelector('.stage'),
      scaler: el.querySelector('.scaler'),
      width: item.width,
      height: item.height,
      rawHtml: null,
      result: null,
    };
  }

  function setItems(items) {
    const ids = new Set(items.map((i) => i.id));
    for (const [id, c] of cards) {
      if (!ids.has(id)) {
        c.el.remove();
        cards.delete(id);
      }
    }
    items.forEach((item, i) => {
      let c = cards.get(item.id);
      if (!c) {
        c = make(item);
        cards.set(item.id, c);
      }
      const at = root.children[i] ?? null;
      if (at !== c.el) root.insertBefore(c.el, at);
      c.width = item.width;
      c.el.querySelector('.treatment-title').textContent = item.title || treatmentTitle(item.id);
      c.el.querySelector('.note').textContent = item.note;
      c.el.querySelector('.ground-tag').textContent = item.ground === 'dark' ? 'Dark cover' : 'Light cover';
      fit(c);
    });
  }

  const srcdocLoaded = (frame) => new Promise((resolve) => {
    const on = () => {
      if (frame.contentWindow?.location.href !== 'about:srcdoc') return;
      frame.removeEventListener('load', on);
      resolve();
    };
    frame.addEventListener('load', on);
  });

  async function waitPaginated(doc) {
    const start = Date.now();
    while (doc.body?.dataset?.ready !== '1') {
      if (Date.now() - start > 15_000) throw new Error('timed out waiting for document pagination');
      await new Promise((r) => setTimeout(r, 20));
    }
    await doc.fonts.ready;
  }

  async function load(item) {
    const c = cards.get(item.id);
    if (item.error || !item.html) {
      c.rawHtml = null;
      c.result = null;
      c.frame.removeAttribute('srcdoc');
      return { problems: [], warnings: [], pageCount: 0, error: item.error ?? 'this treatment could not be built' };
    }
    if (c.rawHtml === item.html && c.result) return c.result;
    c.rawHtml = item.html;
    c.result = null;

    // Preview adds inter-page spacing; printDocument() uses the clean rawHtml without preview chrome.
    const previewHtml = item.html.replace('</head>', `${PREVIEW_STYLE}</head>`);
    c.frame.style.width = `${item.width}px`;
    c.frame.style.height = `${item.height}px`;
    c.scaler.style.width = `${item.width}px`;
    c.scaler.style.height = `${item.height}px`;

    const loaded = srcdocLoaded(c.frame);
    c.frame.srcdoc = previewHtml;
    await loaded;
    const doc = c.frame.contentDocument;
    try {
      await waitPaginated(doc);
      const res = inspectDocument(doc);
      const totalH = Math.max(item.height, res.pageCount * item.height + Math.max(0, res.pageCount - 1) * PREVIEW_PAGE_GAP_PX);
      c.height = totalH;
      c.frame.style.height = `${totalH}px`;
      c.scaler.style.height = `${totalH}px`;
      fit(c);
      c.result = { ...res, error: null };
    } catch (e) {
      c.result = { problems: [], warnings: [], pageCount: 0, error: e instanceof Error ? e.message : String(e) };
    }
    return c.result;
  }

  return {
    async render(items) {
      setItems(items);
      return Promise.all(items.map(load));
    },
    clear() {
      cards.forEach((c) => c.el.remove());
      cards.clear();
    },
    rawHtml: (id) => cards.get(id)?.rawHtml ?? null,
    frame: (id) => cards.get(id)?.frame ?? null,
    ids: () => [...cards.keys()],
    parts: (id) => {
      const c = cards.get(id);
      if (!c) return null;
      return {
        card: c.el,
        status: c.el.querySelector('.treatment-status'),
        actions: c.el.querySelector('.treatment-actions'),
      };
    },
  };
}
