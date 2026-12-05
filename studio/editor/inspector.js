// What can be done to the part of the design that is selected, in two places: the inspector
// panel beside the canvas (every action, labelled), and a small toolbar that floats over the
// part itself with its main actions, after "Expandable Tabs" by Victor Welander (21st.dev): a
// row of icons in one glass pill, the active one opening to show its name. Both are drawn from
// the same list of actions, so they can never disagree.

import { nudgeSpec } from '../../engine/pieces/registry.js';
import { accentChoices } from '../../engine/rules.js';
import { getPath, listOf, slotOf } from './paths.js';
import { pathLabel } from './canvas.js';
import { esc } from '../ui/html.js';

const ICON = {
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M14 6l4 4"/>',
  smaller: '<path d="M4 18L9 6l5 12M5.6 14h6.8"/><path d="M16 12h5"/>',
  larger: '<path d="M4 18L9 6l5 12M5.6 14h6.8"/><path d="M16 12h5M18.5 9.5v5"/>',
  replace: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 15l4.5-4 4 3.5 3-2.5 5.5 4.5"/><circle cx="15.5" cy="9.5" r="1.5"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  center: '<path d="M4 12h16M12 4v16"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  earlier: '<path d="M15 6l-6 6 6 6"/>',
  later: '<path d="M9 6l6 6-6 6"/>',
  remove: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
};
const svg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON[name]}</svg>`;

/** The lists the editor can reorder, and the word for one of their items. */
const LISTS = { speakers: 'speaker', highlights: 'highlight', awards: 'award' };
/** Images whose focal point the uploads can move (slots-model.js setFocal). */
const focalTarget = (path) => (path === 'background' ? 'background' : /^speakers\[\d+\]\.photo$/.test(path) ? path.replace('.photo', '') : null);

/**
 * The actions for a part.
 * @param {string} path
 * @param {object} brief
 * @param {{piece: string, treatment: string, ground: 'light'|'dark', profile: object}} ctx
 * @param {object} hooks edit(path), setBrief(next, coalesce), openUpload(path), setFocal(target, y),
 *   move(list, from, to), remove(path)
 */
export function actionsFor(path, brief, ctx, hooks) {
  const out = [];
  const kind = slotOf(path);
  const spec = nudgeSpec(ctx.piece);
  if (kind !== 'image') out.push({ id: 'edit', label: 'Edit text', icon: 'edit', primary: true, run: () => hooks.edit(path) });
  if (spec.size.includes(path)) {
    const step = brief.nudges?.size?.[path] ?? 0;
    const setStep = (to) => () => {
      const next = structuredClone(brief);
      next.nudges = { ...(next.nudges ?? {}), size: { ...(next.nudges?.size ?? {}), [path]: to } };
      if (!to) delete next.nudges.size[path];
      if (!Object.keys(next.nudges.size).length) delete next.nudges.size;
      if (!Object.keys(next.nudges).length) delete next.nudges;
      hooks.setBrief(next);
    };
    out.push({ id: 'smaller', label: 'Smaller', icon: 'smaller', primary: true, pressed: step === -1, run: setStep(step === -1 ? 0 : -1) });
    out.push({ id: 'larger', label: 'Larger', icon: 'larger', primary: true, pressed: step === 1, run: setStep(step === 1 ? 0 : 1) });
  }
  if (kind === 'image') {
    out.push({ id: 'replace', label: 'Replace image', icon: 'replace', primary: true, run: () => hooks.openUpload(path) });
    const target = focalTarget(path);
    if (target) {
      for (const [id, label, y] of [['up', 'Show the top', 0.15], ['center', 'Centre it', 0.5], ['down', 'Show the bottom', 0.85]]) {
        out.push({ id: `pos-${id}`, label, icon: id, run: () => hooks.setFocal(target, y) });
      }
    }
  }
  const list = listOf(path);
  if (list && LISTS[list[0]]) {
    const [name, i] = list;
    const n = (getPath(brief, name) ?? []).length;
    out.push({ id: 'earlier', label: `Move ${LISTS[name]} earlier`, icon: 'earlier', disabled: i === 0, run: () => hooks.move(name, i, i - 1) });
    out.push({ id: 'later', label: `Move ${LISTS[name]} later`, icon: 'later', disabled: i >= n - 1, run: () => hooks.move(name, i, i + 1) });
    out.push({ id: 'remove', label: `Remove ${LISTS[name]}`, icon: 'remove', disabled: name === 'speakers' && n <= 1, run: () => hooks.remove(`${name}[${i}]`) });
  }
  return out;
}

/** The accents the part may take: only the title and its accent line, where the treatment has one. */
export function accentsFor(path, brief, ctx) {
  if (!['title', 'accent'].includes(path) || !nudgeSpec(ctx.piece).accent || !brief.accent) return [];
  return accentChoices(ctx.profile, ctx.ground, ctx.treatment);
}

/**
 * @param {HTMLElement} panel the inspector panel
 * @param {HTMLElement} toolbar the floating toolbar, inside the canvas stage
 */
export function createInspector(panel, toolbar, hooks) {
  let current = { path: null };

  const button = (a, { compact = false } = {}) => `<button type="button" class="${compact ? 'tool' : 'insp-action'}" data-action="${a.id}"${a.pressed ? ' aria-pressed="true"' : a.id === 'smaller' || a.id === 'larger' ? ' aria-pressed="false"' : ''}${a.disabled ? ' disabled' : ''}${compact ? ` aria-label="${esc(a.label)}" title="${esc(a.label)}"` : ''}>${svg(a.icon)}<span class="${compact ? 'tool-label' : ''}">${esc(a.label)}</span></button>`;

  function wire(root, actions) {
    for (const b of root.querySelectorAll('[data-action]')) {
      const a = actions.find((x) => x.id === b.dataset.action);
      b.addEventListener('click', () => a?.run());
    }
  }

  return {
    /**
     * @param {string|null} path the selected part, or null
     * @param {object} brief
     * @param {{piece, treatment, ground, profile, box?: {left, top, width, height}, cut?: boolean, problem?: string}} ctx
     */
    show(path, brief, ctx) {
      current = { path };
      panel.toggleAttribute('data-empty', !path);
      if (!path) {
        panel.querySelector('.insp-body').innerHTML = '';
        toolbar.hidden = true;
        return;
      }
      const actions = actionsFor(path, brief, ctx, hooks);
      const accents = accentsFor(path, brief, ctx);
      const chosen = brief.nudges?.accent;
      const value = slotOf(path) === 'image' ? '' : String(getPath(brief, path) ?? '');
      panel.querySelector('.insp-body').innerHTML = `
        <p class="insp-kicker">Selected</p>
        <h3 class="insp-title">${esc(pathLabel(path).replace(/^./, (c) => c.toUpperCase()))}</h3>
        ${value ? `<p class="insp-value">${esc(value)}</p>` : ''}
        ${ctx.cut ? '<p class="insp-note">This line is left out of this design to make the rest fit. Shorten it, or another line, to bring it back.</p>' : ''}
        ${ctx.problem ? `<p class="insp-note insp-problem">${esc(ctx.problem)}</p>` : ''}
        <div class="insp-actions">${actions.map((a) => button(a)).join('')}</div>
        ${accents.length ? `<fieldset class="insp-accents"><legend>Accent colour</legend>${accents.map((a) => `<label class="swatch-pick" title="${esc(a.label)}"><input type="radio" name="accent" value="${esc(a.id)}"${(chosen ? chosen === a.id : a.default) ? ' checked' : ''}><span class="swatch-dot" style="background:${esc(a.color)}"></span><span class="swatch-name">${esc(a.label)}</span></label>`).join('')}</fieldset>` : ''}`;
      wire(panel, actions);
      for (const r of panel.querySelectorAll('input[name="accent"]')) {
        r.addEventListener('change', () => {
          const next = structuredClone(brief);
          const pick = accents.find((a) => a.id === r.value);
          next.nudges = { ...(next.nudges ?? {}) };
          if (!pick || pick.default) delete next.nudges.accent;
          else next.nudges.accent = pick.id;
          if (!Object.keys(next.nudges).length) delete next.nudges;
          hooks.setBrief(next);
        });
      }

      // The floating toolbar: the main actions, over the part.
      const main = actions.filter((a) => a.primary);
      toolbar.innerHTML = main.map((a) => button(a, { compact: true })).join('');
      wire(toolbar, main);
      toolbar.hidden = !main.length || !ctx.box;
      if (ctx.box && main.length) {
        const above = ctx.box.top > 56;
        toolbar.style.left = `${Math.max(8, ctx.box.left + ctx.box.width / 2)}px`;
        toolbar.style.top = `${above ? ctx.box.top - 10 : ctx.box.top + ctx.box.height + 10}px`;
        toolbar.dataset.side = above ? 'above' : 'below';
      }
    },
    path: () => current.path,
  };
}
