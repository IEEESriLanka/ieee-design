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

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const title = (w) => w.charAt(0).toUpperCase() + w.slice(1);

/**
 * The parts of a written date, in either order: "Saturday, 13 March 2027", "13 March 2027",
 * "Sat 13 Mar", "March 13, 2027". Month and weekday names may be full or three letters.
 * Anything it cannot find is an empty string, so a concept can always fall back to the
 * text as written.
 * @param {string} text
 * @returns {{weekday: string, day: string, month: string, monthShort: string, year: string}}
 */
export function parseDate(text) {
  const words = String(text ?? '').toLowerCase().match(/[a-z]+|\d+/g) ?? [];
  const out = { weekday: '', day: '', month: '', monthShort: '', year: '' };
  for (const w of words) {
    if (/^\d{4}$/.test(w)) out.year ||= w;
    else if (/^\d{1,2}$/.test(w) && Number(w) >= 1 && Number(w) <= 31) out.day ||= String(Number(w));
    else if (w.length >= 3) {
      const m = MONTHS.find((n) => n.startsWith(w) && (w.length === 3 || w === n || (w.length === 4 && n === 'september')));
      const d = WEEKDAYS.find((n) => n.startsWith(w) && (w.length === 3 || w === n));
      if (m && !out.month) out.month = title(m);
      else if (d && !out.weekday) out.weekday = title(d);
    }
  }
  out.monthShort = out.month.slice(0, 3);
  return out;
}

/**
 * Lines for a title: the split into n lines (1 to `most`) that gives the largest type size
 * fitting `width` and `height`, each split balanced so its longest line is as short as it
 * can be. Returns the lines and the size.
 * @param {string} text
 * @param {{width: number, height: number, max: number, most?: number, lh?: number, em?: number}} box
 */
export function fitLines(text, { width, height, max, most = 3, lh = 0.98, em = 0.57 }) {
  const words = String(text).trim().split(/\s+/);
  let best = { lines: [words.join(' ')], size: 0 };
  for (let n = 1; n <= Math.min(most, words.length); n += 1) {
    const lines = balance(words, n);
    const size = Math.min(fitSize(lines, width, max, em), Math.floor(height / (n * lh)));
    if (size > best.size + 2) best = { lines, size };
  }
  return best;
}

/** Splits words into n lines so that the longest line is as short as it can be. */
function balance(words, n) {
  if (n <= 1) return [words.join(' ')];
  let best = null;
  let bestLen = Infinity;
  for (let i = 1; i <= words.length - n + 1; i += 1) {
    const head = words.slice(0, i).join(' ');
    const rest = balance(words.slice(i), n - 1);
    const len = Math.max(head.length, ...rest.map((l) => l.length));
    if (len < bestLen) [best, bestLen] = [[head, ...rest], len];
  }
  return best;
}

/** WCAG relative luminance of a 6 digit hex colour. */
export function luminance(hex) {
  const c = String(hex).replace('#', '').match(/../g).map((h) => {
    const v = parseInt(h, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** WCAG contrast ratio of two 6 digit hex colours. */
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/**
 * Type on a theme ground: the first of `inks` that holds `min` contrast (WCAG) on every one
 * of `grounds`, else the ink whose worst case is best. Grounds and inks are 6 digit hexes.
 * @param {string[]} grounds
 * @param {string[]} inks
 * @param {number} [min]
 * @returns {string}
 */
export function inkOn(grounds, inks, min = 4.5) {
  const worst = (ink) => Math.min(...grounds.map((g) => contrast(g, ink)));
  return inks.find((ink) => worst(ink) >= min) ?? [...inks].sort((a, b) => worst(b) - worst(a))[0];
}

/**
 * A glow for white type on a dark theme ground: the brightest glow shade on which white
 * still holds AA (`core`), the next one down (`mid`), as custom property names without the
 * `--t-` prefix, and the core's hex. Teal's brightest shade cannot hold white, so its glow
 * starts one step darker; with none that holds, the glow is the deep itself.
 * @param {{deep: string, glowDark: string[]}} theme
 * @returns {{core: string, mid: string, hex: string}}
 */
export function darkGlow(theme) {
  const ok = [0, 3, 1, 4, 2].filter((i) => contrast(theme.glowDark[i], '#FFFFFF') >= 4.5);
  const name = (i) => (i === undefined ? 'deep' : `glow-dark-${i}`);
  return { core: name(ok[0]), mid: name(ok[1]), hex: ok.length ? theme.glowDark[ok[0]] : theme.deep };
}

/**
 * The first tone of a two-tone title on a light ground, as a custom property name: the
 * deep, unless the second tone already is the deep (teal, whose on-light colour is its
 * deep), when the first line steps down to the dark footer colour so the two still differ.
 * @param {{deep: string}} theme
 * @param {string} tone the second tone's hex
 */
export const leadTone = (theme, tone) => (tone.toUpperCase() === theme.deep.toUpperCase() ? 'footer-dark' : 'deep');
