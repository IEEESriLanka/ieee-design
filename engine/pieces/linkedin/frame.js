// What every LinkedIn card shares: the logo slot for each profile, the partner card and the
// small blocks of copy the templates set the same way. The card is 1200 x 627 CSS px, read in
// a feed about 550 px wide, inside a 60 px safe area on every side (registry.js check). The
// drawing parts themselves (escaping, headlines, fit boxes, the logo slot, the partner band)
// are the flyer's, from engine/pieces/flyer/parts.js.

import { esc, headline, icon, logo, partnerBand, detailRows, rowsHtml } from '../flyer/parts.js';
import { fitPartners } from '../../slots.js';

/**
 * The Section identifier, horizontal, 340 px wide (51 px high, its clear space 51 px), so its
 * "Sri Lanka Section" words still read when a feed shows the card about 550 px wide (the
 * lock-up is then 156 px wide). Well above the 100 px screen minimum.
 */
export const sectionLogo = (ctx) => logo(ctx, { width: 340 });

/** The unit's logo slot, to match: at most 340 by 64 px, aspect kept (clear space half its height). */
export const masterLogo = (ctx) => logo(ctx, { width: 340, height: 64 });

/**
 * The partner row on a card: at most 620 px under a full-width layout, 300 px beside a photo,
 * then cut to the width its logos take at their common size, so the card hugs them and no gap
 * opens after the label.
 */
const ROW = {
  wide: { width: 620, height: 44, labelled: 44, gap: 32 },
  narrow: { width: 300, height: 40, labelled: 40, gap: 24 },
};

/**
 * The partners, only when supplied: the flyer's white band, set as a small white card at the
 * foot of the copy, inside the safe area, its label beside the logos. It sits inside a wrapper
 * (.partner-card, the name inspectPage reports it by), so the page script and inspectPage measure the card's bottom against the safe area like any
 * other block (a bare .partners band would be a full-bleed footer to them).
 * @param {object} ctx
 * @param {{box: {width: number, height: number}}} lg the logo slot
 * @param {'wide'|'narrow'} [row]
 */
export function partnerCard(ctx, lg, row = 'wide') {
  const r = ROW[row];
  const partners = Array.isArray(ctx.assets.partners) ? ctx.assets.partners : [];
  if (!partners.length) return '';
  // The logos' size does not change when the row is cut to their own width (fitPartners takes
  // the smallest of the width, height and identifier limits, and the width one then equals it).
  const boxes = fitPartners(partners, r, lg.box);
  const used = boxes.reduce((sum, b) => sum + b.width, 0) + r.gap * (boxes.length - 1);
  return `<div class="partner-card">${partnerBand(ctx, lg.box, { ...r, width: Math.min(r.width, Math.ceil(used)) })}</div>`;
}

/** The small tracked label over a title, when the brief has one. */
export const kicker = (brief) => (brief.kicker ? `<div class="kicker">${esc(brief.kicker)}</div>` : '');

/** The title, with the accent as its own balanced line when given. */
export const titleHtml = (brief) => `<span class="tl">${headline(brief.title)}</span>${brief.accent ? `<span class="accent">${headline(brief.accent)}</span>` : ''}`;

/**
 * A web address that may break only before a slash: each part is an unbreakable inline block,
 * so a narrow card never splits "workshop-2027" at its hyphen. (Inline blocks, not <wbr>: the
 * PNG export's DOM clone lost the <wbr> break and ran the address out of its card.)
 */
const linkText = (link) => String(link).split(/(?=[/])/).map((part) => `<span class="seg">${esc(part)}</span>`).join('');

/** The call to action and the link, when there are any. */
export function actions(brief, arrow = false) {
  const cta = brief.cta ? `<div class="cta">${esc(brief.cta)}${arrow ? icon('arrow') : ''}</div>` : '';
  const link = brief.link ? `<div class="link">${icon('link')}<span>${linkText(brief.link)}</span></div>` : '';
  return cta || link ? `<div class="acts">${cta}${link}</div>` : '';
}

/** Date, time and venue rows (the flyer's); the date left out when it is drawn on its own. */
export const details = (brief, { date = true } = {}) => rowsHtml(detailRows(date ? brief : { ...brief, date: undefined }));
