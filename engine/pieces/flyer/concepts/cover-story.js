// Cover story (spec 6.2, row 4): a magazine cover: masthead, one cover photo, cover lines.
// The unit's name is set as the masthead (else the kicker the brief sets), the event's photo
// (its background image) is the cover, and the event is the cover story: its title and
// standfirst sit on a white cover-line block that cuts up into the photo, under a short rule
// in the theme's second colour. The date is the cover's round burst sticker, in the theme's
// third colour where it holds AA type, and the QR sits in the corner where a magazine carries
// its barcode. With no photo, the cover is the theme's own art: a deep panel lit by its glow,
// with fine rings.
//
// Print safe: flat opaque fills only; the photo is an <img>, cropped by object-fit; the cover
// art is an opaque radial gradient that ends exactly on --t-deep.
//
// Sizes: the post (1080 x 1350) is the approved comp, with the date burst moved clear of the
// masthead (it touched the masthead's last letter): it now hangs on the cover's top corner
// under the masthead's rules. The story (1080 x 1920) is its own composition: a taller cover,
// a larger masthead up the edge, the burst and the cover lines larger. A partner band (150 px)
// lifts the cover lines clear of it, the cover giving up the height (`coverLayout`).
//
// Variation axes (4 variants): the masthead across the top (0, 1) or up the left edge
// (2, 3); the cover photo full bleed (even) or framed with a mat and a fine rule (odd).
//
// The person render: the speaker is the cover story. The cover is the speaker's photo (an
// ordinary photo is cropped to the cover; a cut-out stands in the cover art, cropped at the
// bust by the cover's frame, with the head clear of the cover-line block), the name is the cover
// line with the role under it, the talk is the standfirst, the event and its time and place
// sit at the foot of the cover lines (masthead across the top) and the date is the burst.
// The masthead is the unit, else the kicker the brief sets, as for the event.
import { contrast, fitLines, inkOn, leadTone, parseDate, r2 } from './parts.js';
import { esc, focalPosition } from '../../../parts.js';
import { INK, linkSegments, toneHtml, toneSize, twoTone } from './type.js';
import { nameTone, photoKind } from './people.js';

const W = 1080;
const MX = 72;
// A masthead's line height (0.86) is tighter than a title's, so its glyphs hang further below
// its last line box: a quarter of its size, which its fit box allows.
const MAST_INK = 0.3;

/** The masthead word: the unit's name without its leading "IEEE", upper case. */
export const mastheadOf = (text) => String(text ?? '').replace(/^IEEE\s+/i, '').trim().toUpperCase();

/**
 * The masthead's lines and size in a box: one line unless two set it at least 30 per cent
 * larger, since a masthead reads best as one line.
 */
function mastFit(word, width, height, max = 220) {
  const box = { width, height, max, lh: 0.88, em: 0.72 };
  const one = fitLines(word, { ...box, most: 1 });
  const two = fitLines(word, { ...box, most: 2 });
  return two.size > one.size * 1.3 ? two : one;
}

/**
 * Where the cover's parts sit, from the flyer's height, the partner band's (0 with none), the
 * variant, the masthead word ('' for none) and the height the cover lines need. Every y is px
 * from the top of the flyer.
 * @param {number} height 1350 (post) or 1920 (story)
 * @param {number} band the partner band's height, or 0
 * @param {number} variant 0 to 3
 * @param {string} word the masthead
 * @param {number|((width: number) => number)} [need] the cover lines' least height, or that
 *   height for the cover lines' width; the cover gives up height for it
 */
export function coverLayout(height, band, variant, word, need = 420) {
  const story = height > 1350;
  const across = variant < 2 || !word;
  const framed = variant % 2 === 1;
  const logoTop = story ? 120 : 64;
  const logoH = 64;
  const footBottom = height - (band ? band + 64 : story ? 120 : 72);
  const R = story ? 132 : 116;
  let mast;
  let col;
  if (across) {
    if (word) {
      const f = mastFit(word, W - 2 * MX, story ? 220 : 196);
      const y = (story ? 236 : 164) + Math.ceil(f.size * 0.26);
      const h = Math.round(f.lines.length * f.size * 0.86);
      mast = { across, lines: f.lines, size: f.size, y, h, rulesBottom: y + h + 31 };
    } else {
      mast = { across, lines: [], size: 0, y: 0, h: 0, rulesBottom: logoTop + logoH + 21 };
    }
    col = { x: MX, right: W - MX, photoTop: mast.rulesBottom + 27 };
  } else {
    // Up the left edge from the foot (64 px above a partner band) to the top margin.
    const foot = band ? height - band - 64 : height - MX;
    const f = mastFit(word, foot - MX, 186, 210);
    const depth = Math.round(f.lines.length * f.size * 0.86);
    mast = { across, lines: f.lines, size: f.size, depth, foot, length: foot - MX, rulesRight: 56 + depth + 31 };
    // Turned up the edge, the masthead's text boxes (the font's ascent and descent, wider than
    // its 0.86 line) reach a quarter of its size past each side of its block: the column, and
    // the logo's clear space with it, start clear of that, with room for the logo to shift
    // left by its file's transparent margin (the page script sets its mark on the column).
    col = { x: 56 + depth + Math.max(72, Math.ceil(0.26 * f.size) + 72), right: W - MX, photoTop: story ? 250 : 170 };
  }
  // The cover's foot, raised when the cover lines need the room (a partner band, long copy).
  const cut = framed ? -16 : 120;
  const sideH = across ? 0 : (story ? 172 : 136) + 56;
  let photoBottom = across ? (story ? (framed ? 1180 : 1240) : framed ? 820 : 880) : story ? (framed ? 1140 : 1180) : framed ? 760 : 800;
  const linesW = (across ? 704 - MX : framed ? col.right - col.x + 22 - 22 : 620 - 22) - 40;
  const least = typeof need === 'function' ? need(linesW) : need;
  const short = least - (footBottom - sideH - (photoBottom - cut + 44));
  if (short > 0) photoBottom = Math.max(col.photoTop + (story ? 420 : 260), photoBottom - short);
  const photo = framed
    ? { x: col.x + 16, y: col.photoTop + 16, w: col.right - col.x - 32, h: photoBottom - col.photoTop - 32 }
    : across
      ? { x: 0, y: col.photoTop, w: W, h: photoBottom - col.photoTop }
      : { x: col.x - 22, y: col.photoTop, w: W - col.x + 22, h: photoBottom - col.photoTop };
  const mat = framed ? { x: col.x, y: col.photoTop, w: col.right - col.x, h: photoBottom - col.photoTop } : null;
  // The date burst: under the masthead's rules on the cover's top corner (masthead across the
  // top), or on the cover's right side (masthead up the edge).
  const sticker = across
    ? { cx: (framed ? col.right : W - MX) - R + 34, cy: mast.rulesBottom + 14 + R, r: R }
    : { cx: col.right - R + 34, cy: col.photoTop + (story ? 300 : 230), r: R };
  const lines = across
    ? { x: 0, y: photoBottom - cut, w: 704, pad: MX }
    : { x: col.x - 22, y: photoBottom - cut, w: framed ? col.right - col.x + 22 : 620, pad: 22 };
  return { story, across, framed, logoTop, logoH, footBottom, mast, col, photoBottom, photo, mat, sticker, lines, linesW, linesTop: lines.y + 44, sideH };
}

/** A round burst: `k` shallow points between radii r and r * 0.92. */
function burst(cx, cy, r, k = 28) {
  const pts = [];
  for (let i = 0; i < 2 * k; i += 1) {
    const a = (Math.PI * i) / k;
    const rr = i % 2 ? r * 0.92 : r;
    pts.push(`${r2(cx + rr * Math.sin(a))},${r2(cy - rr * Math.cos(a))}`);
  }
  return pts.join(' ');
}

/**
 * The sticker's fill and type: the third colour, then the primary, then the deep, whichever
 * first holds white or deep type at AA. Returns custom property names, never a new hex.
 */
function stickerColours(theme) {
  for (const fill of ['third', 'primary', 'deep']) {
    const hex = theme[fill];
    if (contrast(hex, '#FFFFFF') >= 4.5) return { fill, ink: 'white' };
    if (fill !== 'deep' && contrast(hex, theme.deep) >= 4.5) return { fill, ink: 'deep' };
  }
  return { fill: 'deep', ink: 'white' };
}

const ART = [[0, 'glow-dark-0'], [0.45, 'glow-dark-3'], [0.75, 'glow-dark-2'], [1, 'deep']];

/**
 * Where the speaker's cut-out stands in the cover, from the cover's layout: the figure's box
 * inside the photo (`fx`, `ft`, `fw`, `fh`, px from the photo's corner) and the head, as the
 * sample cut-out has it (centred at a third of the figure's height, a sixth of its width in
 * radius), in page px. The cover lines' block cuts into the photo's foot, so the shoulders are
 * set at four fifths of the cover that shows, the head clear of the burst and the masthead.
 * @param {ReturnType<typeof coverLayout>} L
 */
export function coverFigure(L) {
  const ph = L.photo;
  const shown = Math.min(ph.h, L.lines.y - ph.y);
  const fh = Math.round(shown * 1.34);
  const fw = Math.round(fh * 0.8);
  const ft = Math.round(shown * 0.03);
  // Centred at 40 per cent of the cover's width, moved left (to 28 per cent at most) until the
  // head clears the burst by 16 px.
  let at = 0.4;
  const head = (a) => ({ cx: ph.x + Math.round(ph.w * a - fw / 2) + fw / 2, cy: ph.y + ft + 0.325 * fh, r: 0.1875 * fw });
  const clear = (h) => Math.hypot(h.cx - L.sticker.cx, h.cy - L.sticker.cy) >= L.sticker.r + h.r + 16;
  while (at > 0.28 && !clear(head(at))) at = Math.round((at - 0.02) * 100) / 100;
  const fx = Math.round(ph.w * at - fw / 2);
  return { fx, ft, fw, fh, shown, at, head: head(at) };
}

/** The cover art: a deep panel lit from `at` (fractions of its box) with fine rings. */
const artSvg = (ph, at) => `<svg viewBox="0 0 ${ph.w} ${ph.h}" width="${ph.w}" height="${ph.h}" preserveAspectRatio="none">
<defs><radialGradient id="cs-art" gradientUnits="userSpaceOnUse" cx="${r2(ph.w * at.x)}" cy="${r2(ph.h * at.y)}" r="${r2(Math.max(ph.w, ph.h) * 0.8)}">${ART.map(([o, v]) => `<stop offset="${o}" style="stop-color: var(--t-${v})"/>`).join('')}</radialGradient></defs>
<rect fill="url(#cs-art)" x="0" y="0" width="${ph.w}" height="${ph.h}"/>
${[0.16, 0.28, 0.4, 0.52].map((k) => `<circle class="cs-art-ring" cx="${r2(ph.w * at.x)}" cy="${r2(ph.h * at.y)}" r="${r2(Math.max(ph.w, ph.h) * k)}"/>`).join('')}
</svg>`;

function render(cctx) {
  const { copy: c, theme, edit, fit, headline, height: H } = cctx;
  const person = cctx.template === 'person';
  // What the cover lines say: the event's title and description, or the speaker's name and talk.
  const desc = person ? c.topic : c.description;
  const descPath = person ? 'topic' : 'description';
  const hasWhen = person ? Boolean(c.eventTitle || c.time || c.venue) : Boolean(c.time || c.venue);
  const story = H > 1350;
  const framed = cctx.variant % 2 === 1;
  // The masthead: the unit, else the kicker the brief sets; with neither, the cover has none.
  // A speaker's kicker is a longer phrase more often than an event's ("Distinguished keynote
  // speaker"): it is the masthead only when it fits a masthead (20 letters), else it is the label
  // over the name.
  const fromUnit = Boolean(mastheadOf(c.unit));
  const kickWord = mastheadOf(c.kicker);
  const word = fromUnit ? mastheadOf(c.unit) : !person || kickWord.length <= 20 ? kickWord : '';
  const mastPath = fromUnit ? 'unit' : 'kicker';
  const kickerLine = (fromUnit && c.kicker) || (person && !word && c.kicker);
  const d = parseDate(c.date);
  // The masthead and the title's second tone: the primary where it holds AA on the page and the
  // cover lines, else the deep (teal's primary is 3.33:1); the first tone steps down to match.
  const tone = inkOn(['#FFFFFF', ...theme.glowLight], [theme.primary, theme.deep]);
  const label = inkOn(['#FFFFFF'], [theme.onLight, theme.deep]);
  const sc = stickerColours(theme);

  // What the cover lines need at their width: the rule, a kicker, the title at a good size
  // on the lines it takes there, the standfirst on its lines and (masthead across) the when
  // and where. The cover gives up height for them.
  const fs = story ? { stand: 30, val: 28, title: 120, good: 96 } : { stand: 26, val: 24, title: 96, good: 80 };
  const across0 = cctx.variant < 2 || !word;
  const linesOf = (text, size, em, width) => Math.max(1, Math.ceil((String(text ?? '').length * size * em) / width));
  const standLines = (width) => Math.min(story ? 5 : 4, linesOf(desc, fs.stand, 0.5, width));
  const standMaxAt = (width) => (desc ? Math.ceil(fs.stand * 1.42 * standLines(width) + INK * fs.stand) : 0);
  // The speaker's event is a tracked label that may take lines (about 0.92 em a character); the
  // event's own is its time, one line.
  const labelHAt = (width) => (person ? (c.eventTitle ? Math.min(3, linesOf(c.eventTitle, story ? 19 : 16, 0.92, width)) * (story ? 26 : 21) + 8 : 0) : (c.time ? 28 : 0));
  const whenHAt = (width) => (hasWhen ? Math.ceil(labelHAt(width) + fs.val * 1.3 * 2 + INK * fs.val) + 26 : 0);
  // The when and where sit in the cover lines with the masthead across the top; up the edge the
  // event's stand in the foot's row, the speaker's count here too (their label may take lines).
  const whenFor = (width) => (across0 || person ? whenHAt(width) : 0);
  const kickH = kickerLine ? 44 : 0;
  const roleH = person && c.role ? Math.ceil(fs.val * 1.3 * 2 + INK * fs.val) + 14 : 0;
  // The speaker's name is set big, given names over the surname: two lines at a size worth the room.
  const nameLines = person ? Math.min(2, String(c.name ?? '').trim().split(/\s+/).length) : 0;
  const titleNeed = (width) => (person
    ? Math.ceil(nameLines * 0.96 * fs.good + INK * fs.good)
    : Math.ceil((Math.min(4, linesOf(c.title, fs.good, 0.57, width)) + (c.accent ? 1 : 0)) * 0.96 * fs.good + INK * fs.good));
  const need = (width) => 40 + kickH + titleNeed(width) + roleH + (desc ? standMaxAt(width) + 24 : 0) + whenFor(width);
  const L = coverLayout(H, cctx.band, cctx.variant, word, need);
  const standMax = standMaxAt(L.linesW);
  const { mast, col, lines: box } = L;
  const lg = cctx.logo({ height: L.logoH, align: 'start' });

  // The cover: the photo (or the theme's cover art), its mat when framed, and the white block
  // the cover lines cut up into it with.
  const ph = L.photo;
  const place = (r) => `left: ${r.x}px; top: ${r.y}px; width: ${r.w}px; height: ${r.h}px`;
  const mat = L.mat ? `<i class="deco cs-mat" style="${place(L.mat)}"></i>` : '';
  const kind = person ? photoKind(c) : c.photo ? 'photo' : 'none';
  let photo;
  if (kind === 'cutout') {
    // The speaker stands in the cover art, the bust cropped by the cover's frame. The cover
    // lines' block cuts into the photo's foot, so the shoulders are set at four fifths of the
    // cover that shows (the sample cut-out's head is at a third of its height, its shoulders
    // at about 58 per cent), the head clear of the sticker and the masthead.
    const f = coverFigure(L);
    photo = `<div class="cs-photo cs-fig" style="${place(ph)}">${artSvg(ph, { x: f.at, y: 0.4 })}<img src="${esc(c.photo.src)}" alt="${esc(c.name ?? '')}"${edit('photo')} style="left: ${f.fx}px; top: ${f.ft}px; width: ${f.fw}px; height: ${f.fh}px"></div>`;
  } else if (kind === 'photo') {
    photo = `<img class="cs-photo" style="${place(ph)}; object-position: ${focalPosition(c.photo, person ? '50% 25%' : '50% 50%')}" src="${esc(c.photo.src)}" alt=""${edit(person ? 'photo' : 'background')}>`;
  } else {
    photo = `<div class="deco cs-art" style="${place(ph)}" aria-hidden="true">${artSvg(ph, { x: 0.7, y: 0.35 })}</div>`;
  }
  const panel = L.framed ? '' : `<i class="deco cs-panel" style="left: ${box.x}px; top: ${box.y}px; width: ${box.w}px; height: ${L.photoBottom - box.y + 2}px"></i>`;

  // The header: the logo, and the month and year as the cover's dateline.
  const dateline = [d.month, d.year].filter(Boolean).join(' ');
  const header = `<header class="top start cs-top" style="padding: ${L.logoTop}px 0 0 ${col.x - MX}px">${lg.html}${dateline ? `<p class="label cs-dateline" style="padding-left: ${lg.clear}px"${edit('date')}>${esc(dateline)}</p>` : ''}</header>`;

  const vars = `--cs-tone: ${tone}; --cs-lead: var(--t-${leadTone(theme, tone)}); --cs-label: ${label}`;

  // The masthead, across the top (in the flow, under the logo) or up the left edge.
  const mastLines = mast.lines.map((l) => `<span>${esc(l)}</span>`).join('');
  let head = '';
  let flowBottom = L.logoTop + L.logoH;
  if (word && L.across) {
    head = `<section class="cs-head" style="margin-top: ${mast.y - flowBottom}px; ${vars}">
  ${fit(mast.h + MAST_INK * mast.size, 'cs-mast', mastLines, 'h2', undefined, mastPath).replace('<h2 class="cs-mast"', `<h2 class="cs-mast" style="font-size: ${mast.size}px; height: ${mast.h}px"`)}
  <i class="cs-rules"></i>
</section>`;
    flowBottom = mast.rulesBottom;
  } else if (word) {
    const len = mast.length;
    head = `${fit(mast.depth + MAST_INK * mast.size, 'cs-mast cs-up', mastLines, 'h2', undefined, mastPath).replace('<h2 class="cs-mast cs-up"', `<h2 class="cs-mast cs-up" style="${vars}; left: ${56 + mast.depth}px; top: ${mast.foot}px; width: ${len}px; max-width: ${len}px; height: ${mast.depth}px; font-size: ${mast.size}px; transform: rotate(-90deg) translateY(-${mast.depth}px)"`)}
<i class="cs-rules cs-rules-up" style="left: ${56 + mast.depth + 22}px; top: ${MX}px; height: ${len}px"></i>`;
  }

  // The cover lines: the rule, a kicker (when the unit is the masthead), the two-tone title,
  // the standfirst and, with the masthead across the top, the when and where.
  const sideH = L.sideH;
  const linesW = L.linesW;
  const room = L.footBottom - sideH - L.linesTop;
  const titleMax = Math.max(80, room - 40 - kickH - roleH - (standMax ? standMax + 24 : 0) - (L.across ? whenHAt(linesW) : 0));
  const tl = person ? nameTone(c.name, { first: 'cs-l1', second: 'cs-tone' }) : twoTone(c, { first: 'cs-l1', second: 'cs-tone' });
  const size = toneSize(tl.lines, { width: linesW, height: titleMax, max: (L.across ? fs.title : fs.title + 8) * (person ? 1.45 : 1), most: 3 });
  const title = fit(titleMax + INK * size, 'hero cs-title', toneHtml(tl, edit, headline), 'h1', undefined, person ? 'name' : c.accent ? undefined : 'title');
  const kicker = kickerLine ? `<p class="label cs-kicker"${edit('kicker')}>${esc(c.kicker)}</p>` : '';
  const stand = desc ? fit(standMax, 'cs-stand', esc(desc), 'p', undefined, descPath) : '';
  const role = person && c.role ? fit(Math.ceil(fs.val * 1.3 * 2 + INK * fs.val), 'cs-role', esc(c.role), 'p', undefined, 'role') : '';
  const valMax = (n) => Math.ceil(fs.val * 1.3 * n + INK * fs.val);
  // The event's when and where: its time (a label) over its venue; the speaker's: the event's
  // name (a label) over the time and the venue.
  const whenLabel = person ? (c.eventTitle ? `<p class="label"${edit('eventTitle')}>${esc(c.eventTitle)}</p>` : '') : c.time ? `<p class="label"${edit('time')}>${esc(c.time)}</p>` : '';
  const value = person
    ? [c.time && `<span${edit('time')}>${esc(c.time)}</span>`, c.venue && `<span${edit('venue')}>${esc(c.venue)}</span>`].filter(Boolean).join('<i class="cs-dot"></i>')
    : '';
  const when = hasWhen
    ? `<div class="cs-when">${whenLabel}${person ? (value ? `<p class="cs-venue cs-facts">${value}</p>` : '') : c.venue ? fit(valMax(2), 'cs-venue', esc(c.venue), 'p', undefined, 'venue') : ''}</div>`
    : '';
  const qr = c.qr ? `<div class="cs-qr"${edit('qr')}><img src="${esc(c.qr.src)}" alt=""></div>` : '';
  const cta = c.cta ? `<p class="cs-cta"${edit('cta')}>${esc(c.cta)}</p>` : '';
  const link = c.link ? `<p class="cs-link"${edit('link')}>${linkSegments(c.link, 'cs-seg')}</p>` : '';
  let foot;
  if (L.across) {
    const side = qr || cta || link ? `<div class="cs-side">${qr}${cta}${link}</div>` : '';
    foot = `<section class="cs-foot cs-across" style="margin-top: ${L.linesTop - flowBottom}px; margin-bottom: ${H - L.footBottom - 56}px; ${vars}; --cs-title: ${size}px">
  <div class="cs-lines" style="width: ${linesW}px"><i class="cs-rule"></i>${kicker}${title}${role}${stand}${when}</div>
  ${side}
</section>`;
  } else {
    const act = [c.cta && `<span${edit('cta')}>${esc(c.cta)}</span>`, c.link && `<span${edit('link')}>${linkSegments(c.link, 'cs-seg')}</span>`].filter(Boolean).join('  ·  ');
    const fact = when || act ? `<div class="cs-fact">${when}${act ? `<p class="cs-act">${act}</p>` : ''}</div>` : '';
    const row = fact || qr ? `<div class="cs-row">${fact}${qr}</div>` : '';
    foot = `<section class="cs-foot cs-edge" style="margin-top: ${L.linesTop - flowBottom}px; margin-bottom: ${H - L.footBottom - 56}px; padding-left: ${col.x - MX}px; ${vars}; --cs-title: ${size}px">
  <div class="cs-lines" style="width: ${linesW}px"><i class="cs-rule"></i>${kicker}${title}${role}${stand}</div>
  ${row}
</section>`;
  }

  // The date burst: the weekday, the day and the month, or the date as written.
  const st = L.sticker;
  const R = st.r;
  const inner = d.day && d.month
    ? `${d.weekday ? `<p class="label"${edit('date')}>${esc(d.weekday.slice(0, 3))}</p>` : ''}<p class="cs-d"${edit('date')}>${esc(d.day)}</p>${d.monthShort ? `<p class="cs-m"${edit('date')}>${esc(d.monthShort)}</p>` : ''}`
    : c.date ? fit(R * 1.1, 'cs-dtext', esc(c.date), 'p', undefined, 'date') : '';
  const sticker = inner
    ? `<div class="cs-sticker" style="left: ${st.cx - R}px; top: ${st.cy - R}px; width: ${2 * R}px; height: ${2 * R}px; --cs-fill: var(--t-${sc.fill}); --cs-ink: ${sc.ink === 'white' ? '#FFFFFF' : 'var(--t-deep)'}">
  <svg viewBox="0 0 ${2 * R} ${2 * R}" width="${2 * R}" height="${2 * R}" aria-hidden="true"><polygon class="cs-burst" points="${burst(R, R, R)}"/><circle class="cs-burst-ring" cx="${R}" cy="${R}" r="${R - 20}"/></svg>
  ${inner}
</div>`
    : '';

  return `${mat}
${photo}
${panel}
${header}
${head}
${foot}
${sticker}
${cctx.partners(lg.box)}`;
}

export const concept = {
  id: 'cover-story',
  name: 'Cover story',
  idea: 'A magazine cover: masthead, one cover photo, cover lines.',
  templates: ['event', 'person'],
  grounds: ['light'],
  needs: {},
  variants: 4,
  css: `
.flyer > .cs-photo { position: absolute; display: block; object-fit: cover; }
.flyer > .cs-fig { overflow: hidden; }
.cs-fig svg { position: absolute; left: 0; top: 0; }
.cs-fig img { position: absolute; display: block; max-width: none; object-fit: contain; object-position: 50% 0; }
.flyer > .deco.cs-mat { display: block; background: #FFFFFF; border: 2px solid var(--t-deep); }
.flyer > .deco.cs-panel { display: block; background: #FFFFFF; }
.cs-art-ring { fill: none; stroke: var(--t-border-dark); stroke-width: 1.5; }

.flyer.concept > .top.cs-top { align-items: center; }
.cs-dateline { margin-left: auto; text-align: right; color: var(--t-on-light); }

.cs-head { flex: none; width: 100%; display: flex; flex-direction: column; align-items: flex-start; }
.cs-mast { display: flex; flex-direction: column; align-items: flex-start; max-width: 100%; text-align: left; color: var(--cs-tone); font-weight: 800; letter-spacing: -.035em; line-height: .86; white-space: nowrap; }
.cs-mast span { display: block; }
.cs-rules { display: block; flex: none; width: 100%; height: 9px; margin-top: 22px; border-top: 4px solid var(--t-deep); border-bottom: 1.5px solid var(--t-deep); }
.flyer > .cs-up { position: absolute; max-width: none; transform-origin: 0 0; }
.flyer > .cs-rules-up { position: absolute; width: 9px; margin: 0; border: 0; border-left: 4px solid var(--t-deep); border-right: 1.5px solid var(--t-deep); }

.cs-foot { flex: 1 1 auto; width: 100%; display: flex; color: var(--t-deep); text-align: left; }
.cs-across { flex-direction: row; justify-content: space-between; align-items: stretch; }
.cs-edge { flex-direction: column; }
.cs-lines { flex: none; display: flex; flex-direction: column; align-items: flex-start; }
.cs-rule { display: block; flex: none; width: 120px; height: 10px; background: var(--t-second); }
.cs-kicker { margin-top: 26px; padding-left: 0; color: var(--cs-label); }
.cs-title { margin-top: 30px; font-size: var(--cs-title); color: var(--cs-lead); max-width: 100%; }
.cs-kicker + .cs-title { margin-top: 14px; }
.cs-title .cs-tone { color: var(--cs-tone); }
.cs-role { margin-top: 26px; max-width: 100%; font-size: 26px; font-weight: 700; line-height: 1.3; color: var(--cs-label); text-wrap: balance; }
.cs-stand { margin-top: 24px; max-width: 100%; font-size: 26px; line-height: 1.42; text-wrap: pretty; }
.cs-when { margin-top: auto; padding-top: 26px; display: flex; flex-direction: column; gap: 6px; max-width: 100%; }
.cs-when .label { padding-left: 0; font-size: 16px; color: var(--cs-label); }
.cs-venue { font-size: 24px; font-weight: 700; line-height: 1.3; text-wrap: balance; }
.cs-facts { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; }
.cs-dot { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--cs-label); }
.cs-side { flex: none; width: 268px; display: flex; flex-direction: column; justify-content: flex-end; align-items: flex-start; gap: 14px; }
.cs-cta { margin-top: 4px; font-size: 23px; font-weight: 700; line-height: 1.3; text-wrap: balance; }
.cs-link { font-size: 20px; font-weight: 600; line-height: 1.3; }
.cs-seg { white-space: nowrap; }
.cs-qr { flex: none; background: #FFFFFF; border: 2px solid var(--t-deep); padding: 8px; }
.cs-qr img { width: 116px; height: 116px; image-rendering: pixelated; }
.cs-row { margin-top: auto; display: flex; justify-content: space-between; align-items: flex-end; gap: 32px; }
.cs-fact { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.cs-fact .cs-when { margin-top: 0; padding-top: 0; }
.cs-act { font-size: 20px; font-weight: 600; line-height: 1.3; }

.cs-sticker { position: absolute; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: var(--cs-ink); }
.cs-sticker svg { position: absolute; left: 0; top: 0; }
.cs-sticker p { position: relative; }
.cs-sticker .label { font-size: 17px; padding-left: var(--track-label); }
.cs-d { margin: 4px 0 2px; font-size: 92px; font-weight: 800; letter-spacing: -.04em; line-height: .9; }
.cs-m { font-size: 24px; font-weight: 800; letter-spacing: .12em; padding-left: .12em; text-transform: uppercase; line-height: 1.1; }
.cs-dtext { max-width: 72%; font-size: 30px; font-weight: 800; line-height: 1.1; text-wrap: balance; }
.cs-burst { fill: var(--cs-fill); stroke: none; }
.cs-burst-ring { fill: none; stroke: var(--cs-ink); stroke-width: 2; stroke-dasharray: 2 7; stroke-linecap: round; }

.s-story .cs-dateline { font-size: 22px; }
.s-story .cs-stand { font-size: 30px; }
.s-story .cs-role { font-size: 30px; }
.s-story .cs-when .label { font-size: 19px; }
.s-story .cs-venue { font-size: 28px; }
.s-story .cs-side { width: 300px; }
.s-story .cs-cta { font-size: 27px; }
.s-story .cs-link { font-size: 23px; }
.s-story .cs-qr img { width: 156px; height: 156px; }
.s-story .cs-act { font-size: 23px; }
.s-story .cs-sticker .label { font-size: 20px; }
.s-story .cs-d { font-size: 106px; }
.s-story .cs-m { font-size: 28px; }
`,
  render,
};
