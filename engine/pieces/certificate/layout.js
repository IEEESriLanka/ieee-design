// The certificate, A4 landscape: built at 1123 x 794 CSS px (A4 at 96 px per inch), printed
// at 300 dpi. Every treatment keeps the classic centred order: the identifier at the top, the
// title, "Presented to", the recipient's name as the hero, the reason line, the event, its
// date and venue, then up to three signatures on a band at the foot with the issuing unit and
// the certificate id under them. The three templates share these treatments and differ only in
// their title (participation.js, appreciation.js, award.js).
//
// Print rules: nothing set under 14 px, body copy at 17 px and up, a 12 mm safe area for the
// trim, and the signatures always on white, so a scanned signature (placed as it is, never
// recoloured) never sits on a coloured ground. The signature band is the page's bottom band
// (class "strip"), so the page script ends the copy fit.safeBottom above it and inspectPage
// checks it there. The parts (escaping, fit boxes, the logo slot) are the flyer's.

import { MAX_SIGNATURES } from '../../rules.js';
import { esc, editAttr, fit, logo } from '../flyer/parts.js';

/** The line above the recipient's name, unless the brief gives its own. */
export const DEFAULT_LEAD = 'Presented to';

/**
 * The most characters of date and venue together that still share one line: at 17 px they
 * fill about 560 px, which fits the narrowest column (the master band's, 680 px).
 */
const WHEN_ONE_LINE = 58;

/**
 * The title of a certificate template.
 * @typedef {(ctx: object) => string} Heading the inner markup of the h1.heading
 */

/** The words every treatment sets, escaped; the title comes from the template. */
function words(ctx, heading) {
  const { brief } = ctx;
  const when = [brief.date, brief.venue].filter(Boolean).map(esc);
  const whenFields = [['date', brief.date], ['venue', brief.venue]].filter(([, v]) => v).map(([k]) => k);
  // Date and venue share a line with a dot between them while they are short enough to stay
  // on one; longer, they take a line each, so a wrap never leaves the dot at a line's end.
  const oneLine = when.join('').length <= WHEN_ONE_LINE;
  return {
    heading: `<h1 class="heading">${heading(ctx)}</h1>`,
    lead: `<p class="lead">${esc(brief.lead || DEFAULT_LEAD)}</p>`,
    // One line at 62 px, or two lines once a long name is down to 42 px; never below 40, so it
    // stays bigger than the award name (38 px), the second hero.
    name: `${fit(96, 'name', esc(brief.recipient), 'div', 40, 'recipient')}<i class="rule"></i>`,
    citation: brief.citation ? fit(86, 'citation', esc(brief.citation), 'div', 17, 'citation') : '',
    event: brief.eventTitle ? `<div class="event"${editAttr('eventTitle')}>${esc(brief.eventTitle)}</div>` : '',
    when: when.length ? `<div class="when${oneLine ? '' : ' stacked'}">${when.map((w, wi) => `<span${editAttr(whenFields[wi])}>${w}</span>`).join(oneLine ? '<i class="sep"></i>' : '')}</div>` : '',
  };
}

const body = (w) => `<section class="body">${w.heading}${w.lead}${w.name}${w.citation}${w.event}${w.when}</section>`;

/**
 * Up to three signatures, evenly spaced: the scanned signature (when the volunteer added one)
 * standing on a signature line, the signer's name and role under it. Without a scan the line
 * is left to sign by hand. Nothing when the brief names no signer.
 */
function signatures(ctx) {
  const list = (Array.isArray(ctx.brief.signatures) ? ctx.brief.signatures : []).slice(0, MAX_SIGNATURES);
  if (!list.length) return '';
  const scans = Array.isArray(ctx.assets.signatures) ? ctx.assets.signatures : [];
  const cells = list.map((s, i) => {
    const scan = scans[i]?.src ? `<img class="sig-img" src="${esc(scans[i].src)}" alt=""${editAttr(`signatures[${i}].image`)}>` : '';
    // A long name or role takes two lines (a name drops to 15 px first); the band grows with it.
    return `<div class="sig"><div class="sig-ink">${scan}</div>${fit(40, 'sig-name', esc(s?.name), 'div', 15, `signatures[${i}].name`)}${fit(40, 'sig-role', esc(s?.role), 'div', 15, `signatures[${i}].role`)}</div>`;
  });
  return `<div class="sig-row n${list.length}">${cells.join('')}</div>`;
}

/** The issuing unit and the certificate id, small, in the foot of the page. */
function foot(ctx) {
  const { brief } = ctx;
  const parts = [];
  if (brief.issuer) parts.push(`<span class="issuer"${editAttr('issuer')}>${esc(brief.issuer)}</span>`);
  if (brief.certificateId) parts.push(`<span class="cert-id"><span class="cert-k">ID</span><span${editAttr('certificateId')}>${esc(brief.certificateId)}</span></span>`);
  return parts.length ? `<div class="foot">${parts.join('')}</div>` : '';
}

/** The band at the foot: the signatures, then the foot line. Always white. */
const strip = (ctx) => `<footer class="strip">${signatures(ctx)}${foot(ctx)}</footer>`;

// ------------------------------------------------------------------ Section

/**
 * The Section identifier top centre. The slot (260 by 56 px) takes the horizontal lock-up at
 * 260 x 39 px, 69 mm wide, well above the 22 mm print minimum; the shared logo slot would
 * fall back to the stacked one only in a slot too small for it. Its print clear space is its
 * own height, kept clear of the frame too.
 */
const sectionLogo = (ctx) => logo(ctx, { width: 260, height: 56, align: 'center' });

// The frame is drawn last, over the white signature band, so its rules run unbroken.

/** White paper inside a fine double rule, soft opaque glows in the top corners. */
const classic = (heading) => (ctx) => `<main class="piece certificate s-classic">
  <div class="field"><div class="glow g1"></div><div class="glow g2"></div></div>
  <header class="top">${sectionLogo(ctx).html}</header>
  ${body(words(ctx, heading))}
  ${strip(ctx)}
  <div class="frame"></div>
</main>`;

/** A navy panel with one blue bloom above the white signature band, edged in gold. */
const navy = (heading) => (ctx) => `<main class="piece certificate s-navy">
  <div class="mast"><div class="bloom b1"></div><div class="bloom b2"></div></div>
  <header class="top">${sectionLogo(ctx).html}</header>
  ${body(words(ctx, heading))}
  ${strip(ctx)}
  <div class="frame"></div>
</main>`;

// ------------------------------------------------------------------ master

/**
 * The unit's logo: at most 280 by 44 px, aspect kept; the print clear space is its height. A
 * horizontal unit logo 44 px high is wider than the 31.75 mm (120 px) print minimum.
 */
const masterLogo = (ctx, opts) => logo(ctx, { width: 280, height: 44, ...opts });

/** Pale grey inside a hairline frame, soft blue glows, the signatures on a white card. */
const sheet = (heading) => (ctx) => `<main class="piece certificate m-sheet">
  <div class="field"><div class="glow g1"></div><div class="glow g2"></div></div>
  <header class="top">${masterLogo(ctx, { align: 'center' }).html}</header>
  ${body(words(ctx, heading))}
  ${strip(ctx)}
</main>`;

/**
 * A deep IEEE Blue band down the left with the reversed logo at its top (top left, as the
 * guides allow), the words centred on white beside it. No words share the band, so the logo is
 * placed by its file's box (not shifted to line its mark up with a column), and its clear
 * space stays inside the frame whatever padding the file has.
 */
const band = (heading) => (ctx) => `<main class="piece certificate m-band">
  <div class="band"><div class="ring r1"></div><div class="ring r2"></div></div>
  <header class="top">${masterLogo(ctx, { width: 200, height: 40, align: 'center' }).html}</header>
  ${body(words(ctx, heading))}
  ${strip(ctx)}
  <div class="frame"></div>
</main>`;

/**
 * Builders by profile id, then treatment id, for a template's title.
 * @param {Heading} heading
 */
export function buildersFor(heading) {
  return {
    'ieee-sri-lanka-section': { classic: classic(heading), navy: navy(heading) },
    'ieee-master': { sheet: sheet(heading), band: band(heading) },
  };
}

/** "Certificate" over "of Participation": the two-part title of a certificate template. */
export const titled = (what) => () => `<span class="h-main">Certificate</span><span class="h-sub">of ${esc(what)}</span>`;
