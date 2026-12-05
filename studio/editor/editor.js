// The studio editor, wired around the studio's own previews: one look becomes the canvas (its
// card large, its frame outlined part by part), the other looks a grid of thumbnails to switch
// to, an inspector beside it, a toolbar over the selected part and a dock of tools under it.
// Every change goes into the brief through main.js's applyBrief, so the form, the link, the
// rebuild and the checks all follow as they do for typing in the form.

import { createCanvas, pathLabel } from './canvas.js';
import { createInspector } from './inspector.js';
import { createHistory } from './history.js';
import { getPath, setPath, listOf } from './paths.js';
import { treatmentTitle } from '../ui/previews.js';

const ICON = {
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  out: '<circle cx="11" cy="11" r="7"/><path d="M8 11h6M20 20l-4-4"/>',
  in: '<circle cx="11" cy="11" r="7"/><path d="M8 11h6M11 8v6M20 20l-4-4"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON[n]}</svg>`;
const ZOOMS = [0.5, 0.75, 1];

/**
 * @param {object} deps
 * @param {HTMLElement} deps.grid the .workspace-grid
 * @param {HTMLElement} deps.previewsRoot #previews
 * @param {ReturnType<import('../ui/previews.js').createPreviews>} deps.previews
 * @param {() => object|null} deps.getBrief
 * @param {(next: object, opts?: {record?: boolean, coalesce?: string}) => void} deps.applyBrief
 * @param {() => {refusals: string[], treatments: any[]}} deps.result
 * @param {(target: string, y: number) => void} deps.setFocal
 * @param {(list: string, from: number, to: number) => void} deps.move
 * @param {(path: string) => void} deps.remove
 * @param {() => object} deps.profile
 */
export function createEditor(deps) {
  const { grid, previewsRoot, previews } = deps;
  let canvasId = null;
  let canvas = null;
  let canvasCard = null;
  let zoom = 1;
  let history = null;
  let lastItems = [];

  // The inspector, beside the canvas.
  const panel = document.createElement('aside');
  panel.className = 'inspector card';
  panel.setAttribute('aria-labelledby', 'inspector-title');
  panel.setAttribute('data-empty', '');
  panel.innerHTML = `<div class="insp-head"><h2 class="card-title" id="inspector-title">Edit</h2><button type="button" class="btn btn-small btn-secondary insp-done">Done</button></div>
    <p class="insp-empty">Click any part of the design to change it: the words, a photo, a speaker. Double-click words, or press Enter, to type over them.</p>
    <div class="insp-body" aria-live="polite"></div>`;
  grid.append(panel);
  panel.querySelector('.insp-done').addEventListener('click', () => canvas?.select(null));
  grid.classList.add('has-inspector');

  const toolbar = document.createElement('div');
  toolbar.className = 'edit-toolbar';
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', 'Selected part');
  toolbar.hidden = true;

  // The dock, under the canvas.
  const dock = document.createElement('div');
  dock.className = 'editor-dock';
  dock.setAttribute('role', 'toolbar');
  dock.setAttribute('aria-label', 'Editor');
  dock.innerHTML = `
    <button type="button" class="dock-btn" data-dock="undo" aria-label="Undo" title="Undo (Ctrl+Z)">${icon('undo')}</button>
    <button type="button" class="dock-btn" data-dock="redo" aria-label="Redo" title="Redo (Ctrl+Shift+Z)">${icon('redo')}</button>
    <span class="dock-sep" aria-hidden="true"></span>
    <button type="button" class="dock-btn" data-dock="out" aria-label="Zoom out">${icon('out')}</button>
    <span class="dock-zoom" aria-live="polite">Fit</span>
    <button type="button" class="dock-btn" data-dock="in" aria-label="Zoom in">${icon('in')}</button>
    <span class="dock-sep" aria-hidden="true"></span>
    <button type="button" class="dock-status" data-dock="status">On brand</button>
    <button type="button" class="dock-btn" data-dock="download" aria-label="Download this design">${icon('download')}</button>`;
  previewsRoot.after(dock);
  previewsRoot.classList.add('editor-layout');

  const $d = (k) => dock.querySelector(`[data-dock="${k}"]`);

  // The dock magnifies the buttons near the pointer, after ibelick's Dock (21st.dev).
  const motion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches && matchMedia('(hover: hover) and (pointer: fine)').matches;
  dock.addEventListener('pointermove', (e) => {
    if (!motion()) return;
    for (const b of dock.querySelectorAll('.dock-btn')) {
      const r = b.getBoundingClientRect();
      const d = Math.abs(e.clientX - (r.left + r.width / 2));
      b.style.setProperty('--mag', String(1 + Math.max(0, 1 - d / 110) * 0.28));
    }
  });
  dock.addEventListener('pointerleave', () => dock.querySelectorAll('.dock-btn').forEach((b) => b.style.removeProperty('--mag')));

  const ctxFor = () => {
    const brief = deps.getBrief();
    const item = lastItems.find((i) => i.id === canvasId);
    return { piece: brief.piece, template: brief.template, treatment: canvasId, ground: item?.ground ?? 'light', profile: deps.profile() };
  };

  const pathProblems = () => {
    const out = new Map();
    for (const msg of deps.result().refusals ?? []) {
      const m = /^([\w.[\]]+):/.exec(msg);
      if (m) out.set(m[1], msg);
    }
    return out;
  };

  function showSelection(path) {
    const brief = deps.getBrief();
    if (!brief) return;
    const box = path && canvas ? canvas.boxOf(path) : null;
    const cut = path ? Boolean(canvasCard?.querySelector('.treatment-warn')?.textContent.toLowerCase().includes(pathLabel(path))) : false;
    inspector.show(path, brief, { ...ctxFor(), box, cut, problem: path ? pathProblems().get(path) : undefined });
  }

  const inspector = createInspector(panel, toolbar, {
    edit: (path) => canvas?.edit(path),
    setBrief: (next) => deps.applyBrief(next),
    openUpload: (path) => {
      const slot = path.replace(/\[\d+\]/g, '').split('.').pop();
      const target = document.getElementById(`slot-${slot === 'partners' ? 'partners' : slot}`) ?? document.getElementById('uploads');
      target?.scrollIntoView({ block: 'center', behavior: motion() ? 'smooth' : 'auto' });
      const input = target?.closest('section, .slot, .card')?.querySelector('input[type="file"], button');
      input?.focus({ preventScroll: true });
    },
    setFocal: (target, y) => deps.setFocal(target, y),
    move: (list, from, to) => deps.move(list, from, to),
    remove: (path) => deps.remove(path),
  });

  function setCanvas(id) {
    if (!id || id === canvasId && canvasCard?.isConnected) return;
    canvasId = id;
    layout();
    attach();
  }

  /** Marks the canvas card and gives every other look a way to become it. */
  function layout() {
    for (const card of previewsRoot.querySelectorAll('.treatment')) {
      const isCanvas = card.dataset.id === canvasId;
      card.toggleAttribute('data-canvas', isCanvas);
      let pick = card.querySelector(':scope > .look-pick');
      if (isCanvas) {
        pick?.remove();
      } else if (!pick) {
        pick = document.createElement('button');
        pick.type = 'button';
        pick.className = 'look-pick';
        pick.addEventListener('click', () => setCanvas(card.dataset.id));
        card.prepend(pick);
      }
      if (pick) pick.setAttribute('aria-label', `Edit the ${treatmentTitle(card.dataset.id)} look`);
    }
    previewsRoot.querySelectorAll('.treatment').forEach((card) => {
      const item = lastItems.find((i) => i.id === card.dataset.id);
      if (item) card.style.setProperty('--aspect', String(item.width / item.height));
    });
    for (const card of previewsRoot.querySelectorAll('.treatment:not([data-canvas])')) {
      const stage = card.querySelector('.stage');
      if (stage) card.style.setProperty('--pick-h', `${stage.offsetHeight}px`);
    }
    canvasCard = previewsRoot.querySelector('.treatment[data-canvas]');
    zoomTo(zoom);
  }

  function attach() {
    if (!canvasCard) return;
    const stage = canvasCard.querySelector('.stage');
    if (canvas && canvas.stage !== stage) {
      canvas.destroy();
      canvas = null;
    }
    if (!canvas) {
      canvas = createCanvas(stage, {
        onSelect: (path) => showSelection(path),
        onCommitText: (path, text) => deps.applyBrief(setPath(deps.getBrief(), path, text), { coalesce: `text:${path}` }),
      });
      canvas.stage = stage;
      stage.append(toolbar);
    }
    const frame = previews.frame(canvasId);
    if (frame?.contentDocument?.body?.dataset.ready === '1') canvas.show(frame);
    canvas.setProblems([...pathProblems().keys()]);
    showSelection(canvas.selected());
  }

  function zoomTo(z) {
    zoom = z;
    if (canvasCard) canvasCard.style.setProperty('--zoom', String(z));
    const stage = canvasCard?.querySelector('.stage');
    if (stage) stage.style.maxInlineSize = z === 1 ? '' : `${Math.round(z * 100)}%`;
    dock.querySelector('.dock-zoom').textContent = z === 1 ? 'Fit' : `${Math.round(z * 100)}%`;
    $d('out').disabled = z <= ZOOMS[0];
    $d('in').disabled = z >= ZOOMS.at(-1);
    window.dispatchEvent(new Event('resize'));
    requestAnimationFrame(() => canvas?.refresh());
  }

  function syncDock() {
    $d('undo').disabled = !history?.canUndo();
    $d('redo').disabled = !history?.canRedo();
    const t = deps.result().treatments?.find((x) => x.id === canvasId);
    const n = (deps.result().refusals?.length ?? 0) + (t?.problems?.length ?? 0) + (t?.reasons?.length ?? 0);
    const status = $d('status');
    status.toggleAttribute('data-problems', n > 0);
    status.textContent = n ? `${n} to fix` : 'On brand';
    status.setAttribute('aria-label', n ? `${n} problems to fix before download` : 'On brand: ready to download');
    $d('download').disabled = !t?.downloadable;
  }

  dock.addEventListener('click', (e) => {
    const k = e.target.closest('[data-dock]')?.dataset.dock;
    if (k === 'undo') undo();
    else if (k === 'redo') redo();
    else if (k === 'out') zoomTo(ZOOMS[Math.max(0, ZOOMS.indexOf(zoom) - 1)]);
    else if (k === 'in') zoomTo(ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + 1)]);
    else if (k === 'status') document.getElementById('problems')?.scrollIntoView({ block: 'center', behavior: motion() ? 'smooth' : 'auto' });
    else if (k === 'download') canvasCard?.querySelector('.treatment-actions button:not(:disabled)')?.click();
  });

  function undo() {
    const prev = history?.undo();
    if (prev) deps.applyBrief(prev, { record: false });
    syncDock();
  }
  function redo() {
    const next = history?.redo();
    if (next) deps.applyBrief(next, { record: false });
    syncDock();
  }
  document.addEventListener('keydown', (e) => {
    if (!history || !(e.ctrlKey || e.metaKey)) return;
    const t = e.target;
    // The form's own fields keep the browser's undo for what is being typed in them.
    if (t.closest?.('input, textarea, select, [contenteditable]')) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if ((key === 'z' && e.shiftKey) || key === 'y') {
      e.preventDefault();
      redo();
    }
  });

  /**
   * On for a brief; off in Documents mode, which shares #previews and draws its pages its own way:
   * no canvas, no inspector, no dock, no thumbnails.
   */
  function setActive(on) {
    previewsRoot.classList.toggle('editor-layout', on);
    grid.classList.toggle('has-inspector', on);
    panel.hidden = !on;
    dock.hidden = !on;
    if (!on) {
      canvas?.destroy();
      canvas = null;
      canvasId = null;
      previewsRoot.querySelectorAll('.look-pick').forEach((b) => b.remove());
      previewsRoot.querySelectorAll('[data-canvas]').forEach((c) => c.removeAttribute('data-canvas'));
    }
  }

  return {
    setActive,
    /** A brief was opened: history starts again, and the default look is the canvas. */
    reset(brief) {
      history = createHistory(brief);
      canvasId = null;
      canvas?.select(null);
      syncDock();
    },
    /** A change made anywhere (form, canvas, inspector): recorded for undo. */
    record(brief, coalesce) {
      history?.push(brief, { coalesce });
      syncDock();
    },
    /** Each render: the looks are known; once drawn, the canvas reads its frame. */
    rendered(items) {
      lastItems = items;
      if (!items.some((i) => i.id === canvasId)) canvasId = items[0]?.id ?? null;
      layout();
    },
    drawn() {
      layout();
      attach();
      syncDock();
    },
    select: (path) => canvas?.select(path),
    selected: () => canvas?.selected() ?? null,
    edit: (path) => canvas?.edit(path),
    canvasId: () => canvasId,
    setCanvas,
    undo,
    redo,
    getPath: (path) => getPath(deps.getBrief(), path),
    listOf,
  };
}
