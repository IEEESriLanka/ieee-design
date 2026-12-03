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
 * A display headline, escaped, with each word of one or two characters bound to the next by
 * a no-break space ("for a great" never breaks after "a", "13 March" stays together), and
 * the last two words of a headline of four or more words kept together, so no line holds one
 * word alone.
 * The CSS balances the lines (text-wrap: balance); this keeps short words off the line ends.
 */
export function headline(s) {
  let t = String(s ?? '').trim().replace(/\s+/g, ' ').replace(/(?<=^|\s)(\S{1,2}) +(?=\S)/g, '$1 ');
  // No widow: in a headline of four or more words, the last two stay together. (With three,
  // balancing alone picks the better split; binding would strand the first word.)
  const words = t.split(' ');
  if (words.length >= 4 && words[words.length - 1].length <= 10) t = `${words.slice(0, -1).join(' ')} ${words[words.length - 1]}`;
  return esc(t);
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
 * @param {object} ctx the build context (index.js)
 * @param {{width: number, height?: number, layout?: 'horizontal'|'stacked', cls?: string, align?: 'start'|'center'}} slot
 * @returns {{html: string, box: {width: number, height: number}, clear: number}}
 */
export function logo(ctx, { width, height = Infinity, layout = 'horizontal', cls = 'logo', align = 'start' }) {
  const { profile, ground, assets, base } = ctx;
  const rule = profile.logo.clearSpace[ctx.medium ?? 'screen'];
  const sized = (aspect) => {
    const w = Math.min(width, height * aspect);
    return { width: round(w), height: round(w / aspect) };
  };
  if (profile.identifiers.length) {
    const file = sectionIdentifier(profile, ground, layout);
    const [iw, ih] = IDENTIFIER_SIZE[layout];
    const box = sized(iw / ih);
    const clear = round(clearSpace(box.height, rule));
    const src = `${base}engine/profiles/${profile.id}/identifiers/${encodeURIComponent(file.file)}`;
    return {
      html: `<img class="${cls}" src="${esc(src)}" alt="${esc(profile.name)}" data-clear="${clear}" style="width:${box.width}px;height:${box.height}px">`,
      box,
      clear,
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

/** CSS object-position for a photo's focal point, {x, y} from 0 to 1. */
export function focalPosition(photo, fallback = '50% 40%') {
  const f = photo?.focal;
  if (f && typeof f.x === 'number' && typeof f.y === 'number') return `${round(f.x * 100)}% ${round(f.y * 100)}%`;
  return fallback;
}
