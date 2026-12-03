// What every LinkedIn card shares: the logo slot for each profile, the partner card and the
// small blocks of copy the templates set the same way. The card is 1200 x 627 CSS px, read in
// a feed about 550 px wide, inside a 60 px safe area on every side (registry.js check). The
// drawing parts themselves (escaping, headlines, fit boxes, the logo slot, the partner band)
// are the flyer's, from engine/pieces/flyer/parts.js.

import { esc, headline, icon, logo, partnerBand, detailRows, rowsHtml } from '../flyer/parts.js';

/**
 * The Section identifier, horizontal, 280 px wide (42 px high, its clear space 42 px). Wide
 * enough to read at half size in a feed (130 px), well above the 100 px screen minimum.
 */
export const sectionLogo = (ctx) => logo(ctx, { width: 280 });

/** The unit's logo slot: at most 300 by 56 px, aspect kept (clear space half its height). */
export const masterLogo = (ctx) => logo(ctx, { width: 300, height: 56 });

/**
 * The partner row on a card: at most 620 px under a full-width layout, 300 px beside a photo,
 * and no wider than its logos need (about 150 px each), so the card hugs them.
 */
const ROW = {
  wide: { width: 620, height: 44, labelled: 44, gap: 36, slot: 150 },
  narrow: { width: 300, height: 40, labelled: 40, gap: 24, slot: 120 },
};

/**
 * The partners, only when supplied: the flyer's white band, set as a small white card at the
 * foot of the copy, inside the safe area, its label beside the logos. It sits inside a wrapper,
 * so the page script and inspectPage measure the card's bottom against the safe area like any
 * other block (a bare .partners band would be a full-bleed footer to them).
 * @param {object} ctx
 * @param {{box: {width: number, height: number}}} lg the logo slot
 * @param {'wide'|'narrow'} [row]
 */
export function partnerCard(ctx, lg, row = 'wide') {
  const r = ROW[row];
  const n = Array.isArray(ctx.assets.partners) ? ctx.assets.partners.length : 0;
  const band = partnerBand(ctx, lg.box, { ...r, width: Math.min(r.width, n * r.slot + (n - 1) * r.gap) });
  return band ? `<div class="co">${band}</div>` : '';
}

/** The small tracked label over a title, when the brief has one. */
export const kicker = (brief) => (brief.kicker ? `<div class="kicker">${esc(brief.kicker)}</div>` : '');

/** The title, with the accent as its own balanced line when given. */
export const titleHtml = (brief) => `<span class="tl">${headline(brief.title)}</span>${brief.accent ? `<span class="accent">${headline(brief.accent)}</span>` : ''}`;

/** The call to action and the link, when there are any. */
export function actions(brief, arrow = false) {
  const cta = brief.cta ? `<div class="cta">${esc(brief.cta)}${arrow ? icon('arrow') : ''}</div>` : '';
  const link = brief.link ? `<div class="link">${icon('link')}<span>${esc(brief.link)}</span></div>` : '';
  return cta || link ? `<div class="acts">${cta}${link}</div>` : '';
}

/** Date, time and venue rows (the flyer's); the date left out when it is drawn on its own. */
export const details = (brief, { date = true } = {}) => rowsHtml(detailRows(date ? brief : { ...brief, date: undefined }));
