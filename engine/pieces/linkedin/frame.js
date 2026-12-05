// What every LinkedIn card shares: the logo slot for each profile, the partner card and the
// small blocks of copy the templates set the same way. The card is 1200 x 627 CSS px, read in
// a feed about 550 px wide, inside a 60 px safe area on every side (registry.js check). The
// drawing parts themselves (escaping, headlines, fit boxes, the logo slot, the partner band)
// are the flyer's, from engine/pieces/flyer/parts.js.

import { esc, editAttr, titleAccent, icon, logo, partnerCard as fittedPartnerCard, detailRows, rowsHtml } from '../flyer/parts.js';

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
 * opens after the label. Rows 68 and 60 px high (76 in a column), half as tall again as before
 * the review, as high as the fullest card still fits, so a partner's own wordmark reads larger
 * when a feed shows the card at 46 per cent.
 */
const ROW = {
  wide: { width: 620, height: 68, labelled: 68, gap: 36 },
  narrow: { width: 300, height: 60, labelled: 60, gap: 28 },
  // Under the title in a column beside a card: as wide as the column holds, the label above.
  column: { width: 460, height: 76, labelled: 76, gap: 36 },
};

/**
 * The partners, only when supplied: the flyer's white band, set as a small white card at the
 * foot of the copy, inside the safe area, its label beside the logos (parts.js partnerCard).
 * @param {object} ctx
 * @param {{box: {width: number, height: number}}} lg the logo slot
 * @param {'wide'|'narrow'|'column'} [row]
 */
export const partnerCard = (ctx, lg, row = 'wide') => fittedPartnerCard(ctx, lg.box, ROW[row]);

/**
 * The small tracked label over a title, when the brief has one. A card too full for its copy
 * leaves it out (data-cut, the page script in index.js) rather than shrink its type: `cut` is
 * its turn, after the lines marked 1.
 */
export const kicker = (brief, cut = 2) => (brief.kicker ? `<div class="kicker" data-cut="${cut}" data-cut-field="kicker"${editAttr('kicker')}>${esc(brief.kicker)}</div>` : '');

/** The title, the accent (a year) running on after its last word, so it never sits alone. */
export const titleHtml = (brief) => titleAccent(brief.title, brief.accent);

/**
 * A web address that may break only before a slash: each part is an unbreakable inline block,
 * so a narrow card never splits "workshop-2027" at its hyphen. (Inline blocks, not <wbr>: the
 * PNG export's DOM clone lost the <wbr> break and ran the address out of its card.)
 */
const linkText = (link) => String(link).split(/(?=[/])/).map((part) => `<span class="seg">${esc(part)}</span>`).join('');

/** The call to action and the link, when there are any. */
export function actions(brief, arrow = false) {
  const cta = brief.cta ? `<div class="cta"${editAttr('cta')}>${esc(brief.cta)}${arrow ? icon('arrow') : ''}</div>` : '';
  // Beside a call to action the link is the first line a full card leaves out (data-cut): the
  // post that carries the card carries the link too.
  const link = brief.link ? `<div class="link"${cta ? ' data-cut="1" data-cut-field="link"' : ''}>${icon('link')}<span>${linkText(brief.link)}</span></div>` : '';
  return cta || link ? `<div class="acts">${cta}${link}</div>` : '';
}

/** Date, time and venue rows (the flyer's); the date left out when it is drawn on its own. */
export const details = (brief, { date = true } = {}) => rowsHtml(detailRows(date ? brief : { ...brief, date: undefined }));
