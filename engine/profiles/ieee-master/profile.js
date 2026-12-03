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
  identifiers: [],
  textPairs: TEXT_PAIRS,
  brandNote,
};
