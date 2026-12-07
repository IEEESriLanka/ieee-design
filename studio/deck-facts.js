// Schema-driven slot facts for Studio Decks mode.
// Plain ES module, no Node APIs.

import schema from '../engine/deck.schema.json' with { type: 'json' };
import { MAX_SLIDE_PARTNERS, MAX_SLIDE_PEOPLE } from '../engine/slides/registry.js';

export const DECK_LAYOUT_SLOTS = schema['x-layouts'];
export const DECK_MAX_PARTNERS = MAX_SLIDE_PARTNERS;
export const DECK_MAX_PEOPLE = MAX_SLIDE_PEOPLE;

export function layoutTakesSlot(layout, slotKind) {
  return Boolean(DECK_LAYOUT_SLOTS?.[layout]?.slots?.includes(slotKind));
}
