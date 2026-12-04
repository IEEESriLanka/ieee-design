// Schema-driven document metadata for the studio, read directly from engine/document.schema.json
// x-documents so adding a document type or image slot never requires editing hardcoded studio lists.
// tests/studio-facts.test.mjs pins these derived sets to the schema and rules.

import schema from '../engine/document.schema.json' with { type: 'json' };

const DOCS = schema['x-documents'];

/** Document types in schema order. */
export const DOCUMENT_TYPE_IDS = Object.keys(DOCS);

/** Allowed paper sizes per document type (e.g. programme: ['a4', 'a5']). */
export const DOCUMENT_PAPERS = Object.fromEntries(
  Object.entries(DOCS).map(([type, spec]) => [type, spec.papers]),
);

/** Declared required and optional front matter fields per document type. */
export const DOCUMENT_FIELDS = Object.fromEntries(
  Object.entries(DOCS).map(([type, spec]) => [type, { required: spec.required, optional: spec.optional }]),
);

/** Image slot families accepted by each document type. */
export const DOCUMENT_SLOTS = Object.fromEntries(
  Object.entries(DOCS).map(([type, spec]) => [type, new Set(spec.slots)]),
);

export const documentTakesSlot = (type, slotKind) => Boolean(DOCUMENT_SLOTS[type]?.has(slotKind));
