// What the person concepts share: the date as a reader says it, the facts line, the photo's
// kind, a rough count of the lines a text takes and the monogram that stands in for a photo.
// Spotlight, Cover story, Split, Halo portrait and Quote each draw the speaker their own way;
// the copy they draw is the person brief's (conceptCopy): kicker, name, role, affiliation,
// topic, eventTitle, date, time, venue, year, quote and the photo. Plain ES module, no Node or
// DOM APIs.
import { esc } from '../../../parts.js';
import { initials, parseDate, str } from './parts.js';

/**
 * "Saturday, 13 March 2027" as the weekday and the date: ["Saturday", "13 March 2027"]. A date
 * with no weekday is ["", the date].
 * @param {string} [text]
 * @returns {[string, string]}
 */
export function dayAndDate(text) {
  const m = /^\s*([A-Za-z]+),\s*(.+)$/.exec(text ?? '');
  return m ? [m[1], m[2]] : ['', str(text)];
}

/** The date on one line, "Saturday 13 March 2027" (the comma after the weekday dropped). */
export const dateLine = (text) => dayAndDate(text).filter(Boolean).join(' ');

/** The year a person flyer shows: the brief's `year`, else the date's. */
export const yearOf = (c) => str(c.year) || parseDate(c.date).year;

/**
 * The speaker's photo as a concept can draw it: a cut-out (a transparent background, which
 * stands free of any frame), an ordinary photo (which needs a frame) or none.
 * @param {{photo?: {cutout?: boolean}}} c the concept copy
 * @returns {'cutout'|'photo'|'none'}
 */
export const photoKind = (c) => (!c.photo ? 'none' : c.photo.cutout === true ? 'cutout' : 'photo');

/**
 * Roughly how many lines `text` takes set at `size` px in a column `width` px wide, at an
 * average `em` per character. The page script settles the real count; this budgets for it.
 */
export const linesFor = (text, size, width, em = 0.53) => (text ? Math.max(1, Math.ceil((String(text).length * size * em) / width)) : 0);

/**
 * The date, time and venue as short facts with dots between them, each tagged for the editor.
 * One line (the paragraph is a flex row that may wrap), or with `stack` two rows: the date and
 * the time, then the venue, so a long line never leaves a dot at the end of its first line.
 * '' when the brief has none of them.
 * @param {object} c the concept copy
 * @param {(path?: string) => string} edit cctx.edit
 * @param {string} cls the paragraph's class; a row is `<cls>-row`
 * @param {{date?: boolean, stack?: boolean}} [o] date: false leaves the date out (the concept
 *   shows it elsewhere); stack: two rows
 */
export function factsLine(c, edit, cls, { date = true, stack = false } = {}) {
  const when = [
    date && c.date && `<span${edit('date')}>${esc(dateLine(c.date))}</span>`,
    c.time && `<span${edit('time')}>${esc(c.time)}</span>`,
  ].filter(Boolean);
  const where = c.venue ? `<span${edit('venue')}>${esc(c.venue)}</span>` : '';
  if (!when.length && !where) return '';
  if (stack) {
    const row = (parts) => (parts.length ? `<span class="${cls}-row">${parts.join('<i></i>')}</span>` : '');
    return `<p class="${cls} stack">${row(when)}${row(where ? [where] : [])}</p>`;
  }
  return `<p class="${cls}">${[...when, where].filter(Boolean).join('<i></i>')}</p>`;
}

/**
 * Whether the facts line is too long for one line of `width` px at `size` px type, at an
 * average 0.56 em a character (semi-bold), so it should stack.
 */
export function factsStack(c, size, width, { date = true } = {}) {
  const text = [date && c.date && dateLine(c.date), c.time, c.venue].filter(Boolean).join('   ');
  return text.length * size * 0.56 > width;
}

/**
 * A speaker's name as a two-tone title for `toneHtml` and `toneSize`: the given names on one
 * line in the first tone and the surname under them in the second. One word is one line.
 * @param {string} name
 * @param {{first: string, second: string}} cls the two tones' classes
 */
export function nameTone(name, { first, second }) {
  const words = str(name).split(/\s+/).filter(Boolean);
  // Each line is set alone on purpose (data-accent-line), so a short given name or surname alone
  // on its line is not a lone word.
  if (words.length < 2) return { lines: [{ text: words.join(' '), cls: first, own: true }], joint: ' ' };
  return { lines: [{ text: words.slice(0, -1).join(' '), cls: first, own: true }, { text: words[words.length - 1], cls: second, own: true }], joint: ' ' };
}

/**
 * The speaker's initials, for a circle that has no photo: HTML of one paragraph, or '' when
 * the name has none.
 * @param {string} name
 */
export const monogramText = (name) => esc(initials(name));
