// Shared parts for every piece (and later Plan 2 documents): escaping, headlines, fit boxes,
// icons, the logo slot, partner bands and cards, person photo helpers, and PDF-safe background
// visual layers. Plain ES module, no Node or DOM APIs.

import { pickLogo, clearSpace, fitPartners } from './slots.js';
import { HEADLINE_MARK, shortWord, graphemes } from './headline-mark.js';

/** Height of the white partner band, when partners are supplied. */
export const PARTNER_BAND = 150;

/**
 * Intrinsic size of the Section's identifier files by layout, from the SVGs' own width and
 * height (tests/flyer.test.mjs checks them against the files).
 */
export const IDENTIFIER_SIZE = { horizontal: [7405, 1111], stacked: [3608, 2023] };

export const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The headline mark and the one way a word is counted (graphemes), shared with the page script
// and the lone word check (engine/headline-mark.js).
/**
 * The studio editor's mark: the brief path a drawn element holds (data-edit="speakers[0].name"),
 * in the rules' own path syntax (copyFields). An attribute only: it draws nothing.
 * @param {string} [path]
 */
export const editAttr = (path) => (path ? ` data-edit="${esc(path)}"` : '');

export { HEADLINE_MARK, LONE_WORD_MAX, shortWord, graphemes } from './headline-mark.js';

const NBSP = '\u00a0';
/** Characters counted as a reader counts them (graphemes), as shortWord counts. */
const chars = (w) => graphemes(w).length;

/**
 * A headline's plain text, bound with no-break spaces so no line can hold a short word alone at
 * either end.
 * @param {string} s
 */
export function bindHeadline(s) {
  const flat = String(s ?? '').trim().replace(/[^\S\u00a0]+/g, ' ');
  const words = flat.split(/[ \u00a0]/);
  const gaps = flat.match(/[ \u00a0]/g) ?? [];
  const t = words.map((w, i) => (i ? (gaps[i - 1] === ' ' && chars(words[i - 1]) <= 2 ? NBSP : gaps[i - 1]) + w : w)).join('');
  const runs = t.split(' ');
  const lone = (run) => !/\s/.test(run) && shortWord(run);
  const join = (i) => runs.splice(i, 2, `${runs[i]}${NBSP}${runs[i + 1]}`);
  if (runs.length >= 4 && chars(runs[runs.length - 1]) <= 10) join(runs.length - 2);
  else if (runs.length >= 2 && lone(runs[runs.length - 1])) join(runs.length - 2);
  if (runs.length >= 2 && lone(runs[0])) join(0);
  return runs.join(' ');
}

/**
 * A display headline, escaped and bound (bindHeadline), so no line starts or ends with a short
 * word alone. It starts with HEADLINE_MARK, so the page script balances its lines and
 * inspectPage checks them.
 * @param {string} s
 */
export function headline(s) {
  return `<!--${HEADLINE_MARK}-->${esc(bindHeadline(s))}`;
}

/**
 * A headline cut in two for a two-tone title, as plain bound text (bindHeadline), with `joint`
 * the space that stood at the cut.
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
  const balance = (k) => Math.abs(chars(part(0, k)) - chars(part(k)));
  let k = Math.ceil(words.length / 2);
  if (atBreak) {
    const breaks = joints.flatMap((j, i) => (j === ' ' ? [i + 1] : []));
    if (breaks.length) k = breaks.reduce((best, b) => (balance(b) < balance(best) ? b : best));
  }
  return { first: part(0, k), second: part(k), joint: joints[k - 1] };
}

/**
 * A title and its accent as one headline: the accent runs on after the title's last word,
 * bound to it by a no-break space.
 * @param {string} title
 * @param {string} [accent]
 */
export function titleAccent(title, accent) {
  const t = `<span class="tl"${editAttr('title')}>${headline(title)}</span>`;
  return accent ? `${t}&nbsp;<span class="accent"${editAttr('accent')}>${headline(accent)}</span>` : t;
}

/**
 * A date line that never leaves its year or month alone.
 * @param {string} s
 */
export function wholeDate(s) {
  const words = String(s ?? '').trim().split(/\s+/);
  const datePart = (w) => /^(\d{1,4}(st|nd|rd|th)?,?|[A-Za-z]{3,9}\.?,?)$/.test(w) && !/^(mon|tues|wednes|thurs|fri|satur|sun)day,?$/i.test(w);
  return words.reduce((out, w, i) => (i === 0 ? w : `${out}${datePart(words[i - 1]) && datePart(w) ? '\u00A0' : ' '}${w}`), '');
}

/**
 * Text the page script shrinks until it fits `max` px high (see pieces/index.js). `style` is
 * the box's own inline style (its starting font size, a margin), written as is after the class.
 */
export const fit = (max, cls, html, tag = 'div', floor, edit, style) => `<${tag} class="${cls}"${style ? ` style="${style}"` : ''}${floor ? ` data-fit-floor="${floor}"` : ''} data-fit="${Math.round(max)}"${editAttr(edit)}>${html}</${tag}>`;

const round = (n) => Math.round(n * 100) / 100;

/** Split "Dr. Jordan Example" into the first part and the surname, ExCom style. */
export function splitName(name) {
  const parts = String(name ?? '').trim().split(/\s+/);
  if (parts.length < 2) return { first: '', last: parts[0] ?? '' };
  return { first: parts.slice(0, -1).join(' '), last: parts[parts.length - 1] };
}

/** Two-letter initials for a speaker monogram fallback (skips titles like Dr. or Prof.). */
export function initials(name) {
  const parts = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter((w) => w && !/^(dr|prof|eng|mr|mrs|ms|rev|hon)\.?$/i.test(w));
  if (!parts.length) return 'SP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Whether a speaker's role marks them as the lead of a panel or event. */
export function isLeadRole(role) {
  return /\b(chair|co-chair|moderator|keynote|chief\s+guest|guest\s+of\s+honou?r|host|convenor)\b/i.test(String(role ?? ''));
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

/** Date, time and venue rows, as [icon, text, field], for the fields the brief has. */
export function detailRows(brief) {
  const rows = [];
  if (brief.date) rows.push(['calendar', brief.date, 'date']);
  if (brief.time) rows.push(['clock', brief.time, 'time']);
  if (brief.venue) rows.push(['pin', brief.venue, 'venue']);
  return rows;
}

export const rowsHtml = (rows, tag = 'div') => rows.map(([i, t, field]) => `<${tag} class="drow">${icon(i)}<span${editAttr(field)}>${esc(t)}</span></${tag}>`).join('');

/** The Section identifier file for a ground and layout: Original on light, White on dark. */
export function sectionIdentifier(profile, ground, layout = 'horizontal') {
  const variation = ground === 'dark' ? 'reversed-white' : 'full-colour';
  const file = profile.identifiers.find((f) => f.ground === ground && f.variation === variation && f.layout === layout && /^IEEE SL Logo\b/.test(f.file));
  if (!file) throw new Error(`no ${variation} ${layout} identifier in the ${profile.id} pack`);
  return file;
}

/** CSS px per mm: pieces are built at 96 px per inch. */
const PX_PER_MM = 96 / 25.4;

function printMinimum(ctx, drawnWidth) {
  const min = ctx.profile.logo.minWidth?.print?.mm;
  if (ctx.medium !== 'print' || !min || !Array.isArray(ctx.warnings)) return;
  const mm = drawnWidth / PX_PER_MM;
  if (mm >= min) return;
  ctx.warnings.push(`logo: print minimum rule, in the ${ctx.treatment} treatment your logo prints ${mm.toFixed(1)} mm wide, under the ${min} mm the brand asks for in print; a horizontal logo, wider than it is tall, prints larger in this slot`);
}

/**
 * Which lock-up of the Section identifier a slot takes: horizontal first, stacked only when
 * the slot cannot hold horizontal at its minimum width.
 */
export function sectionLayout(profile, medium, { width, height = Infinity }) {
  const m = profile.logo.minWidth?.[medium] ?? {};
  const min = m.mm ? m.mm * PX_PER_MM : (m.px ?? 0);
  const [iw, ih] = IDENTIFIER_SIZE.horizontal;
  return min <= width + 0.01 && min * (ih / iw) <= height + 0.01 ? 'horizontal' : 'stacked';
}

/** The logo slot for the treatment's ground. */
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
      html: `<img class="${cls}" src="${esc(src)}" alt="${esc(profile.name)}"${editAttr('logo')} data-clear="${clear}" style="width:${box.width}px;height:${box.height}px">`,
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
      html: `<div class="${cls} logo-placeholder on-${ground}"${editAttr('logo')} data-clear="${clear}" style="width:${width}px;height:${h}px"><span>${label}</span></div>`,
      box,
      clear,
    };
  }
  const aspect = file.width && file.height ? file.width / file.height : width / (Number.isFinite(height) ? height : width / 4);
  const box = sized(aspect);
  const clear = round(clearSpace(box.height, rule));
  printMinimum(ctx, box.width);
  return {
    html: `<img class="${cls}" src="${esc(file.src)}" alt=""${editAttr('logo')} data-clear="${clear}"${align === 'start' ? ' data-ink="start"' : ''} style="width:${box.width}px;height:${box.height}px">`,
    box,
    clear,
  };
}

/** The white partner band, only when partners are supplied. */
export function partnerBand(ctx, identifierBox, row = { width: 960, height: 80, labelled: 66, gap: 72 }) {
  const partners = Array.isArray(ctx.assets.partners) ? ctx.assets.partners : [];
  if (!partners.length) return '';
  const label = ctx.brief.partnersLabel ? `<div class="partners-label"${editAttr('partnersLabel')}>${esc(ctx.brief.partnersLabel)}</div>` : '';
  const band = { width: row.width, height: label ? row.labelled : row.height, gap: row.gap };
  const boxes = fitPartners(partners, band, identifierBox);
  const imgs = boxes.map((b, i) => `<img class="partner" src="${esc(partners[i].src)}" alt=""${editAttr(`partners[${i}]`)} style="left:${round(b.x)}px;top:${round(b.y)}px;width:${round(b.width)}px;height:${round(b.height)}px">`);
  const rules = boxes.slice(1).map((b) => `<i class="partners-rule" style="left:${round(b.x - band.gap / 2 - 1)}px"></i>`);
  return `<footer class="partners">${label}<div class="partners-row" style="width:${band.width}px;height:${band.height}px">${imgs.join('')}${rules.join('')}</div></footer>`;
}

/** The partners as a small white card inside the copy, only when supplied. */
export function partnerCard(ctx, identifierBox, row) {
  const partners = Array.isArray(ctx.assets.partners) ? ctx.assets.partners : [];
  if (!partners.length) return '';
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
export const sectionPhotoImg = (ctx) => `<img class="photo${onGradient(ctx) ? ' opaque' : ''}" src="${esc(ctx.assets.photo?.src ?? '')}" alt=""${editAttr('photo')}>`;

/** Master: a cut-out is preferred; an ordinary photo is framed instead. */
export const isCutoutPhoto = (ctx) => ctx.assets.photo?.cutout === true;

/** The master person photo tag. */
export function masterPhotoImg(ctx) {
  const src = esc(ctx.assets.photo?.src ?? '');
  return isCutoutPhoto(ctx)
    ? `<img class="photo" src="${src}" alt=""${editAttr('photo')}>`
    : `<img class="photo" src="${src}" alt=""${editAttr('photo')} style="object-position:${focalPosition(ctx.assets.photo, '50% 42%')}">`;
}

/**
 * Resolves how a background visual image renders for this treatment:
 *   - 'none' when no background asset is supplied (keeps all existing goldens byte-identical)
 *   - 'atmosphere': full-bleed opaque brand-toned backdrop (baked in studio/images.js, zero rgba/opacity)
 *   - 'banner': vivid full-colour editorial photo frame in document flow
 * @param {object} ctx
 * @param {'atmosphere'|'banner'} [autoMode] default when brief.backgroundStyle is omitted or 'auto'
 * @returns {'none'|'atmosphere'|'banner'}
 */
export function backgroundMode(ctx, autoMode) {
  if (!ctx.assets?.background?.src) return 'none';
  const pref = ctx.brief?.backgroundStyle;
  if (pref === 'atmosphere' || pref === 'banner') return pref;
  return autoMode ?? (ctx.ground === 'dark' ? 'atmosphere' : 'banner');
}

/**
 * Picks the pre-baked opaque brand-toned image source for the treatment's tone key, falling
 * back to the raw background src in pure Node unit tests.
 * @param {object} ctx
 * @param {'sectionNavy'|'sectionLight'|'masterDark'|'masterBlue'|'masterLight'} tone
 */
export function backgroundSrc(ctx, tone) {
  const bg = ctx.assets?.background;
  if (!bg?.src) return '';
  return bg.tones?.[tone] ?? bg.src;
}

/**
 * Full-bleed PDF-safe background backdrop (positioned absolute, ignored by flow/collision
 * checks). Returns empty string when no background is present or mode is not 'atmosphere'.
 * @param {object} ctx
 * @param {'sectionNavy'|'sectionLight'|'masterDark'|'masterBlue'|'masterLight'} tone
 * @param {{autoMode?: 'atmosphere'|'banner', cls?: string}} [opts]
 */
export function backgroundBackdrop(ctx, tone, { autoMode, cls = 'bg-backdrop' } = {}) {
  if (backgroundMode(ctx, autoMode) !== 'atmosphere') return '';
  const src = backgroundSrc(ctx, tone);
  const pos = focalPosition(ctx.assets.background, '50% 38%');
  return `<div class="deco ${cls}" aria-hidden="true"><img class="bg-img" src="${esc(src)}" alt=""${editAttr('background')} style="object-position:${pos}"></div>`;
}

/**
 * Crisp full-colour editorial photo hero frame (in normal flow so fitScript and inspectPage
 * measure it cleanly). Returns empty string when no background is present or mode is not 'banner'.
 * @param {object} ctx
 * @param {{autoMode?: 'atmosphere'|'banner', cls?: string}} [opts]
 */
export function backgroundBanner(ctx, { autoMode, cls = 'bg-banner' } = {}) {
  if (backgroundMode(ctx, autoMode) !== 'banner') return '';
  const bg = ctx.assets.background;
  const pos = focalPosition(bg, '50% 42%');
  return `<figure class="${cls}" aria-hidden="true"><img src="${esc(bg.src)}" alt=""${editAttr('background')} style="object-position:${pos}"></figure>`;
}
