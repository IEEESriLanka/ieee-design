// The person flyer: a speaker, an appointment or a feature on one person. Section treatments
// are ported from the ieee.lk flyer engine (handbook/flyer/templates.mjs, personFlyer) and
// put the cut-out on the ExCom gradient; master treatments are new and never use it.
// Each builder takes the build context from index.js and returns the <main> markup.

import { esc, headline, fit, icon, spark, detailRows, splitName, logo, partnerBand, focalPosition } from './parts.js';

/** The copy every person treatment shares, escaped. */
function copy(ctx) {
  const { brief } = ctx;
  const { first, last } = splitName(brief.name);
  const label = brief.topicLabel !== '' ? `<div class="topic-label">${esc(brief.topicLabel ?? 'Speaking on')}</div>` : '';
  return {
    twoTone: `${first ? `<span class="first">${esc(first)}</span> ` : ''}<span class="last">${esc(last)}</span>`,
    role: `<div class="role">${esc(brief.role)}</div>`,
    aff: brief.affiliation ? `<div class="aff">${esc(brief.affiliation)}</div>` : '',
    kicker: brief.kicker ? `<div class="kicker">${esc(brief.kicker)}</div>` : '',
    topic: (max) => (brief.topic ? `<section class="topic">${label}${fit(max, 'topic-title', headline(brief.topic))}</section>` : ''),
    photoSrc: esc(ctx.assets.photo?.src ?? ''),
  };
}

/** The event line under the person: title, then date, time and venue in one row. */
function eventRow(ctx, tone) {
  const { brief } = ctx;
  if (![brief.eventTitle, brief.date, brief.time, brief.venue].some(Boolean)) return '';
  const rows = detailRows(brief).map(([i, t]) => `<span class="drow">${icon(i)}<span>${esc(t)}</span></span>`).join('');
  return `<section class="event ${tone}">${brief.eventTitle ? `<div class="event-title">${esc(brief.eventTitle)}</div>` : ''}<div class="event-row">${rows}</div></section>`;
}

// ------------------------------------------------------------------ Section

// An ExCom headshot already on the gradient (photoOnGradient) is framed, not cut out.
const onGradient = (ctx) => ctx.brief.photoOnGradient === true;

function spotlight(ctx) {
  const c = copy(ctx);
  const framed = onGradient(ctx);
  const lg = logo(ctx, { width: 430 });
  return `<main class="flyer spotlight">
  <header class="top">${lg.html}</header>
  <section class="head">${c.kicker}${c.topic(170)}</section>
  <section class="stage"><div class="photo-box${framed ? ' framed' : ''}"><img class="photo${framed ? ' opaque' : ''}" src="${c.photoSrc}" alt=""></div></section>
  <section class="who">${fit(170, 'name', c.twoTone)}${c.role}${c.aff}</section>
  ${eventRow(ctx, 'on-dark')}
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function card(ctx) {
  const c = copy(ctx);
  const framed = onGradient(ctx);
  const lg = logo(ctx, { width: 430 });
  return `<main class="flyer light person-card">
  <div class="glow g1"></div><div class="glow g2"></div>
  <header class="top">${lg.html}</header>
  <section class="head">${c.kicker}${c.topic(170)}</section>
  <section class="excard${framed ? ' framed' : ''}">
    <div class="excard-photo"><img class="photo${framed ? ' opaque' : ''}" src="${c.photoSrc}" alt=""></div>
    <div class="excard-text">${fit(140, 'name', c.twoTone)}${c.role}</div>
  </section>
  ${c.aff ? `<section class="aff-line">${c.aff}</section>` : ''}
  ${eventRow(ctx, 'on-light')}
  ${partnerBand(ctx, lg.box)}
  <div class="strip"></div>
</main>`;
}

function halo(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const framed = onGradient(ctx);
  const lg = logo(ctx, { width: 430 });
  // The ieee.lk halo set the year as a giant numeral behind the head, where the halo hid most
  // of it. The year now joins the gold kicker, where it reads whole.
  const kicker = [brief.kicker, brief.year].filter(Boolean).map(esc).join(' &#183; ');
  return `<main class="flyer navy halo-poster">
  <div class="bloom b1"></div>
  <header class="top">${lg.html}</header>
  ${kicker ? `<div class="gold-kicker"><i></i><span>${kicker}</span><i></i></div>` : ''}
  <section class="halo-stage">
    <div class="halo"></div>
    <svg class="ring" viewBox="0 0 600 600" fill="none" aria-hidden="true"><path d="M72,380 A240,240 0 1,1 528,380" stroke="#D4A84B" stroke-width="4" stroke-linecap="round"/></svg>
    ${spark('spark s1')}${spark('spark s2')}
    <div class="halo-photo${framed ? ' round' : ''}"><img class="photo" src="${c.photoSrc}" alt=""></div>
  </section>
  <section class="who">${fit(170, 'name', esc(brief.name))}${fit(130, 'role gold', esc(brief.role))}${c.aff}</section>
  ${c.topic(170)}
  ${eventRow(ctx, 'on-dark')}
  ${partnerBand(ctx, lg.box)}
</main>`;
}

// ------------------------------------------------------------------ master

// A cut-out is preferred; an ordinary photo is framed (circle or rounded) instead, never on
// the ExCom gradient. The studio sets assets.photo.cutout from the image probe.
const isCutout = (ctx) => ctx.assets.photo?.cutout === true;
/** The photo tag: a cut-out sits on its bottom edge, an ordinary photo is cropped at its focal point. */
const masterImg = (ctx, c) => (isCutout(ctx)
  ? `<img class="photo" src="${c.photoSrc}" alt="">`
  : `<img class="photo" src="${c.photoSrc}" alt="" style="object-position:${focalPosition(ctx.assets.photo, '50% 42%')}">`);
/** The unit's logo slot: at most 400 by 100 px, aspect kept. */
const masterLogo = (ctx, align = 'start') => logo(ctx, { width: 400, height: 100, align });

/** The event under the person, as one line of title and details. */
function eventLine(ctx) {
  const { brief } = ctx;
  if (![brief.eventTitle, brief.date, brief.time, brief.venue].some(Boolean)) return '';
  const rows = detailRows(brief).map(([i, t]) => `<span class="drow">${icon(i)}<span>${esc(t)}</span></span>`).join('');
  return `<div class="event-line">${brief.eventTitle ? `<div class="event-title">${esc(brief.eventTitle)}</div>` : ''}<div class="event-row">${rows}</div></div>`;
}

function portrait(ctx) {
  const c = copy(ctx);
  const lg = masterLogo(ctx, 'center');
  const img = masterImg(ctx, c);
  const stage = isCutout(ctx) ? `<div class="disc"></div><div class="cut">${img}</div>` : `<div class="round">${img}</div>`;
  const talk = [c.topic(170), eventLine(ctx)].filter(Boolean).join('');
  return `<main class="flyer m-light m-portrait">
  <div class="glow g1"></div><div class="glow g2"></div>
  <header class="top center">${lg.html}</header>
  ${c.kicker ? `<section class="head">${c.kicker}</section>` : ''}
  <section class="stage">${stage}</section>
  <section class="who">${fit(180, 'name', esc(ctx.brief.name))}${c.role}${c.aff}</section>
  ${talk ? `<section class="talk">${talk}</section>` : ''}
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function stage(ctx) {
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const img = masterImg(ctx, c);
  const inner = isCutout(ctx) ? `<div class="panel"></div><div class="cut">${img}</div>` : `<div class="framed">${img}</div>`;
  return `<main class="flyer m-dark m-stage">
  <div class="glow g1"></div><div class="glow g2"></div>
  <header class="top">${lg.html}</header>
  ${c.kicker ? `<section class="head">${c.kicker}</section>` : ''}
  <section class="stage${isCutout(ctx) ? '' : ' framed-stage'}">${inner}</section>
  <section class="who">${fit(180, 'name', esc(ctx.brief.name))}${c.role}${c.aff}</section>
  ${c.topic(170)}
  ${eventLine(ctx)}
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function card2(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = masterLogo(ctx, 'center');
  const cut = isCutout(ctx);
  const label = brief.topicLabel !== '' ? `<div class="topic-label">${esc(brief.topicLabel ?? 'Speaking on')}</div>` : '';
  const band = brief.topic ? `<div class="talkband">${label}${fit(130, 'topic-title', headline(brief.topic))}</div>` : '';
  return `<main class="flyer m-light m-pcard">
  <div class="glow g1"></div><div class="glow g2"></div>
  <header class="top center">${lg.html}</header>
  ${c.kicker ? `<section class="head">${c.kicker}</section>` : ''}
  <section class="pcard">
    <div class="pcard-photo${cut ? '' : ' framed'}">${masterImg(ctx, c)}</div>
    <div class="who">${fit(140, 'name', esc(brief.name))}${c.role}${c.aff}</div>
    ${band}
  </section>
  ${eventLine(ctx)}
  ${partnerBand(ctx, lg.box)}
</main>`;
}

/** Builders by profile id, then treatment id. */
export const builders = {
  'ieee-sri-lanka-section': { spotlight, card, halo },
  'ieee-master': { portrait, stage, card: card2 },
};
