// The canvas: the treatment in front, drawn by its own iframe at true size (the export's own
// frame), with an overlay in the studio page that outlines every part of the design the brief
// can change. The templates tag those parts (data-edit="<brief path>"); the overlay reads their
// boxes from the frame, so nothing of the editor ever enters the piece's own document except,
// while a field is being typed into, a contenteditable on that one element, taken off again
// when the edit ends and gone anyway when the piece is rebuilt.

import { slotOf } from './paths.js';

/** "speakers[1].name" read aloud: "speaker 2 name". */
export function pathLabel(path) {
  return String(path)
    .replace(/\[(\d+)\]/g, (_, n) => ` ${Number(n) + 1}`)
    .replace(/\./g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^speakers/, 'speaker')
    .replace(/^highlights/, 'highlight')
    .replace(/^awards/, 'award')
    .replace(/^partners/, 'partner')
    .toLowerCase();
}

const NBSP = /[ ⁠​]/g;

/**
 * @param {HTMLElement} stage the card's .stage, which holds the scaled frame
 * @param {{onSelect?: (path: string|null) => void, onCommitText?: (path: string, text: string) => void, onEditing?: (path: string|null) => void}} hooks
 */
export function createCanvas(stage, { onSelect = () => {}, onCommitText = () => {}, onEditing = () => {} } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'edit-overlay';
  overlay.setAttribute('role', 'group');
  overlay.setAttribute('aria-label', 'Parts of the design you can edit');
  stage.append(overlay);

  /** @type {HTMLIFrameElement|null} */
  let frame = null;
  let selected = null;
  let editing = null;
  let problems = new Set();
  let regions = [];

  const scale = () => {
    if (!frame) return 1;
    const w = parseFloat(frame.style.width) || frame.offsetWidth || 1;
    return stage.clientWidth / w;
  };

  /** Every tagged element of the frame's document, in reading order (top, then left). */
  const tagged = () => {
    const doc = frame?.contentDocument;
    if (!doc) return [];
    const els = [...doc.querySelectorAll('[data-edit]')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== 'hidden';
    });
    return els
      .map((el) => ({ el, path: el.dataset.edit, box: el.getBoundingClientRect() }))
      .sort((a, b) => (Math.abs(a.box.top - b.box.top) > 8 ? a.box.top - b.box.top : a.box.left - b.box.left));
  };

  function draw() {
    const s = scale();
    const parts = tagged();
    // The innermost of nested tags wins a click; an outer one keeps the rest of its box.
    overlay.replaceChildren();
    regions = parts.map(({ el, path, box }, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'edit-region';
      b.dataset.path = path;
      b.dataset.kind = slotOf(path);
      b.style.left = `${box.left * s}px`;
      b.style.top = `${box.top * s}px`;
      b.style.width = `${box.width * s}px`;
      b.style.height = `${box.height * s}px`;
      b.style.zIndex = String(10 + depth(el));
      b.setAttribute('aria-label', `${pathLabel(path)}: ${slotOf(path) === 'image' ? 'image' : (el.innerText || '').replace(NBSP, ' ').trim().slice(0, 60)}`);
      b.toggleAttribute('data-selected', path === selected);
      b.toggleAttribute('data-problem', problems.has(path));
      b.tabIndex = i === 0 || path === selected ? 0 : -1;
      b.addEventListener('click', () => select(path));
      b.addEventListener('dblclick', () => edit(path));
      b.addEventListener('keydown', (e) => onRegionKey(e, i));
      overlay.append(b);
      return { el, path, button: b };
    });
  }

  const depth = (el) => {
    let n = 0;
    for (let p = el.parentElement; p; p = p.parentElement) if (p.hasAttribute?.('data-edit')) n++;
    return n;
  };

  function onRegionKey(e, i) {
    if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      const path = regions[i].path;
      if (selected !== path) select(path);
      edit(path);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
      const next = regions[(i + step + regions.length) % regions.length];
      next?.button.focus();
      if (next) select(next.path);
    } else if (e.key === 'Escape' && selected) {
      e.preventDefault();
      select(null);
    }
  }

  function select(path) {
    if (editing && editing.path !== path) finish(true);
    selected = path;
    for (const r of regions) {
      r.button.toggleAttribute('data-selected', r.path === path);
      r.button.tabIndex = r.path === path ? 0 : -1;
    }
    if (!path && regions[0]) regions[0].button.tabIndex = 0;
    onSelect(path);
  }

  /** Starts typing into a text part, in place, in the frame. */
  function edit(path) {
    if (slotOf(path) === 'image') return;
    const r = regions.find((x) => x.path === path);
    if (!r || !frame) return;
    if (editing) finish(true);
    const el = r.el;
    const before = el.innerText.replace(NBSP, ' ').trim();
    el.setAttribute('contenteditable', 'plaintext-only');
    if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true');
    el.spellcheck = true;
    r.button.setAttribute('data-editing', '');
    overlay.classList.add('is-editing');
    const doc = frame.contentDocument;
    const onKey = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        finish(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      }
    };
    const onBlur = () => finish(true);
    editing = { path, el, before, onKey, onBlur, button: r.button };
    el.addEventListener('keydown', onKey);
    el.addEventListener('blur', onBlur);
    frame.contentWindow.focus();
    el.focus();
    const range = doc.createRange();
    range.selectNodeContents(el);
    const sel = doc.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    onEditing(path);
  }

  /** Ends the edit: commits the words typed (keep) or puts the old ones back. */
  function finish(keep) {
    const e = editing;
    if (!e) return;
    editing = null;
    e.el.removeEventListener('keydown', e.onKey);
    e.el.removeEventListener('blur', e.onBlur);
    e.el.removeAttribute('contenteditable');
    e.button.removeAttribute('data-editing');
    overlay.classList.remove('is-editing');
    const text = e.el.innerText.replace(NBSP, ' ').replace(/\s+/g, ' ').trim();
    onEditing(null);
    if (!keep) {
      e.el.textContent = e.before;
      e.button.focus();
      return;
    }
    e.button.focus();
    if (text !== e.before) onCommitText(e.path, text);
  }

  const ro = new ResizeObserver(() => draw());
  ro.observe(stage);

  return {
    /** Shows a (loaded) frame's parts. */
    show(f) {
      if (editing) finish(true);
      frame = f;
      draw();
      // A selection that the new design still draws stays; one it does not draw clears.
      if (selected && !regions.some((r) => r.path === selected)) select(null);
    },
    select,
    edit,
    refresh: draw,
    /** The paths the checks name, outlined in red on the canvas. */
    setProblems(paths) {
      problems = new Set(paths);
      for (const r of regions) r.button.toggleAttribute('data-problem', problems.has(r.path));
    },
    selected: () => selected,
    editing: () => editing?.path ?? null,
    /** The selected part's box in stage pixels, for the toolbar that floats above it. */
    boxOf(path) {
      const r = regions.find((x) => x.path === path);
      if (!r) return null;
      const b = r.button;
      return { left: b.offsetLeft, top: b.offsetTop, width: b.offsetWidth, height: b.offsetHeight };
    },
    destroy() {
      if (editing) finish(true);
      ro.disconnect();
      overlay.remove();
    },
  };
}
