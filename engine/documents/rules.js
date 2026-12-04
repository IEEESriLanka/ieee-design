// Brand rules checked against a parsed document before layout or PDF export.
// Plain ES module, no Node APIs. Reuses Plan 1's rules (hasDash, mentionsPrize, isCutout,
// MAX_SIGNATURES, MAX_PARTNERS, speakersOutOfProtocol) and reads required fields from
// engine/document.schema.json x-documents so schema and engine cannot drift.

import schema from '../document.schema.json' with { type: 'json' };
import { stripCodeFences, validateDocumentShape } from '../document.js';
import {
  MAX_PARTNERS, MAX_SIGNATURES,
  hasDash, isCutout, mentionsPrize, speakersOutOfProtocol, textFields,
} from '../rules.js';

const X_DOCS = schema['x-documents'];

/** Required front matter fields by document type, from engine/document.schema.json. */
export const DOCUMENT_REQUIRED = Object.fromEntries(
  Object.entries(X_DOCS).map(([type, spec]) => [type, spec.required]),
);

const NOT_COPY = /(^|\.)(v|profile|document|treatment|paper|font|award|focal|ground|frame|width|logo|logos|coverImage|partners|src|image|photo|photoOnGradient|body)(\[\d+\])?(\.|$)/;
const isEmpty = (v) => v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && v.length === 0);

/** Strips fenced code blocks and URLs before checking Markdown prose for em/en dashes. */
function proseForDashCheck(body) {
  return stripCodeFences(body)
    .replace(/https?:\/\/[^\s)>]+/g, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
}

/**
 * Checks a DocumentInput against schema shape, profile rules and document copy rules.
 * @param {Record<string, any>} doc
 * @param {import('../profiles/index.js').Profile} profile
 * @param {Record<string, import('../rules.js').ImageInfo>} [images]
 * @returns {{refusals: string[], warnings: string[]}}
 */
export function checkDocument(doc, profile, images = {}) {
  const refusals = [];
  const warnings = [];

  const shape = validateDocumentShape(doc);
  if (!shape.ok) {
    refusals.push(...shape.errors);
    return { refusals, warnings };
  }

  if (profile && doc.profile !== profile.id) {
    refusals.push(`profile: document profile "${doc.profile}" does not match active profile "${profile.id}"`);
  }

  // Required fields per document type.
  for (const field of DOCUMENT_REQUIRED[doc.document] ?? []) {
    if (isEmpty(doc[field])) {
      refusals.push(`${field}: the ${doc.document} document needs "${field}"`);
    }
  }

  // Font allowlist: Outfit and Poppins are Section-only; Lora is web-only so warns in print.
  if (doc.font && profile) {
    if (!profile.fonts.allowed.includes(doc.font)) {
      refusals.push(`font: "${doc.font}" is not allowed in the ${profile.id} profile (use ${profile.fonts.allowed.filter((f) => f !== 'lora').join(', ')})`);
    } else if (doc.font === 'lora') {
      warnings.push('font: Lora is for web headings; Open Sans is recommended for printed IEEE documents.');
    }
  }

  // Em/en dashes in front matter copy fields.
  const copy = textFields(doc).filter(([path]) => !NOT_COPY.test(path));
  for (const [path, value] of copy) {
    if (hasDash(value)) {
      refusals.push(`${path}: remove em or en dashes; write "to", a comma or a colon instead`);
    }
  }
  // Em/en dashes in Markdown body prose.
  if (typeof doc.body === 'string' && hasDash(proseForDashCheck(doc.body))) {
    refusals.push('body: remove em or en dashes from the document prose; write "to", a comma or a colon instead');
  }

  // Prize rule when the document is an award recognition document.
  if (doc.award === true) {
    const bodyText = stripCodeFences(doc.body ?? '');
    const prizeHit = copy.find(([, v]) => mentionsPrize(v)) || (mentionsPrize(bodyText) ? ['body', bodyText] : null);
    if (prizeHit) {
      const msg = `${prizeHit[0]}: award pieces never mention prizes, cash, plaques, trophies or other award instruments; state what the award recognises`;
      if (profile?.rules?.prize === 'refuse') refusals.push(msg);
      else warnings.push(msg);
    }
  }

  // Signer limit and completeness.
  if (Array.isArray(doc.signatures)) {
    if (doc.signatures.length > MAX_SIGNATURES) {
      refusals.push(`signatures: signatures takes at most ${MAX_SIGNATURES}`);
    }
    doc.signatures.forEach((s, i) => {
      if (isEmpty(s?.name) || isEmpty(s?.role)) {
        refusals.push(`signatures[${i}]: each signer needs a name and a role`);
      }
    });
  }

  // Partner logo cap.
  if (Array.isArray(doc.partners) && doc.partners.length > MAX_PARTNERS) {
    refusals.push(`partners: partners takes at most ${MAX_PARTNERS} logos`);
  }

  // Programme speakers: Section cut-out portrait rule + protocol order check.
  if (Array.isArray(doc.speakers)) {
    doc.speakers.forEach((s, i) => {
      if (isEmpty(s?.name)) refusals.push(`speakers[${i}]: each speaker needs a name`);
      const info = images?.[`speakers[${i}]`];
      if (info && profile?.rules?.cutout === 'required' && s?.photoOnGradient !== true && !isCutout(info)) {
        refusals.push(`speakers[${i}].photo: Section speaker portraits must be a transparent cut-out (or tick photoOnGradient for an official ExCom headshot)`);
      }
    });
    if (profile?.id === 'ieee-sri-lanka-section' && speakersOutOfProtocol(doc.speakers)) {
      warnings.push('speakers: Section protocol lists chairs and moderators first, then Professors, then Doctors, then other speakers.');
    }
  }

  return { refusals, warnings };
}
