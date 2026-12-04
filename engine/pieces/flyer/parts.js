// Parts every piece shares (the flyer's templates, and the poster's and later pieces' that
// import them from here): escaping, headlines, fit boxes, icons, the logo slot and the partner
// band. Plain ES module, no Node or DOM APIs. Ported in part from the ieee.lk flyer engine
// (handbook/flyer/templates.mjs); the logo slot replaces its whiteLogo.

import { pickLogo, clearSpace, fitPartners } from '../../slots.js';

/** Height of the white partner band, when partners are supplied. */
export const PARTNER_BAND = 150;

/**
 * Intrinsic size of the Section's identifier files by layout, from the SVGs' own width and
 * height (tests/flyer.test.mjs checks them against the files).
 */
export const IDENTIFIER_SIZE = { horizontal: [7405, 1111], stacked: [3608, 2023] };

export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The mark headline() puts before its text: an HTML comment, which has no box, matches no
 * selector and is left out of the export's clone, so it changes nothing drawn. The page script
 * (index.js) balances every marked headline and inspectPage (engine/checks.js) checks each one
 * for a short word alone on a line, so no template can leave either out.
 */
export const HEADLINE_MARK = 'headline';

/** A word of this many letters or digits or fewer, alone on a line of a headline, reads as stranded. */
export const LONE_WORD_MAX = 6;

/**
 * Whether a word is short enough to read as stranded alone on a line: LONE_WORD_MAX letters or
 * digits or fewer, and at least one. Marks (a Sinhala or Tamil vowel sign or virama) and
 * punctuation are not counted. inspectPage (engine/checks.js) uses this same test.
 * @param {string} word
 */
export function shortWord(word) {
  const n = String(word).replace(/[^\p{L}\p{N}]/gu, '').length;
  return n > 0 && n <= LONE_WORD_MAX;
}

const NBSP = '\u00a0';

/**
 * A headline's plain text, bound with no-break spaces so no line can hold a short word alone at
 * either end: each word of one or two characters is bound to the next ("for a great" never
 * breaks after "a", "13 March" stays together); in a headline of four or more breakable runs the
 * last two stay together when the last is ten characters or fewer; and in any headline of two
 * or more words a short last word (shortWord: "2026") is bound to the word before it and a
 * short first word to the word after it. "Unit awards 2026" so sets on one line, never with
 * "Unit" or the year alone. Only spaces change: a word, and every cluster in it, stays whole,
 * and a no-break space in the copy is kept.
 * @param {string} s
 */
export function bindHeadline(s) {
  const t = String(s ?? '').trim().replace(/[^\S\u00a0]+/g, ' ').replace(/(?<=^|\s)(\S{1,2}) +(?=\S)/g, `$1${NBSP}`);
  // The runs a line may break between, and whether one is a single short word.
  const runs = t.split(' ');
  const lone = (run) => !/\s/.test(run) && shortWord(run);
  const join = (i) => runs.splice(i, 2, `${runs[i]}${NBSP}${runs[i + 1]}`);
  // No widow: in a headline of four or more runs, the last two stay together. (With three,
  // balancing alone picks the better split, unless the last word is short.)
  if (runs.length >= 4 && runs[runs.length - 1].length <= 10) join(runs.length - 2);
  else if (runs.length >= 2 && lone(runs[runs.length - 1])) join(runs.length - 2);
  if (runs.length >= 2 && lone(runs[0])) join(0);
  return runs.join(' ');
}

/**
 * A display headline, escaped and bound (bindHeadline), so no line starts or ends with a short
 * word alone. It starts with HEADLINE_MARK, so the page script balances its lines (text-wrap:
 * balance, where the CSS sets no wrap style of its own) and inspectPage checks them.
 * @param {string} s
 */
export function headline(s) {
  return `<!--${HEADLINE_MARK}-->${esc(bindHeadline(s))}`;
}

/**
 * A headline cut in two for a two-tone title, as plain bound text (bindHeadline), with `joint`
 * the space that stood at the cut: ' ' where a line may break, else a no-break space, which the
 * caller puts back between the two parts. By default the cut falls after the middle word (the
 * first part takes the extra word of an odd count), for a title whose parts run on inline.
 * With `atBreak`, for a title set as two lines, it falls at the break the binding allows that
 * leaves the two parts nearest in length; a headline bound whole has none, so it stays one
 * line, cut after its middle word for the colour.
 * @param {string} s
 * @param {{atBreak?: boolean}} [opts]
 * @returns {{first: string, second: string, joint: string}}
 */
export function cutHeadline(s, { atBreak = false } = {}) {
  const t = bindHeadline(s);
  const words = t.split(/[ \u00a0]/);
  const joints = t.match(/[ \u00a0]/g) ?? [];
  if (words.length < 2) return { first: t, second: '', joint: '' };
  const part = (from, to = words.length) => words.slice(from, to).map((w, i) => (i ? joints[from + i - 1] + w : w)).join('');
  const balance = (k) => Math.abs(part(0, k).length - part(k).length);
  let k = Math.ceil(words.length / 2);
  if (atBreak) {
    const breaks = joints.flatMap((j, i) => (j === ' ' ? [i + 1] : []));
    if (breaks.length) k = breaks.reduce((best, b) => (balance(b) < balance(best) ? b : best));
  }
  return { first: part(0, k), second: part(k), joint: joints[k - 1] };
}

/**
 * A title and its accent as one headline: the accent runs on after the title's last word,
 * bound to it by a no-break space, so a short accent (a year) always sits with at least one
 * word, and the whole is balanced as one. For the pieces whose accent is not a line of its own
 * (the flyer's accent line, set apart on purpose, is marked data-accent-line instead).
 * @param {string} title
 * @param {string} [accent]
 */
export function titleAccent(title, accent) {
  const t = `<span class="tl">${headline(title)}</span>`;
  return accent ? `${t}&nbsp;<span class="accent">${headline(accent)}</span>` : t;
}

/**
 * A date line that never leaves its year or month alone: the spaces inside "19 February 2027"
 * (or "February 19, 2027") become no-break spaces. A break can still fall after a weekday
 * ("Friday, / 19 February 2027"). Plain text, escaped later (rowsHtml).
 * @param {string} s
 */
export function wholeDate(s) {
  const words = String(s ?? '').trim().split(/\s+/);
  const datePart = (w) => /^(\d{1,4}(st|nd|rd|th)?,?|[A-Za-z]{3,9}\.?,?)$/.test(w) && !/^(mon|tues|wednes|thurs|fri|satur|sun)day,?$/i.test(w);
  return words.reduce((out, w, i) => (i === 0 ? w : `${out}${datePart(words[i - 1]) && datePart(w) ? ' ' : ' '}${w}`), '');
}

/**
 * Text the page script shrinks until it fits `max` px high (see index.js), to half its size, or
 * to `floor` px when given (print pieces keep their type readable).
 */
export const fit = (max, cls, html, tag = 'div', floor) => `<${tag} class="${cls}"${floor ? ` data-fit-floor="${floor}"` : ''} data-fit="${Math.round(max)}">${html}</${tag}>`;

const round = (n) => Math.round(n * 100) / 100;

/** Split "Dr. Jordan Example" into the first part and the surname, ExCom style. */
export function splitName(name) {
  const parts = String(name ?? '').trim().split(/\s+/);
  if (parts.length < 2) return { first: '', last: parts[0] ?? '' };
  return { first: parts.slice(0, -1).join(' '), last: parts[parts.length - 1] };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** A day, month and weekday from free text like "Saturday, 7 November 2026", or null. */
export function parseDate(text) {
  const s = String(text ?? '');
  let day;
  let month;
  let m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([A-Za-z]{3,9})\b/);
  if (m && MONTHS.includes(m[2].slice(0, 3).toLowerCase())) [day, month] = [m[1], m[2]];
  else {
    m = s.match(/\b([A-Za-z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
    if (m && MONTHS.includes(m[1].slice(0, 3).toLowerCase())) [month, day] = [m[1], m[2]];
  }
  if (!day) return null;
  const weekday = s.match(/\b(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day\b/i)?.[0] ?? '';
  return { day: day.padStart(2, '0'), month: month.slice(0, 3).toUpperCase(), weekday };
}

// Line icons, drawn with opaque strokes.
const ICON = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  chevron: '<path d="M8 4l8 8-8 8"/>',
  ribbon: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14l-1.5 7 5-3 5 3-1.5-7"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
};
const SPARK = 'M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z';

export const icon = (name, cls = 'icon') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
export const spark = (cls = 'spark') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${SPARK}"/></svg>`;

/** Date, time and venue rows, as [icon, text], for the fields the brief has. */
export function detailRows(brief) {
  const rows = [];
  if (brief.date) rows.push(['calendar', brief.date]);
  if (brief.time) rows.push(['clock', brief.time]);
  if (brief.venue) rows.push(['pin', brief.venue]);
  return rows;
}

export const rowsHtml = (rows, tag = 'div') => rows.map(([i, t]) => `<${tag} class="drow">${icon(i)}<span>${esc(t)}</span></${tag}>`).join('');

/** The Section identifier file for a ground and layout: Original on light, White on dark. */
export function sectionIdentifier(profile, ground, layout = 'horizontal') {
  const variation = ground === 'dark' ? 'reversed-white' : 'full-colour';
  // The pack's flag banner is also full colour and horizontal; it is not the identifier.
  const file = profile.identifiers.find((f) => f.ground === ground && f.variation === variation && f.layout === layout && /^IEEE SL Logo\b/.test(f.file));
  if (!file) throw new Error(`no ${variation} ${layout} identifier in the ${profile.id} pack`);
  return file;
}

/** CSS px per mm: pieces are built at 96 px per inch. */
const PX_PER_MM = 96 / 25.4;

/**
 * On a print piece, a unit logo drawn narrower than the profile's print minimum (a square
 * badge in a wide, short slot) is worth a warning, not a refusal: the file is the unit's own
 * and the slot cannot grow. Recorded on ctx.warnings, which buildPiece returns.
 */
function printMinimum(ctx, drawnWidth) {
  const min = ctx.profile.logo.minWidth?.print?.mm;
  if (ctx.medium !== 'print' || !min || !Array.isArray(ctx.warnings)) return;
  const mm = drawnWidth / PX_PER_MM;
  if (mm >= min) return;
  ctx.warnings.push(`logo: print minimum rule, in the ${ctx.treatment} treatment your logo prints ${mm.toFixed(1)} mm wide, under the ${min} mm the brand asks for in print; a horizontal logo, wider than it is tall, prints larger in this slot`);
}

/**
 * Which lock-up of the Section identifier a slot takes. The horizontal one always, unless the
 * slot cannot hold it at the profile's minimum width for the medium (profile.logo.minWidth:
 * 22.225 mm in print, 100 px on screen) without passing the slot's height; then the stacked
 * one, which is narrower for its height. (The Section's rule, from Sachintha: horizontal
 * first, stacked where space is the issue.)
 * @param {object} profile
 * @param {'screen'|'print'} medium
 * @param {{width: number, height: number}} slot
 * @returns {'horizontal'|'stacked'}
 */
export function sectionLayout(profile, medium, { width, height = Infinity }) {
  const m = profile.logo.minWidth?.[medium] ?? {};
  const min = m.mm ? m.mm * PX_PER_MM : (m.px ?? 0);
  const [iw, ih] = IDENTIFIER_SIZE.horizontal;
  // A hundredth of a pixel for the mm to px rounding (22.225 mm is 84 px exactly on paper).
  return min <= width + 0.01 && min * (ih / iw) <= height + 0.01 ? 'horizontal' : 'stacked';
}

/**
 * The logo slot for the treatment's ground. The Section's identifier comes from its pack;
 * a master piece uses the unit's own file chosen with pickLogo. The file is never recoloured,
 * filtered, cropped or stretched: the box keeps the file's aspect and sits inside
 * `width` x `height`. Without a file for the ground, a marked placeholder fills the box.
 * `data-clear` carries the clear space the layout keeps: profile.logo.clearSpace for the
 * piece's medium (ctx.medium, 'screen' unless a print piece sets 'print').
 * A unit logo set on the left of a column (align 'start') is marked data-ink="start": the page
 * script shifts it left by its own transparent margin, so the mark, not the file's padding,
 * lines up with the copy. The clear space stays measured from the whole file.
 * The Section's identifier is horizontal wherever it fits (sectionLayout): the stacked file
 * only stands in when the slot is too narrow or too short for the horizontal one at the
 * profile's minimum width for the medium.
 * @param {object} ctx the build context (index.js)
 * @param {{width: number, height?: number, cls?: string, align?: 'start'|'center'}} slot
 * @returns {{html: string, box: {width: number, height: number}, clear: number, layout?: 'horizontal'|'stacked'}}
 */
export function logo(ctx, { width, height = Infinity, cls = 'logo', align = 'start' }) {
  const { profile, ground, assets, base } = ctx;
  const rule = profile.logo.clearSpace[ctx.medium ?? 'screen'];
  const sized = (aspect) => {
    const w = Math.min(width, height * aspect);
    return { width: round(w), height: round(w / aspect) };
  };
  if (profile.identifiers.length) {
    const layout = sectionLayout(profile, ctx.medium ?? 'screen', { width, height });
    const file = sectionIdentifier(profile, ground, layout);
    const [iw, ih] = IDENTIFIER_SIZE[layout];
    const box = sized(iw / ih);
    const clear = round(clearSpace(box.height, rule));
    const src = `${base}engine/profiles/${profile.id}/identifiers/${encodeURIComponent(file.file)}`;
    return {
      html: `<img class="${cls}" src="${esc(src)}" alt="${esc(profile.name)}" data-clear="${clear}" style="width:${box.width}px;height:${box.height}px">`,
      box,
      clear,
      layout,
    };
  }
  const files = Array.isArray(assets.logo) ? assets.logo : [];
  const file = pickLogo(files, ground);
  if (!file) {
    const h = Number.isFinite(height) ? height : Math.round(width / 4);
    const box = { width, height: h };
    const clear = round(clearSpace(h, rule));
    const label = files.length && ground === 'dark' ? 'Your reversed logo' : 'Your unit logo';
    return {
      html: `<div class="${cls} logo-placeholder on-${ground}" data-clear="${clear}" style="width:${width}px;height:${h}px"><span>${label}</span></div>`,
      box,
      clear,
    };
  }
  const aspect = file.width && file.height ? file.width / file.height : width / (Number.isFinite(height) ? height : width / 4);
  const box = sized(aspect);
  const clear = round(clearSpace(box.height, rule));
  printMinimum(ctx, box.width);
  return {
    html: `<img class="${cls}" src="${esc(file.src)}" alt="" data-clear="${clear}"${align === 'start' ? ' data-ink="start"' : ''} style="width:${box.width}px;height:${box.height}px">`,
    box,
    clear,
  };
}

/**
 * The white partner band, only when partners are supplied: up to six logos at a common
 * visual weight (fitPartners), each smaller than the identifier box, divided by hairlines.
 * @param {object} ctx
 * @param {{width: number, height: number}} identifierBox the logo slot's box
 * @param {{width: number, height: number, labelled: number, gap: number}} [row] the row of
 *   logos: its width, its height without and with a label above it, and the gap between logos
 *   (the flyer's by default)
 */
export function partnerBand(ctx, identifierBox, row = { width: 960, height: 80, labelled: 66, gap: 72 }) {
  const partners = Array.isArray(ctx.assets.partners) ? ctx.assets.partners : [];
  if (!partners.length) return '';
  const label = ctx.brief.partnersLabel ? `<div class="partners-label">${esc(ctx.brief.partnersLabel)}</div>` : '';
  const band = { width: row.width, height: label ? row.labelled : row.height, gap: row.gap };
  const boxes = fitPartners(partners, band, identifierBox);
  const imgs = boxes.map((b, i) => `<img class="partner" src="${esc(partners[i].src)}" alt="" style="left:${round(b.x)}px;top:${round(b.y)}px;width:${round(b.width)}px;height:${round(b.height)}px">`);
  const rules = boxes.slice(1).map((b) => `<i class="partners-rule" style="left:${round(b.x - band.gap / 2 - 1)}px"></i>`);
  return `<footer class="partners">${label}<div class="partners-row" style="width:${band.width}px;height:${band.height}px">${imgs.join('')}${rules.join('')}</div></footer>`;
}

/**
 * The partners as a small white card inside the copy, only when supplied (the LinkedIn card
 * and the slide cover): the white band above, cut to the width its logos take at their common
 * size, so the card hugs them and no gap opens after the label. It sits inside a wrapper
 * (.partner-card, the name inspectPage reports it by), so the page script and inspectPage
 * measure it like any other block (a bare .partners band would be a full-bleed footer to them).
 * @param {object} ctx
 * @param {{width: number, height: number}} identifierBox the logo slot's box
 * @param {{width: number, height: number, labelled: number, gap: number}} row the widest row
 */
export function partnerCard(ctx, identifierBox, row) {
  const partners = Array.isArray(ctx.assets.partners) ? ctx.assets.partners : [];
  if (!partners.length) return '';
  // The logos' size does not change when the row is cut to their own width (fitPartners takes
  // the smallest of the width, height and identifier limits, and the width one then equals it).
  const boxes = fitPartners(partners, row, identifierBox);
  const used = boxes.reduce((sum, b) => sum + b.width, 0) + row.gap * (boxes.length - 1);
  return `<div class="partner-card">${partnerBand(ctx, identifierBox, { ...row, width: Math.min(row.width, Math.ceil(used)) })}</div>`;
}

/** CSS object-position for a photo's focal point, {x, y} from 0 to 1. */
export function focalPosition(photo, fallback = '50% 40%') {
  const f = photo?.focal;
  if (f && typeof f.x === 'number' && typeof f.y === 'number') return `${round(f.x * 100)}% ${round(f.y * 100)}%`;
  return fallback;
}

/** A name in two tones, ExCom style: the first part, then the surname in its own span. */
export function twoToneName(name) {
  const { first, last } = splitName(name);
  return `${first ? `<span class="first">${esc(first)}</span> ` : ''}<span class="last">${esc(last)}</span>`;
}

/** Section: an ExCom headshot already on the gradient (photoOnGradient) is framed, not cut out. */
export const onGradient = (ctx) => ctx.brief.photoOnGradient === true;

/** The Section person photo tag: a cut-out, or (photoOnGradient) an opaque headshot, framed. */
export const sectionPhotoImg = (ctx) => `<img class="photo${onGradient(ctx) ? ' opaque' : ''}" src="${esc(ctx.assets.photo?.src ?? '')}" alt="">`;

/**
 * Master: a cut-out is preferred; an ordinary photo is framed (circle or rounded) instead,
 * never on the ExCom gradient. The studio sets assets.photo.cutout from the image probe.
 */
export const isCutoutPhoto = (ctx) => ctx.assets.photo?.cutout === true;

/**
 * The master person photo tag: a cut-out sits on its bottom edge, an ordinary photo is
 * cropped at its focal point.
 */
export function masterPhotoImg(ctx) {
  const src = esc(ctx.assets.photo?.src ?? '');
  return isCutoutPhoto(ctx)
    ? `<img class="photo" src="${src}" alt="">`
    : `<img class="photo" src="${src}" alt="" style="object-position:${focalPosition(ctx.assets.photo, '50% 42%')}">`;
}
