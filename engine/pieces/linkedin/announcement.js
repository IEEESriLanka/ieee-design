// The announcement card, new for the LinkedIn card: news such as "Nominations are open" or "A
// new chapter is formed". A short headline, one line of body and an optional call to action,
// nothing else, so it reads at half size in a feed. Each builder takes the build context from
// index.js and returns the <main> markup.

import { esc, editAttr, fit, headline, backgroundBackdrop, backgroundMode } from '../flyer/parts.js';
import { sectionLogo, masterLogo, partnerCard, kicker, actions } from './frame.js';

/** The headline, in a fit box two lines high at its resting size. */
const head = (brief, max = 170) => fit(max, 'title', headline(brief.title), 'h1', 48, 'title');
/**
 * The call to action and link, with the partner card beside them when there are partners (it
 * wraps under them if the row is too narrow), so the partners take no line of their own.
 */
const foot = (ctx, lg, arrow = false) => {
  const card = partnerCard(ctx, lg, 'narrow');
  return card ? `<div class="foot-row">${actions(ctx.brief, arrow)}${card}</div>` : actions(ctx.brief, arrow);
};

/** The one line of body: up to two lines across the card, three in the narrower feature card. */
const sub = (brief, max = 80) => (brief.description ? fit(max, 'sub', esc(brief.description), 'p', 22, 'description') : '');

// ------------------------------------------------------------------ Section

function navy(ctx) {
  const { brief } = ctx;
  const lg = sectionLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode !== 'none' ? backgroundBackdrop(ctx, 'sectionNavy', { autoMode: 'atmosphere' }) : '<div class="bloom b1"></div><div class="bloom b2"></div>';
  return `<main class="piece linkedin sl-navy sl-news${mode !== 'none' ? ' has-bg' : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="body">${kicker(brief)}${head(brief)}${sub(brief)}${foot(ctx, lg)}</section>
</main>`;
}

function light(ctx) {
  const { brief } = ctx;
  const lg = sectionLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode !== 'none' ? backgroundBackdrop(ctx, 'sectionLight', { autoMode: 'atmosphere' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  return `<main class="piece linkedin sl-light sl-news${mode !== 'none' ? ' has-bg' : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="body">${kicker(brief)}${head(brief)}${sub(brief)}${foot(ctx, lg)}</section>
  <div class="strip"></div>
</main>`;
}

// ------------------------------------------------------------------ master

function feature(ctx) {
  const { brief } = ctx;
  const lg = masterLogo(ctx);
  const side = sub(brief, 112) + actions(brief, true);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode !== 'none' ? backgroundBackdrop(ctx, 'masterLight', { autoMode: 'atmosphere' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  return `<main class="piece linkedin m-light m-news${mode !== 'none' ? ' has-bg' : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="body"><div class="cols">
    <div class="col-main">${kicker(brief)}${head(brief)}</div>
    ${side ? `<aside class="feature-card">${side}</aside>` : ''}
  </div></section>
  ${partnerCard(ctx, lg)}
</main>`;
}

function block(ctx) {
  const { brief } = ctx;
  const lg = masterLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode !== 'none' ? backgroundBackdrop(ctx, 'masterBlue', { autoMode: 'atmosphere' }) : '<div class="deco ring r1"></div><div class="deco ring r2"></div>';
  return `<main class="piece linkedin m-block m-news${mode !== 'none' ? ' has-bg' : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="body">${kicker(brief)}${head(brief)}${sub(brief)}${foot(ctx, lg, true)}</section>
</main>`;
}

/** Builders by profile id, then treatment id. */
export const builders = {
  'ieee-sri-lanka-section': { navy, light },
  'ieee-master': { feature, block },
};
