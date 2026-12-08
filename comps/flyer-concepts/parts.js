// Small helpers the concept comps share. Plain ES module, no Node APIs.

/** Escapes text for HTML content and attribute values. */
export const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Splits a title into two lines at the word break that best balances their length, for a
 * two-tone title. A single word stays on one line.
 * @param {string} text
 * @returns {string[]}
 */
export function splitTwo(text) {
  const words = String(text).trim().split(/\s+/);
  if (words.length < 2) return [words.join(' ')];
  let best = 1;
  let bestGap = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const gap = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (gap < bestGap) [best, bestGap] = [i, gap];
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

/**
 * A font size, in px, at which the longest line fits a width: Open Sans ExtraBold at tight
 * tracking averages about 0.57 em a character. Capped at `max`.
 */
export function fitSize(lines, width, max, em = 0.57) {
  const longest = Math.max(...lines.map((l) => l.length), 1);
  return Math.min(max, Math.floor(width / (longest * em)));
}

/** A four-point sparkle as an SVG path centred on (x, y), with arm length r. */
export function sparkle(x, y, r) {
  const k = r * 0.2;
  return `M${x} ${y - r}C${x + k * 0.4} ${y - k} ${x + k} ${y - k * 0.4} ${x + r} ${y}C${x + k} ${y + k * 0.4} ${x + k * 0.4} ${y + k} ${x} ${y + r}C${x - k * 0.4} ${y + k} ${x - k} ${y + k * 0.4} ${x - r} ${y}C${x - k} ${y - k * 0.4} ${x - k * 0.4} ${y - k} ${x} ${y - r}Z`;
}

/** Rounds to two decimals, for compact SVG coordinates. */
export const r2 = (n) => Math.round(n * 100) / 100;
