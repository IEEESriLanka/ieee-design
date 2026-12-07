// Slide deck geometry and layout registry (Spec 7.9).
// Canvas is 1920 x 1080 virtual units at 144 units/inch = exact 13.3333 in x 7.5 in
// (12,192,000 x 6,858,000 EMU, ECMA-376 Widescreen 16:9; 1 unit = 0.5 pt).
// Plain ES module, no Node APIs.

export const SLIDE_WIDTH = 1920;
export const SLIDE_HEIGHT = 1080;
export const UNITS_PER_INCH = 144;
export const SLIDE_WIDTH_IN = SLIDE_WIDTH / UNITS_PER_INCH; // 13.3333...
export const SLIDE_HEIGHT_IN = SLIDE_HEIGHT / UNITS_PER_INCH; // 7.5
export const SLIDE_WIDTH_MM = 338.67;
export const SLIDE_HEIGHT_MM = 190.5;
export const EMU_PER_INCH = 914400;
export const EMU_PER_UNIT = EMU_PER_INCH / UNITS_PER_INCH; // 6350 exact!
export const PT_PER_UNIT = 72 / UNITS_PER_INCH; // 0.5 exact!

export const SAFE_MARGIN = 80;
export const FOOTER_HEIGHT = 64;
export const CONTENT_TOP = 80;
export const CONTENT_BOTTOM = SLIDE_HEIGHT - FOOTER_HEIGHT - 24; // 992
export const CONTENT_WIDTH = SLIDE_WIDTH - SAFE_MARGIN * 2; // 1760

export const MAX_SLIDE_PEOPLE = 6;
export const MAX_SLIDE_PARTNERS = 6;

export const LAYOUT_SPECS = {
  title: { id: 'title', name: 'Title slide', masterName: 'Title Slide' },
  agenda: { id: 'agenda', name: 'Agenda', masterName: 'Agenda' },
  section: { id: 'section', name: 'Section divider', masterName: 'Section Divider' },
  bullets: { id: 'bullets', name: 'Title and bullets', masterName: 'Title and Bullets' },
  'two-column': { id: 'two-column', name: 'Two columns', masterName: 'Two Columns' },
  'image-text': { id: 'image-text', name: 'Image and text', masterName: 'Image and Text' },
  'full-image': { id: 'full-image', name: 'Full-bleed image', masterName: 'Full-Bleed Image' },
  stats: { id: 'stats', name: 'Big numbers', masterName: 'Big Numbers' },
  quote: { id: 'quote', name: 'Quote', masterName: 'Quote' },
  people: { id: 'people', name: 'Speakers and people', masterName: 'Speakers Grid' },
  timeline: { id: 'timeline', name: 'Timeline', masterName: 'Timeline' },
  partners: { id: 'partners', name: 'Partners', masterName: 'Partners' },
  closing: { id: 'closing', name: 'Thank you and contact', masterName: 'Thank You' },
};

export const LAYOUT_IDS = Object.keys(LAYOUT_SPECS);
