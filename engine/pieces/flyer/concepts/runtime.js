// The concept runtime: turns the engine's build context into the context a flyer concept
// renders from, and wraps a concept's markup and CSS for buildPiece. Plain ES module, no Node
// or DOM APIs.
//
// A concept module (engine/pieces/flyer/concepts/<id>.js) exports `concept`:
//   {
//     id, name,          // the concept id (the treatment id) and its title
//     idea,              // the concept's idea in one line, for the comp sheet; each treatment
//                        // row's own note (profiles/ieee-master/treatments.js, its idea too)
//                        // says what that template's render does
//     templates,         // the flyer templates it draws: some of event, person, award, recap
//     grounds,           // ['dark'], ['light'] or ['dark', 'light']
//     needs,             // by template, the TreatmentMeta needs its row carries, such as
//                        // { person: { needsCutout: true } }; {} when it needs nothing more
//     variants,          // how many variations (at least 2)
//     css,               // its own styles, written after BASE_CSS and the profile's CSS
//     render(cctx),      // the flyer's inner HTML (what goes inside <main>); cctx below
//   }
// The treatment id is the concept id; a concept on both grounds takes two ids, <id>-dark and
// <id>-light, and its render reads cctx.ground.
//
// What a concept draws through the engine, never on its own:
// - the unit logo: cctx.logo(...).html inside <header class="top">, a direct child of <main>;
// - the partner band: cctx.partners(logo.box), a direct child of <main>, drawn last;
// - a data-edit tag (cctx.edit(path)) on every element that shows a brief field;
// - a fit box (cctx.fit) round the title and any copy that can run long;
// - decoration (SVG scenes, glows, rings) inside an element with the class `deco`, so the
//   logo clear space check and the page checks read it as art, not copy.
// Copy blocks are in the flow of <main> (not absolutely placed), so the page script can zoom
// them down together when long copy reaches the bottom safe area, and inspectPage measures them.

import { resolveMasterAccent } from '../../../profiles/ieee-master/accents.js';
import { logo, partnerBand, editAttr, fit, headline, PARTNER_BAND } from '../../../parts.js';

/**
 * The base every concept builds on, written once before the concept's own CSS (concept
 * treatments only, so the classic treatments' documents are unchanged). It undoes the master
 * flyer's left-aligned column for the concept's centred one: a 72 px side margin, a 56 px
 * bottom safe area, the ground colours, the logo header at the top centre (`.top.start` for
 * top left), and the concept type scale (.label, .hero, .lead, .body). The master's own .lead,
 * .body, .top and .kicker rules are reset here, as they would otherwise leak in. Colours come
 * from the theme's --t-* custom properties, which buildPiece writes on :root. The type classes
 * keep one weight (one class): they follow the profile's CSS, so they win over the
 * master's own .lead and .body by order, and a concept's own rules, which follow them, win in
 * turn.
 */
export const BASE_CSS = `.flyer.concept { --mx: 72px; --safe-b: 56px; --fs-hero: 132px; --fs-title: 96px; --fs-head: 64px; --fs-lead: 34px; --fs-body: 28px; --fs-small: 22px; --fs-label: 19px; --track-label: .26em; padding: 0 var(--mx) var(--safe-b); align-items: center; text-align: center; font-kerning: normal; }
.flyer.concept.g-dark { background: var(--t-deep); color: #FFFFFF; }
.flyer.concept.g-light { background: #FFFFFF; color: var(--t-deep); }
.flyer.concept svg { display: block; }
.flyer.concept > .deco { left: 0; top: 0; }
.flyer.concept > .top { flex: none; display: flex; justify-content: center; width: 100%; padding: 72px 0 0; }
.flyer.concept > .top.start { justify-content: flex-start; }
.label { font-size: var(--fs-label); font-weight: 700; letter-spacing: var(--track-label); padding-left: var(--track-label); text-transform: uppercase; line-height: 1.3; }
.hero { font-size: var(--fs-hero); font-weight: 800; letter-spacing: -.035em; line-height: .96; }
.lead { font-size: var(--fs-lead); font-weight: 400; letter-spacing: normal; text-transform: none; line-height: 1.35; }
.body { font-size: var(--fs-body); font-weight: 400; letter-spacing: normal; text-transform: none; line-height: 1.4; }`;

/** A concept's full CSS: the base, then its own. */
export const conceptStyles = (concept) => `${BASE_CSS}\n${concept.css.trim()}`;

/** An image from `assets` as a concept reads it: the file and its size, crop and cut-out facts. */
function image(a) {
  if (!a?.src) return undefined;
  const out = { src: a.src, width: a.width, height: a.height };
  if (a.cutout !== undefined) out.cutout = a.cutout;
  if (a.focal) out.focal = a.focal;
  return out;
}

/** The brief's text fields each template's concepts read, by the comp copy's names. */
const TEXT = {
  event: ['kicker', 'title', 'accent', 'description', 'highlights', 'date', 'time', 'venue', 'cta', 'link'],
  person: ['kicker', 'name', 'role', 'affiliation', 'topic', 'topicLabel', 'eventTitle', 'date', 'time', 'venue', 'year', 'quote'],
  award: ['kicker', 'title', 'lead', 'awards', 'awardingBody', 'year', 'citation'],
  recap: ['title', 'headline', 'thanks', 'eventTitle', 'date'],
};
/** The images each template's concepts read, by copy name, from which `assets` slot. */
const IMAGES = {
  event: { qr: 'qr', photo: 'background' },
  person: { photo: 'photo' },
  award: { photo: 'photo' },
  recap: { photos: 'photos' },
};

/**
 * The brief as the copy a concept reads: the shape of comps/flyer-concepts/copy.json, so a
 * concept's render reads the same names. A field the brief leaves out (or sets to an
 * empty string or list) is absent, never an empty string, so `if (c.venue)` is the whole test.
 * Text is as written (the concept escapes it); images come from `assets` only, never from a
 * path in the brief, as `{src, width, height, cutout?, focal?}`.
 *
 * | template | copy field     | from                                                        |
 * |----------|----------------|-------------------------------------------------------------|
 * | all      | unit, web      | brief.unit, brief.web, when present                         |
 * | event    | kicker, title, accent, description, highlights, date, time, venue, cta, link | the brief fields of the same names |
 * | event    | qr             | assets.qr                                                   |
 * | event    | photo          | assets.background: the event's own picture (an event brief has no `photo`; its `background` image is the photo a photo-led concept such as Photo cover draws, without its pre-baked tones) |
 * | person   | kicker, name, role, affiliation, topic, topicLabel, eventTitle, date, time, venue, year, quote | the brief fields of the same names (quote is the top-level brief.quote) |
 * | person   | photo          | assets.photo, with cutout (true for a transparent background) and focal |
 * | award    | kicker, title, lead, awards, awardingBody, year, citation | the brief fields of the same names; awards is the list of {award, recipient} as written |
 * | award    | photo          | assets.photo (the featured recipient's photo), with cutout and focal |
 * | recap    | title, headline, thanks, eventTitle, date | the brief fields of the same names |
 * | recap    | photos         | assets.photos, in order, each with its focal                |
 *
 * Images are objects, not path strings: a concept reads `.src` of copy.photo, copy.qr and
 * copy.photos[i].
 * @param {object} brief
 * @param {import('../../index.js').Assets} [assets]
 * @returns {object}
 */
export function conceptCopy(brief, assets = {}) {
  const template = brief.template ?? 'event';
  const out = {};
  const keep = (k, v) => {
    if (v === undefined || v === null) return;
    if (typeof v === 'string' && !v.trim()) return;
    if (Array.isArray(v) && !v.length) return;
    out[k] = v;
  };
  for (const k of ['unit', 'web']) keep(k, brief[k]);
  for (const k of TEXT[template] ?? []) keep(k, brief[k]);
  for (const [k, slot] of Object.entries(IMAGES[template] ?? {})) {
    keep(k, Array.isArray(assets[slot]) ? assets[slot].map(image).filter(Boolean) : image(assets[slot]));
  }
  return out;
}

/**
 * The context a concept renders from, built from buildPiece's context (which carries
 * `variant` for a concept treatment, from engine/variant.js variantFor).
 * @param {object} ctx buildPiece's build context
 * @returns {{
 *   template: string, copy: object, theme: object, variant: number, ground: 'dark'|'light',
 *   width: number, height: number, size: string, band: number,
 *   logo: (opts?: {height?: number, width?: number, cls?: string, align?: 'center'|'start'}) => {html: string, box: {width: number, height: number}, clear: number},
 *   partners: (logoBox: {width: number, height: number}) => string,
 *   edit: (path?: string) => string, fit: Function, headline: (s: string) => string,
 * }}
 *   theme is the palette's MASTER_ACCENTS family (blue when none is set); band is the partner
 *   band's height (PARTNER_BAND) when partners are supplied, else 0, so a layout can make room;
 *   logo is the engine's logo slot for the treatment's ground, sized by height with its width
 *   from the file's aspect (at most `width`, default 400) and its clear space (`clear`, px) in
 *   data-clear; partners is the engine's white partner band ('' with none); edit is editAttr;
 *   fit and headline are the engine's own.
 */
export function conceptCtx(ctx) {
  const { brief, assets = {} } = ctx;
  const partners = Array.isArray(assets.partners) ? assets.partners : [];
  return {
    template: brief.template,
    copy: conceptCopy(brief, assets),
    theme: resolveMasterAccent(brief.palette),
    variant: Number.isInteger(ctx.variant) ? ctx.variant : 0,
    ground: ctx.ground,
    width: ctx.width,
    height: ctx.height,
    size: ctx.size,
    band: partners.length ? PARTNER_BAND : 0,
    logo: ({ height = 72, width = 400, cls = 'logo', align = 'center' } = {}) => logo(ctx, { width, height, cls, align }),
    partners: (logoBox) => partnerBand(ctx, logoBox),
    edit: editAttr,
    fit,
    headline,
  };
}

/**
 * A concept treatment's <main>: the concept's render inside the flyer root, with the concept
 * and ground classes the base and the concept's CSS hang on.
 * @param {object} ctx buildPiece's build context, with `variant`
 * @param {object} concept a concept module's `concept`
 * @returns {string}
 */
export function buildConcept(ctx, concept) {
  const cctx = conceptCtx(ctx);
  return `<main class="flyer concept c-${concept.id} g-${cctx.ground}">
${concept.render(cctx)}
</main>`;
}
