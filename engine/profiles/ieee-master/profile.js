// The IEEE master profile: the default, for any IEEE unit with its own logo.
// Plain ES module, no Node APIs. Bundles no IEEE marks; the user supplies the unit logo.

import { brandNote } from './brand-note.js';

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

// Text on ground. Task 8 adds any pair its master treatments use.
/** @type {[string, string][]} */
const TEXT_PAIRS = [
  ['white', 'blue'],
  ['white', 'darkBlue'],
  ['darkBlue', 'white'],
  ['blue', 'white'],
  ['black', 'white'],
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

// Treatment ids per piece and template. The master treatments are new work: Task 8 adds
// the flyer ones, Tasks 12 to 15 the other pieces.
const PIECES = { flyer: {}, poster: {}, certificate: {}, linkedin: {}, slide: {} };

export const profile = {
  id: 'ieee-master',
  name: 'IEEE',
  tokens: TOKENS,
  // Open Sans for body and graphics headings; Lora is for web page headings only.
  fonts: { body: 'open-sans', heading: 'open-sans', allowed: ['open-sans', 'lora'] },
  pieces: PIECES,
  rules: { prize: 'warn', cutout: 'preferred', personGround: null },
  logo: LOGO,
  identifiers: [],
  textPairs: TEXT_PAIRS,
  brandNote,
};
