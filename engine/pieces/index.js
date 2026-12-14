// Builds a piece as a complete HTML document for an iframe srcdoc, and lists the treatments
// a brief can use. Pure: strings in, strings out, no Node or DOM APIs, so it runs in Node
// tests and in the browser alike.

import { getProfile } from '../profiles/index.js';
import { applyMasterPaletteCss, themeCssVars } from '../profiles/ieee-master/accents.js';
import { fontsCss, fontStack, FALLBACK_FONTS } from '../fonts.js';
import { treatmentAvailable } from '../slots.js';
import { pieceSpec, pieceSize, sizeIds, nudgeSpec } from './registry.js';
import { accentChoices } from '../rules.js';
import { STYLES as FLYER_STYLES } from './flyer/styles.js';
import { STYLES as POSTER_STYLES } from './poster/styles.js';
import { STYLES as CERTIFICATE_STYLES } from './certificate/styles.js';
import { STYLES as LINKEDIN_STYLES } from './linkedin/styles.js';
import { STYLES as SLIDE_STYLES } from './slide/styles.js';
import { esc, parseDate } from './flyer/parts.js';
import { HEADLINE_MARK } from '../headline-mark.js';
import * as event from './flyer/event.js';
import * as person from './flyer/person.js';
import * as award from './flyer/award.js';
import * as recap from './flyer/recap.js';
import * as posterEvent from './poster/event.js';
import * as participation from './certificate/participation.js';
import * as appreciation from './certificate/appreciation.js';
import * as certificateAward from './certificate/award.js';
import * as linkedinEvent from './linkedin/event.js';
import * as linkedinPerson from './linkedin/person.js';
import * as linkedinAward from './linkedin/award.js';
import * as announcement from './linkedin/announcement.js';
import * as talk from './slide/talk.js';
import { conceptForTreatment } from './flyer/concepts/index.js';
import { buildConcept, conceptStyles } from './flyer/concepts/runtime.js';
import { parseDate as conceptDate } from './flyer/concepts/parts.js';
import { variantFor } from '../variant.js';

/** Builders by piece, template, then profile id and treatment id. */
const BUILDERS = {
  flyer: { event, person, award, recap },
  poster: { event: posterEvent },
  certificate: { participation, appreciation, award: certificateAward },
  linkedin: { event: linkedinEvent, person: linkedinPerson, award: linkedinAward, announcement },
  slide: { talk },
};
/** Each piece's CSS: "shared", then one part per profile id (scripts/build-styles.mjs). */
const STYLES = { flyer: FLYER_STYLES, poster: POSTER_STYLES, certificate: CERTIFICATE_STYLES, linkedin: LINKEDIN_STYLES, slide: SLIDE_STYLES };

/**
 * A logo the user supplied. `ground` names the ground the file sits ON (a white logo is a
 * 'dark' file). width and height are the file's pixel size, used to keep its aspect.
 * @typedef {{src: string, ground: 'light'|'dark', confirmed: boolean, width?: number, height?: number}} LogoFile
 */
/**
 * Image URLs and facts the piece needs, resolved by the caller (the studio or a test).
 * The Section's identifier comes from its pack, so `logo` is only read for master pieces.
 * `photo.cutout` is true when the photo has a transparent background (master pieces draw an
 * ordinary photo in a circle or rounded frame instead, cropped at `photo.focal`).
 * @typedef {object} Assets
 * @property {LogoFile[]} [logo]
 * @property {{src: string, width: number, height: number}[]} [partners]
 * @property {{src: string, width: number, height: number, cutout?: boolean, focal?: {x: number, y: number}}} [photo]
 * @property {{src: string, width: number, height: number, focal?: {x: number, y: number}}[]} [photos]
 * @property {{src: string, width: number, height: number}} [qr]
 * @property {({src: string, width: number, height: number}|null)[]} [signatures] certificate
 *   signers' scanned signatures, by the brief's signatures index (null: sign by hand)
 */

const resolveProfile = (profile) => (typeof profile === 'string' ? getProfile(profile) : profile);

function treatmentsFor(brief, profile) {
  const list = profile.treatments?.[brief.piece]?.[brief.template];
  if (!list?.length) throw new Error(`${profile.id} has no ${brief.piece} ${brief.template} treatments`);
  return list;
}

/**
 * The page script, ported from the ieee.lk flyer templates (handbook/flyer/templates.mjs).
 * Once the photos and fonts are in, it balances every headline (HEADLINE_MARK) whose CSS sets
 * no wrap style of its own, then holds each [data-fit] box with no max-width to its container
 * and shrinks its text until it fits the box (to
 * half its size, or to its data-fit-floor in px), then, if the stacked blocks of the piece's
 * root (`fit.root` in registry.js) still reach into the bottom safe area (`fit.safeBottom`
 * px above the partner band, the strip or the bottom edge; SAFE_BOTTOM for the flyer), leaves out
 * the lines the piece marks data-cut, lowest number first, until the copy fits, then zooms the copy blocks down together,
 * in steps of 0.03 while above `fit.zoomFloor` (the flyer stops at 76 per cent), so spacing
 * stays even. Bottom clearance is the piece's own padding, which is not zoomed. The body
 * starts as data-ready="0"; the script sets it to "1" when done, in a finally, and records a failure in data-fit-error. whenReady
 * (studio/export.js) waits for that, so every inspect and export does. inspectPage reports
 * what still does not fit. Unlike the ieee.lk script it does not load every face declared: it waits for the
 * faces the page uses, as whenReady does, since every shipped face is declared here.
 */
const fitScript = ({ root, zoomFloor, safeBottom }) => `<script>
(async () => {
  try {
  await new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })));
  void document.documentElement.offsetHeight;
  await document.fonts.ready;
  // Every headline (headline() marks its text) is balanced: the block that holds it gets
  // text-wrap: balance unless the piece's CSS already sets a wrap style there. Done first, so
  // the fit below measures the balanced lines.
  const marks = document.createTreeWalker(document.body, NodeFilter.SHOW_COMMENT);
  for (let n = marks.nextNode(); n; n = marks.nextNode()) {
    if (n.data !== '${HEADLINE_MARK}') continue;
    let el = n.parentElement;
    while (el && /^(inline|contents)$/.test(getComputedStyle(el).display)) el = el.parentElement;
    if (el && 'textWrapStyle' in el.style && getComputedStyle(el).textWrapStyle === 'auto') el.style.textWrapStyle = 'balance';
  }
  // A unit logo on the left of the column: shift it left by its own transparent margin, read
  // from its alpha, so the mark lines up with the copy. A file the page cannot read (another
  // origin) stays where it is.
  for (const img of document.querySelectorAll('img.logo[data-ink="start"]')) {
    try {
      await img.decode();
      const w = Math.min(img.naturalWidth, 512);
      if (!w) continue;
      const h = Math.max(1, Math.round((img.naturalHeight * w) / img.naturalWidth));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, w, h);
      const px = g.getImageData(0, 0, w, h).data;
      let left = w;
      for (let y = 0; y < h; y++) for (let x = 0; x < left; x++) if (px[(y * w + x) * 4 + 3] >= 128) { left = x; break; }
      if (left > 0 && left < w) {
        img.style.marginLeft = (-(left / w) * img.getBoundingClientRect().width).toFixed(2) + 'px';
        img.dataset.inset = String(left / w);
      }
    } catch (e) { /* unreadable: leave the logo in place */ }
  }
  // A fit box with no width limit of its own is held to its container, so a headline bound
  // into one run (headline()) that is wider than the column shrinks rather than growing its
  // box past the column (in a centred column it would run off both sides of the page).
  for (const el of document.querySelectorAll('[data-fit]')) {
    if (getComputedStyle(el).maxWidth === 'none') el.style.maxWidth = '100%';
  }
  // The studio editor's size steps (body data-nudge-size, path to -1 or 1): a fit box that
  // holds a nudged path starts one step smaller or larger, then fits as any other.
  const nudgeSize = JSON.parse(document.body.dataset.nudgeSize || '{}');
  for (const el of document.querySelectorAll('[data-fit]')) {
    const max = Number(el.dataset.fit);
    let size = parseFloat(getComputedStyle(el).fontSize);
    const floor = el.dataset.fitFloor ? Number(el.dataset.fitFloor) : size * 0.5;
    const paths = [el.dataset.edit, ...[...el.querySelectorAll('[data-edit]')].map((x) => x.dataset.edit)];
    const step = nudgeSize[paths.find((p) => p && nudgeSize[p])];
    if (step) {
      size = Math.round(size * (1 + 0.1 * step));
      el.style.fontSize = size + 'px';
    }
    while ((el.scrollHeight > max || el.scrollWidth > el.clientWidth + 1) && size > floor) {
      size -= 2;
      el.style.fontSize = size + 'px';
    }
  }
  // A wrapping row of pills is shrunk to its widest line, so a centred group keeps one left
  // edge for every row.
  for (const el of document.querySelectorAll('[data-wrap-tight]')) {
    const kids = [...el.children];
    if (!kids.length) continue;
    const left = Math.min(...kids.map((k) => k.getBoundingClientRect().left));
    const right = Math.max(...kids.map((k) => k.getBoundingClientRect().right));
    el.style.width = Math.ceil(right - left + 1) + 'px';
  }
  const main = document.querySelector('${root}');
  const fixed = (el) => getComputedStyle(el).position === 'absolute'
    || /\\b(top|wall-area|navy-band|partners|strip|thanks-head)\\b/.test(el.className);
  const blocks = [...main.children].filter((el) => !fixed(el));
  if (blocks.length) {
    const limit = () => {
      const band = main.querySelector(':scope > .partners, :scope > .strip');
      return (band ? band.getBoundingClientRect().top : main.clientHeight) - ${safeBottom};
    };
    const contentBottom = (el) => (parseFloat(getComputedStyle(el).flexGrow) > 0 && el.children.length
      ? Math.max(...[...el.children].map((c) => c.getBoundingClientRect().bottom))
      : el.getBoundingClientRect().bottom);
    const bottom = () => Math.max(...blocks.map(contentBottom));
    // A piece may mark lines it can do without (data-cut, the lowest number first): while the
    // copy still reaches into the bottom safe area they are left out, one at a time, before any
    // zoom, so a card cuts a line rather than shrink its type. What was cut is recorded on the
    // body (data-cut: each line's data-cut-field, the brief fields it shows), so the studio can
    // say what the card left out.
    const cuts = [...main.querySelectorAll('[data-cut]')].sort((a, b) => Number(a.dataset.cut) - Number(b.dataset.cut));
    const cut = [];
    while (cuts.length && bottom() > limit()) {
      const el = cuts.shift();
      cut.push(el.dataset.cutField || el.className.split(' ')[0]);
      el.remove();
    }
    if (cut.length) document.body.dataset.cut = cut.join(' ');
    let z = 1;
    while (bottom() > limit() && z > ${zoomFloor}) {
      z -= 0.03;
      for (const el of blocks) el.style.zoom = z;
    }
    document.body.dataset.zoom = z.toFixed(2);
  }
  } catch (e) {
    document.body.dataset.fitError = String((e && e.message) || e);
  } finally {
    document.body.dataset.ready = '1';
  }
})();
</script>`;

/**
 * @param {{brief: object, treatment?: string, size?: string, profile: object|string, assets?: Assets, base?: string}} input
 *   treatment defaults to brief.treatment, then the profile's default; size to brief.size,
 *   then the piece's first size (registry.js). base is the URL prefix of the engine files
 *   (fonts, identifiers), default '/'.
 * @returns {{html: string, width: number, height: number, ground: 'light'|'dark', warnings: string[], check: {safeBottom?: number, safeEdge?: number}}}
 *   warnings: what is worth a look but does not block (a logo under the print minimum);
 *   check: the options to hand inspectPage for this piece (registry.js), empty for its defaults
 */
export function buildPiece({ brief, treatment, size, profile: p, assets = {}, base = '/' }) {
  const profile = resolveProfile(p);
  const piece = brief.piece ?? 'flyer';
  const byTemplate = BUILDERS[piece];
  if (!byTemplate) throw new Error(`no builder for ${piece} pieces yet`);
  const spec = pieceSpec(piece);
  const list = treatmentsFor({ ...brief, piece }, profile);
  const id = treatment ?? brief.treatment ?? list[0].id;
  const meta = list.find((t) => t.id === id);
  if (!meta) throw new Error(`treatment "${id}" is not one of ${list.map((t) => t.id).join(', ')} for ${profile.id} ${piece} ${brief.template}`);
  const sizeId = size ?? brief.size ?? sizeIds(piece)[0];
  const { width, height } = pieceSize(piece, sizeId);
  const font = profile.fonts.allowed.includes(brief.font) ? brief.font : profile.fonts.heading;
  const root = base.endsWith('/') ? base : `${base}/`;

  const warnings = [];
  const ctx = { brief, treatment: meta.id, size: sizeId, width, height, profile, assets, base: root, ground: meta.ground, medium: spec.medium, warnings };
  // A concept treatment (meta.concept) is drawn by its concept module through the concept
  // runtime, with the variation variantFor picks; every other treatment by its template's builder.
  const concept = meta.concept ? conceptForTreatment(meta.id) : null;
  if (meta.concept && !concept?.templates.includes(brief.template)) throw new Error(`no concept draws ${profile.id} ${piece} ${brief.template} ${meta.id}`);
  const build = concept
    ? (c) => buildConcept({ ...c, variant: variantFor(brief, meta) }, concept)
    : byTemplate[brief.template]?.builders[profile.id]?.[meta.id];
  if (!build) throw new Error(`no builder for ${profile.id} ${piece} ${brief.template} ${meta.id}`);
  const body = build(ctx);

  // The studio editor's nudges, only what the piece declares and the brand allows.
  const allowed = nudgeSpec(piece);
  const sizeSteps = Object.fromEntries(Object.entries(brief.nudges?.size ?? {}).filter(([p, v]) => allowed.size.includes(p) && (v === 1 || v === -1)));
  const accent = allowed.accent && brief.nudges?.accent ? accentChoices(profile, meta.ground, meta.id).find((a) => a.id === brief.nudges.accent && !a.default) : null;

  const profileCss = profile.id === 'ieee-master'
    ? applyMasterPaletteCss(STYLES[piece][profile.id], brief.palette)
    : STYLES[piece][profile.id];
  // A concept's base and its own CSS follow the profile's, for a concept treatment only.
  const conceptCss = concept ? `\n${applyMasterPaletteCss(conceptStyles(concept), brief.palette)}` : '';

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>${esc(`${piece} ${brief.template} ${meta.id}`)}</title>
<style>
${fontsCss(`${root}engine/fonts/`, [...profile.fonts.allowed, ...FALLBACK_FONTS])}
:root { --w: ${width}px; --h: ${height}px; --font: ${fontStack(font)};${profile.id === 'ieee-master' ? ` ${themeCssVars(brief.palette)}` : ''}${accent ? ` --accent-ink: ${accent.color};` : ''} }
${STYLES[piece].shared}
${profileCss}${conceptCss}
</style></head>
<body data-ready="0" class="t-${esc(brief.template)} v-${esc(meta.id)} s-${sizeId} f-${esc(font)}${concept ? ` c-${esc(concept.id)}` : ''}"${Object.keys(sizeSteps).length ? ` data-nudge-size="${esc(JSON.stringify(sizeSteps))}"` : ''}>
${body}
${fitScript(spec.fit)}
</body></html>`;
  return { html, width, height, ground: meta.ground, warnings, check: { ...spec.check } };
}

/**
 * Every treatment of the brief's template, default first, with whether it can be used now.
 * Master pieces need the unit's logo (download stays blocked without one) and a logo for the
 * treatment's ground; the Section has every variation in its pack. Date-led treatments need
 * a date with a day and a month (a date-led concept, one day, not a range); photo-led ones (the slide cover's speaker) need the photo,
 * and one led by one speaker is not offered for a slide that names two. A concept treatment
 * draws no speaker lineup, so it is not offered for a brief that has one (it still builds,
 * without the speakers), and is offered once its needs (a cut-out, photos, a quote) are met.
 * @param {object} brief
 * @param {object|string} profile
 * @param {LogoFile[]} [logoFiles]
 * @param {{photo?: object, background?: object}} [assets] the images in hand (buildPiece's assets);
 *   only whether there is an image is read: `photo` for the other templates, and for an event
 *   flyer `background` (the concept `needsPhoto`)
 * @returns {{id: string, note: string, ok: boolean, reason?: string}[]}
 */
export function availableTreatments(brief, profile, logoFiles = [], assets = {}) {
  const prof = resolveProfile(profile);
  const files = Array.isArray(logoFiles) ? logoFiles : [];
  return treatmentsFor({ ...brief, piece: brief.piece ?? 'flyer' }, prof).map((t) => {
    const base = { id: t.id, note: t.note };
    if (!prof.identifiers.length) {
      if (!files.length) return { ...base, ok: false, reason: 'add your unit logo to download' };
      const a = treatmentAvailable(t, files);
      if (!a.ok) return { ...base, ok: false, reason: a.reason };
    }
    if (t.needsDate && !parseDate(brief.date)) {
      return { ...base, ok: false, reason: 'this one needs a date with a day and a month, such as 13 March' };
    }
    // A date-led concept draws one day large; a range ("13-14 March") has no one day to draw.
    if (t.needsDate && t.concept && !conceptDate(brief.date).day) {
      return { ...base, ok: false, reason: 'This look is led by one day. For an event over more than one day, pick another look.' };
    }
    if (t.concept && Array.isArray(brief.speakers) && brief.speakers.length) {
      return { ...base, ok: false, reason: 'this one does not show a speaker lineup; remove the speakers or pick a classic treatment' };
    }
    if (t.oneSpeaker && Array.isArray(brief.speakers) && brief.speakers.length > 1) {
      return { ...base, ok: false, reason: 'this one is led by one speaker and their photo; the slide names two, so use another treatment' };
    }
    // An event flyer's photo is its background image (runtime.js conceptCopy); elsewhere the
    // photo is the person's.
    const event = (brief.piece ?? 'flyer') === 'flyer' && (brief.template ?? 'event') === 'event';
    if (t.needsPhoto && event && !assets?.background) {
      return { ...base, ok: false, reason: 'this one needs the event\'s photo; add it as the background image under Your images' };
    }
    if (t.needsPhoto && !event && !assets?.photo) {
      // An award flyer's photo is the recipient's; elsewhere it is the speaker's.
      const who = (brief.template ?? 'event') === 'award' ? 'recipient' : 'speaker';
      return { ...base, ok: false, reason: `this one needs the ${who}'s photo; add it under Your images` };
    }
    if (t.needsCutout && assets?.photo?.cutout !== true) {
      return { ...base, ok: false, reason: 'this one needs a cut-out photo (a transparent background); add one under Your images' };
    }
    if (t.needsPhotos && (Array.isArray(assets?.photos) ? assets.photos.length : 0) < t.needsPhotos) {
      return { ...base, ok: false, reason: `this one needs at least ${t.needsPhotos} photos` };
    }
    if (t.needsQuote && !String(brief.quote ?? '').trim()) {
      return { ...base, ok: false, reason: 'this one needs a short quote from the speaker' };
    }
    return { ...base, ok: true };
  });
}
