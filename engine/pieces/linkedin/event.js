// The event card: a title, the date and venue, and a line to register. Wide and short, so the
// title leads on the left and the details sit beside it or under it; no QR code (a card in a
// feed is tapped, not scanned). Each builder takes the build context from index.js and
// returns the <main> markup.

import { esc, editAttr, fit, parseDate, backgroundBackdrop, backgroundMode } from '../flyer/parts.js';
import { sectionLogo, masterLogo, partnerCard, kicker, titleHtml, actions, details } from './frame.js';

/**
 * The title in a fit box: four lines at the 48 px floor beside a panel, three across the card;
 * two (140 px) beside a date tile, where the details follow it in the same column.
 */
const title = (brief, max = 210) => fit(max, 'title', titleHtml(brief), 'h1', 48);

/** The date as day, month and weekday when it reads as one, else as written. */
function dateTile(brief, cls) {
  const d = parseDate(brief.date);
  if (!d) return `<div class="${cls} text"${editAttr('date')}>${esc(brief.date)}</div>`;
  return `<div class="${cls}"><span class="month">${esc(d.month)}</span><span class="day">${esc(d.day)}</span>${d.weekday ? `<span class="weekday">${esc(d.weekday)}</span>` : ''}</div>`;
}

// ------------------------------------------------------------------ Section

function navy(ctx) {
  const { brief } = ctx;
  const lg = sectionLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode !== 'none' ? backgroundBackdrop(ctx, 'sectionNavy', { autoMode: 'atmosphere' }) : '<div class="bloom b1"></div><div class="bloom b2"></div>';
  return `<main class="piece linkedin sl-navy${mode !== 'none' ? ' has-bg' : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="body"><div class="cols">
    <div class="col-main">${kicker(brief)}${title(brief)}</div>
    <aside class="panel">${details(brief)}${actions(brief)}</aside>
  </div></section>
  ${partnerCard(ctx, lg)}
</main>`;
}

function light(ctx) {
  const { brief } = ctx;
  const lg = sectionLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode !== 'none' ? backgroundBackdrop(ctx, 'sectionLight', { autoMode: 'atmosphere' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  return `<main class="piece linkedin sl-light${mode !== 'none' ? ' has-bg' : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="body">
    ${kicker(brief)}${title(brief, 170)}
    <div class="card"><div class="rows">${details(brief)}</div>${actions(brief)}</div>
  </section>
  ${partnerCard(ctx, lg)}
  <div class="strip"></div>
</main>`;
}

function date(ctx) {
  const { brief } = ctx;
  const lg = sectionLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode !== 'none' ? backgroundBackdrop(ctx, 'sectionNavy', { autoMode: 'atmosphere' }) : '<div class="bloom b3"></div>';
  return `<main class="piece linkedin sl-navy sl-date${mode !== 'none' ? ' has-bg' : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="body"><div class="cols">
    ${dateTile(brief, 'when')}
    <div class="col-main">${kicker(brief)}${title(brief, 140)}<div class="rows">${details(brief, { date: false })}</div>${actions(brief)}</div>
  </div></section>
  ${partnerCard(ctx, lg)}
</main>`;
}

// ------------------------------------------------------------------ master

/** The partners sit under the title, beside the feature card, so the card's height is the copy's. */
function feature(ctx) {
  const { brief } = ctx;
  const lg = masterLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode !== 'none' ? backgroundBackdrop(ctx, 'masterLight', { autoMode: 'atmosphere' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  return `<main class="piece linkedin m-light m-feature${mode !== 'none' ? ' has-bg' : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="body"><div class="cols">
    <div class="col-main">${kicker(brief)}${title(brief)}${partnerCard(ctx, lg, 'column')}</div>
    <aside class="feature-card">${details(brief)}${actions(brief, true)}</aside>
  </div></section>
</main>`;
}

function block(ctx) {
  const { brief } = ctx;
  const lg = masterLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode !== 'none' ? backgroundBackdrop(ctx, 'masterBlue', { autoMode: 'atmosphere', cls: 'bg-backdrop bg-top-half' }) : '<div class="deco ring r1"></div><div class="deco ring r2"></div>';
  return `<main class="piece linkedin m-block${mode !== 'none' ? ' has-bg' : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="body">${kicker(brief)}${title(brief, 190)}</section>
  <section class="sheet"><div class="rows">${details(brief)}</div>${actions(brief, true)}</section>
  ${partnerCard(ctx, lg)}
</main>`;
}

function calendar(ctx) {
  const { brief } = ctx;
  const lg = masterLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode !== 'none' ? backgroundBackdrop(ctx, 'masterLight', { autoMode: 'atmosphere' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  return `<main class="piece linkedin m-light m-calendar${mode !== 'none' ? ' has-bg' : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="body"><div class="cols">
    ${dateTile(brief, 'cal')}
    <div class="col-main">${kicker(brief)}${title(brief, 140)}<div class="rows">${details(brief, { date: false })}</div>${actions(brief, true)}</div>
  </div></section>
  ${partnerCard(ctx, lg)}
</main>`;
}

/** Builders by profile id, then treatment id. */
export const builders = {
  'ieee-sri-lanka-section': { navy, light, date },
  'ieee-master': { feature, block, calendar },
};
