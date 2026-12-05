// The slide cover: the title slide of a talk, 1920 x 1080 CSS px, projected in a room. The
// identifier sits top left (spec 7.2 and 7.9: the identifier is on the title slide; the inner
// slides' footer mark is the slides skill's), the event and its date top right, the title as
// the hero, the speaker line at the foot. Everything stays 80 px inside the edges
// (registry.js check), since a projector may crop the edge of the picture. Type is set to
// read from the back of the room: titles about 96 px and up, the speaker line about 36 px and
// up. Each builder takes the build context from index.js and returns the <main> markup; every
// drawing part (escaping, headlines, fit boxes, the logo slot, the partner card, the person
// photo) is the flyer's, from engine/pieces/flyer/parts.js.

import {
  editAttr,
  esc, headline, fit, logo, rowsHtml, partnerCard, twoToneName, onGradient, sectionPhotoImg, isCutoutPhoto, masterPhotoImg, backgroundBackdrop,
} from '../flyer/parts.js';
import { MAX_SPEAKERS } from '../../rules.js';

/**
 * The Section identifier, horizontal, 400 px wide (60 px high, its clear space 60 px): a fifth
 * of the slide's width, so "Sri Lanka Section" reads from the back of the room.
 */
const sectionLogo = (ctx) => logo(ctx, { width: 400 });

/** The unit's logo slot, to match: at most 400 by 96 px, aspect kept (clear space half its height). */
const masterLogo = (ctx) => logo(ctx, { width: 400, height: 96 });

/**
 * The master unit lockup: the unit's name beside its logo after a dividing line, as the IEEE
 * guidelines set a unit's name beside the master brand. The line sits the logo's clear space
 * from the file, so nothing enters it. The Section's identifier is already its lockup, and
 * nothing is set beside it.
 */
function lockup(ctx, lg) {
  const { unit } = ctx.brief;
  // At least as tall as the logo, so the words centre on it; taller when a two-line name sits
  // beside a short, wide logo, so the dividing line always runs the words' full height.
  return unit && !ctx.profile.identifiers.length ? `<div class="lockup" style="margin-left:${lg.clear}px;min-height:${lg.box.height}px"><span${editAttr('unit')}>${esc(unit)}</span></div>` : '';
}

/**
 * The partner card (parts.js partnerCard), always at the foot so the identifier leads the
 * slide: a row at most 520 px wide and 52 px high, the label beside the logos, beside one
 * speaker or under two; on a speaker-led slide a narrower row (360 by 48), the label over the
 * logos, beside the speaker in the left column.
 */
const PARTNER_ROW = { width: 520, height: 52, labelled: 52, gap: 32 };
const PARTNER_ROW_SIDE = { width: 360, height: 48, labelled: 48, gap: 32 };

/**
 * The box the partners are sized against: the identifier's, its area shared out among them
 * (each partner then takes at most PARTNER_AREA_SHARE of its share), so the partners together
 * stay smaller than the identifier, however many there are.
 */
function partnerShare(ctx, box) {
  const n = Math.max(1, Array.isArray(ctx.assets.partners) ? ctx.assets.partners.length : 0);
  return { width: box.width / Math.sqrt(n), height: box.height / Math.sqrt(n) };
}

/** The speakers the slide names, in order, at most MAX_SPEAKERS, each with a name. */
const speakersOf = (brief) => (Array.isArray(brief.speakers) ? brief.speakers : [])
  .filter((s) => s && String(s.name ?? '').trim())
  .slice(0, MAX_SPEAKERS);

/** One speaker: the name, then the role and the affiliation, each on its own line. */
function speaker(s, twoTone, i = 0) {
  const name = twoTone ? twoToneName(s.name) : esc(s.name);
  return `<div class="speaker"><div class="sp-name"${editAttr(`speakers[${i}].name`)}>${name}</div>${s.role ? `<div class="sp-role"${editAttr(`speakers[${i}].role`)}>${esc(s.role)}</div>` : ''}${s.affiliation ? `<div class="sp-aff"${editAttr(`speakers[${i}].affiliation`)}>${esc(s.affiliation)}</div>` : ''}</div>`;
}

/**
 * The event top right: its name, then the date and the venue. On a Section slide the unit's
 * name, when given, is a label over it (the Section's identifier is already its lockup).
 */
function event(ctx) {
  const { brief } = ctx;
  const label = brief.unit && ctx.profile.identifiers.length ? `<div class="unit-label"${editAttr('unit')}>${esc(brief.unit)}</div>` : '';
  const rows = rowsHtml([['calendar', brief.date, 'date'], ['pin', brief.venue, 'venue']].filter(([, t]) => t));
  return `<div class="event">${label}<div class="event-title"${editAttr('eventTitle')}>${esc(brief.eventTitle)}</div><div class="rows">${rows}</div></div>`;
}

/**
 * The title in its fit box: three lines at its size; it shrinks no lower than `floor` px, so
 * at the zoom floor (0.94) it is still about 96 px.
 */
const title = (brief, max, floor) => fit(max, 'title', headline(brief.title), 'h1', floor, 'title');

/**
 * The page every treatment shares; `cls` names the treatment, `side` and `deco` draw the art.
 * A speaker-led slide (`side`, one speaker) sets the event top right in the photo's column,
 * with the photo filling what is left below it, so the title and the speaker have the left
 * column's full height and nothing on the right can run into the photo. A slide whose speakers
 * stand on a band across the foot (`footEvent`) sets the event on that band, right of one
 * speaker, so the band is balanced and the header holds the identifier alone. Two speakers
 * fill the band themselves, and partners take its right side, so then the event stays top
 * right.
 */
function page(ctx, { cls, lg, deco = '', bgTone, side = '', twoTone = false, titleBox = [380, 104], footEvent = false }) {
  const { brief } = ctx;
  const speakers = speakersOf(brief);
  const kicker = brief.kicker ? `<div class="kicker"${editAttr('kicker')}>${esc(brief.kicker)}</div>` : '';
  const sub = brief.subtitle ? fit(108, 'sub', esc(brief.subtitle), 'p', 36, 'subtitle') : '';
  const partners = partnerCard(ctx, partnerShare(ctx, lg.box), side ? PARTNER_ROW_SIDE : PARTNER_ROW);
  const eventInFoot = footEvent && speakers.length < 2 && !partners;
  const bg = bgTone && ctx.assets?.background?.src ? backgroundBackdrop(ctx, bgTone, { autoMode: 'atmosphere' }) : deco;
  return `<main class="piece slide ${cls}${side ? ' has-side' : ''}${bg !== deco ? ' has-bg' : ''}">
  ${bg}${side ? `<div class="side-col"><div class="aside">${event(ctx)}</div>${side}</div>` : ''}
  <header class="top">${lg.html}${lockup(ctx, lg)}${side || eventInFoot ? '' : event(ctx)}</header>
  <section class="body">${kicker}${title(brief, ...titleBox)}${sub}</section>
  <section class="foot n-${speakers.length}"><div class="speakers">${speakers.map((s, i) => speaker(s, twoTone, i)).join('')}</div>${eventInFoot ? event(ctx) : ''}${partners}</section>
</main>`;
}

// ------------------------------------------------------------------ Section

/** Navy ground, one blue bloom, the title in white and the speaker under a gold rule. */
const navy = (ctx) => page(ctx, { cls: 'sl-navy', lg: sectionLogo(ctx), deco: '<div class="bloom b1"></div><div class="bloom b2"></div>', bgTone: 'sectionNavy' });

/** The Section wash, the title in deep blue, a navy feature band across the foot: the speaker left, the event right. */
const light = (ctx) => page(ctx, { cls: 'sl-light', lg: sectionLogo(ctx), deco: '<div class="glow g1"></div><div class="glow g2"></div>', bgTone: 'sectionLight', footEvent: true });

/**
 * The cut-out (or an ExCom headshot, framed) in an ExCom gradient arch, the name in two tones.
 * For one speaker (treatments.js oneSpeaker): the photo is theirs.
 */
function sectionSpeaker(ctx) {
  const framed = onGradient(ctx);
  const side = `<div class="arch excom"><div class="photo-box${framed ? ' framed' : ''}">${sectionPhotoImg(ctx)}</div></div>`;
  return page(ctx, { cls: 'sl-navy sl-speaker', lg: sectionLogo(ctx), deco: '<div class="bloom b3"></div>', bgTone: 'sectionNavy', side, twoTone: true, titleBox: [340, 102] });
}

// ------------------------------------------------------------------ master

/** Pale grey with soft glows, the title in Dark Blue, a deep IEEE Blue feature band across the foot: the speakers left, the event right. */
const feature = (ctx) => page(ctx, { cls: 'm-light m-feature', lg: masterLogo(ctx), deco: '<div class="glow g1"></div><div class="glow g2"></div>', bgTone: 'masterLight', footEvent: true });

/** Dark Blue lit by an IEEE Blue glow and a Cyan ring, the title in white. */
const glow = (ctx) => page(ctx, { cls: 'm-dark m-glow', lg: masterLogo(ctx), deco: '<div class="glow g1"></div><div class="glow g2"></div><div class="deco ring r1"></div><div class="deco ring r2"></div>', bgTone: 'masterDark' });

/** A cut-out rises from a soft disc; an ordinary photo is cropped to a circle at its focal point. */
function masterSpeaker(ctx) {
  const cut = isCutoutPhoto(ctx);
  const photo = cut ? `<div class="disc"></div><div class="cut">${masterPhotoImg(ctx)}</div>` : `<div class="round">${masterPhotoImg(ctx)}</div>`;
  const side = `<div class="portrait${cut ? ' is-cut' : ''}">${photo}</div>`;
  return page(ctx, { cls: 'm-light m-speaker', lg: masterLogo(ctx), deco: '<div class="glow g1"></div><div class="glow g2"></div>', bgTone: 'masterLight', side, titleBox: [340, 102] });
}

/** Builders by profile id, then treatment id. */
export const builders = {
  'ieee-sri-lanka-section': { navy, light, speaker: sectionSpeaker },
  'ieee-master': { feature, glow, speaker: masterSpeaker },
};
