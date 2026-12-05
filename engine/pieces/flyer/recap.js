// The recap flyer: photographs first, the logo, one line of thanks. The photos form a
// full-bleed wall (engine/wall.js): edge to edge, thin gutters, no frames, no captions.
// Section treatments are ported from the ieee.lk flyer engine (handbook/flyer/templates.mjs,
// recapFlyer); master treatments are new. The full-bleed blocks keep the class names
// inspectPage and the page script know (wall-area, wall-tile, navy-band, thanks-head).
// Each builder takes the build context from index.js and returns the <main> markup.

import { esc, editAttr, headline, fit, focalPosition, logo, partnerBand, PARTNER_BAND } from './parts.js';
import { wallLayout } from '../../wall.js';

const GUTTER = 8;

/** The photos, their aspects, and the height the partner band takes. */
function photosOf(ctx) {
  const photos = Array.isArray(ctx.assets.photos) ? ctx.assets.photos : [];
  return {
    photos,
    aspects: photos.map((p) => (p.width && p.height ? p.width / p.height : 1.5)),
    bandH: ctx.assets.partners?.length ? PARTNER_BAND : 0,
  };
}

const photoTags = (rects, photos) => rects.map((r) => {
  const p = photos[r.index];
  return `<img class="wall-photo" style="left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;object-position:${focalPosition(p)}" src="${esc(p.src)}" alt="">`;
}).join('\n    ');

// ------------------------------------------------------------------ Section

function wall(ctx) {
  const { brief, width, height, size } = ctx;
  const { photos, aspects, bandH } = photosOf(ctx);
  const lg = logo(ctx, { width: 360 });
  // The title tile: wide enough for the logo and its clear space, tall enough for three lines.
  const reserve = { width: 500, height: size === 'story' ? 520 : 440 };
  const { photos: rects, tile } = wallLayout(aspects, { width, height: height - bandH, gutter: GUTTER, reserve });
  const t = tile ?? { w: reserve.width, h: reserve.height };
  return `<main class="flyer wall">
  <section class="wall-area" style="height:${height - bandH}px">
    ${photoTags(rects, photos)}
    <div class="wall-tile" style="left:0;top:0;width:${t.w}px;height:${t.h}px">${lg.html}${fit(t.h - 60 - lg.box.height - 56 - 60, 'tile-title', headline(brief.title), 'div', undefined, 'title')}</div>
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function band(ctx) {
  const { brief, width, height, size } = ctx;
  const { photos, aspects, bandH } = photosOf(ctx);
  const lg = logo(ctx, { width: 300 });
  const bandHeight = size === 'story' ? 420 : 340;
  const wallH = height - bandHeight - bandH;
  const { photos: rects } = wallLayout(aspects, { width, height: wallH, gutter: GUTTER });
  return `<main class="flyer wall band-recap">
  <section class="wall-area" style="height:${wallH}px">
    ${photoTags(rects, photos)}
  </section>
  <section class="navy-band" style="height:${bandHeight}px">
    <div class="nb-left">${lg.html}</div>
    <i class="nb-rule"></i>
    <div class="nb-right">${fit(170, 'nb-title', headline(brief.title), 'div', undefined, 'title')}${brief.thanks ? fit(90, 'nb-thanks', esc(brief.thanks), 'div', undefined, 'thanks') : ''}${brief.date ? `<div class="nb-date"${editAttr('date')}>${esc(brief.date)}</div>` : ''}</div>
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function thanks(ctx) {
  const { brief, width, height, size } = ctx;
  const { photos, aspects, bandH } = photosOf(ctx);
  const lg = logo(ctx, { width: 430 });
  const headH = size === 'story' ? 720 : 560;
  const wallH = height - headH - bandH;
  const { photos: rects } = wallLayout(aspects, { width, height: wallH, gutter: GUTTER });
  // The thank-you is the hero. A title that already opens with it is not repeated in the line
  // under it; the event's name (eventTitle) and the date stand there instead.
  const word = brief.headline ?? 'Thank you';
  const plain = (t) => String(t ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const repeats = plain(brief.title).startsWith(plain(word));
  const line = [[repeats ? 'eventTitle' : 'title', repeats ? brief.eventTitle : brief.title], ['date', brief.date]].filter(([, v]) => v).map(([k, v]) => `<span${editAttr(k)}>${esc(v)}</span>`).join(' &#183; ');
  return `<main class="flyer light thanks-recap">
  <div class="glow g1"></div>
  <section class="thanks-head" style="height:${headH}px">
    ${lg.html}
    <div class="thanks-word">${esc(word)}</div>
    ${brief.thanks ? fit(110, 'thanks-line', esc(brief.thanks), 'div', undefined, 'thanks') : ''}
    ${line ? `<div class="thanks-title">${line}</div>` : ''}
  </section>
  <section class="wall-area white-gutter" style="height:${wallH}px">
    ${photoTags(rects, photos)}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

// ------------------------------------------------------------------ master

function masterWall(ctx) {
  const { brief, width, height, size } = ctx;
  const { photos, aspects, bandH } = photosOf(ctx);
  const lg = logo(ctx, { width: 360, height: 90 });
  // Wide enough for a four-word title to set in two lines beside the logo's column.
  const reserve = { width: 560, height: size === 'story' ? 540 : 460 };
  const { photos: rects, tile } = wallLayout(aspects, { width, height: height - bandH, gutter: GUTTER, reserve });
  const t = tile ?? { w: reserve.width, h: reserve.height };
  const date = brief.date ? `<div class="tile-date"${editAttr('date')}>${esc(brief.date)}</div>` : '';
  // Room for the title: the tile less its top padding, the logo, two gaps, the date and the bar.
  const room = t.h - 56 - lg.box.height - 40 - (date ? 40 + 26 - 16 : 0) - 50;
  return `<main class="flyer m-recap m-wall">
  <section class="wall-area" style="height:${height - bandH}px">
    ${photoTags(rects, photos)}
    <div class="wall-tile" style="left:0;top:0;width:${t.w}px;height:${t.h}px">${lg.html}${fit(room, 'tile-title', headline(brief.title), 'div', undefined, 'title')}${date}</div>
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function caption(ctx) {
  const { brief, width, height, size } = ctx;
  const { photos, aspects, bandH } = photosOf(ctx);
  const lg = logo(ctx, { width: 400, height: 100 });
  const headH = size === 'story' ? 740 : 600;
  const wallH = height - headH - bandH;
  const { photos: rects } = wallLayout(aspects, { width, height: wallH, gutter: GUTTER });
  return `<main class="flyer m-recap m-caption">
  <section class="thanks-head" style="height:${headH}px">
    ${lg.html}
    <div class="kicker headline">${esc(brief.headline ?? 'Thank you')}</div>
    ${fit(size === 'story' ? 300 : 200, 'cap-title', headline(brief.title), 'div', undefined, 'title')}
    ${brief.thanks ? fit(90, 'thanks-line', esc(brief.thanks), 'div', undefined, 'thanks') : ''}
    ${brief.date ? `<div class="cap-date"${editAttr('date')}>${esc(brief.date)}</div>` : ''}
  </section>
  <section class="wall-area" style="height:${wallH}px">
    ${photoTags(rects, photos)}
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

function masterBand(ctx) {
  const { brief, width, height, size } = ctx;
  const { photos, aspects, bandH } = photosOf(ctx);
  const lg = logo(ctx, { width: 280, height: 90 });
  const bandHeight = size === 'story' ? 440 : 360;
  const wallH = height - bandHeight - bandH;
  const { photos: rects } = wallLayout(aspects, { width, height: wallH, gutter: GUTTER });
  return `<main class="flyer m-recap m-band">
  <section class="wall-area" style="height:${wallH}px">
    ${photoTags(rects, photos)}
  </section>
  <section class="navy-band" style="height:${bandHeight}px">
    <div class="nb-left">${lg.html}</div>
    <i class="nb-rule"></i>
    <div class="nb-right">${fit(130, 'nb-title', headline(brief.title), 'div', undefined, 'title')}${brief.thanks ? fit(110, 'nb-thanks', esc(brief.thanks), 'div', undefined, 'thanks') : ''}${brief.date ? `<div class="nb-date"${editAttr('date')}>${esc(brief.date)}</div>` : ''}</div>
  </section>
  ${partnerBand(ctx, lg.box)}
</main>`;
}

/** Builders by profile id, then treatment id. */
export const builders = {
  'ieee-sri-lanka-section': { wall, band, thanks },
  'ieee-master': { wall: masterWall, caption, band: masterBand },
};
