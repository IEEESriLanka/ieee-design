// Per-template facts the studio needs, read from the brief schema's x-templates (the list of
// each template's fields) so a new template or piece needs no edit to a studio list.
// tests/studio-facts.test.mjs pins them to the engine.

import schema from '../engine/brief.schema.json' with { type: 'json' };

const TEMPLATES = schema['x-templates'];

const takes = (template, field) => [...template.required, ...template.optional].includes(field);

/** Per piece, the templates that list the field. Pieces with none are left out. */
function templatesListing(field) {
  const out = {};
  for (const [piece, templates] of Object.entries(TEMPLATES)) {
    const names = Object.entries(templates).filter(([, t]) => takes(t, field)).map(([name]) => name);
    if (names.length) out[piece] = names;
  }
  return out;
}

/** The templates that take a photo, by piece (the slide cover's is the speaker's). */
export const PHOTO_SLOT = templatesListing('photo');
/** The templates that draw a QR code, by piece (a LinkedIn card is tapped, not scanned). */
export const QR_SLOT = templatesListing('qr');
/** The templates that accept an optional background or hero visual image, by piece. */
export const BACKGROUND_SLOT = templatesListing('background');
/** Pieces that draw no partner band, so take no partner logos. */
export const NO_PARTNER_PIECES = new Set(Object.keys(TEMPLATES).filter((piece) => !(piece in templatesListing('partners'))));
