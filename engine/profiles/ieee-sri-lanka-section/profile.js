// The IEEE Sri Lanka Section profile: for the Section itself and its own projects only.
// Student branches, chapters, affinity groups and other units use ieee-master.
// Plain ES module, no Node APIs.

import manifest from './identifiers/manifest.json' with { type: 'json' };
import { brandNote } from './brand-note.js';

// Copied verbatim from ieee.lk handbook/flyer/templates.mjs (TOKENS), which sampled
// them from the Section's own flyers (handbook/brand/flyer-look.md, Palette).
const TOKENS = {
    blue: '#00629B',
    blueDeep: '#0B4F8A',
    strip: '#1663BF',
    ground: '#F2F5F9',
    wash: '#E3F0F7',
    wash2: '#C8E6FC',
    ink: '#0B1220',
    muted: '#46566B',
    hairLight: '#D3DEEA',
    offsetLight: '#DCE6F1',
    navy0: '#000A27',
    navy: '#05223E',
    navyPanel: '#071B36',
    hairNavy: '#1C3F66',
    bloom: '#0786D3',
    sky: '#58B0EC',
    mist: '#A9C4DD',
    exTop: '#0F6092',
    exMid: '#0A4A75',
    exBot: '#011F32',
    surname: '#2EA3F2',
    gold: '#D4A84B',
    goldLight: '#F2D58C',
    white: '#FFFFFF',
};

// Text on ground, as the flyer treatments set it (ieee.lk templates.mjs and flyer.css).
// A gradient ground is checked at the stop the text sits on.
/** @type {[string, string][]} */
const TEXT_PAIRS = [
  // navy ground (event navy and date, person halo, award navy-gold)
  ['white', 'navy0'], ['sky', 'navy0'], ['mist', 'navy0'], ['gold', 'navy0'], ['goldLight', 'navy0'],
  // the details panel on navy
  ['white', 'navyPanel'], ['gold', 'navyPanel'], ['mist', 'navyPanel'],
  // recap wall tile and navy band
  ['white', 'navy'], ['sky', 'navy'],
  // light ground (event light, person card, award light-band and frame, recap thanks)
  ['ink', 'ground'], ['blue', 'ground'], ['blueDeep', 'ground'], ['muted', 'ground'],
  // the same text where the light glows peak
  ['ink', 'wash2'], ['blue', 'wash2'], ['blueDeep', 'wash2'], ['muted', 'wash2'],
  // white cards, chips, pills and the partner band
  ['ink', 'white'], ['blue', 'white'], ['blueDeep', 'white'], ['muted', 'white'],
  // the call-to-action pill and the numbered pill on the frame card
  ['white', 'blue'], ['blue', 'wash'],
  // the award band
  ['white', 'ink'], ['goldLight', 'ink'],
  // the ExCom gradient: topic at the top, name, surname, role and details at the bottom
  ['white', 'exTop'], ['white', 'exBot'], ['surname', 'exBot'], ['mist', 'exBot'],
];

// Clear space and minimum width for the Section identifier, from the Section's guide
// (www.ieee.lk/brand-guidelines, Size and clear space): clear space at least the height of
// the IEEE letters on all sides, with no smaller allowance on screen; at least 100 px wide
// on screen and 0.875 in (22.225 mm) in print. Factors multiply the whole logo height,
// which is never less than the IEEE letters, so the space never falls short.
const LOGO = {
  clearSpace: { print: { unit: 'height', factor: 1 }, screen: { unit: 'height', factor: 1 } },
  minWidth: { print: { mm: 22.225 }, screen: { px: 100 } },
};

// Treatment ids per piece and template, default first. The flyer ids are ieee.lk
// TREATMENTS; Task 8 ports the treatments themselves. Tasks 12 to 15 fill the other pieces.
const PIECES = {
  flyer: {
    event: ['navy', 'light', 'date'],
    person: ['spotlight', 'card', 'halo'],
    award: ['navy-gold', 'light-band', 'frame'],
    recap: ['wall', 'band', 'thanks'],
  },
  poster: {},
  certificate: {},
  linkedin: {},
  slide: {},
};

export const profile = {
  id: 'ieee-sri-lanka-section',
  name: 'IEEE Sri Lanka Section',
  tokens: TOKENS,
  fonts: { body: 'open-sans', heading: 'open-sans', allowed: ['open-sans', 'outfit', 'poppins'] },
  pieces: PIECES,
  rules: { prize: 'refuse', cutout: 'required', personGround: 'excom' },
  logo: LOGO,
  identifiers: manifest.files,
  textPairs: TEXT_PAIRS,
  brandNote,
};
