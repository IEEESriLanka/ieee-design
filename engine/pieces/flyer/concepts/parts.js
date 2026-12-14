// Small helpers the flyer concepts share (the modules in this folder). Plain ES module, no Node APIs.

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

/** The month a word names, full or three letters ("Sept" too), title case; '' when none. */
function monthOf(w) {
  if (!w || w.length < 3) return '';
  const m = MONTHS.find((n) => n.startsWith(w) && (w.length === 3 || w === n || (w.length === 4 && n === 'september')));
  return m ? title(m) : '';
}

/**
 * The parts of a written date, in either order: "Saturday, 13 March 2027", "13 March 2027",
 * "Sat 13th of Mar", "March 13, 2027". Month and weekday names may be full or three letters.
 * The day and the month are found together or not at all: only when the text holds exactly
 * one day number (1 to 31, one or two digits) and a month name sits next to it, as the
 * engine's own parseDate reads a date. A numeric or ISO date ("13/03/2027", "2027-03-13")
 * and a range ("13-14 March") give no day and no month, so a concept falls back to the date
 * as written rather than print a wrong or partial day. Anything it cannot find is an empty
 * string.
 * @param {string} text
 * @returns {{weekday: string, day: string, month: string, monthShort: string, year: string}}
 */
export function parseDate(text) {
  const words = String(text ?? '').toLowerCase().match(/[a-z]+|\d+/g) ?? [];
  const out = { weekday: '', day: '', month: '', monthShort: '', year: '' };
  const days = [];
  words.forEach((w, i) => {
    if (/^\d{4}$/.test(w)) out.year ||= w;
    else if (/^\d{1,2}$/.test(w) && Number(w) >= 1 && Number(w) <= 31) days.push(i);
    else if (w.length >= 3 && !monthOf(w) && !out.weekday) {
      const d = WEEKDAYS.find((n) => n.startsWith(w) && (w.length === 3 || w === n));
      if (d) out.weekday = title(d);
    }
  });
  if (days.length === 1) {
    const i = days[0];
    // "13 March", "13th March", "13th of March", else "March 13".
    let j = ['st', 'nd', 'rd', 'th'].includes(words[i + 1]) ? i + 2 : i + 1;
    if (words[j] === 'of') j += 1;
    const month = monthOf(words[j]) || monthOf(words[i - 1]);
    if (month) [out.day, out.month] = [String(Number(words[i])), month];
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

/** Text with whitespace trimmed; anything missing is an empty string. */
export const str = (v) => String(v ?? '').trim();

const HONORIFICS = /^(dr|prof|mr|mrs|ms|eng|rev|the)\.?$/i;

/**
 * Initials for a monogram, when there is no photo: the first letters of the first and last
 * words of a name, with titles ("Dr.", "Prof.") and a leading "The" dropped. Empty when the
 * name has no word that starts with a letter.
 * @param {string} name
 */
export function initials(name) {
  const words = str(name).split(/\s+/).filter((w) => /^[A-Za-z]/.test(w));
  const kept = words.filter((w, i) => !(HONORIFICS.test(w) && i < words.length - 1));
  if (!kept.length) return '';
  return (kept[0][0] + (kept.length > 1 ? kept[kept.length - 1][0] : '')).toUpperCase();
}

/**
 * The award a one-hero award flyer features: the first listed award (its name, its
 * recipient and the photo, which may be on the entry or, as in the engine's award brief, on
 * the award copy itself), the rest as short "award, recipient" lines, the year (the copy's,
 * else a year in the title) and the title as a label when it is not already the hero.
 * With no awards the title is the hero.
 * @param {{title?: string, awards?: Array<{award?: string, recipient?: string, photo?: string}>, photo?: string, year?: string}} copy
 */
export function featuredAward(copy) {
  const list = (Array.isArray(copy?.awards) ? copy.awards : []).filter((a) => a && (str(a.award) || str(a.recipient)));
  const [first = {}, ...rest] = list;
  const title = str(copy?.title);
  const award = str(first.award) || title;
  return {
    award,
    recipient: str(first.recipient),
    photo: str(first.photo) || str(copy?.photo),
    others: rest.map((a) => [str(a.award), str(a.recipient)].filter(Boolean).join(', ')),
    year: str(copy?.year) || (title.match(/\b(?:19|20)\d{2}\b/) ?? [''])[0],
    label: title && title !== award ? title : '',
  };
}

/**
 * The other honours on a one-hero award flyer, as one short line: the first `most`, then
 * "and n more". Empty when there are none.
 * @param {string[]} others
 * @param {number} [most]
 */
export function alsoLine(others, most = 2) {
  const kept = others.filter(Boolean);
  if (kept.length <= most + 1) return kept.join('  ·  ');
  return `${kept.slice(0, most).join('  ·  ')}  ·  and ${kept.length - most} more`;
}

/**
 * The bright centre of a deep portrait backdrop, as a custom property name: the primary when
 * white type (a monogram) holds AA on it, else the dark glow's core (teal's primary does not
 * hold white).
 * @param {{primary: string, deep: string, glowDark: string[]}} theme
 */
export const backdropCore = (theme) => (contrast(theme.primary, '#FFFFFF') >= 4.5 ? 'primary' : darkGlow(theme).core);

/**
 * Which colour a sparkle on the deep takes: the third where it is a colour of its own and
 * shows on the deep (2.2:1, which lets the SIGHT red show on navy), else the second where
 * the third is its own colour but too faint (the WIE blue on purple) and the second holds 3:1,
 * else white. A theme whose third is its second (teal, LM) has no third, so its sparkles are white.
 * @param {{deep: string, second: string, third: string}} t
 * @returns {'third'|'second'|'white'}
 */
export function sparkInk(t) {
  if (t.third.toUpperCase() === t.second.toUpperCase()) return 'white';
  if (contrast(t.third, t.deep) >= 2.2) return 'third';
  return contrast(t.second, t.deep) >= 3 ? 'second' : 'white';
}

/**
 * The hex of a theme custom property, by its name without the `--t-` prefix: `primary`,
 * `border-dark`, `glow-dark-0`, `glow-light-1`, `on-dark`, `deep` and so on; `white` is white.
 * @param {object} theme
 * @param {string} name
 * @returns {string}
 */
export function themeHex(theme, name) {
  if (name === 'white') return '#FFFFFF';
  const glow = /^(glow-(?:dark|light))-(\d)$/.exec(name);
  const camel = (n) => n.replace(/-(\w)/g, (_, c) => c.toUpperCase());
  return glow ? theme[camel(glow[1])][Number(glow[2])] : theme[camel(name)];
}

/**
 * Gradient stops for a light that white type stands on: from the offset `from` on, every
 * stop whose colour fails AA with white takes the dark glow's core, the brightest shade that
 * holds (teal's own glow shades are too bright for white at the top of the scale), and a
 * stop at `from` itself keeps the bright part from bleeding into the type. A theme whose
 * stops all hold comes back unchanged. Stops are `[offset, name]` pairs, names as `themeHex`.
 * @param {object} theme
 * @param {Array<[number, string]>} stops
 * @param {number} [from]
 * @returns {Array<[number, string]>}
 */
export function whiteStops(theme, stops, from = 0) {
  const safe = darkGlow(theme).core;
  let changed = false;
  const out = stops.map(([o, v]) => {
    if (o >= from && contrast(themeHex(theme, v), '#FFFFFF') < 4.5) {
      changed = true;
      return [o, safe];
    }
    return [o, v];
  });
  if (changed && from > 0 && !out.some(([o]) => o === from)) {
    const at = out.findIndex(([o]) => o > from);
    out.splice(at < 0 ? out.length : at, 0, [from, safe]);
  }
  return out;
}

/**
 * The secondary type colour on the dark glow: the theme's on-dark where it holds AA on the
 * deep and on the glow's brightest shade that holds white, else white (teal's on-dark falls
 * to 3.8:1 on its glow).
 * @param {{deep: string, onDark: string, glowDark: string[]}} theme
 * @returns {string}
 */
export function softInk(theme) {
  const g = darkGlow(theme);
  return inkOn([theme.deep, themeHex(theme, g.core), themeHex(theme, g.mid)], [theme.onDark, '#FFFFFF']);
}

/**
 * A line or ring colour for lines that run behind type: the first of `candidates` (theme
 * custom property names, lightest contrast with the ground last) on which every ink in
 * `inks` holds AA. Falls back to the last candidate. Teal's tint20 holds its deep type at
 * only 4.29:1, so teal's rings step to a paler shade.
 * @param {object} theme
 * @param {string[]} inks hexes of the type that stands on the line
 * @param {string[]} candidates names, as `themeHex`
 * @returns {string}
 */
export function lineBehind(theme, inks, candidates) {
  const hold = (n) => inks.every((i) => contrast(themeHex(theme, n), i) >= 4.5);
  return candidates.find(hold) ?? candidates[candidates.length - 1];
}

/**
 * A small seeded generator (the Numerical Recipes LCG), so confetti and hand-drawn strokes land
 * in the same places on every render.
 * @param {number} seed
 * @returns {() => number} the next number in [0, 1)
 */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 0x19660d) + 0x3c6ef35f) >>> 0;
    return s / 2 ** 32;
  };
}
