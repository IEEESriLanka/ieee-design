// The studio editor's undo and redo: a list of briefs, each its own copy. Typing into one field
// pushes many briefs in a row; pushes that share a coalesce key (the field's path) and come
// within COALESCE_MS of the last one replace it, so one undo takes back the whole word, not a
// letter.

export const COALESCE_MS = 1200;

const copy = (v) => structuredClone(v);

/**
 * @param {object} initial the brief the history starts from
 * @param {{limit?: number, now?: () => number}} [opts] limit: the steps kept, the oldest
 *   dropped first; now: the clock (tests pass their own)
 */
export function createHistory(initial, { limit = 100, now = () => Date.now() } = {}) {
  let steps = [copy(initial)];
  let at = 0;
  let lastKey = null;
  let lastTime = 0;

  return {
    /** The brief at the current step, as a copy. */
    current: () => copy(steps[at]),
    /**
     * Records a new brief after the current one, dropping any redo steps.
     * @param {object} brief
     * @param {{coalesce?: string}} [opts]
     */
    push(brief, { coalesce } = {}) {
      const t = now();
      steps = steps.slice(0, at + 1);
      if (coalesce && coalesce === lastKey && t - lastTime <= COALESCE_MS && at > 0) {
        steps[at] = copy(brief);
      } else {
        steps.push(copy(brief));
        at = steps.length - 1;
      }
      if (steps.length > limit + 1) {
        steps = steps.slice(steps.length - (limit + 1));
        at = steps.length - 1;
      }
      lastKey = coalesce ?? null;
      lastTime = t;
    },
    /** One step back: the earlier brief, or null when there is none. */
    undo() {
      lastKey = null;
      if (at === 0) return null;
      at -= 1;
      return copy(steps[at]);
    },
    /** One step forward again: the later brief, or null when there is none. */
    redo() {
      lastKey = null;
      if (at >= steps.length - 1) return null;
      at += 1;
      return copy(steps[at]);
    },
    canUndo: () => at > 0,
    canRedo: () => at < steps.length - 1,
  };
}
