// What the award concepts (Halo portrait, Gallery wall and Medal on an award flyer) share: the
// award as the concepts read it, the award name as the hero in lines that never leave a short
// word alone, and the copy block under the scene (the award name, a rule, the recipient, the
// citation, the awarding body, the other honours, the title). The award name is the hero, the
// recipient second and never more than three quarters of its size; an award is never a prize,
// so nothing here names one. Plain ES module, no Node or DOM APIs.
import { bindHeadline, esc } from '../../../parts.js';
import { fitLines, str } from './parts.js';
import { INK } from './type.js';

/**
 * The award flyer's copy as a concept draws it: the first listed award is the hero (its name,
 * else the brief's title), its recipient comes second, the others are listed small. Each piece
 * carries the brief path the studio edits it by.
 * @param {object} copy the concept copy (runtime.js conceptCopy), template award
 */
export function awardOf(copy) {
  const all = Array.isArray(copy.awards) ? copy.awards : [];
  const has = (a) => a && (str(a.award) || str(a.recipient));
  const at = Math.max(0, all.findIndex(has));
  const first = has(all[at]) ? all[at] : {};
  const title = str(copy.title);
  const award = str(first.award);
  const hero = award || title;
  const year = str(copy.year) || (title.match(/\b(?:19|20)\d{2}\b/) ?? [''])[0];
  return {
    award: hero,
    awardPath: award ? `awards[${at}].award` : 'title',
    recipient: str(first.recipient),
    recipientPath: `awards[${at}].recipient`,
    // The title, when the award name already takes the hero's place and the title adds something.
    label: title && title !== hero ? title : '',
    body: str(copy.awardingBody),
    year,
    yearSet: Boolean(str(copy.year)),
    citation: str(copy.citation),
    photo: copy.photo,
    others: all
      .map((a, i) => ({ a, i }))
      .filter(({ a, i }) => i !== at && has(a))
      .map(({ a, i }) => ({ award: str(a.award), awardPath: `awards[${i}].award`, recipient: str(a.recipient), recipientPath: `awards[${i}].recipient` })),
  };
}

/**
 * The award name as hero lines: bound so no line holds a short word alone, then balanced over
 * up to `most` lines at the largest size that fits the box.
 * @param {string} text
 * @param {{width: number, height: number, max: number, most?: number, lh?: number}} box
 * @returns {{lines: string[], size: number}}
 */
export function heroLines(text, box) {
  const bound = bindHeadline(text).replace(/ /g, '_');
  const r = fitLines(bound, { lh: 1.04, ...box });
  return { lines: r.lines.map((l) => l.replace(/_/g, ' ')), size: r.size };
}

/** The hero's spans: every line in the first tone, the last in the second (a one line hero stays whole). */
export function heroSpans(lines) {
  const tone = lines.length > 1 ? lines.length - 1 : lines.length;
  return lines.map((l, i) => `<span${i >= tone ? ' class="aw-tone"' : ''}>${esc(l)}</span>`).join('');
}

/** Lines that a block of `size` px type wraps to at `width`, roughly. */
export const wrapLines = (text, size, width, em = 0.53) => (text ? Math.max(1, Math.ceil((String(text).length * size * em) / width)) : 0);

/**
 * The other honours as lines of "award, recipient", the first `most`, then "and n more".
 * @param {ReturnType<typeof awardOf>['others']} others
 * @param {(path?: string) => string} edit
 */
export function othersLines(others, edit, most = 2) {
  const shown = others.slice(0, most);
  const line = (o) => [o.award && `<span${edit(o.awardPath)}>${esc(o.award)}</span>`, o.recipient && `<span${edit(o.recipientPath)}>${esc(o.recipient)}</span>`].filter(Boolean).join(', ');
  const rows = shown.map((o) => `<span class="aw-also-row">${line(o)}</span>`);
  if (others.length > most) rows.push(`<span class="aw-also-row">and ${others.length - most} more</span>`);
  return rows;
}

/**
 * The type sizes of an award block, by size: the recipient, the citation, the body line, the
 * other honours and the title label.
 * @param {boolean} story
 */
export const awardSizes = (story) => (story
  ? { who: 58, cite: 32, body: 26, also: 28, label: 21, rule: 30, gap: 26 }
  : { who: 44, cite: 26, body: 22, also: 22, label: 19, rule: 24, gap: 22 });

/**
 * The award copy block: the award name (the hero, in a fit box), a divider, the recipient, the
 * citation, the awarding body and year, the other honours and the title. What is left out is
 * left out: no empty box, no label of its own. `room` is the height the block may take; the
 * hero takes what the rest leaves (never less than `heroMin` px of height), the recipient is
 * held to three quarters of the hero's size. The title and the other honours are the lines a
 * full card does without first (data-cut).
 * @param {object} cctx the concept context
 * @param {ReturnType<typeof awardOf>} a
 * @param {{width: number, room: number, heroMax: number, most?: number, divider?: string, who?: boolean, body?: boolean, align?: 'center'|'start'}} o
 * @returns {{html: string, hero: {lines: string[], size: number}, who: number, used: number}}
 */
export function awardBlock(cctx, a, o) {
  const { edit, fit } = cctx;
  const story = cctx.height > 1350;
  const s = awardSizes(story);
  const { width, room, heroMax, most = 3, divider = '<i class="aw-rule"></i>', who: showWho = true, body: showBody = true } = o;
  const bodyLine = showBody ? [a.body && `<span${edit('awardingBody')}>${esc(a.body)}</span>`, a.year && `<span${a.yearSet ? edit('year') : ''}>${esc(a.year)}</span>`].filter(Boolean) : [];
  const cite = a.citation ? Math.min(story ? 4 : 3, wrapLines(a.citation, s.cite, Math.min(width, 860), 0.5)) : 0;
  const also = othersLines(a.others, edit);
  const alsoTexts = [...a.others.slice(0, 2).map((o) => [o.award, o.recipient].filter(Boolean).join(', ')), ...(a.others.length > 2 ? ['and 9 more'] : [])];
  const alsoH = alsoTexts.reduce((n, t) => n + wrapLines(t, s.also, Math.min(width, 900), 0.55) * Math.ceil(s.also * 1.36), 0);
  const labelLines = a.label ? Math.min(2, wrapLines(a.label, s.label, width, 0.9)) : 0;
  const whoMax = showWho && a.recipient ? Math.min(s.who, Math.floor((width * (story ? 2 : 1)) / (a.recipient.length * 0.6))) : 0;
  const whoLines = whoMax ? wrapLines(a.recipient, Math.max(26, whoMax), width, 0.6) : 0;
  const rest = (whoMax ? s.rule + s.gap + Math.ceil(whoLines * Math.max(26, whoMax) * 1.15) : 0)
    + (cite ? 16 + Math.ceil(cite * s.cite * 1.36) : 0)
    + (bodyLine.length ? 14 + Math.ceil(s.body * 1.35) : 0)
    + (also.length ? 16 + alsoH : 0)
    + (labelLines ? 18 + Math.ceil(labelLines * s.label * 1.3) : 0);
  const heroH = Math.max(heroMax * 0.6, Math.min(heroMax * (most + 0.4), room - rest));
  const hero = a.award ? heroLines(a.award, { width, height: heroH, max: heroMax, most }) : { lines: [], size: 0 };
  // The award stays the hero: the recipient is never more than three quarters of its size.
  const who = whoMax ? Math.max(24, Math.min(whoMax, Math.floor((hero.size || whoMax) * 0.75))) : 0;
  const heroHtml = hero.lines.length
    ? fit(heroH + INK * hero.size, 'hero aw-hero', heroSpans(hero.lines), 'h1', undefined, a.awardPath).replace('>', ` style="font-size: ${hero.size}px">`)
    : '';
  const whoHtml = who ? `${divider}<p class="aw-who" style="font-size: ${who}px"${edit(a.recipientPath)}>${esc(a.recipient)}</p>` : '';
  const citeHtml = a.citation ? `<p class="aw-cite"${edit('citation')}>${esc(a.citation)}</p>` : '';
  const bodyHtml = bodyLine.length ? `<p class="aw-body">${bodyLine.join('<i></i>')}</p>` : '';
  const alsoHtml = also.length ? `<p class="aw-also" data-cut="2" data-cut-field="awards">${also.join('')}</p>` : '';
  const labelHtml = a.label ? `<p class="label aw-label" data-cut="1" data-cut-field="title"${edit('title')}>${esc(a.label)}</p>` : '';
  const used = (hero.lines.length ? Math.ceil(hero.lines.length * hero.size * 1.04) : 0) + rest;
  return { html: `${heroHtml}${whoHtml}${citeHtml}${bodyHtml}${alsoHtml}${labelHtml}`, hero, who, used };
}

/**
 * The css the award block needs, for a ground: the hero white (dark) or in the lead colour
 * (light), the second tone and the small type in the section's own custom properties
 * (`--aw-hero`, `--aw-tone`, `--aw-who`, `--aw-soft`). The concept sets them on its copy.
 */
export const AWARD_CSS = `
.aw-hero { display: flex; flex-direction: column; align-items: inherit; max-width: 100%; color: var(--aw-hero); line-height: 1.04; }
.aw-hero span { display: block; white-space: nowrap; }
.aw-hero .aw-tone { color: var(--aw-tone); }
.aw-rule { display: block; flex: none; width: 96px; height: 6px; margin: 22px 0 0; border-radius: 3px; background: var(--t-second); }
.aw-who { margin-top: 20px; max-width: 100%; font-weight: 700; letter-spacing: -.01em; line-height: 1.15; color: var(--aw-who); text-wrap: balance; }
.aw-cite { margin-top: 16px; max-width: 860px; font-size: 26px; line-height: 1.36; color: var(--aw-who); text-wrap: balance; }
.aw-body { margin-top: 14px; display: flex; align-items: center; justify-content: inherit; flex-wrap: wrap; gap: 4px 14px; font-size: 22px; font-weight: 600; line-height: 1.35; color: var(--aw-soft); }
.aw-body i { display: block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--aw-soft); }
.aw-also { margin-top: 16px; max-width: 900px; display: flex; flex-direction: column; align-items: inherit; gap: 2px; font-size: 22px; line-height: 1.36; color: var(--aw-who); text-wrap: balance; }
.aw-also-row { display: block; }
.aw-label { margin-top: 18px; color: var(--aw-soft); text-wrap: balance; }
.s-story .aw-rule { margin-top: 30px; width: 120px; height: 7px; }
.s-story .aw-who { margin-top: 26px; }
.s-story .aw-cite { font-size: 32px; max-width: 900px; }
.s-story .aw-body { font-size: 26px; margin-top: 18px; }
.s-story .aw-also { font-size: 28px; margin-top: 20px; }
.s-story .aw-label { font-size: 21px; margin-top: 22px; }
`;
