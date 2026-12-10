// The flyer concept registry: every concept comp, in the order of the spec's starting set
// (docs/superpowers/specs/2026-12-08-ou-themes-concepts-checker-design.md, section 6.2).
// Plain ES module, no Node APIs, so Part 2 can lift a kept concept into the engine as is.
//
// A concept module exports `concept`:
//   { id, name, idea, templates, ground, needs, variants, css, render(ctx) }
// where ctx is { template, copy, theme, variant, ground, logo } (see README.md).
import { fnv1a32, seedVariant } from '../../engine/variant.js';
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

/** Every concept comp, in the spec's order. */
export const CONCEPTS = [spotlight, eventPass, bigDate, coverStory, blueprint, route, floatingCards, photoCover, split, haloPortrait, quote, galleryWall, medal, photoWall, contactSheet];

export { fnv1a32, seedVariant };
