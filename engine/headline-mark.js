// What the headline binding (engine/pieces/flyer/parts.js headline()), the page script
// (engine/pieces/index.js) and the lone word check (engine/checks.js) share: the mark a headline
// starts with, and one way of counting a word. Plain ES module, no Node or DOM APIs.

/**
 * The mark headline() puts before its text: an HTML comment, which has no box, matches no
 * selector and is left out of the export's clone, so it changes nothing drawn.
 */
export const HEADLINE_MARK = 'headline';

/** A word of this many letters or digits or fewer, alone on a line of a headline, reads as stranded. */
export const LONE_WORD_MAX = 6;

const SEGMENTER = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;

/**
 * A string's graphemes: what a reader counts as one character. A Sinhala or Tamil letter with
 * its vowel sign or virama is one, as is a Latin letter with a combining accent. Without
 * Intl.Segmenter, a mark or a joiner stays with the character before it.
 * @param {string} s
 * @returns {string[]}
 */
export function graphemes(s) {
  const t = String(s ?? '');
  if (SEGMENTER) return [...SEGMENTER.segment(t)].map((g) => g.segment);
  const out = [];
  for (const c of t) {
    if (out.length && /[\p{M}‌‍]/u.test(c)) out[out.length - 1] += c;
    else out.push(c);
  }
  return out;
}

/** How many graphemes of a word hold a letter or a digit (punctuation is not counted). */
export const letterCount = (word) => graphemes(word).filter((g) => /[\p{L}\p{N}]/u.test(g)).length;

/**
 * Whether a word is short enough to read as stranded alone on a line: LONE_WORD_MAX letters or
 * digits or fewer, counted as graphemes, and at least one. headline() binds by this test and
 * inspectPage reports by it.
 * @param {string} word
 */
export function shortWord(word) {
  const n = letterCount(word);
  return n > 0 && n <= LONE_WORD_MAX;
}
