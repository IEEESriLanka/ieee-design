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
 * @typedef {object} Profile
 * @property {string} id
 * @property {string} name
 * @property {Record<string, string>} tokens
 * @property {{body: string, heading: string, allowed: string[]}} fonts
 * @property {Record<string, Record<string, string[]>>} pieces treatment ids by piece and template
 * @property {{prize: 'refuse'|'warn', cutout: 'required'|'preferred', personGround: string|null}} rules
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

// A unit of the Section named straight after it ("IEEE SL WIE", "IEEE Sri Lanka Section
// PES Chapter"). Those units use the master profile with their own logo.
const UNIT = new RegExp(
  '^\\s+(?:' + [
    'Student\\s+Branch(?:es)?', 'SBs?', 'WIE', 'Women\\s+in\\s+Engineering', 'YP', 'Young\\s+Professionals',
    'Life\\s+Members?', 'LMAG', 'SIGHT', 'chapters?', 'affinity', 'AG',
    'CS', 'PES', 'IAS', 'RAS', 'EMBS', 'ComSoc', 'SPS', 'IES', 'PELS', 'GRSS', 'EDS', 'APS', 'MTT', 'MTT-S',
    'NPSS', 'CAS', 'CIS', 'SMC', 'TEMS', 'VTS', 'ITSS', 'OES', 'PHO', 'SSCS', 'IMS', 'EdSoc', 'SSIT', 'Photonics',
    // a society named in full: up to three words, then "Society"
    '(?:[\\w&]+\\s+){0,3}?Society',
  ].join('|') + ')\\b',
  'i',
);

const THE_SECTION = /\bthe\s+Section\b/i;
// A file name that reads as the Section's identifier, such as IEEE-Sri-Lanka-Section-White.png.
const SECTION_LOGO = /(?:^|[^a-z])(?:sri[\s_.-]*lanka|sl)[\s_.-]*section(?![a-z])/i;

/**
 * Finds the Section named in the text and what follows it.
 * @param {string} text
 * @returns {{named: string, unit: string}|null}
 */
function sectionNamed(text) {
  for (const re of [FULL, SHORT]) {
    const m = text.match(re);
    if (!m) continue;
    const rest = text.slice(m.index + m[0].length);
    const unit = rest.match(UNIT);
    return { named: m[0].replace(/\s+/g, ' '), unit: unit ? unit[0].trim().replace(/\s+/g, ' ') : '' };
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

  const found = sectionNamed(String(text));
  if (found && !found.unit) {
    return { id: SECTION, reason: `Using ${SECTION}: the request names the Section itself ("${found.named}").${note}` };
  }
  if (found) {
    return {
      id: MASTER,
      reason: `Using ${MASTER}: "${found.named} ${found.unit}" names a unit of the Section, which uses the master profile with its own logo; pin ${SECTION} if this is the Section's own work.${note}`,
    };
  }

  if (THE_SECTION.test(String(text))) {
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
