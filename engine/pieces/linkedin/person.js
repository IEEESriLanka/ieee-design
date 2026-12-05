// The person card: a speaker, an appointment or a feature on one person. The photo stands on
// the right, the words on the left. Section treatments put the cut-out on the ExCom gradient
// and set the name in two tones, as the flyer does; master treatments accept an ordinary
// photo, framed, and never use the gradient. Each builder takes the build context from
// index.js and returns the <main> markup.

import { esc, editAttr, headline, fit, icon, twoToneName, onGradient, sectionPhotoImg, isCutoutPhoto, masterPhotoImg } from '../flyer/parts.js';
import { sectionLogo, masterLogo, partnerCard, kicker } from './frame.js';

/**
 * The copy every person treatment shares, escaped. A card is read at half size, so under the
 * name and role it carries one supporting line, not two: the event (its title, date, time or
 * venue) when the brief names one, since a speaker card is about the talk; the affiliation
 * only when there is no event. With a talk, the event is its row of date, time and venue only:
 * the topic says what it is, and a line is cut rather than every line shrunk.
 */
function copy(ctx) {
  const { brief } = ctx;
  const label = brief.topicLabel !== '' ? `<div class="topic-label">${esc(brief.topicLabel ?? 'Speaking on')}</div>` : '';
  const event = eventLine(ctx, !brief.topic);
  // With a talk the card leaves the event title out; it says so, so no typed text vanishes
  // unseen (buildPiece warnings, the studio's "Worth a look").
  if (brief.topic && brief.eventTitle && Array.isArray(ctx.warnings)) {
    ctx.warnings.push(`eventTitle: this card shows the talk, so it leaves out the event title (${brief.eventTitle}); name the event in your post`);
  }
  return {
    kicker: kicker(brief),
    role: `<div class="role"${editAttr('role')}>${esc(brief.role)}</div>`,
    aff: brief.affiliation && !event ? `<div class="aff"${editAttr('affiliation')}>${esc(brief.affiliation)}</div>` : '',
    event,
    topic: brief.topic ? `<div class="topic">${label}${fit(84, 'topic-title', headline(brief.topic), 'div', 22, 'topic')}</div>` : '',
  };
}

/** The event under the person: its title (when `titled`) and one row of date, time and venue. */
function eventLine(ctx, titled) {
  const { brief } = ctx;
  const parts = [['calendar', brief.date, 'date'], ['clock', brief.time, 'time'], ['pin', brief.venue, 'venue']].filter(([, v]) => v);
  const title = titled && brief.eventTitle;
  if (!title && !parts.length) return '';
  const row = parts.map(([i, t, field]) => `<span class="drow">${icon(i)}<span${editAttr(field)}>${esc(t)}</span></span>`).join('');
  // The first line a full card leaves out (data-cut): the topic says what the talk is.
  // The fields it shows, so the studio can name each one if a full card leaves it out.
  const fields = title ? 'eventTitle event' : 'event';
  return `<div class="event-line" data-cut="1" data-cut-field="${fields}">${title ? `<div class="event-title"${editAttr('eventTitle')}>${esc(title)}</div>` : ''}${row ? `<div class="event-row">${row}</div>` : ''}</div>`;
}

// ------------------------------------------------------------------ Section

/** The cut-out, or an ExCom headshot framed (photoOnGradient), for a gradient ground. */
const sectionPhoto = (ctx) => `<div class="photo-box${onGradient(ctx) ? ' framed' : ''}">${sectionPhotoImg(ctx)}</div>`;

function arch(ctx) {
  const c = copy(ctx);
  const lg = sectionLogo(ctx);
  return `<main class="piece linkedin sl-arch has-side">
  <div class="side arch excom">${sectionPhoto(ctx)}</div>
  <header class="top">${lg.html}</header>
  <section class="body">
    ${c.kicker}
    <div class="who">${fit(124, 'name', twoToneName(ctx.brief.name), 'div', 40, 'name')}${c.role}${c.aff}</div>
    ${c.topic}${c.event}
  </section>
  ${partnerCard(ctx, lg, 'narrow')}
</main>`;
}

function card(ctx) {
  const c = copy(ctx);
  const lg = sectionLogo(ctx);
  return `<main class="piece linkedin sl-light sl-card has-side">
  <div class="glow g1"></div><div class="glow g2"></div>
  <div class="side excard excom">${sectionPhoto(ctx)}</div>
  <header class="top">${lg.html}</header>
  <section class="body">
    ${c.kicker}
    <div class="who">${fit(124, 'name', twoToneName(ctx.brief.name), 'div', 40, 'name')}${c.role}${c.aff}</div>
    ${c.topic}${c.event}
  </section>
  ${partnerCard(ctx, lg, 'narrow')}
  <div class="strip"></div>
</main>`;
}

// ------------------------------------------------------------------ master

/** A cut-out rises from a soft disc; an ordinary photo is cropped to a circle. */
function portrait(ctx) {
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const cut = isCutoutPhoto(ctx);
  const photo = cut ? `<div class="disc"></div><div class="cut">${masterPhotoImg(ctx)}</div>` : `<div class="round">${masterPhotoImg(ctx)}</div>`;
  return `<main class="piece linkedin m-light m-portrait has-side">
  <div class="glow g1"></div><div class="glow g2"></div>
  <div class="side portrait${cut ? ' is-cut' : ''}">${photo}</div>
  <header class="top">${lg.html}</header>
  <section class="body">
    ${c.kicker}
    <div class="who">${fit(124, 'name', esc(ctx.brief.name), 'div', 40, 'name')}${c.role}${c.aff}</div>
    ${c.topic}${c.event}
  </section>
  ${partnerCard(ctx, lg, 'narrow')}
</main>`;
}

/** A cut-out stands in an IEEE Blue panel; an ordinary photo fills it, rounded. */
function stage(ctx) {
  const c = copy(ctx);
  const lg = masterLogo(ctx);
  const cut = isCutoutPhoto(ctx);
  return `<main class="piece linkedin m-dark m-stage has-side">
  <div class="glow g1"></div><div class="glow g2"></div>
  <div class="side stage${cut ? ' is-cut' : ' framed'}">${masterPhotoImg(ctx)}</div>
  <header class="top">${lg.html}</header>
  <section class="body">
    ${c.kicker}
    <div class="who">${fit(124, 'name', esc(ctx.brief.name), 'div', 40, 'name')}${c.role}${c.aff}</div>
    ${c.topic}${c.event}
  </section>
  ${partnerCard(ctx, lg, 'narrow')}
</main>`;
}

/** Builders by profile id, then treatment id. */
export const builders = {
  'ieee-sri-lanka-section': { arch, card },
  'ieee-master': { portrait, stage },
};
