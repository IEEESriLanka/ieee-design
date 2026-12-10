// The flyer concepts the engine draws, keyed by concept id, in the order of the kept list
// (comps/flyer-concepts/decisions.md). Each is a master-profile treatment (or two, for a
// concept on both grounds) listed in engine/profiles/ieee-master/treatments.js with
// `concept: true`; buildPiece draws it through runtime.js. Plain ES module, no Node APIs.
import { concept as spotlight } from './spotlight.js';

/** @type {Readonly<Record<string, object>>} every concept module's `concept`, by id */
export const CONCEPTS = Object.freeze({ spotlight });

/** The concept with this id, or null. */
export const conceptById = (id) => (Object.hasOwn(CONCEPTS, id) ? CONCEPTS[id] : null);

/**
 * The concept a treatment id draws, or null: the id itself, or for a concept on both grounds
 * `<id>-dark` and `<id>-light`.
 * @param {string} treatmentId
 */
export function conceptForTreatment(treatmentId) {
  const id = String(treatmentId ?? '');
  const direct = conceptById(id);
  if (direct) return direct;
  const m = /^(.+)-(dark|light)$/.exec(id);
  const c = m ? conceptById(m[1]) : null;
  return c && c.grounds.length > 1 && c.grounds.includes(m[2]) ? c : null;
}
