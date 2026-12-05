// The award flyer: the award's name is the hero, bigger than any tagline, and no prize or
// award instrument is ever named (engine/rules.js). One award gets the full hero layout;
// two to six become a list. Section treatments are ported from the ieee.lk flyer engine
// (handbook/flyer/templates.mjs, awardFlyer); master treatments are new.
// Each builder takes the build context from index.js and returns the <main> markup.

import { esc, editAttr, headline, cutHeadline, fit, icon, logo, partnerBand, focalPosition, backgroundBackdrop, backgroundBanner, backgroundMode } from './parts.js';

const NBSP = '\u00a0';

/** A fit box height for the hero lines, taller in a story, where the type is set larger. */
const tall = (ctx, px) => (ctx.size === 'story' ? Math.round(px * 1.45) : px);

/** The copy every award treatment shares, escaped. */
function copy(ctx) {
  const { brief, assets } = ctx;
  const awards = Array.isArray(brief.awards) ? brief.awards : [];
  const kicker = esc(brief.kicker ?? 'Congratulations');
  const body = [brief.awardingBody, brief.year].filter(Boolean).map(esc).join(' &#183; ');
  // The same line for the page, each part tagged for the studio editor.
  const bodyHtml = [['awardingBody', brief.awardingBody], ['year', brief.year]].filter(([, v]) => v).map(([k, v]) => `<span${editAttr(k)}>${esc(v)}</span>`).join(' &#183; ');
  return {
    awards,
    single: awards.length === 1,
    a: awards[0] ?? { award: '', recipient: '' },
    kicker,
    body,
    bodyHtml,
    lead: esc(brief.lead ?? 'on receiving the'),
    photoSrc: assets.photo ? esc(assets.photo.src) : '',
    hasBg: Boolean(assets.background?.src),
    bgPref: brief.backgroundStyle,
    num: (i) => String(i + 1).padStart(2, '0'),
  };
}

// ------------------------------------------------------------------ Section

function sectionPhoto(ctx, c) {
  if (!c.photoSrc) return '';
  return `<div class="award-photo${ctx.brief.photoOnGradient ? ' round' : ''}"><div class="award-halo"></div><img src="${c.photoSrc}" alt=""${editAttr('photo')}></div>`;
}

function navyGold(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = logo(ctx, { width: 430 });
  const photo = sectionPhoto(ctx, c);
  const citation = brief.citation ? fit(120, 'citation', esc(brief.citation), 'div', undefined, 'citation') : '';
  const heading = brief.title ? fit(tall(ctx, 200), 'list-title', headline(brief.title), 'div', undefined, 'title') : '';
  const main = c.single
    ? `${photo}
  <section class="recipient">${fit(150, 'recipient-name', esc(c.a.recipient), 'div', undefined, 'awards[0].recipient')}<div class="lead"${editAttr('lead')}>${c.lead}</div></section>
  <section class="hero">${fit(tall(ctx, photo ? 260 : 360), 'award-name', headline(c.a.award), 'div', undefined, 'awards[0].award')}${c.body ? `<div class="body">${c.bodyHtml}</div>` : ''}</section>
  ${citation}`
    : `${heading}<ol class="award-list">${c.awards.map((x, i) => `<li><span class="num">${c.num(i)}</span><div><div class="li-award"${editAttr(`awards[${i}].award`)}>${headline(x.award)}</div><div class="li-recipient"${editAttr(`awards[${i}].recipient`)}>${esc(x.recipient)}</div></div></li>`).join('')}</ol>${c.body ? `<div class="body">${c.bodyHtml}</div>` : ''}`;
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'sectionNavy', { autoMode: 'atmosphere' }) : '<div class="bloom b1"></div><div class="bloom b2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere' }) : '';
  return `<main class="flyer navy award-navy${c.single ? '' : ' multi'}${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="stack">
  <div class="gold-kicker"><i></i><span${editAttr('kicker')}>${c.kicker}</span><i></i></div>
  ${banner}
  ${main}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function lightBand(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = logo(ctx, { width: 430 });
  const photo = sectionPhoto(ctx, c);
  const heading = brief.title ? fit(tall(ctx, 200), 'list-title', headline(brief.title), 'div', undefined, 'title') : '';
  const main = c.single
    ? `${photo}
  <section class="recipient">${fit(150, 'recipient-name', esc(c.a.recipient), 'div', undefined, 'awards[0].recipient')}<div class="lead"${editAttr('lead')}>${c.lead}</div></section>
  <section class="band">${fit(tall(ctx, 230), 'award-name', headline(c.a.award), 'div', undefined, 'awards[0].award')}</section>
  ${c.body ? `<div class="body">${c.bodyHtml}</div>` : ''}
  ${brief.citation ? `<div class="citation-pill"${editAttr('citation')}>${esc(brief.citation)}</div>` : ''}`
    : `${heading}<section class="bands">${c.awards.map((x, i) => `<div class="band small"><div class="li-award"${editAttr(`awards[${i}].award`)}>${headline(x.award)}</div><div class="li-recipient"${editAttr(`awards[${i}].recipient`)}>${esc(x.recipient)}</div></div>`).join('')}</section>${c.body ? `<div class="body">${c.bodyHtml}</div>` : ''}`;
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'sectionLight', { autoMode: 'atmosphere' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere' }) : '';
  return `<main class="flyer light award-light${c.single ? '' : ' multi'}${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="stack">
  <div class="congrats"${editAttr('kicker')}>${c.kicker}</div>
  ${banner}
  ${main}
  </section>
  ${partnerBand(ctx, lg.box)}
  <div class="strip"></div>
</main>`;
}

function frame(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = logo(ctx, { width: 430 });
  const citation = brief.citation ? fit(120, 'citation', esc(brief.citation), 'div', undefined, 'citation') : '';
  // Two-tone title, ink line then IEEE blue line, as on Achievement Series 03. The lines break
  // where the bound headline allows, nearest its balance point, so neither is a short word
  // alone; a title bound whole ("Awards 2026") stays on one line, ink then blue.
  const cut = cutHeadline(brief.title ?? (c.body || c.kicker), { atBreak: true });
  const title2 = `<span class="t-ink">${headline(cut.first)}</span>${cut.joint === NBSP ? '&nbsp;' : '<br>'}<span class="t-blue">${headline(cut.second)}</span>`;
  const card = c.single
    ? `<section class="frame-card single">
    <div class="tile">${icon('ribbon')}</div>
    <div class="fc-kicker"${editAttr('kicker')}>${c.kicker}</div>
    ${fit(160, 'recipient-name', esc(c.a.recipient), 'div', undefined, 'awards[0].recipient')}
    <div class="lead"${editAttr('lead')}>${c.lead}</div>
    ${fit(tall(ctx, 220), 'award-name', headline(c.a.award), 'div', undefined, 'awards[0].award')}
    ${c.body ? `<div class="body">${c.bodyHtml}</div>` : ''}
  </section>${citation}`
    : `<section class="frame-card">${c.awards.map((x, i) => `<div class="fc-row"><div class="tile">${icon('ribbon')}</div><div class="fc-text"><div class="li-award"${editAttr(`awards[${i}].award`)}>${headline(x.award)}</div><div class="li-recipient"${editAttr(`awards[${i}].recipient`)}>${esc(x.recipient)}</div></div><span class="pill">${c.num(i)}</span></div>`).join('')}</section>${c.body ? `<div class="body">${c.bodyHtml}</div>` : ''}`;
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'sectionLight', { autoMode: 'atmosphere' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere' }) : '';
  return `<main class="flyer light award-frame${c.single ? '' : ' multi'}${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="stack">
  ${c.single ? '' : fit(tall(ctx, 220), 'frame-title', title2, 'h1', undefined, brief.title ? 'title' : undefined)}
  ${banner}
  ${card}
  </section>
  ${partnerBand(ctx, lg.box)}
  <div class="strip"></div>
</main>`;
}

// ------------------------------------------------------------------ master

/** The unit's logo slot: at most 400 by 100 px, aspect kept. */
const masterLogo = (ctx, align = 'start') => logo(ctx, { width: 400, height: 100, align });

/** A cut-out rises from a tinted disc; an ordinary photo is cropped to the circle. */
function masterPhoto(ctx, c) {
  if (!c.photoSrc) return '';
  return ctx.assets.photo?.cutout === true
    ? `<div class="award-photo"><div class="ring"></div><div class="cut"><img src="${c.photoSrc}" alt=""${editAttr('photo')}></div></div>`
    : `<div class="award-photo"><div class="ring"></div><div class="round"><img src="${c.photoSrc}" alt=""${editAttr('photo')} style="object-position:${focalPosition(ctx.assets.photo, '50% 42%')}"></div></div>`;
}

function hero(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = masterLogo(ctx, 'center');
  const photo = masterPhoto(ctx, c);
  const body = c.body ? `<div class="body">${c.bodyHtml}</div>` : '';
  const main = c.single
    ? `${photo}
  ${fit(150, 'recipient-name', esc(c.a.recipient), 'div', undefined, 'awards[0].recipient')}<div class="lead"${editAttr('lead')}>${c.lead}</div>
  ${fit(tall(ctx, photo ? 250 : 370), 'award-name', headline(c.a.award), 'div', undefined, 'awards[0].award')}${body}
  ${brief.citation ? fit(130, 'citation', esc(brief.citation), 'div', undefined, 'citation') : ''}`
    : `${brief.title ? fit(tall(ctx, 170), 'list-title', headline(brief.title), 'div', undefined, 'title') : ''}
  <ol class="rows">${c.awards.map((x, i) => `<li><span class="num">${c.num(i)}</span><div><div class="li-award"${editAttr(`awards[${i}].award`)}>${headline(x.award)}</div><div class="li-recipient"${editAttr(`awards[${i}].recipient`)}>${esc(x.recipient)}</div></div></li>`).join('')}</ol>${body}`;
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'masterDark', { autoMode: 'atmosphere' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere' }) : '';
  return `<main class="flyer m-dark m-hero${c.single ? '' : ' multi'}${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top center">${lg.html}</header>
  <section class="stack">
  <div class="gold"><i></i><span${editAttr('kicker')}>${c.kicker}</span><i></i></div>
  ${banner}
  ${main}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function featureAward(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const photo = masterPhoto(ctx, c);
  const body = c.body ? `<div class="body">${c.bodyHtml}</div>` : '';
  const main = c.single
    ? `<div class="recipient">${photo}<div class="recipient-text">${fit(220, 'recipient-name', esc(c.a.recipient), 'div', undefined, 'awards[0].recipient')}<div class="lead"${editAttr('lead')}>${c.lead}</div></div></div>
  <div class="award-card">${fit(tall(ctx, 300), 'award-name', headline(c.a.award), 'div', undefined, 'awards[0].award')}${body}</div>
  ${brief.citation ? fit(130, 'citation', esc(brief.citation), 'div', undefined, 'citation') : ''}`
    : `${brief.title ? fit(tall(ctx, 200), 'list-title', headline(brief.title), 'div', undefined, 'title') : ''}
  <div class="award-card list">${c.awards.map((x, i) => `<div class="row"><span class="num">${c.num(i)}</span><div><div class="li-award"${editAttr(`awards[${i}].award`)}>${headline(x.award)}</div><div class="li-recipient"${editAttr(`awards[${i}].recipient`)}>${esc(x.recipient)}</div></div></div>`).join('')}</div>${body}`;
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'masterLight', { autoMode: 'atmosphere' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere' }) : '';
  return `<main class="flyer m-light m-afeature${c.single ? '' : ' multi'}${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="stack">
  <div class="kicker"${editAttr('kicker')}>${c.kicker}</div>
  ${banner}
  ${main}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function roll(ctx) {
  const { brief } = ctx;
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const body = c.body ? `<div class="body">${c.bodyHtml}</div>` : '';
  // Two-tone title, Dark Blue then IEEE Blue, cut after the middle word and joined by the space
  // the bound headline has there, so the colours never open a break the binding closed.
  const cut = cutHeadline(brief.title ?? c.kicker);
  const title = `<span class="t-dark">${headline(cut.first)}</span>${cut.joint === NBSP ? '&nbsp;' : ' '}<span class="t-blue">${headline(cut.second)}</span>`;
  const main = c.single
    ? `<div class="roll-single">${masterPhoto(ctx, c)}
    <div class="tile">${icon('ribbon')}</div>
    <div class="kicker"${editAttr('kicker')}>${c.kicker}</div>
    ${fit(140, 'recipient-name', esc(c.a.recipient), 'div', undefined, 'awards[0].recipient')}
    <div class="lead"${editAttr('lead')}>${c.lead}</div>
    ${fit(tall(ctx, 280), 'award-name', headline(c.a.award), 'div', undefined, 'awards[0].award')}
    ${body}
  </div>
  ${brief.citation ? fit(130, 'citation', esc(brief.citation), 'div', undefined, 'citation') : ''}`
    : `<div class="kicker"${editAttr('kicker')}>${c.kicker}</div>
  ${fit(tall(ctx, 210), 'two-tone', title, 'h1', undefined, brief.title ? 'title' : undefined)}
  <div class="cards">${c.awards.map((x, i) => `<div class="roll-card"><div class="tile">${icon('ribbon')}</div><div><div class="li-award"${editAttr(`awards[${i}].award`)}>${headline(x.award)}</div><div class="li-recipient"${editAttr(`awards[${i}].recipient`)}>${esc(x.recipient)}</div></div></div>`).join('')}</div>${body}`;
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere' ? backgroundBackdrop(ctx, 'masterLight', { autoMode: 'atmosphere' }) : '<div class="glow g1"></div><div class="glow g2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere' }) : '';
  return `<main class="flyer m-light m-roll${c.single ? '' : ' multi'}${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top">${lg.html}</header>
  <section class="stack">
  ${banner}
  ${main}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

/** Builders by profile id, then treatment id. */
export const builders = {
  'ieee-sri-lanka-section': { 'navy-gold': navyGold, 'light-band': lightBand, frame },
  'ieee-master': { hero, feature: featureAward, roll },
};
