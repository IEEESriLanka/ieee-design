// The award card: one award, its name the hero, bigger than anything else on the card, the
// recipient above it, and no prize or award instrument ever named (engine/rules.js: the
// Section refuses, master warns). A photo is optional and stands on the right. Each builder
// takes the build context from index.js and returns the <main> markup.

import { esc, editAttr, headline, fit, icon, onGradient, isCutoutPhoto, focalPosition } from '../flyer/parts.js';
import { sectionLogo, masterLogo, partnerCard } from './frame.js';

/** The copy every award treatment shares, escaped. */
function copy(ctx) {
  const { brief, assets } = ctx;
  return {
    kicker: esc(brief.kicker ?? 'Congratulations'),
    recipient: fit(96, 'recipient-name', esc(brief.recipient), 'div', 30, 'recipient'),
    // On the light band, the last line a full card leaves out (data-cut), after the kicker.
    lead: (cut) => `<div class="lead"${cut ? ' data-cut="3" data-cut-field="lead"' : ''}>${esc(brief.lead ?? 'on receiving the')}</div>`,
    award: (max) => fit(max, 'award-name', headline(brief.award), 'div', 44, 'award'),
    by: [['awardingBody', brief.awardingBody], ['year', brief.year]].filter(([, v]) => v).map(([k, v]) => `<span${editAttr(k)}>${esc(v)}</span>`).join(' &#183; '),
    photoSrc: assets.photo ? esc(assets.photo.src) : '',
  };
}

/** The awarding body and year: the first line a full card leaves out (data-cut, index.js). */
const byLine = (c) => (c.by ? `<div class="by" data-cut="1" data-cut-field="awardingBody">${c.by}</div>` : '');

// ------------------------------------------------------------------ Section

/**
 * The photo on the right: a cut-out rising from a blue disc ringed in gold, or an ExCom
 * headshot (photoOnGradient) cropped to the disc. With no photo the disc carries a gold
 * ribbon, so the right of the card still holds.
 */
function sectionMedal(ctx, c) {
  if (!c.photoSrc) return `<div class="side medal emblem"><div class="halo"></div>${icon('ribbon', 'emblem-icon')}</div>`;
  return `<div class="side medal${onGradient(ctx) ? ' round' : ''}"><div class="halo"></div><div class="medal-photo"><img src="${c.photoSrc}" alt=""${editAttr('photo')}></div></div>`;
}

function navyGold(ctx) {
  const c = copy(ctx);
  const lg = sectionLogo(ctx);
  return `<main class="piece linkedin sl-navy sl-award has-side">
  <div class="bloom b1"></div><div class="bloom b2"></div>
  ${sectionMedal(ctx, c)}
  <header class="top">${lg.html}</header>
  <section class="body">
    <div class="gold-kicker" data-cut="2" data-cut-field="kicker"><span${editAttr('kicker')}>${c.kicker}</span><i></i></div>
    ${c.recipient}${c.lead()}
    ${c.award(150)}
    ${byLine(c)}
  </section>
  ${partnerCard(ctx, lg, 'narrow')}
</main>`;
}

/** With partners, their card stands at the right of the recipient's row, its label over the logos. */
function lightBand(ctx) {
  const c = copy(ctx);
  const lg = sectionLogo(ctx);
  const card = partnerCard(ctx, lg, 'narrow');
  const photo = c.photoSrc
    ? `<div class="mini${onGradient(ctx) ? ' round' : ''}"><div class="halo"></div><img src="${c.photoSrc}" alt=""${editAttr('photo')}></div>`
    : '';
  return `<main class="piece linkedin sl-light sl-band">
  <div class="glow g1"></div><div class="glow g2"></div>
  <header class="top">${lg.html}</header>
  <section class="body">
    <div class="recipient">${photo}<div class="recipient-text"><div class="congrats" data-cut="2" data-cut-field="kicker"${editAttr('kicker')}>${c.kicker}</div>${c.recipient}${c.lead(true)}</div>${card}</div>
    <div class="band">${c.award(130)}</div>
    ${byLine(c)}
  </section>
  <div class="strip"></div>
</main>`;
}

// ------------------------------------------------------------------ master

/** A cut-out rises from a tinted disc; an ordinary photo is cropped to the circle. */
function masterMedal(ctx, c, cls = 'side medal') {
  if (!c.photoSrc) return '';
  const img = isCutoutPhoto(ctx)
    ? `<div class="cut"><img src="${c.photoSrc}" alt=""${editAttr('photo')}></div>`
    : `<div class="round"><img src="${c.photoSrc}" alt=""${editAttr('photo')} style="object-position:${focalPosition(ctx.assets.photo, '50% 42%')}"></div>`;
  return `<div class="${cls}"><div class="ring"></div>${img}</div>`;
}

function hero(ctx) {
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const medal = masterMedal(ctx, c);
  return `<main class="piece linkedin m-dark m-hero${medal ? ' has-side' : ''}">
  <div class="glow g1"></div><div class="glow g2"></div>
  ${medal || '<div class="deco ring r1"></div><div class="deco ring r2"></div>'}
  <header class="top">${lg.html}</header>
  <section class="body">
    <div class="gold" data-cut="2" data-cut-field="kicker"><span${editAttr('kicker')}>${c.kicker}</span><i></i></div>
    ${c.recipient}${c.lead()}
    ${c.award(150)}
    ${byLine(c)}
  </section>
  ${partnerCard(ctx, lg, medal ? 'narrow' : 'wide')}
</main>`;
}

/**
 * The recipient and their photo on the left, the award on the feature card beside them, the
 * two set to one top and bottom; "on receiving the" leads into the award name on the card, so
 * the card reads on from the name.
 */
function feature(ctx) {
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const medal = masterMedal(ctx, c, 'medal inline');
  return `<main class="piece linkedin m-light m-afeature">
  <div class="glow g1"></div><div class="glow g2"></div>
  <header class="top">${lg.html}</header>
  <section class="body"><div class="cols">
    <div class="col-main">${medal}<div class="kicker" data-cut="2" data-cut-field="kicker"${editAttr('kicker')}>${c.kicker}</div>${c.recipient}</div>
    <div class="award-card">${c.lead()}${c.award(150)}${byLine(c)}</div>
  </div></section>
  ${partnerCard(ctx, lg)}
</main>`;
}

/** Builders by profile id, then treatment id. */
export const builders = {
  'ieee-sri-lanka-section': { 'navy-gold': navyGold, 'light-band': lightBand },
  'ieee-master': { hero, feature },
};
