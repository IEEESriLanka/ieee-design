// Brand rules, checked against a brief before anything is drawn. Ported from the ieee.lk
// handbook flyer rules. Plain ES module, no Node APIs. Every message starts with the field
// or rule it is about, so the studio can show it to a volunteer and tests can match it.

import { validateBriefShape } from './brief.js';
import { PIECES, nudgeSpec } from './pieces/registry.js';

/** @typedef {{width?: number, height?: number, hasAlpha: boolean, edgeAlpha: number}} ImageInfo */

/**
 * The accent colours the studio editor offers, per profile and per ground, the treatment's own
 * first (default). Each reads at 3:1 or better (the large text floor; accents are headline
 * words) on every ground in ACCENT_GROUNDS, which tests/nudges.test.mjs checks. Gold is the
 * Section's accent for congratulations, roles and calls to action; on light grounds it does not
 * reach 3:1, so it is offered only on dark ones.
 */
export const ACCENTS = {
  'ieee-sri-lanka-section': {
    dark: [{ id: 'sky', label: 'Sky blue', color: '#58B0EC', default: true }, { id: 'cyan', label: 'Cyan', color: '#00B5E2' }, { id: 'gold', label: 'Gold', color: '#D4A84B' }, { id: 'white', label: 'White', color: '#FFFFFF' }],
    light: [{ id: 'ieee-blue', label: 'IEEE Blue', color: '#00629B', default: true }, { id: 'dark-blue', label: 'Dark blue', color: '#002855' }, { id: 'teal', label: 'Dark teal', color: '#007377' }],
  },
  'ieee-master': {
    dark: [{ id: 'pale-blue', label: 'Pale blue', color: '#CCE0EB', default: true }, { id: 'white', label: 'White', color: '#FFFFFF' }, { id: 'yellow', label: 'IEEE yellow', color: '#FFC72C' }],
    light: [{ id: 'ieee-blue', label: 'IEEE Blue', color: '#00629B', default: true }, { id: 'dark-blue', label: 'Dark blue', color: '#002855' }, { id: 'teal', label: 'Dark teal', color: '#007377' }],
  },
};
/** The grounds an accent sits on, per profile and ground, that every choice must read on. */
export const ACCENT_GROUNDS = {
  'ieee-sri-lanka-section': { dark: ['#000A27', '#0D2943'], light: ['#FFFFFF', '#F2F5F9'] },
  'ieee-master': { dark: ['#00629B'], light: ['#FFFFFF', '#F1F2F2'] },
};
/** Treatments whose accent sits on a band of another ground than the treatment's own. */
const ACCENT_ON_BAND = { 'ieee-master': ['block'] };

/**
 * The accents a treatment may take: its profile's for its ground; none where the accent sits on a
 * band whose ground the treatment's does not name (the master block's blue masthead).
 * @param {{id: string}} profile
 * @param {'light'|'dark'} ground
 * @param {string} [treatment]
 */
export function accentChoices(profile, ground, treatment) {
  if (treatment && ACCENT_ON_BAND[profile.id]?.includes(treatment)) return [];
  return (ACCENTS[profile.id]?.[ground] ?? []).map((a) => ({ ...a }));
}

/**
 * The studio editor's nudges, checked: a size step only on a path the piece declares, -1 to 1;
 * an accent only from the profile's choices.
 * @returns {string[]} refusals
 */
export function checkNudges(brief, profile) {
  const out = [];
  const n = brief?.nudges;
  if (!n) return out;
  const spec = nudgeSpec(brief.piece);
  for (const [path, step] of Object.entries(n.size ?? {})) {
    if (!spec.size.includes(path)) out.push(`nudges: the ${path} size cannot be changed on a ${PIECES[brief.piece]?.noun ?? brief.piece}`);
    else if (![-1, 0, 1].includes(step)) out.push(`nudges: the ${path} size moves one step up or down only`);
  }
  if (n.accent !== undefined) {
    const ids = new Set(['light', 'dark'].flatMap((g) => accentChoices(profile, g).map((a) => a.id)));
    if (!spec.accent) out.push(`nudges: the accent colour cannot be changed on a ${PIECES[brief.piece]?.noun ?? brief.piece}`);
    else if (!ids.has(n.accent)) out.push(`nudges: the accent "${n.accent}" is not one of the brand's accents`);
  }
  return out;
}

// Award instruments: anything a recipient is given rather than recognised for. Verbatim.
const PRIZE = /\b(?:prizes?|cash|money|monetary|USD|LKR|rupees?|dollars?|plaques?|trophy|trophies|medals?|certificates?|cheques?|vouchers?|gift\s?cards?|stipends?|scholarships?|fee\s+waivers?|subsid(?:y|ies|ised|ized)|reimburse(?:d|ment|ments)?|award\s+instruments?|worth)\b|\bRs\.?\s?\d|US\s?\$|\$\s?\d/i;
const DASH = new RegExp('[\\u2013\\u2014]');

/**
 * A photo counts as a cut-out when it has an alpha channel and its border is
 * (nearly) transparent: edgeAlpha is the mean alpha along the image border, 0 to 1.
 */
export const CUTOUT_EDGE_ALPHA_MAX = 0.1;

/**
 * Whether an image is a cut-out: it has an alpha channel and its border is see-through.
 * Fails closed: a missing or non-numeric edgeAlpha is not a cut-out. The one place the rule
 * is coded; the studio uses it to set assets.photo.cutout for the flyer templates.
 * @param {ImageInfo|null|undefined} info
 * @returns {boolean}
 */
export function isCutout(info) {
  return Boolean(info?.hasAlpha) && info.edgeAlpha <= CUTOUT_EDGE_ALPHA_MAX;
}
export const MAX_PARTNERS = 6;
export const MAX_AWARDS = 6;
/** Highlights a flyer or poster event draws (engine/pieces/flyer/event.js, poster/event.js take no more). */
export const MAX_HIGHLIGHTS = 4;
/** Agenda rows a poster takes (engine/pieces/poster/event.js draws no more). */
export const MAX_AGENDA = 8;
/** Signatures a certificate takes (engine/pieces/certificate/layout.js draws no more). */
export const MAX_SIGNATURES = 3;
/** Speakers a slide cover names (engine/pieces/slide/talk.js draws no more). */
export const MAX_SPEAKERS = 2;
export const MAX_FLYER_SPEAKERS = 6;
/** The longest quote a person flyer takes (the Quote concept sets it large; the schema's maxLength guides an AI). */
export const QUOTE_MAX = 160;
export const isSpeakerFlyer = (brief) => brief?.piece === 'flyer' && brief.template === 'event';
export const speakerLimit = (brief) => isSpeakerFlyer(brief) ? MAX_FLYER_SPEAKERS : MAX_SPEAKERS;

/**
 * Protocol rank for speaker lists (Section rule): chairs and moderators first, then
 * Professors, then Doctors, then other speakers.
 * @param {{name?: string, role?: string}} speaker
 */
export function speakerOrderRank(speaker) {
  const role = String(speaker?.role ?? '');
  const name = String(speaker?.name ?? '');
  if (/\b(chair|co-chair|moderator|chief\s+guest|guest\s+of\s+honou?r|host|convenor)\b/i.test(role)) return 0;
  if (/\b(prof\.?|professor)\b/i.test(name) || /\bprofessor\b/i.test(role)) return 1;
  if (/\b(dr\.?|doctor)\b/i.test(name)) return 2;
  return 3;
}

/** Sorts speakers by protocol rank while keeping original order within each tier. */
export function sortSpeakersByProtocol(speakers) {
  return [...speakers]
    .map((speaker, index) => ({ speaker, index, rank: speakerOrderRank(speaker) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.speaker);
}

/** True when a list of speakers has a higher-protocol speaker listed after a lower-protocol one. */
export function speakersOutOfProtocol(speakers) {
  if (!Array.isArray(speakers) || speakers.length < 2) return false;
  let maxRank = -1;
  for (const s of speakers) {
    if (!s || !String(s.name ?? '').trim()) continue;
    const rank = speakerOrderRank(s);
    if (rank < maxRank) return true;
    maxRank = rank;
  }
  return false;
}

export function mentionsPrize(text) {
  return PRIZE.test(String(text));
}
export function hasDash(text) {
  return DASH.test(String(text));
}

/**
 * Required fields by piece, then template. Other pieces add their entries in their own tasks.
 * A missing entry means nothing is required yet.
 */
export const REQUIRED = {
  flyer: {
    event: ['title', 'date', 'venue'],
    person: ['name', 'role', 'photo'],
    award: ['awards'],
    recap: ['title', 'photos'],
  },
  poster: {
    event: ['title', 'date', 'venue'],
  },
  certificate: {
    participation: ['recipient'],
    appreciation: ['recipient'],
    award: ['recipient', 'award'],
  },
  linkedin: {
    event: ['title', 'date', 'venue'],
    person: ['name', 'role', 'photo'],
    award: ['recipient', 'award'],
    announcement: ['title'],
  },
  slide: {
    talk: ['title', 'speakers', 'eventTitle', 'date'],
  },
};

/**
 * The template of each piece whose photo is a person, held to the cut-out rule (the slide
 * cover's speaker photo too). The studio reads it for the photo slot's wording.
 */
export const PERSON_TEMPLATE = { flyer: 'person', linkedin: 'person', slide: 'talk' };

/** Every string in the brief with a dotted path, so a finding can say where it is. */
export function textFields(value, path = '') {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => textFields(v, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => textFields(v, path ? `${path}.${k}` : k));
  }
  return [];
}

// Paths, file names and identifiers are not shown as copy, so they are not held to copy rules.
const NOT_COPY = /(^|\.)(profile|piece|template|size|font|treatment|focal|ground|photo|photos|src|qr|background|backgroundStyle|photoOnGradient|logo|logos|partners|image)(\[\d+\])?(\.|$)/;
export function copyFields(brief) {
  return textFields(brief).filter(([path]) => !NOT_COPY.test(path));
}

const isEmpty = (v) =>
  v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && v.length === 0);

const slotSrc = (slot) => (typeof slot === 'string' ? slot : slot?.src);
const isPlaceholder = (slot) => String(slotSrc(slot) ?? '').startsWith('upload:');

/** The words on an award certificate that name the award itself, held to the prize rule. */
const CERTIFICATE_AWARD_COPY = new Set(['award', 'citation', 'title', 'subtitle']);
const CERTIFICATE_WORD = /\bcertificates?\b/gi;

/**
 * The prize rule on a certificate. The page is a certificate, so the word itself is no award
 * instrument on a participation or appreciation certificate, and signer roles, the issuing unit
 * and the event only ever warn. On the award certificate the award's own words (the award
 * name, the citation) are held to the rule as on any award piece, the word "certificate"
 * included: the certificate is the record, not the award.
 */
function certificatePrize(path, text, template, profile, refusals, warnings) {
  const other = text.replace(CERTIFICATE_WORD, '').match(PRIZE);
  if (template === 'award' && CERTIFICATE_AWARD_COPY.has(path)) {
    const msg = other
      ? `${path}: prize rule, award pieces never mention prizes or award instruments ("${other[0]}"); say what the award recognises instead`
      : `${path}: prize rule, the award is not the certificate ("${text.match(CERTIFICATE_WORD)[0]}"): the page is the certificate; name what it recognises`;
    (profile.rules.prize === 'refuse' ? refusals : warnings).push(msg);
  } else if (other) {
    warnings.push(`${path}: mentions "${other[0]}"; if this is about an award, leave the award instrument out`);
  }
}

/**
 * @param {Record<string, any>} brief
 * @param {import('./profiles/index.js').Profile} profile
 * @param {Record<string, ImageInfo>} [images] keyed by brief field, e.g. "photo"
 * @returns {{refusals: string[], warnings: string[]}}
 */
export function checkBrief(brief, profile, images = {}) {
  const refusals = [];
  const warnings = [];

  const shape = validateBriefShape(brief);
  if (!shape.ok) return { refusals: shape.errors.map((e) => `brief: ${e}`), warnings };

  refusals.push(...checkNudges(brief, profile));

  const { piece, template } = brief;
  if (brief.profile !== profile.id) {
    refusals.push(`profile: the brief names ${brief.profile} but ${profile.id} is being checked`);
  }

  if (brief.font !== undefined && !profile.fonts.allowed.includes(brief.font)) {
    refusals.push(`font: "${brief.font}" is not allowed in ${profile.id}; use one of ${profile.fonts.allowed.join(', ')}`);
  } else if (profile.id === 'ieee-master' && brief.font === 'lora') {
    warnings.push('font: Lora is for web page headings only; graphics in the master profile use Open Sans');
  }

  for (const key of REQUIRED[piece]?.[template] ?? []) {
    // The piece as it reads in a sentence (registry.js noun): "the person LinkedIn card".
    if (isEmpty(brief[key])) refusals.push(`${key}: the ${template} ${PIECES[piece]?.noun ?? piece} needs "${key}"`);
  }

  // Copy rule: no em or en dashes in anything a reader sees, in either profile.
  for (const [path, text] of copyFields(brief)) {
    if (hasDash(text)) refusals.push(`${path}: copy rule, no em or en dash; write "12 to 14 May", or use a comma or colon`);
  }

  // Prize rule: the Section refuses, master warns. Award templates only; elsewhere a mention warns.
  for (const [path, text] of copyFields(brief)) {
    const hit = text.match(PRIZE);
    if (!hit) continue;
    if (piece === 'certificate') {
      certificatePrize(path, text, template, profile, refusals, warnings);
    } else if (template === 'award') {
      const msg = `${path}: prize rule, award pieces never mention prizes or award instruments ("${hit[0]}"); say what the award recognises instead`;
      (profile.rules.prize === 'refuse' ? refusals : warnings).push(msg);
    } else {
      warnings.push(`${path}: mentions "${hit[0]}"; if this is about an award, leave the award instrument out`);
    }
  }

  if (piece === 'flyer' && template === 'award') {
    const awards = Array.isArray(brief.awards) ? brief.awards : [];
    if (awards.length > MAX_AWARDS) refusals.push(`awards: a flyer takes at most ${MAX_AWARDS} awards; split the rest into a second flyer`);
    awards.forEach((a, i) => {
      if (!a || isEmpty(a.award)) refusals.push(`awards[${i}].award: needs the award's name, which is the hero`);
      if (!a || isEmpty(a.recipient)) refusals.push(`awards[${i}].recipient: needs a recipient`);
    });
  }

  // A refusal, not a shape error, so a saved link with a long quote still opens to be shortened.
  if (piece === 'flyer' && template === 'person' && typeof brief.quote === 'string' && brief.quote.length > QUOTE_MAX) {
    refusals.push(`quote: a quote takes at most ${QUOTE_MAX} characters (this one has ${brief.quote.length}); keep the line the speaker is known for`);
  }

  if (brief.agenda !== undefined) {
    const rows = Array.isArray(brief.agenda) ? brief.agenda : null;
    if (!rows) refusals.push('agenda: must be a list of rows, each {time, item} with an optional who');
    else {
      if (rows.length > MAX_AGENDA) refusals.push(`agenda: agenda takes at most ${MAX_AGENDA} rows; merge some, or link the full programme from the QR code`);
      rows.forEach((r, i) => {
        if (!r || isEmpty(r.time)) refusals.push(`agenda[${i}].time: each agenda row needs a time, such as 9.30 am`);
        if (!r || isEmpty(r.item)) refusals.push(`agenda[${i}].item: each agenda row needs what happens`);
      });
    }
  }

  // validateBriefShape has already checked that signatures is a list of objects.
  if (Array.isArray(brief.signatures)) {
    if (brief.signatures.length > MAX_SIGNATURES) refusals.push(`signatures: signatures takes at most ${MAX_SIGNATURES}; keep the signers the certificate needs`);
    brief.signatures.forEach((s, i) => {
      if (isEmpty(s.name)) refusals.push(`signatures[${i}].name: each signature needs the signer's name`);
      if (isEmpty(s.role)) refusals.push(`signatures[${i}].role: each signature needs the signer's role, such as Branch Chair`);
    });
  }

  // validateBriefShape has already checked that speakers is a list of objects.
  if (Array.isArray(brief.speakers)) {
    const limit = speakerLimit(brief);
    if (isSpeakerFlyer(brief) && brief.speakers.length > limit) refusals.push('speakers: an event flyer names at most ' + limit + ' speakers; use a second flyer for the others');
    else if (!isSpeakerFlyer(brief) && brief.speakers.length > limit) refusals.push(`speakers: a slide cover names at most ${MAX_SPEAKERS} speakers; put the others on a slide of their own`);
    brief.speakers.forEach((s, i) => {
      if (isEmpty(s.name)) refusals.push(`speakers[${i}].name: each speaker needs a name, exactly as they write it`);
    });
    if (profile.id === 'ieee-sri-lanka-section' && speakersOutOfProtocol(brief.speakers)) {
      warnings.push('speakers: Section protocol lists chairs or moderators first, then Professors, then Doctors (keep your order if following the event programme)');
    }
  }

  if (piece === 'flyer' && template === 'recap') {
    const n = Array.isArray(brief.photos) ? brief.photos.length : 0;
    if (n && n < 3) refusals.push('photos: a recap needs at least 3 photos for a photo wall');
    if (n > 30) refusals.push('photos: a recap takes at most 30 photos');
  }

  // Cut-out rule. Without an ImageInfo (not uploaded yet) or with a placeholder, nothing to judge.
  if (PERSON_TEMPLATE[piece] === template && profile.rules.cutout === 'required' && brief.photoOnGradient !== true) {
    const info = images?.photo;
    if (info && !isEmpty(brief.photo) && !isPlaceholder(brief.photo)) {
      if (!isCutout(info)) {
        // A slide cover draws its photo in the speaker-led treatment only: say so, so the
        // volunteer knows removing it frees the others.
        refusals.push(piece === 'slide'
          ? 'photo: cut-out rule, the speaker-led slide needs a cut-out (a PNG with a transparent background), or set "photoOnGradient": true if it is already on the ExCom blue gradient; only that treatment uses the photo, so remove it to download the others'
          : 'photo: cut-out rule, person pieces need a cut-out (a PNG with a transparent background), or set "photoOnGradient": true if it is already on the ExCom blue gradient');
      }
    }
  }

  if (Array.isArray(brief.partners) && brief.partners.length > MAX_PARTNERS) {
    refusals.push(`partners takes at most ${MAX_PARTNERS} logos`);
  }

  return { refusals, warnings };
}
