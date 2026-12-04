// The event flyer: one title, one date line, one venue line, one call to action, and a QR
// code when there is a link. Section treatments are ported from the ieee.lk flyer engine
// (handbook/flyer/templates.mjs, eventFlyer); master treatments are new.
// Each builder takes the build context from index.js and returns the <main> markup.

import { panelEvent } from './panel.js';
import { MAX_HIGHLIGHTS } from '../../rules.js';
import { esc, headline, fit, icon, detailRows, rowsHtml, parseDate, logo, partnerBand } from './parts.js';

/** The copy every event treatment shares, escaped. */
function copy(ctx) {
  const { brief, assets } = ctx;
  return {
    title: headline(brief.title),
    accent: brief.accent ? `<span class="accent">${headline(brief.accent)}</span>` : '',
    // Title and accent as two lines (the treatments whose CSS sets the accent as a block of its
    // own), the accent line marked as set on its own on purpose (inspectPage, data-accent-line).
    // A forced <br> would stop the browser balancing the title.
    accentLine: brief.accent ? `<span class="accent" data-accent-line>${headline(brief.accent)}</span>` : '',
    kicker: brief.kicker ? `<div class="kicker">${esc(brief.kicker)}</div>` : '',
    highlights: (brief.highlights ?? []).slice(0, MAX_HIGHLIGHTS),
    qr: assets.qr ? `<div class="qr"><img src="${esc(assets.qr.src)}" alt=""></div>` : '',
    hasQr: Boolean(assets.qr),
    link: brief.link ? `<div class="link">${icon('link')}<span>${esc(brief.link)}</span></div>` : '',
  };
}

// ------------------------------------------------------------------ Section

function navy(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = logo(ctx, { width: 430 });
  const sub = brief.description ? fit(130, 'sub', esc(brief.description)) : '';
  const cta = brief.cta ? `<div class="cta">${esc(brief.cta)}${c.hasQr ? ' <span class="arrow">&#8594;</span>' : ''}</div>` : '';
  const list = c.highlights.length
    ? `<ul class="list">${c.highlights.map((h) => `<li>${icon('chevron')}<span>${esc(h)}</span></li>`).join('')}</ul>`
    : '';
  return `<main class="flyer navy">
  <div class="bloom b1"></div><div class="bloom b2"></div>
  <header class="top">${lg.html}</header>
  <section class="head">${c.kicker}${fit(330, 'title', `<span class="tl">${c.title}</span>${c.accentLine}`, 'h1')}${sub}</section>
  ${list}
  <section class="panel">
    <div class="panel-text">${rowsHtml(detailRows(brief))}${cta}${c.link}</div>${c.qr}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function light(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = logo(ctx, { width: 430 });
  const sub = brief.description ? fit(130, 'sub', esc(brief.description)) : '';
  const cta = brief.cta ? `<div class="cta">${esc(brief.cta)}${c.hasQr ? ' <span class="arrow">&#8594;</span>' : ''}</div>` : '';
  const list = c.highlights.length ? `<ul class="chips" data-wrap-tight>${c.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : '';
  return `<main class="flyer light">
  <div class="glow g1"></div><div class="glow g2"></div>
  <header class="top">${lg.html}</header>
  <section class="head">${c.kicker}${fit(320, 'title', `<span class="tl">${c.title}</span>${c.accentLine}`, 'h1')}${sub}</section>
  ${list}
  <section class="card">
    <div class="card-text">${rowsHtml(detailRows(brief))}</div>${c.qr}
  </section>
  <section class="actions">${cta}${c.link}</section>
  ${partnerBand(ctx, lg.box)}
  <div class="strip"></div>
</main>`;
}

function date(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = logo(ctx, { width: 380 });
  const sub = brief.description ? fit(130, 'sub', esc(brief.description)) : '';
  const cta = brief.cta ? `<div class="cta">${esc(brief.cta)}${c.hasQr ? ' <span class="arrow">&#8594;</span>' : ''}</div>` : '';
  const d = parseDate(brief.date);
  // A date with no day and month still builds (availableTreatments marks it unavailable).
  const when = d
    ? `<div class="day">${esc(d.day)}</div><div class="mon"><span class="month">${esc(d.month)}</span><span class="weekday">${esc(d.weekday)}</span></div>`
    : fit(260, 'day text', esc(brief.date));
  const rest = [];
  if (brief.time) rest.push(['clock', brief.time]);
  if (brief.venue) rest.push(['pin', brief.venue]);
  return `<main class="flyer navy date">
  <div class="bloom b3"></div>
  <header class="top">${lg.html}</header>
  <section class="when">${when}</section>
  <i class="rule"></i>
  <section class="head">${c.kicker}${fit(300, 'title', `${c.title}${c.accent ? ` ${c.accent}` : ''}`, 'h1')}${sub}</section>
  <section class="facts">${rowsHtml(rest)}${cta}${c.link}</section>
  ${c.qr ? `<section class="qr-corner">${c.qr}</section>` : ''}
  ${partnerBand(ctx, lg.box)}
</main>`;
}

// ------------------------------------------------------------------ master

/** The unit's logo slot, left on the margin: at most 400 by 100 px, aspect kept. */
const masterLogo = (ctx) => logo(ctx, { width: 400, height: 100 });

const masterCta = (brief) => (brief.cta ? `<div class="cta">${esc(brief.cta)}${icon('arrow')}</div>` : '');
const ticks = (c) => (c.highlights.length ? `<ul class="ticks">${c.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : '');

function feature(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const sub = brief.description ? fit(140, 'sub', esc(brief.description)) : '';
  const foot = brief.cta || brief.link ? `<div class="foot">${masterCta(brief)}${c.link}</div>` : '';
  return `<main class="flyer m-light m-feature">
  <div class="glow g1"></div><div class="glow g2"></div>
  <header class="top">${lg.html}</header>
  <section class="head">${c.kicker}${fit(340, 'title', `<span class="tl">${c.title}</span>${c.accentLine}`, 'h1')}${sub}</section>
  ${ticks(c)}
  <section class="feature-card">
    <div class="rows">${rowsHtml(detailRows(brief))}</div>${c.qr}
    ${foot}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function block(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const sub = brief.description ? fit(140, 'sub', esc(brief.description)) : '';
  const facts = [['calendar', 'Date', brief.date], ['clock', 'Time', brief.time], ['pin', 'Venue', brief.venue]].filter(([, , v]) => v);
  const list = facts.map(([i, label, value]) => `<div class="fact"><div class="tile">${icon(i)}</div><div><div class="fact-label">${label}</div><div class="fact-value">${esc(value)}</div></div></div>`).join('');
  return `<main class="flyer m-block">
  <div class="deco ring r1"></div><div class="deco ring r2"></div>
  <header class="top">${lg.html}</header>
  <section class="head">${c.kicker}${fit(340, 'title', `${c.title}${c.accent ? ` ${c.accent}` : ''}`, 'h1')}${sub}${ticks(c)}</section>
  <section class="sheet">
    <div class="facts"><div class="fact-list">${list}</div>${c.qr}</div>
    ${brief.cta || brief.link ? `<div class="actions">${masterCta(brief)}${c.link}</div>` : ''}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function calendar(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const d = parseDate(brief.date);
  const cal = d
    ? `<div class="cal"><div class="cal-month">${esc(d.month)}</div><div class="cal-day">${esc(d.day)}</div><div class="cal-week">${esc(d.weekday)}</div></div>`
    : `<div class="cal text">${esc(brief.date)}</div>`;
  const rest = [];
  if (brief.time) rest.push(['clock', brief.time]);
  if (brief.venue) rest.push(['pin', brief.venue]);
  const sub = brief.description ? fit(140, 'sub', esc(brief.description)) : '';
  return `<main class="flyer m-light m-calendar">
  <div class="glow g1"></div><div class="glow g2"></div>
  <header class="top">${lg.html}</header>
  <section class="when">${cal}<div class="when-text">${c.kicker}${fit(400, 'title', `${c.title}${c.accent ? ` ${c.accent}` : ''}`, 'h1')}</div></section>
  ${sub}
  <section class="facts-card">
    <div class="rows">${rowsHtml(rest)}${masterCta(brief)}${c.link}</div>${c.qr}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

/** Builders by profile id, then treatment id. */
const withSpeakers = (build) => (ctx) => ctx.brief.speakers?.length ? panelEvent(ctx) : build(ctx);

export const builders = {
  'ieee-sri-lanka-section': { navy: withSpeakers(navy), light: withSpeakers(light), date: withSpeakers(date) },
  'ieee-master': { feature: withSpeakers(feature), block: withSpeakers(block), calendar: withSpeakers(calendar) },
};
