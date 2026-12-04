// Profiles: lookup, choice from context, and the contrast check every text pair passes.
// Plain ES module, no Node APIs.

import { profile as master } from './ieee-master/profile.js';
import { profile as section } from './ieee-sri-lanka-section/profile.js';

/**
 * @typedef {object} IdentifierFile
 * @property {string} file name inside the profile's identifiers/ folder
 * @property {string} sha256
 * @property {'full-colour'|'reversed-white'|'monochrome'} variation
 * @property {'light'|'dark'} ground the ground the file is made for
 * @property {'horizontal'|'stacked'|'web'} [layout]
 */
/**
 * Clear space is a multiple of the logo's height, the rule Task 6's clearSpace() takes.
 * Print applies to the A4 pieces, screen to the flyer, LinkedIn and slide pieces.
 * @typedef {object} LogoRules
 * @property {{print: {unit: 'height', factor: number}, screen: {unit: 'height', factor: number}}} clearSpace
 * @property {{print: {mm: number}, screen: {px: number|null}}} minWidth px is null where the guide states none
 */
/**
 * @typedef {object} Profile
 * @property {string} id
 * @property {string} name
 * @property {Record<string, string>} tokens
 * @property {{body: string, heading: string, allowed: string[]}} fonts
 * @property {Record<string, Record<string, string[]>>} pieces treatment ids by piece and template
 * @property {{prize: 'refuse'|'warn', cutout: 'required'|'preferred', personGround: string|null}} rules
 * @property {LogoRules} logo
 * @property {IdentifierFile[]} identifiers
 * @property {[string, string][]} textPairs [fgToken, bgToken] for every text-on-ground pair a treatment uses
 * @property {string} brandNote Markdown
 */

const MASTER = master.id;
const SECTION = section.id;

const deepFreeze = (o) => {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
};

/** @type {Record<string, Profile>} */
const PROFILES = deepFreeze({ [MASTER]: master, [SECTION]: section });

/**
 * @param {string} id
 * @returns {Profile}
 */
export function getProfile(id) {
  const p = Object.hasOwn(PROFILES, id) ? PROFILES[id] : undefined;
  if (!p) throw new Error(`unknown profile "${id}"; use one of ${Object.keys(PROFILES).join(', ')}`);
  return p;
}

// ------------------------------------------------------------------ choosing

// The Section named in full ("IEEE Sri Lanka Section", "IEEE SL Section") or short ("IEEE SL").
const FULL = /\bIEEE\s+(?:Sri\s+Lanka|SL)\s+Section\b(?:['\u2019]s\b)?/i;
const SHORT = /\bIEEE\s+SL\b(?:['\u2019]s\b)?/i;

// Units of the Section. They use the master profile with their own logo.
const UNIT_WORDS = [
  'Student\\s+Branch(?:es)?', 'Women\\s+in\\s+Engineering', 'Young\\s+Professionals', 'Life\\s+Members?',
  'chapters?', 'affinity', 'Photonics',
];
const UNIT_ABBREVIATIONS = [
  'SBs?', 'WIE', 'YP', 'LMAG', 'SIGHT', 'AG',
  'CS', 'PES', 'IAS', 'RAS', 'EMBS', 'ComSoc', 'SPS', 'IES', 'PELS', 'GRSS', 'EDS', 'APS', 'MTT', 'MTT-S',
  'NPSS', 'CAS', 'CIS', 'SMC', 'TEMS', 'VTS', 'ITSS', 'OES', 'PHO', 'SSCS', 'IMS', 'EdSoc', 'SSIT',
];

// A unit named straight after the Section ("IEEE SL WIE", "IEEE Sri Lanka Section PES
// Chapter"), or a society named in full: up to three words, then "Society".
const UNIT_AFTER = new RegExp(
  `^\\s+(?:${[...UNIT_WORDS, ...UNIT_ABBREVIATIONS, '(?:[\\w&]+\\s+){0,3}?Society'].join('|')})\\b`,
  'i',
);

// A unit named earlier in the same sentence, joined to the Section's name by "of", "under",
// a comma, a bar, a slash or a dash ("WIE Affinity Group of IEEE SL", "IEEE SB UoM | IEEE
// Sri Lanka Section"). Abbreviations count only in capitals here, so prose words never do.
const UNIT_WORD_BEFORE = new RegExp(`\\b(?:${[...UNIT_WORDS, 'Society'].join('|')})\\b`, 'i');
const UNIT_ABBREVIATION_BEFORE = new RegExp(`\\b(?:${UNIT_ABBREVIATIONS.join('|')})\\b`);
const DASHES = String.fromCharCode(0x2013, 0x2014);
const JOINED = new RegExp(`(?:\\b(?:of|under)|[,|/${DASHES}-])\\s*$`, 'i');
const SENTENCE_END = /[!?\n]|\.\s+(?=[A-Z])/;

/**
 * The unit named before the Section's name and joined to it, if any.
 * @param {string} before the text before the Section's name
 * @returns {string}
 */
function unitBefore(before) {
  const clause = before.split(SENTENCE_END).pop() ?? '';
  if (!JOINED.test(clause)) return '';
  // The first unit named, so the reason quotes "WIE" rather than the "Affinity" after it.
  const hits = [clause.match(UNIT_WORD_BEFORE), clause.match(UNIT_ABBREVIATION_BEFORE)].filter(Boolean);
  if (!hits.length) return '';
  const first = hits.reduce((a, b) => (b.index < a.index ? b : a));
  return first[0].replace(/\s+/g, ' ');
}

const THE_SECTION = /\bthe\s+Section\b/i;
// A file name that reads as the Section's identifier, such as IEEE-Sri-Lanka-Section-White.png.
const SECTION_LOGO = /(?:^|[^a-z])(?:sri[\s_.-]*lanka|sl)[\s_.-]*section(?![a-z])/i;

/**
 * Finds the Section named in the text, and any unit named straight after or joined before it.
 * @param {string} text
 * @returns {{named: string, after: string, before: string}|null}
 */
function sectionNamed(text) {
  for (const re of [FULL, SHORT]) {
    const m = text.match(re);
    if (!m) continue;
    const after = text.slice(m.index + m[0].length).match(UNIT_AFTER);
    return {
      named: m[0].replace(/\s+/g, ' '),
      after: after ? after[0].trim().replace(/\s+/g, ' ') : '',
      before: unitBefore(text.slice(0, m.index)),
    };
  }
  return null;
}

/**
 * Picks a profile from what the request says, a pinned profile and the logos supplied.
 * Defaults to master whenever the signals are missing or conflict.
 * @param {{text?: string, pinned?: string, logoNames?: string[]}} input
 * @returns {{id: string, reason: string}}
 */
export function chooseProfile(input = {}) {
  const { text = '', pinned, logoNames = [] } = input;
  let note = '';
  if (pinned !== undefined && pinned !== null && pinned !== '') {
    if (Object.hasOwn(PROFILES, pinned)) return { id: pinned, reason: `Using ${pinned}, pinned in your project instructions.` };
    note = ` The pinned profile "${pinned}" is not one the kit knows, so it was ignored.`;
  }

  const pin = `pin ${SECTION} if this is the Section's own work.${note}`;
  const unitFirst = (unit, named) => ({
    id: MASTER,
    reason: `Using ${MASTER}: "${unit}" is named before "${named}", so this reads as a unit's piece, which uses the master profile with its own logo; ${pin}`,
  });

  const found = sectionNamed(String(text));
  if (found?.after) {
    return {
      id: MASTER,
      reason: `Using ${MASTER}: "${found.named} ${found.after}" names a unit of the Section, which uses the master profile with its own logo; ${pin}`,
    };
  }
  if (found?.before) return unitFirst(found.before, found.named);
  if (found) {
    return { id: SECTION, reason: `Using ${SECTION}: the request names the Section itself ("${found.named}").${note}` };
  }

  const the = String(text).match(THE_SECTION);
  if (the) {
    const unit = unitBefore(String(text).slice(0, the.index));
    if (unit) return unitFirst(unit, the[0]);
    if (logoNames.some((n) => SECTION_LOGO.test(String(n)))) {
      return { id: SECTION, reason: `Using ${SECTION}: the request says "the Section" and a Section identifier is supplied.${note}` };
    }
    return {
      id: MASTER,
      reason: `Using ${MASTER}: the request says "the Section" but no Section identifier is supplied; name "IEEE Sri Lanka Section" or pin ${SECTION} to switch.${note}`,
    };
  }

  return { id: MASTER, reason: `Using ${MASTER}, the default: the request does not name the IEEE Sri Lanka Section itself.${note}` };
}

// ------------------------------------------------------------------ contrast

/** @param {string} hex */
function luminance(hex) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex));
  if (!m) throw new Error(`"${hex}" is not a hex colour`);
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * WCAG 2 contrast ratio between two opaque hex colours, from 1 to 21.
 * @param {string} fg
 * @param {string} bg
 * @returns {number}
 */
export function contrastRatio(fg, bg) {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}
