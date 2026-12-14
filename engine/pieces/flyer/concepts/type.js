// Type helpers the ported flyer concepts share: the two-tone title, its starting size, a fit
// box's ink allowance, a rough line count, and a link that breaks only after a slash.
// Spotlight keeps its own title size (it fits each tone without the lone word check); the
// rest it shares. Plain ES module, no Node APIs.
import { fitLines } from './parts.js';
import { cutHeadline, esc, shortWord } from '../../../parts.js';

/**
 * The page script fits a box by its scrollHeight, which counts the last line's descenders
 * where they hang below a tight line box (Open Sans is 1.36 em from ascender to descender);
 * a fit box's limit is its line boxes plus this much of its size.
 */
export const INK = 0.2;

/**
 * Roughly how many lines `text` takes set at `size` px in a column `width` px wide, at an
 * average `em` per character. The page script settles the real count; this budgets for it.
 */
export const linesFor = (text, size, width, em = 0.53) => (text ? Math.max(1, Math.ceil((String(text).length * size * em) / width)) : 0);

const NBSP = '\u00a0';

/**
 * The two-tone title: the title cut where the bound headline may break, nearest its balance
 * point (the first part in `first`, the second in `second`), or with an accent, the title
 * then the accent, the accent on a line of its own on purpose (data-accent-line). A title
 * bound whole stays one tone.
 * @param {{title?: string, accent?: string}} c the concept copy
 * @param {{first: string, second: string}} cls the two tones' classes
 * @returns {{lines: Array<{text: string, cls: string, edit?: string, own?: boolean}>, joint: string}}
 */
export function twoTone(c, { first, second }) {
  if (c.accent) return { lines: [{ text: c.title ?? '', cls: first, edit: 'title' }, { text: c.accent, cls: second, edit: 'accent', own: true }], joint: ' ' };
  const cut = cutHeadline(c.title ?? '', { atBreak: true });
  const lines = [{ text: cut.first, cls: first }];
  if (cut.second) lines.push({ text: cut.second, cls: second });
  return { lines, joint: cut.joint };
}

/**
 * The two-tone title's inner HTML: each tone a headline span, a <br> between them (or a
 * no-break space where the binding joined them).
 * @param {ReturnType<typeof twoTone>} tone
 * @param {(path?: string) => string} edit cctx.edit
 * @param {(s: string) => string} headline cctx.headline
 */
export function toneHtml({ lines, joint }, edit, headline) {
  return lines
    .map((l) => `<span class="${l.cls}"${l.own ? ' data-accent-line' : ''}${edit(l.edit)}>${headline(l.text)}</span>`)
    .join(joint === NBSP ? '&nbsp;' : '<br>');
}

/**
 * The title's starting size: the largest at which each tone, balanced over up to `most`
 * lines of its own, fits `width` and its share of `height`. The page script shrinks it
 * further if the browser's lines come out longer.
 * @param {ReturnType<typeof twoTone>['lines']} lines
 * @param {{width: number, height: number, max: number, most?: number, lh?: number, min?: number}} box
 */
export function toneSize(lines, { width, height, max, most = 3, lh = 0.96, min = 24 }) {
  const sizes = lines.map((l) => lineSize(l.text, { width, height: height / lines.length, max, most, lh }));
  return Math.max(min, Math.min(max, ...sizes));
}

/**
 * The largest size at which `text` fits the box over up to `most` lines, never counting on
 * a split that leaves a short word alone on a line (the lone word check would fail it, and
 * the browser would set it that way at that size). A bound run (no-break spaces) is one word.
 */
function lineSize(text, { width, height, max, most, lh }) {
  const flat = text.replace(/\u00a0/g, '_');
  const words = flat.trim().split(/\s+/).length;
  let best = 0;
  for (let n = 1; n <= most; n += 1) {
    const r = fitLines(flat, { width, height, max, most: n, lh });
    const lone = words > 1 && r.lines.some((l) => !/\s/.test(l) && shortWord(l));
    if (!lone) best = Math.max(best, r.size);
  }
  return best || fitLines(flat, { width, height, max, most: 1, lh }).size;
}

/**
 * A link as no-wrap segments that break only after a slash, so a long one takes two lines at
 * a slash rather than mid-word.
 * @param {string} link
 * @param {string} cls the segments' class (white-space: nowrap)
 */
export const linkSegments = (link, cls) => String(link ?? '').split(/(?<=\/)/).map((p) => `<span class="${cls}">${esc(p)}</span>`).join('<wbr>');
