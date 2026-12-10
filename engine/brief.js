// The brief: a small JSON document a chatbot writes and the studio reads.
// Plain ES module, no Node APIs, so it runs unchanged in the browser and Node 20+.
// engine/brief.schema.json documents the same shape; tests keep the two in step.

import { ACCENT_IDS } from './profiles/ieee-master/accents.js';

/** @typedef {string | {src: string, focal?: {x: number, y: number}, ground?: 'light'|'dark'}} ImageSlot */
/**
 * Content fields are open: later tasks add template fields, so unknown keys pass.
 * @typedef {object} Brief
 * @property {1} v
 * @property {'ieee-master'|'ieee-sri-lanka-section'} profile
 * @property {'flyer'|'poster'|'certificate'|'linkedin'|'slide'} piece
 * @property {string} template
 * @property {string} [treatment]
 * @property {'post'|'story'} [size] flyer only
 * @property {string} [font]
 * @property {ImageSlot} [logo]
 * @property {ImageSlot[]} [logos]
 * @property {ImageSlot[]} [partners]
 * @property {ImageSlot} [photo]
 * @property {ImageSlot[]} [photos]
 * @property {{name: string, role: string, image?: ImageSlot}[]} [signatures] certificate signers
 * @property {{name: string, role?: string, affiliation?: string}[]} [speakers] slide cover speakers
 */

export const PROFILES = ['ieee-master', 'ieee-sri-lanka-section'];
export const PIECES = ['flyer', 'poster', 'certificate', 'linkedin', 'slide'];
export const SIZES = ['post', 'story'];
export const BACKGROUND_STYLES = ['auto', 'atmosphere', 'banner'];

/** Templates per piece (spec 7.3). */
export const TEMPLATES = {
  flyer: ['event', 'person', 'award', 'recap'],
  poster: ['event'],
  certificate: ['participation', 'appreciation', 'award'],
  linkedin: ['event', 'person', 'award', 'announcement'],
  slide: ['talk'],
};

const PREFIX = '#brief=';
const READ_ERROR = 'The link could not be read. Ask the chatbot for a fresh link, or start from a blank brief.';

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const unit = (n) => typeof n === 'number' && n >= 0 && n <= 1;

/**
 * @param {unknown} v
 * @param {string} name
 * @param {string[]} errors
 */
function checkSlot(v, name, errors) {
  if (typeof v === 'string') return;
  if (!isObject(v) || typeof v.src !== 'string') {
    errors.push(`${name} must be a path string, an "upload: label" placeholder, or {src}`);
    return;
  }
  if (v.focal !== undefined && !(isObject(v.focal) && unit(v.focal.x) && unit(v.focal.y))) {
    errors.push(`${name}.focal must be {x, y} with both between 0 and 1`);
  }
  if (v.ground !== undefined && v.ground !== 'light' && v.ground !== 'dark') {
    errors.push(`${name}.ground must be "light" or "dark"`);
  }
}

/** The longest quote a person brief may carry. */
export const QUOTE_MAX = 160;

/**
 * Schema check only; brand rules live elsewhere.
 * @param {unknown} brief
 * @returns {{ok: boolean, errors: string[]}}
 */
export function validateBriefShape(brief) {
  const errors = [];
  if (!isObject(brief)) return { ok: false, errors: ['brief must be an object'] };
  const b = /** @type {Record<string, any>} */ (brief);

  if (b.v !== 1) errors.push('v must be 1');
  if (!PROFILES.includes(b.profile)) errors.push(`profile must be one of ${PROFILES.join(', ')}`);
  if (!PIECES.includes(b.piece)) errors.push(`piece must be one of ${PIECES.join(', ')}`);
  if (typeof b.template !== 'string') {
    errors.push('template is required');
  } else if (PIECES.includes(b.piece) && !TEMPLATES[b.piece].includes(b.template)) {
    errors.push(`template "${b.template}" is not valid for ${b.piece}; use one of ${TEMPLATES[b.piece].join(', ')}`);
  }
  if (b.treatment !== undefined && typeof b.treatment !== 'string') errors.push('treatment must be a string');
  if (b.font !== undefined && typeof b.font !== 'string') errors.push('font must be a string');
  if (b.variant !== undefined && !(Number.isInteger(b.variant) && b.variant >= 0)) errors.push('variant must be a whole number, 0 or more');
  if (b.quote !== undefined) {
    if (typeof b.quote !== 'string') errors.push('quote must be text');
    else if (b.template === 'person' && b.quote.length > QUOTE_MAX) errors.push(`quote must be at most ${QUOTE_MAX} characters`);
  }
  if (b.backgroundStyle !== undefined && !BACKGROUND_STYLES.includes(b.backgroundStyle)) {
    errors.push(`backgroundStyle must be one of ${BACKGROUND_STYLES.join(', ')}`);
  }
  if (b.size !== undefined) {
    if (!SIZES.includes(b.size)) errors.push(`size must be one of ${SIZES.join(', ')}`);
    else if (b.piece !== 'flyer') errors.push('size is only valid when piece is flyer');
  }

  for (const key of ['logo', 'photo', 'qr', 'background']) {
    if (b[key] !== undefined) checkSlot(b[key], key, errors);
  }
  for (const key of ['logos', 'partners', 'photos']) {
    if (b[key] === undefined) continue;
    if (!Array.isArray(b[key])) errors.push(`${key} must be an array`);
    else b[key].forEach((s, i) => checkSlot(s, `${key}[${i}]`, errors));
  }
  // Certificate signers: {name, role} with an optional image slot (a scanned signature).
  if (b.signatures !== undefined) {
    if (!Array.isArray(b.signatures)) errors.push('signatures must be a list of signers, each {name, role} with an optional image');
    else {
      b.signatures.forEach((s, i) => {
        if (!isObject(s)) errors.push(`signatures[${i}] must be {name, role} with an optional image`);
        else if (s.image !== undefined) checkSlot(s.image, `signatures[${i}].image`, errors);
      });
    }
  }
  for (const key of ['title', 'date', 'time', 'venue', 'description', 'cta', 'link']) {
    if (b[key] !== undefined && typeof b[key] !== 'string') errors.push(`${key} must be text`);
  }
  // Speakers have names and optional details. Event flyers can use a portrait per speaker.
  if (b.speakers !== undefined) {
    if (!Array.isArray(b.speakers)) errors.push('speakers must be a list of speakers, each {name} with an optional role and affiliation');
    else {
      b.speakers.forEach((s, i) => {
        if (!isObject(s)) errors.push(`speakers[${i}] must be {name} with an optional role and affiliation`);
        else {
          if (s.photo !== undefined && b.piece === 'flyer' && b.template === 'event') checkSlot(s.photo, 'speakers[' + i + '].photo', errors);
          if (s.photoOnGradient !== undefined && typeof s.photoOnGradient !== 'boolean') errors.push(`speakers[${i}].photoOnGradient must be true or false`);
          for (const key of ['name', 'role', 'affiliation']) if (s[key] !== undefined && typeof s[key] !== 'string') errors.push(`speakers[${i}].${key} must be text`);
        }
      });
    }
  }
  // The studio editor's adjustments: a size step per path (-1, 0 or 1) and an accent id.
  if (b.nudges !== undefined) {
    if (!isObject(b.nudges)) errors.push('nudges must be an object');
    else {
      const { size, accent } = b.nudges;
      if (size !== undefined) {
        if (!isObject(size)) errors.push('nudges.size must map a brief path to -1, 0 or 1');
        else for (const [k, v] of Object.entries(size)) if (![-1, 0, 1].includes(v)) errors.push(`nudges.size.${k} must be -1, 0 or 1`);
      }
      if (accent !== undefined && typeof accent !== 'string') errors.push('nudges.accent must be the id of an approved accent');
    }
  }
  if (b.palette !== undefined && !ACCENT_IDS.includes(b.palette)) {
    errors.push(`palette must be one of ${ACCENT_IDS.join(', ')}`);
  }
  return { ok: errors.length === 0, errors };
}

/** @param {Uint8Array} bytes */
function toBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** @param {string} text */
function fromBase64Url(text) {
  const bin = atob(text.replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/**
 * @param {object} brief
 * @returns {string} "#brief=" plus base64url (no padding) of the UTF-8 JSON
 */
export function briefToFragment(brief) {
  return PREFIX + toBase64Url(new TextEncoder().encode(JSON.stringify(brief)));
}

/**
 * @param {string} hash with or without the leading "#"
 * @returns {{brief: object|null, error: string|null}} never throws
 */
export function briefFromFragment(hash) {
  const params = String(hash ?? '').replace(/^#/, '').split('&');
  const entry = params.find((p) => p.startsWith('brief='));
  if (entry === undefined) return { brief: null, error: null };
  try {
    // A chat app may percent-encode the link, turning "=" padding into %3D; base64url has
    // no other "%", so decoding first is safe, and a malformed escape lands in the catch.
    const value = decodeURIComponent(entry.slice('brief='.length));
    const parsed = JSON.parse(fromBase64Url(value));
    if (!isObject(parsed) || parsed.v !== 1) throw new Error('not a version 1 brief');
    return { brief: parsed, error: null };
  } catch {
    return { brief: null, error: READ_ERROR };
  }
}

/**
 * Image fields whose value is an `upload: label` placeholder.
 * @param {object} brief
 * @returns {{slot: string, label: string}[]}
 */
export function placeholderSlots(brief) {
  const b = /** @type {Record<string, any>} */ (brief ?? {});
  const out = [];
  const visit = (slot, value) => {
    if (typeof value === 'string' && value.startsWith('upload:')) {
      out.push({ slot, label: value.slice('upload:'.length).trim() });
    }
  };
  visit('logo', b.logo);
  if (Array.isArray(b.logos)) b.logos.forEach((v, i) => visit(`logos[${i}]`, v));
  visit('photo', b.photo);
  visit('qr', b.qr);
  visit('background', b.background);
  if (Array.isArray(b.speakers)) b.speakers.forEach((v, i) => visit('speakers[' + i + ']', v?.photo));
  if (Array.isArray(b.photos)) b.photos.forEach((v, i) => visit(`photos[${i}]`, v));
  if (Array.isArray(b.partners)) b.partners.forEach((v, i) => visit(`partners[${i}]`, v));
  // A certificate signer's scanned signature: the slot is the signer, signatures[i].
  if (Array.isArray(b.signatures)) b.signatures.forEach((v, i) => visit(`signatures[${i}]`, v?.image));
  return out;
}
