// The flyer concepts the engine draws, keyed by concept id, in the order of the kept list
// (comps/flyer-concepts/decisions.md). Each is a master-profile treatment (or two, for a
// concept on both grounds) listed in engine/profiles/ieee-master/treatments.js with
// `concept: true`; buildPiece draws it through runtime.js. Plain ES module, no Node APIs.
import { concept as spotlight } from './spotlight.js';
import { concept as eventPass } from './event-pass.js';
import { concept as bigDate } from './big-date.js';
import { concept as coverStory } from './cover-story.js';
import { concept as blueprint } from './blueprint.js';
import { concept as route } from './route.js';
import { concept as floatingCards } from './floating-cards.js';
import { concept as photoCover } from './photo-cover.js';
import { concept as split } from './split.js';
import { concept as haloPortrait } from './halo-portrait.js';
import { concept as quote } from './quote.js';
import { concept as galleryWall } from './gallery-wall.js';
import { concept as medal } from './medal.js';
import { concept as photoWall } from './photo-wall.js';
import { concept as contactSheet } from './contact-sheet.js';

/** @type {Readonly<Record<string, object>>} every concept module's `concept`, by id */
export const CONCEPTS = Object.freeze({ spotlight, 'event-pass': eventPass, 'big-date': bigDate, 'cover-story': coverStory, blueprint, route, 'floating-cards': floatingCards, 'photo-cover': photoCover, split, 'halo-portrait': haloPortrait, quote, 'gallery-wall': galleryWall, medal, 'photo-wall': photoWall, 'contact-sheet': contactSheet });

/** The concept with this id, or null. */
export const conceptById = (id) => (Object.hasOwn(CONCEPTS, id) ? CONCEPTS[id] : null);

/**
 * The concept a treatment id draws, or null: the id itself for a concept on one ground, or
 * for a concept on both grounds `<id>-dark` and `<id>-light` (never its bare id, which is
 * not a treatment).
 * @param {string} treatmentId
 */
export function conceptForTreatment(treatmentId) {
  const id = String(treatmentId ?? '');
  const direct = conceptById(id);
  if (direct) return direct.grounds.length > 1 ? null : direct;
  const m = /^(.+)-(dark|light)$/.exec(id);
  const c = m ? conceptById(m[1]) : null;
  return c && c.grounds.length > 1 && c.grounds.includes(m[2]) ? c : null;
}
