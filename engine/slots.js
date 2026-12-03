// Logo slots: choosing an uploaded logo for a ground, clear space, and the partner band.
// Plain ES module, no Node or DOM APIs.
import { MAX_PARTNERS } from './rules.js';

/** @typedef {{src: string, ground: 'light'|'dark', confirmed: boolean}} LogoFile */
/** `ground` names the ground the file is meant to sit ON: a white (reversed) logo is a 'dark' file. */

/** Partner boxes never exceed this share of the identifier box area (always strictly smaller). */
export const PARTNER_AREA_SHARE = 0.75;

/**
 * The file to use on a ground. Only a file whose ground matches counts. A confirmed file wins;
 * an unconfirmed one (the studio's guess, prefilled for the user to confirm) is still usable.
 * @param {LogoFile[]} files
 * @param {'light'|'dark'} ground
 * @returns {LogoFile|null}
 */
export function pickLogo(files, ground) {
  const matching = files.filter((f) => f.ground === ground);
  return matching.find((f) => f.confirmed) ?? matching[0] ?? null;
}

/** Clear space around a logo, in the same unit as its height. */
export function clearSpace(logoHeightPx, rule) {
  if (rule.unit !== 'height') throw new Error(`unsupported clear space unit: ${rule.unit}`);
  return logoHeightPx * rule.factor;
}

const MISSING = {
  dark: 'add a reversed logo to use this one',
  light: 'add a full-colour logo for light grounds to use this one',
};

/**
 * Whether a treatment can be offered with the logos uploaded so far.
 * @param {{ground: 'light'|'dark'}} treatment
 * @param {LogoFile[]} files
 * @returns {{ok: boolean, reason?: string}}
 */
export function treatmentAvailable(treatment, files) {
  return pickLogo(files, treatment.ground) ? { ok: true } : { ok: false, reason: MISSING[treatment.ground] };
}

/**
 * Lay partner logos out in one centred row inside the band, with equal visual weight: every
 * box has the same AREA, keeps its logo's aspect and is never stretched. The common area is
 * the largest that fits the band (width with gaps, height), capped so it stays strictly below
 * the identifier box area (PARTNER_AREA_SHARE of it).
 * @param {{width: number, height: number}[]} partners  up to MAX_PARTNERS
 * @param {{width: number, height: number, gap: number}} band
 * @param {{width: number, height: number}} identifierBox  the IEEE identifier's box, same unit
 * @returns {{x: number, y: number, width: number, height: number}[]}  positions relative to the band
 */
export function fitPartners(partners, band, identifierBox) {
  if (partners.length > MAX_PARTNERS) throw new RangeError(`at most ${MAX_PARTNERS} partners`);
  if (partners.length === 0) return [];
  const roots = partners.map((p) => Math.sqrt(p.width / p.height)); // box = (s*root) x (s/root)
  const gaps = band.gap * (partners.length - 1);
  const byWidth = (band.width - gaps) / roots.reduce((a, b) => a + b, 0);
  const byHeight = band.height / Math.max(...roots.map((r) => 1 / r));
  const byIdentifier = Math.sqrt(PARTNER_AREA_SHARE * identifierBox.width * identifierBox.height);
  const s = Math.max(0, Math.min(byWidth, byHeight, byIdentifier));
  const boxes = roots.map((r) => ({ width: s * r, height: s / r }));
  const total = boxes.reduce((sum, b) => sum + b.width, 0) + gaps;
  let x = (band.width - total) / 2;
  return boxes.map((b) => {
    const placed = { x, y: (band.height - b.height) / 2, width: b.width, height: b.height };
    x += b.width + band.gap;
    return placed;
  });
}
