// The flyer concept registry during the move into the engine: every kept concept id, in the
// order of the spec's starting set (docs/superpowers/specs/2026-12-08-ou-themes-concepts-checker-design.md,
// section 6.2), and the comp modules not yet ported. A ported concept lives in
// engine/pieces/flyer/concepts/ and is drawn through buildPiece; its comp module is gone.
// Plain ES module, no Node APIs.
//
// A comp module exports `concept`:
//   { id, name, idea, templates, ground, needs, variants, css, render(ctx) }
// where ctx is { template, copy, theme, variant, ground, logo } (see README.md).
import { fnv1a32, seedVariant } from '../../engine/variant.js';
import { conceptById } from '../../engine/pieces/flyer/concepts/index.js';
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

/** Every kept concept id, in the spec's order (comps/flyer-concepts/decisions.md). */
export const CONCEPT_IDS = ['spotlight', 'event-pass', 'big-date', 'cover-story', 'blueprint', 'route', 'floating-cards', 'photo-cover', 'split', 'halo-portrait', 'quote', 'gallery-wall', 'medal', 'photo-wall', 'contact-sheet'];

/** The comp modules not yet ported to the engine, in the spec's order. */
export const COMPS = [eventPass, bigDate, coverStory, blueprint, route, floatingCards, photoCover, split, haloPortrait, quote, galleryWall, medal, photoWall, contactSheet];

/** Whether a concept is in the engine (drawn by buildPiece), not a comp module here. */
export const isPorted = (id) => Boolean(conceptById(id));

export { fnv1a32, seedVariant };
