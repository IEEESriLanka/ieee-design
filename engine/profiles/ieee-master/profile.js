// The IEEE master profile: the default, for any IEEE unit with its own logo.
// Plain ES module, no Node APIs. Bundles no IEEE marks; the user supplies the unit logo.

import { brandNote } from './brand-note.js';
import { treatments } from './treatments.js';
import { documents } from './documents.js';
import { slides } from './slides.js';

// The IEEE palette from the ieee-benefits DESIGN.md (pinned in docs/sources.md).
const TOKENS = {
  // primary
  blue: '#00629B',
  // secondary and accent
  cyan: '#00B5E2',
  teal: '#009CA6',
  darkTeal: '#007377',
  darkGreen: '#006341',
  green: '#00843D',
  olive: '#658D1B',
  brightGreen: '#78BE20',
  yellow: '#FFD100',
  darkYellow: '#FFC72C',
  orange: '#FFA300',
  darkOrange: '#E87722',
  red: '#BA0C2F',
  darkRed: '#861F41',
  purple: '#981D97',
  darkPurple: '#772583',
  // neutrals
  darkBlue: '#002855',
  black: '#000000',
  gray: '#75787B',
  white: '#FFFFFF',
};

// Tints the flyer treatments use (Task 8): a palette colour mixed with white, at 10 per cent
// or more of the colour, as the brand note allows. tests/profiles.test.mjs checks each one.
const TINTS = {
  blue10: '#E6EFF5', // IEEE Blue at 10 per cent: glows and pale panels
  blue20: '#CCE0EB', // IEEE Blue at 20 per cent: glow peaks, discs, labels on IEEE Blue
  gray10: '#F1F2F2', // Gray at 10 per cent: the pale grey ground
  gray30: '#D6D7D7', // Gray at 30 per cent: hairline borders
};

// Text on ground, every pair the flyer treatments set. A glow is checked at its peak.
/** @type {[string, string][]} */
const TEXT_PAIRS = [
  ['white', 'blue'],
  ['white', 'darkBlue'],
  ['darkBlue', 'white'],
  ['blue', 'white'],
  ['black', 'white'],
  // the pale grey ground and the light glows at their peak
  ['darkBlue', 'gray10'], ['blue', 'gray10'], ['darkBlue', 'blue20'], ['blue', 'blue20'],
  ['darkBlue', 'blue10'], ['blue', 'blue10'],
  // labels and secondary lines on IEEE Blue cards and bands
  ['blue20', 'blue'], ['blue10', 'blue'],
  // the dark grounds: IEEE Blue at 20 per cent is the only text tint (it passes on every glow
  // stop, IEEE Blue included); Cyan and Dark Yellow are decoration only
  ['blue20', 'darkBlue'],
];

// Clear space and minimum width for the unit's identifier, from the IEEE Geographic
// Communities Identity Guidelines (July 2022, page 30; docs/sources.md): clear space at
// least the height of the identifier text on all sides, half that on screen; at least
// 1.25 in (31.75 mm) wide in print; no screen minimum stated. Factors multiply the whole
// logo height, which is never less than the identifier text, so the space never falls short.
const LOGO = {
  clearSpace: { print: { unit: 'height', factor: 1 }, screen: { unit: 'height', factor: 0.5 } },
  minWidth: { print: { mm: 31.75 }, screen: { px: null } },
};

// Treatment ids per piece and template, default first, from treatments.js. Task 8 adds the
// flyer ones, Tasks 12 to 15 the other pieces.
const PIECES = Object.fromEntries(
  Object.entries(treatments).map(([piece, byTemplate]) => [
    piece,
    Object.fromEntries(Object.entries(byTemplate).map(([template, list]) => [template, list.map((t) => t.id)])),
  ]),
);

export const profile = {
  id: 'ieee-master',
  name: 'IEEE',
  tokens: { ...TOKENS, ...TINTS },
  // Open Sans for body and graphics headings; Lora is for web page headings only.
  fonts: { body: 'open-sans', heading: 'open-sans', allowed: ['open-sans', 'lora'] },
  pieces: PIECES,
  treatments,
  documents,
  slides,
  rules: { prize: 'warn', cutout: 'preferred', personGround: null },
  logo: LOGO,
  identifiers: [],
  textPairs: TEXT_PAIRS,
  brandNote,
};
