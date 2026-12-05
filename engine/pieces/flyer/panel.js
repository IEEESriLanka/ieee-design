// The speaker lineup event flyer: up to six speakers with optional portraits across all six
// treatments (Section navy, light, date; Master feature, block, calendar) at post and story
// sizes. Each treatment keeps its profile's true visual personality and tokens, adapts its
// roster geometry to the speaker count (1 to 6, promoting a lead Moderator/Chair/Keynote in
// odd 3- or 5-speaker rosters), and integrates an optional PDF-safe background image.

import {
  editAttr,
  backgroundBackdrop,
  backgroundBanner,
  backgroundMode,
  detailRows,
  esc,
  fit,
  focalPosition,
  headline,
  icon,
  initials,
  isLeadRole,
  logo,
  parseDate,
  partnerBand,
  rowsHtml,
  twoToneName,
} from './parts.js';
import { MAX_FLYER_SPEAKERS, MAX_HIGHLIGHTS } from '../../rules.js';

/** Shared content helpers for speaker lineup flyers. */
function panelData(ctx) {
  const { brief, assets } = ctx;
  const speakers = (brief.speakers ?? []).slice(0, MAX_FLYER_SPEAKERS);
  const portraits = speakers.map((_, i) => assets.speakers?.[i] ?? null);
  const hasFaces = portraits.some(Boolean);
  const n = speakers.length;
  const lead = (n === 3 || n === 5) && isLeadRole(speakers[0]?.role);
  const section = ctx.profile.id === 'ieee-sri-lanka-section';
  const highlights = (brief.highlights ?? []).slice(0, MAX_HIGHLIGHTS);
  const qr = assets.qr ? `<div class="p-qr"${editAttr('qr')}><img src="${esc(assets.qr.src)}" alt=""></div>` : '';
  const hasQr = Boolean(assets.qr);
  const titleHtml = `<span${editAttr('title')}>${headline(brief.title)}</span>${brief.accent ? ` <span class="accent" data-accent-line${editAttr('accent')}>${headline(brief.accent)}</span>` : ''}`;
  const rosterCls = `panel-roster roster-${n}${lead ? ' roster-lead' : ''}${hasFaces ? ' has-faces' : ' no-faces'}${n > 4 ? ' panel-dense' : ''}`;
  return { speakers, portraits, hasFaces, n, lead, section, highlights, qr, hasQr, titleHtml, rosterCls };
}

/**
 * Renders the speaker roster cards. Always uses <li class="panel-speaker"> with .panel-name
 * and .panel-face on portrait <img> tags to keep the studio and test selectors stable.
 */
function rosterHtml(data, { twoTone = false } = {}) {
  const { speakers, portraits, hasFaces, section, rosterCls } = data;
  const cards = speakers.map((speaker, i) => {
    const portrait = portraits[i];
    let stage = '';
    if (portrait) {
      if (section) {
        const framed = speaker.photoOnGradient === true;
        stage = framed
          ? `<div class="sp-stage sp-framed"><img class="panel-face sp-opaque"${editAttr(`speakers[${i}].photo`)} src="${esc(portrait.src)}" style="object-position:${focalPosition(portrait, '50% 22%')}" alt=""></div>`
          : `<div class="sp-stage sp-excom"><img class="panel-face sp-cutout"${editAttr(`speakers[${i}].photo`)} src="${esc(portrait.src)}" alt=""></div>`;
      } else {
        const cut = portrait.cutout === true;
        stage = cut
          ? `<div class="sp-stage sp-disc"><img class="panel-face sp-cutout"${editAttr(`speakers[${i}].photo`)} src="${esc(portrait.src)}" alt=""></div>`
          : `<div class="sp-stage sp-photo"><img class="panel-face sp-cover"${editAttr(`speakers[${i}].photo`)} src="${esc(portrait.src)}" style="object-position:${focalPosition(portrait, '50% 22%')}" alt=""></div>`;
      }
    } else if (hasFaces) {
      stage = `<div class="sp-stage sp-monogram" aria-hidden="true"><span>${esc(initials(speaker.name))}</span></div>`;
    }
    const nameHtml = twoTone ? twoToneName(speaker.name ?? '') : esc(speaker.name ?? '');
    const roleHtml = speaker.role ? `<span class="sp-role"${editAttr(`speakers[${i}].role`)}>${esc(speaker.role)}</span>` : '';
    const affHtml = speaker.affiliation ? `<span class="sp-aff"${editAttr(`speakers[${i}].affiliation`)}>${esc(speaker.affiliation)}</span>` : '';
    const meta = [roleHtml, affHtml].filter(Boolean).join('');
    return `<li class="panel-speaker">${stage}<div class="panel-speaker-copy">${fit(78, 'panel-name', nameHtml, 'strong', 22, `speakers[${i}].name`)}${meta ? `<div class="panel-role">${meta}</div>` : ''}</div></li>`;
  }).join('');
  return `<ul class="${rosterCls}" aria-label="Speaker lineup">${cards}</ul>`;
}

const highlightsHtml = (highlights, cls = 'p-chips', tight = false) => (highlights.length
  ? `<ul class="${cls}"${tight ? ' data-wrap-tight' : ''}>${highlights.map((h, hi) => `<li${editAttr(`highlights[${hi}]`)}>${esc(h)}</li>`).join('')}</ul>`
  : '');

// ------------------------------------------------------------------ Section treatments

function sectionNavy(ctx, d) {
  const { brief } = ctx;
  const lg = logo(ctx, { width: 390 });
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere'
    ? backgroundBackdrop(ctx, 'sectionNavy', { autoMode: 'atmosphere' })
    : '<div class="bloom b1"></div><div class="bloom b2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere', cls: 'p-banner' }) : '';
  const cta = brief.cta ? `<div class="p-cta"${editAttr('cta')}>${esc(brief.cta)}${d.hasQr ? ' <span class="arrow">&#8594;</span>' : ''}</div>` : '';
  const link = brief.link ? `<div class="p-link">${icon('link')}<span${editAttr('link')}>${esc(brief.link)}</span></div>` : '';
  return `<main class="flyer navy panel-flyer panel-sl-navy${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top p-top">${lg.html}</header>
  <section class="p-head">
    <div class="p-gold-kicker"><i></i><span${editAttr('kicker')}>${esc(brief.kicker || 'Speaker lineup')}</span><i></i></div>
    ${fit(200, 'panel-title', d.titleHtml, 'h1', 48)}
    ${brief.description ? fit(84, 'panel-description', esc(brief.description), 'p', 22, 'description') : ''}
    ${highlightsHtml(d.highlights, 'p-chips p-chips-dark', true)}
  </section>
  ${banner}
  <div class="p-roster-wrap">
    <div class="p-lineup-head"><i></i><p class="panel-lineup-label">Featured speakers</p><i></i></div>
    ${rosterHtml(d, { twoTone: true })}
  </div>
  <section class="p-panel">
    <div class="p-panel-text">${rowsHtml(detailRows(brief))}${cta || link ? `<div class="p-acts">${cta}${link}</div>` : ''}</div>
    ${d.qr}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function sectionLight(ctx, d) {
  const { brief } = ctx;
  const lg = logo(ctx, { width: 390 });
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere'
    ? backgroundBackdrop(ctx, 'sectionLight', { autoMode: 'atmosphere' })
    : '<div class="glow g1"></div><div class="glow g2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere', cls: 'p-banner' }) : '';
  const cta = brief.cta ? `<div class="p-cta-pill"${editAttr('cta')}>${esc(brief.cta)}${d.hasQr ? ' <span class="arrow">&#8594;</span>' : ''}</div>` : '';
  const link = brief.link ? `<div class="p-link">${icon('link')}<span${editAttr('link')}>${esc(brief.link)}</span></div>` : '';
  return `<main class="flyer light panel-flyer panel-sl-light${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top p-top">${lg.html}</header>
  <section class="p-head">
    <p class="kicker p-kicker"${editAttr('kicker')}>${esc(brief.kicker || 'Speaker lineup')}</p>
    ${fit(200, 'panel-title', d.titleHtml, 'h1', 48)}
    ${brief.description ? fit(84, 'panel-description', esc(brief.description), 'p', 22, 'description') : ''}
    ${highlightsHtml(d.highlights, 'p-chips p-chips-light', true)}
  </section>
  ${banner}
  <div class="p-roster-wrap">
    <div class="p-lineup-head"><i></i><p class="panel-lineup-label">Featured speakers</p><i></i></div>
    ${rosterHtml(d)}
  </div>
  <section class="p-feature-foot">
    <div class="p-panel-text">${rowsHtml(detailRows(brief))}${cta || link ? `<div class="p-acts">${cta}${link}</div>` : ''}</div>
    ${d.qr}
  </section>
  ${partnerBand(ctx, lg.box)}
  <div class="strip"></div>
</main>`;
}

function sectionDate(ctx, d) {
  const { brief } = ctx;
  const lg = logo(ctx, { width: 360 });
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere'
    ? backgroundBackdrop(ctx, 'sectionNavy', { autoMode: 'atmosphere' })
    : '<div class="bloom b3"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere', cls: 'p-banner' }) : '';
  const dt = parseDate(brief.date);
  const dateBox = dt
    ? `<div class="p-date-hero"><div class="p-day">${esc(dt.day)}</div><div class="p-mon"><span class="p-month">${esc(dt.month)}</span>${dt.weekday ? `<span class="p-weekday">${esc(dt.weekday)}</span>` : ''}</div></div>`
    : `<div class="p-date-hero p-date-text"${editAttr('date')}>${esc(brief.date)}</div>`;
  const rest = [];
  if (brief.time) rest.push(['clock', brief.time, 'time']);
  if (brief.venue) rest.push(['pin', brief.venue, 'venue']);
  if (!dt && brief.date) rest.unshift(['calendar', brief.date, 'date']);
  const cta = brief.cta ? `<div class="p-cta"${editAttr('cta')}>${esc(brief.cta)}${d.hasQr ? ' <span class="arrow">&#8594;</span>' : ''}</div>` : '';
  const link = brief.link ? `<div class="p-link">${icon('link')}<span${editAttr('link')}>${esc(brief.link)}</span></div>` : '';
  return `<main class="flyer navy panel-flyer panel-sl-date${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top p-top p-top-start">${lg.html}</header>
  <section class="p-date-band">
    ${dateBox}
    <i class="p-gold-bar" aria-hidden="true"></i>
    <div class="p-date-copy">
      <p class="kicker p-kicker"${editAttr('kicker')}>${esc(brief.kicker || 'Speaker lineup')}</p>
      ${fit(190, 'panel-title', d.titleHtml, 'h1', 44)}
    </div>
  </section>
  ${brief.description ? fit(78, 'panel-description p-desc-start', esc(brief.description), 'p', 22, 'description') : ''}
  ${highlightsHtml(d.highlights, 'p-chips p-chips-dark p-chips-start')}
  ${banner}
  <div class="p-roster-wrap">
    <p class="panel-lineup-label p-label-start">Featured speakers</p>
    ${rosterHtml(d, { twoTone: true })}
  </div>
  <section class="p-date-foot">
    <div class="p-panel-text">${rowsHtml(rest)}${cta}${link}</div>
    ${d.qr}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

// ------------------------------------------------------------------ Master treatments

const masterLogo = (ctx) => logo(ctx, { width: 370, height: 86 });
const masterCta = (brief) => (brief.cta ? `<div class="p-m-cta"${editAttr('cta')}>${esc(brief.cta)}${icon('arrow')}</div>` : '');

function masterFeature(ctx, d) {
  const { brief } = ctx;
  const lg = masterLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere'
    ? backgroundBackdrop(ctx, 'masterLight', { autoMode: 'atmosphere' })
    : '<div class="glow g1"></div><div class="glow g2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere', cls: 'p-banner' }) : '';
  const link = brief.link ? `<div class="p-link">${icon('link')}<span${editAttr('link')}>${esc(brief.link)}</span></div>` : '';
  const foot = brief.cta || brief.link ? `<div class="p-m-foot">${masterCta(brief)}${link}</div>` : '';
  return `<main class="flyer m-light panel-flyer panel-m-feature${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top p-top">${lg.html}</header>
  <section class="p-head p-head-start">
    <div class="kicker"${editAttr('kicker')}>${esc(brief.kicker || 'Speaker lineup')}</div>
    ${fit(196, 'panel-title', d.titleHtml, 'h1', 46)}
    ${brief.description ? fit(80, 'panel-description', esc(brief.description), 'p', 22, 'description') : ''}
    ${highlightsHtml(d.highlights, 'ticks p-ticks')}
  </section>
  ${banner}
  <div class="p-roster-wrap">
    <p class="panel-lineup-label p-label-start">Featured speakers</p>
    ${rosterHtml(d)}
  </div>
  <section class="p-m-card">
    <div class="p-m-rows">${rowsHtml(detailRows(brief))}</div>
    ${d.qr}
    ${foot}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function masterBlock(ctx, d) {
  const { brief } = ctx;
  const lg = masterLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere'
    ? backgroundBackdrop(ctx, 'masterBlue', { autoMode: 'atmosphere', cls: 'bg-backdrop bg-top-half' })
    : '<div class="deco ring r1"></div><div class="deco ring r2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere', cls: 'p-banner' }) : '';
  const link = brief.link ? `<div class="p-link">${icon('link')}<span${editAttr('link')}>${esc(brief.link)}</span></div>` : '';
  return `<main class="flyer m-block panel-flyer panel-m-block${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top p-top">${lg.html}</header>
  <section class="p-head p-head-start">
    <div class="kicker"${editAttr('kicker')}>${esc(brief.kicker || 'Speaker lineup')}</div>
    ${fit(186, 'panel-title', d.titleHtml, 'h1', 46)}
    ${brief.description ? fit(76, 'panel-description', esc(brief.description), 'p', 22, 'description') : ''}
    ${highlightsHtml(d.highlights, 'ticks p-ticks')}
  </section>
  <section class="p-sheet">
    ${banner}
    <p class="panel-lineup-label p-label-start">Featured speakers</p>
    ${rosterHtml(d)}
    <div class="p-sheet-foot">
      <div class="p-panel-text">${rowsHtml(detailRows(brief))}${brief.cta || brief.link ? `<div class="p-acts">${masterCta(brief)}${link}</div>` : ''}</div>
      ${d.qr}
    </div>
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function masterCalendar(ctx, d) {
  const { brief } = ctx;
  const lg = masterLogo(ctx);
  const mode = backgroundMode(ctx, 'atmosphere');
  const bg = mode === 'atmosphere'
    ? backgroundBackdrop(ctx, 'masterLight', { autoMode: 'atmosphere' })
    : '<div class="glow g1"></div><div class="glow g2"></div>';
  const banner = mode === 'banner' ? backgroundBanner(ctx, { autoMode: 'atmosphere', cls: 'p-banner' }) : '';
  const dt = parseDate(brief.date);
  const cal = dt
    ? `<div class="p-cal"><div class="p-cal-month">${esc(dt.month)}</div><div class="p-cal-day">${esc(dt.day)}</div>${dt.weekday ? `<div class="p-cal-week">${esc(dt.weekday)}</div>` : ''}</div>`
    : `<div class="p-cal p-cal-text"${editAttr('date')}>${esc(brief.date)}</div>`;
  const rest = [];
  if (brief.time) rest.push(['clock', brief.time, 'time']);
  if (brief.venue) rest.push(['pin', brief.venue, 'venue']);
  if (!dt && brief.date) rest.unshift(['calendar', brief.date, 'date']);
  const link = brief.link ? `<div class="p-link">${icon('link')}<span${editAttr('link')}>${esc(brief.link)}</span></div>` : '';
  return `<main class="flyer m-light panel-flyer panel-m-calendar${mode !== 'none' ? ` has-bg bg-mode-${mode}` : ''}">
  ${bg}
  <header class="top p-top">${lg.html}</header>
  <section class="p-cal-when">
    ${cal}
    <div class="p-cal-copy">
      <div class="kicker"${editAttr('kicker')}>${esc(brief.kicker || 'Speaker lineup')}</div>
      ${fit(196, 'panel-title', d.titleHtml, 'h1', 44)}
    </div>
  </section>
  ${brief.description ? fit(78, 'panel-description', esc(brief.description), 'p', 22, 'description') : ''}
  ${highlightsHtml(d.highlights, 'ticks p-ticks')}
  ${banner}
  <div class="p-roster-wrap">
    <p class="panel-lineup-label p-label-start">Featured speakers</p>
    ${rosterHtml(d)}
  </div>
  <section class="p-facts-card">
    <div class="p-panel-text">${rowsHtml(rest)}${brief.cta || brief.link ? `<div class="p-acts">${masterCta(brief)}${link}</div>` : ''}</div>
    ${d.qr}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

const PANEL_BUILDERS = {
  'ieee-sri-lanka-section': { navy: sectionNavy, light: sectionLight, date: sectionDate },
  'ieee-master': { feature: masterFeature, block: masterBlock, calendar: masterCalendar },
};

export function panelEvent(ctx) {
  const build = PANEL_BUILDERS[ctx.profile.id]?.[ctx.treatment];
  if (!build) throw new Error(`no speaker lineup builder for ${ctx.profile.id} ${ctx.treatment}`);
  return build(ctx, panelData(ctx));
}
