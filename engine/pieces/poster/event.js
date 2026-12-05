// The A4 event poster: the flyer's event content (title, description, highlights, date, time,
// venue, call to action, link, QR code, partners) with room for an agenda of up to eight rows.
// Built at 794 x 1123 CSS px (A4 at 96 px per inch), printed at 300 dpi, so every size here is
// chosen for arm's length: body copy 17 px and up (about 13 pt), never below 11 pt once the
// page script has zoomed it to fit, inside a 56 px (15 mm) safe area for the trim.
// Each builder takes the build context from index.js and returns the <main> markup. The parts
// (escaping, headlines, fit boxes, the logo slot, the partner band) are the flyer's.

import { MAX_AGENDA, MAX_HIGHLIGHTS } from '../../rules.js';
import { esc, editAttr, titleAccent, wholeDate, fit, icon, detailRows, rowsHtml, parseDate, logo, partnerBand, backgroundBackdrop, backgroundBanner, backgroundMode } from '../flyer/parts.js';

/** The partner row on a poster: the content width, a shorter row, a smaller gap. */
const PARTNER_ROW = { width: 682, height: 48, labelled: 40, gap: 48 };

/**
 * The copy every poster treatment shares, escaped. The QR code is set at 112 px (30 mm on
 * the page), so it still scans from arm's length when the copy is zoomed to fit.
 */
function copy(ctx) {
  const { brief, assets } = ctx;
  return {
    // The accent (a year) runs on after the title, so it never sits alone on a line.
    title: titleAccent(brief.title, brief.accent),
    kicker: brief.kicker ? `<div class="kicker"${editAttr('kicker')}>${esc(brief.kicker)}</div>` : '',
    sub: brief.description ? fit(84, 'sub', esc(brief.description), 'div', 17, 'description') : '',
    highlights: (brief.highlights ?? []).slice(0, MAX_HIGHLIGHTS),
    qr: assets.qr ? `<div class="qr"${editAttr('qr')}><img src="${esc(assets.qr.src)}" alt=""></div>` : '',
    hasBg: Boolean(assets.background?.src),
    bgPref: brief.backgroundStyle,
    cta: brief.cta ? `<div class="cta"${editAttr('cta')}>${esc(brief.cta)}</div>` : '',
    link: brief.link ? `<div class="link">${icon('link')}<span${editAttr('link')}>${esc(brief.link)}</span></div>` : '',
  };
}

/** Date, time and venue rows; the date line breaks only after its weekday, never before its year. */
const details = (brief) => rowsHtml(detailRows(brief).map(([i, t, f]) => [i, i === 'calendar' ? wholeDate(t) : t, f]));

/** The call to action and the link side by side under the details, when there are any. */
const actions = (c) => (c.cta || c.link ? `<div class="acts">${c.cta}${c.link}</div>` : '');

const chips = (c, cls = 'chips') => (c.highlights.length ? `<ul class="${cls}">${c.highlights.map((h, hi) => `<li${editAttr(`highlights[${hi}]`)}>${esc(h)}</li>`).join('')}</ul>` : '');

/** A hyphenated word ("sign-in") is held whole, so its last part never starts a line alone. */
const unbroken = (html) => html.replace(/(?<=^|\s)([^\s<>]+-[^\s<>]+)/g, '<span class="nobr">$1</span>');

/**
 * The agenda as a table with hairline rules: time, item, and who when given. Nothing when the
 * brief has no agenda.
 */
function agenda(ctx, cls = 'agenda-block') {
  const rows = (Array.isArray(ctx.brief.agenda) ? ctx.brief.agenda : []).slice(0, MAX_AGENDA);
  if (!rows.length) return '';
  const label = esc(ctx.brief.agendaTitle || 'Programme');
  const body = rows.map((r, ai) => `<tr><td class="a-time"${editAttr(`agenda[${ai}].time`)}>${esc(r?.time)}</td><td class="a-item"><span${editAttr(`agenda[${ai}].item`)}>${unbroken(esc(r?.item))}</span>${r?.who ? `<span class="a-who"${editAttr(`agenda[${ai}].who`)}>${esc(r.who)}</span>` : ''}</td></tr>`).join('');
  return `<section class="${cls}"><h2 class="agenda-title"><span>${label}</span></h2><table class="agenda"><tbody>${body}</tbody></table></section>`;
}

const band = (ctx, lg) => partnerBand(ctx, lg.box, PARTNER_ROW);

// ------------------------------------------------------------------ Section

/** The Section identifier in the header: 300 px wide (79 mm), well above the 22 mm minimum. */
const sectionLogo = (ctx) => logo(ctx, { width: 300 });

function navy(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = sectionLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'sectionNavy', { autoMode: 'atmosphere' }) : '<div class="bloom b1"></div><div class="bloom b2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere' }) : '';
  return `<main class="piece poster p-navy${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="head">${c.kicker}${fit(200, 'title', c.title, 'h1', 44)}${c.sub}</section>
  ${banner}
  <div class="mid">${chips(c)}${agenda(ctx)}</div>
  <section class="panel">
    <div class="panel-text">${details(brief)}${actions(c)}</div>${c.qr}
  </section>
  ${band(ctx, lg)}
</main>`;
}

function light(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = sectionLogo(ctx);
  const mode = backgroundMode(ctx, 'banner');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'sectionLight', { autoMode: 'banner' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'banner' }) : '';
  return `<main class="piece poster p-light${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="head">${c.kicker}${fit(200, 'title', c.title, 'h1', 44)}${c.sub}</section>
  ${banner}
  <div class="mid">${chips(c)}${agenda(ctx, 'agenda-block card')}</div>
  <section class="feature">
    <div class="feature-text">${details(brief)}${actions(c)}</div>${c.qr}
  </section>
  ${band(ctx, lg)}
  <div class="strip"></div>
</main>`;
}

/** The date as day, month and weekday when it reads as one, else as written. */
function dateBlock(brief, cls = 'when') {
  const d = parseDate(brief.date);
  return d
    ? `<div class="${cls}"${editAttr('date')}><span class="day">${esc(d.day)}</span><span class="month">${esc(d.month)}</span>${d.weekday ? `<span class="weekday">${esc(d.weekday)}</span>` : ''}</div>`
    : `<div class="${cls} text"${editAttr('date')}>${esc(brief.date)}</div>`;
}

/** Time and venue rows (the date is drawn on its own). */
function timeVenue(brief) {
  const rows = [];
  if (brief.time) rows.push(['clock', brief.time, 'time']);
  if (brief.venue) rows.push(['pin', brief.venue, 'venue']);
  return rowsHtml(rows);
}

function programme(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = sectionLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'sectionNavy', { autoMode: 'atmosphere', cls: 'bg-backdrop bg-top-half' }) : '<div class="bloom b3"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere' }) : '';
  return `<main class="piece poster p-programme${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="head">${c.kicker}${fit(200, 'title', c.title, 'h1', 44)}${c.sub}</section>
  <section class="columns">
    <div class="col-main">${banner}${agenda(ctx)}${chips(c)}</div>
    <aside class="col-side">${dateBlock(brief)}<div class="side-rows">${timeVenue(brief)}</div>${c.qr}${c.cta}${c.link}</aside>
  </section>
  ${band(ctx, lg)}
</main>`;
}

// ------------------------------------------------------------------ master

/**
 * The unit's logo slot on the left margin: at most 260 by 44 px, aspect kept. The print clear
 * space is the logo's height (profile.logo.clearSpace.print); a horizontal unit logo 44 px
 * high is wider than the 31.75 mm (120 px) print minimum.
 */
const masterLogo = (ctx) => logo(ctx, { width: 260, height: 44 });

function feature(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const mode = backgroundMode(ctx, 'banner');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'masterLight', { autoMode: 'banner' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'banner' }) : '';
  return `<main class="piece poster m-light m-feature${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="head">${c.kicker}${fit(200, 'title', c.title, 'h1', 44)}${c.sub}</section>
  ${banner}
  <div class="mid">${chips(c, 'ticks')}${agenda(ctx, 'agenda-block card')}</div>
  <section class="feature-card">
    <div class="rows">${details(brief)}${actions(c)}</div>${c.qr}
  </section>
  ${band(ctx, lg)}
</main>`;
}

function block(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'masterBlue', { autoMode: 'atmosphere', cls: 'bg-backdrop bg-top-half' }) : '<div class="deco ring r1"></div><div class="deco ring r2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere' }) : '';
  return `<main class="piece poster m-block${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="head">${c.kicker}${fit(200, 'title', c.title, 'h1', 44)}${c.sub}${chips(c, 'ticks')}</section>
  <section class="sheet">
    ${banner}
    ${agenda(ctx, 'agenda-block card')}
    <aside class="facts"><div class="facts-rows">${details(brief)}</div>${c.qr}${c.cta}${c.link}</aside>
  </section>
  ${band(ctx, lg)}
</main>`;
}

function calendar(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const mode = backgroundMode(ctx, 'banner');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'masterLight', { autoMode: 'banner' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'banner' }) : '';
  return `<main class="piece poster m-light m-calendar${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="lead">${dateBlock(brief, 'cal')}<div class="head">${c.kicker}${fit(200, 'title', c.title, 'h1', 44)}</div></section>
  ${banner}
  <div class="mid">${c.sub}${agenda(ctx)}</div>
  <section class="facts-card">
    <div class="rows">${timeVenue(brief)}${actions(c)}</div>${c.qr}
  </section>
  ${band(ctx, lg)}
</main>`;
}

/** Builders by profile id, then treatment id. */
export const builders = {
  'ieee-sri-lanka-section': { navy, light, programme },
  'ieee-master': { feature, block, calendar },
};
