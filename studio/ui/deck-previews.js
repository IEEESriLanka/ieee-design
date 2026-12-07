// 16:9 slide deck preview cards for Studio Decks mode.
// Renders every slide stacked cleanly inside a scaled 1920 x 1080 iframe (zero inline script),
// surfaces speaker notes in a collapsible drawer, and keeps rawHtml + scenes ready for
// instant browser .pptx download and vector PDF print export.

import { SLIDE_HEIGHT, SLIDE_WIDTH } from '../../engine/slides/registry.js';
import { esc } from './html.js';
import { treatmentTitle } from './previews.js';

const SLIDE_GAP_PX = 24;

export function createDeckPreviews(root) {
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
    el.className = 'treatment card deck-treatment';
    el.dataset.id = item.id;
    el.innerHTML = `<div class="stage deck-stage-box"><div class="scaler"><iframe data-treatment="${esc(item.id)}" title="Preview of the ${esc(item.title || treatmentTitle(item.id))} deck theme" tabindex="-1" scrolling="no"></iframe></div></div>
  <div class="treatment-body">
    <div class="treatment-head"><h3 class="treatment-title">${esc(item.title || treatmentTitle(item.id))}</h3><span class="ground-tag"></span></div>
    <p class="note"></p>
    <div class="deck-notes-wrap"></div>
    <div class="treatment-status" aria-live="polite"></div>
    <div class="treatment-actions"></div>
  </div>`;
    return {
      el,
      frame: el.querySelector('iframe'),
      stage: el.querySelector('.stage'),
      scaler: el.querySelector('.scaler'),
      width: SLIDE_WIDTH,
      height: SLIDE_HEIGHT,
      rawHtml: null,
      scenes: [],
    };
  }

  function renderNotesSummary(el, scenes) {
    const withNotes = (scenes ?? []).filter((s) => s.notes && s.notes.trim());
    const wrap = el.querySelector('.deck-notes-wrap');
    if (!withNotes.length) {
      wrap.innerHTML = '';
      return;
    }
    const items = withNotes.map((s) => `<li><strong>Slide ${s.index + 1} (${esc(s.layout)}):</strong> ${esc(s.notes)}</li>`).join('');
    wrap.innerHTML = `<details class="deck-notes"><summary>Speaker notes (${withNotes.length})</summary><ul>${items}</ul></details>`;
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
      c.width = item.width ?? SLIDE_WIDTH;
      c.el.querySelector('.treatment-title').textContent = item.title || treatmentTitle(item.id);
      c.el.querySelector('.note').textContent = item.note;
      c.el.querySelector('.ground-tag').textContent = item.ground === 'dark' ? 'Dark auditorium' : 'Light editorial';
      renderNotesSummary(c.el, item.scenes);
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

  async function load(item) {
    const c = cards.get(item.id);
    if (item.error || !item.html) {
      c.rawHtml = null;
      c.scenes = [];
      c.frame.removeAttribute('srcdoc');
      return { problems: [], slideCount: 0, error: item.error ?? 'this deck theme could not be built' };
    }
    c.scenes = item.scenes ?? [];
    if (c.rawHtml === item.html) return { problems: item.fit?.problems ?? [], slideCount: c.scenes.length, error: null };
    c.rawHtml = item.html;

    const count = Math.max(1, c.scenes.length);
    const totalH = count * SLIDE_HEIGHT + (count + 1) * SLIDE_GAP_PX;
    c.height = totalH;
    c.frame.style.width = `${SLIDE_WIDTH}px`;
    c.frame.style.height = `${totalH}px`;
    c.scaler.style.width = `${SLIDE_WIDTH}px`;
    c.scaler.style.height = `${totalH}px`;

    const loaded = srcdocLoaded(c.frame);
    c.frame.srcdoc = item.html;
    await loaded;
    try {
      await c.frame.contentDocument.fonts.ready;
    } catch {
      // ignore
    }
    fit(c);
    return { problems: item.fit?.problems ?? [], slideCount: count, error: null };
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
    scenes: (id) => cards.get(id)?.scenes ?? [],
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
