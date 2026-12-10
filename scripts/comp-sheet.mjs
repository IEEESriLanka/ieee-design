// node scripts/comp-sheet.mjs [--themes yp,wie,sight,lm] [--concept <id>] [--variant <n>]
//                             [--template <event|person|award|recap>]
// The flyer concept comp sheet Sachintha reviews before any concept enters the engine (spec
// section 6.4). Renders each concept comp (comps/flyer-concepts/) at post size, 1080 x 1350,
// in each theme, to output/comp-sheet/<concept>-<theme>[-<template>][-v<n>].png, and writes
// output/comp-sheet/index.html: one row per concept, one column per theme, each cell the PNG
// at half size linked to the full one. Each comp document is written to
// output/comp-sheet/html/ and opened by file URL in Playwright Chromium at device scale 1.
//
// Which template a cell shows: --template if given, else the concept's templates in turn
// across the themes (the first theme gets the first template). Which variant: --variant if
// given, else the brief's seed (seedVariant over the title, template and theme).
//
// In the page, after the fonts and images load, each comp is checked: no text runs outside
// the flyer, no text sits within 48 px of the bottom, no text enters the logo's clear space
// (half its height), every image loads and Open Sans is in use. Text inside an SVG or a
// .deco element is decoration and is not checked. A failing comp is still screenshotted and
// carries a red label in the sheet; the script then exits with code 1.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fontsCss } from '../engine/fonts.js';
import { MASTER_ACCENTS, themeCssVars } from '../engine/profiles/ieee-master/accents.js';
import { CONCEPTS, seedVariant } from '../comps/flyer-concepts/index.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const COMPS = join(ROOT, 'comps/flyer-concepts');
export const OUT = join(ROOT, 'output/comp-sheet');
export const DEFAULT_THEMES = ['yp', 'wie', 'sight', 'lm'];
const W = 1080;
const H = 1350;
const BOTTOM_CLEAR = 48;

const STARTER = readFileSync(join(COMPS, 'starter.css'), 'utf8');
const FONTS = fontsCss(pathToFileURL(join(ROOT, 'engine/fonts')).href, ['open-sans']);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The sample copy, by theme then template (comps/flyer-concepts/copy.json). */
export function loadCopy() {
  return JSON.parse(readFileSync(join(COMPS, 'copy.json'), 'utf8'));
}

/** Copy with every samples/assets/ path turned into a file URL. */
function withAssetUrls(value) {
  if (typeof value === 'string') return value.startsWith('samples/assets/') ? pathToFileURL(join(ROOT, value)).href : value;
  if (Array.isArray(value)) return value.map(withAssetUrls);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withAssetUrls(v)]));
  return value;
}

/**
 * The render context for one comp.
 * @param {object} concept
 * @param {{template: string, theme: string, variant?: number, ground?: 'dark'|'light'}} opts
 */
export function compCtx(concept, { template, theme, variant, ground }) {
  const all = loadCopy();
  if (!all[theme]?.[template]) throw new Error(`no sample copy for ${theme} ${template}`);
  const family = themeFamily(theme);
  const copy = withAssetUrls({ unit: all[theme].unit, web: all[theme].web, ...all[theme][template] });
  const g = concept.ground === 'both' ? (ground ?? 'dark') : concept.ground;
  const v = variant ?? seedVariant({ title: all[theme][template].title ?? all[theme][template].name, template, palette: theme }, concept.variants);
  const logo = pathToFileURL(join(ROOT, `samples/assets/sample-unit-logo${g === 'dark' ? '-reversed' : ''}.png`)).href;
  return { template, copy, theme: family, variant: v, ground: g, logo };
}

function themeFamily(theme) {
  if (!Object.hasOwn(MASTER_ACCENTS, theme)) throw new Error(`unknown theme "${theme}"; use one of ${Object.keys(MASTER_ACCENTS).join(', ')}`);
  return MASTER_ACCENTS[theme];
}

/**
 * The comp as a full HTML document: Open Sans, the size and theme variables, the starter,
 * the concept's CSS, then the flyer.
 */
export function wrapComp(concept, ctx) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(concept.name)}, ${esc(ctx.theme.id)}, ${esc(ctx.template)}, variant ${ctx.variant}</title>
<style>
${FONTS}
:root { --w: ${W}px; --h: ${H}px; ${themeCssVars(ctx.theme.id)} }
${STARTER.trim()}
${concept.css.trim()}
</style>
</head>
<body>
<div class="flyer g-${ctx.ground}">${concept.render(ctx)}</div>
</body>
</html>
`;
}

/** The command line, as options. */
export function parseArgs(argv) {
  const opts = { themes: DEFAULT_THEMES, concept: null, variant: null, template: null };
  for (let i = 0; i < argv.length; i += 1) {
    const [flag, inline] = argv[i].split('=');
    const value = () => inline ?? argv[++i];
    if (flag === '--themes') opts.themes = value().split(',').map((s) => s.trim()).filter(Boolean);
    else if (flag === '--concept') opts.concept = value();
    else if (flag === '--variant') opts.variant = Number(value());
    else if (flag === '--template') opts.template = value();
    else throw new Error(`unknown option ${argv[i]}`);
  }
  if (opts.variant !== null && !Number.isInteger(opts.variant)) throw new Error('--variant takes an integer');
  return opts;
}

/** Runs in the page: the layout checks, as a list of problems. */
function pageCheck(bottomClear) {
  const problems = [];
  const flyer = document.querySelector('.flyer');
  if (!flyer) return ['no .flyer element'];
  const fr = flyer.getBoundingClientRect();
  if (!document.fonts.check('800 40px "Open Sans"') || ![...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Open Sans' && f.status === 'loaded')) {
    problems.push('Open Sans did not load');
  }
  for (const img of flyer.querySelectorAll('img')) {
    if (!img.complete || img.naturalWidth === 0) problems.push(`image did not load: ${img.getAttribute('src').split('/').pop()}`);
  }
  const logo = flyer.querySelector('.logo');
  const lr = logo?.getBoundingClientRect();
  const walker = document.createTreeWalker(flyer, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  const report = (msg) => seen.has(msg) || (seen.add(msg), problems.push(msg));
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent.trim();
    if (!text || node.parentElement.closest('svg, .deco')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const quote = `"${text.slice(0, 32)}${text.length > 32 ? '...' : ''}"`;
    for (const r of range.getClientRects()) {
      if (!r.width || !r.height) continue;
      if (r.left < fr.left - 0.5 || r.right > fr.right + 0.5 || r.top < fr.top - 0.5 || r.bottom > fr.bottom + 0.5) {
        report(`text overflows the flyer: ${quote}`);
      } else if (r.bottom > fr.bottom - bottomClear) {
        report(`text within ${bottomClear} px of the bottom: ${quote}`);
      }
      if (lr) {
        const c = lr.height / 2;
        if (r.right > lr.left - c && r.left < lr.right + c && r.bottom > lr.top - c && r.top < lr.bottom + c) {
          report(`text inside the logo clear space: ${quote}`);
        }
      }
    }
  }
  for (const el of flyer.querySelectorAll('*')) {
    if (el.closest('svg, .deco') || !el.textContent.trim()) continue;
    const cs = getComputedStyle(el);
    if (cs.overflow !== 'visible' && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
      report(`text clipped inside <${el.tagName.toLowerCase()} class="${el.className}">`);
    }
  }
  return problems;
}

/** The sheet: one row per concept, one column per theme. */
function sheetHtml(rows, themes) {
  const body = rows
    .map(
      ({ concept, cells }) => `<section>
  <header><h2>${esc(concept.name)}</h2><p>${esc(concept.idea)}</p><p class="meta">${esc(concept.templates.join(', '))}; ${esc(concept.ground)} ground; ${concept.variants} variants</p></header>
  ${['dark', 'light']
    .map((g) => [g, cells.filter((c) => c.ground === g)])
    .filter(([, cs]) => cs.length)
    .map(([g, cs]) => `<div class="row">${cs
    .map(
      (c) => `<figure>
    <a href="${esc(c.png)}"><img src="${esc(c.png)}" width="540" height="675" alt="${esc(`${concept.name}, ${c.theme}`)}"></a>
    <figcaption><b>${esc(c.themeName)}</b> ${esc(c.template)}${concept.ground === 'both' ? `, ${c.ground} ground` : ''}, variant ${c.variant}${c.problems.length ? `<span class="fail">FAILS CHECKS</span><ul>${c.problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}</figcaption>
  </figure>`,
    )
    .join('\n    ')}</div>`)
    .join('\n  ')}
</section>`,
    )
    .join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Flyer concept comps</title>
<style>
body { margin: 0; padding: 48px; background: #F1F2F2; color: #000000; font: 16px/1.4 "Open Sans", system-ui, sans-serif; }
h1 { margin: 0 0 8px; font-size: 32px; }
.intro { margin: 0 0 40px; color: #75787B; }
section { margin: 0 0 64px; }
header h2 { margin: 0; font-size: 26px; }
header p { margin: 4px 0 0; }
header .meta { color: #75787B; }
.row { display: grid; grid-template-columns: repeat(${themes.length}, 540px); gap: 32px; margin-top: 18px; }
figure { margin: 0; }
figure img { display: block; width: 540px; height: 675px; border: 1px solid #D6D7D7; }
figcaption { margin-top: 8px; }
.fail { display: inline-block; margin-left: 10px; padding: 2px 10px; background: #BA0C2F; color: #FFFFFF; font-weight: 700; border-radius: 4px; }
figcaption ul { margin: 6px 0 0; padding-left: 18px; color: #BA0C2F; }
</style>
</head>
<body>
<h1>Flyer concept comps</h1>
<p class="intro">Post size, 1080 x 1350, shown at half size. Each image links to the full PNG. Columns: ${esc(themes.join(', '))}.</p>
${body}
</body>
</html>
`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const concepts = opts.concept ? CONCEPTS.filter((c) => c.id === opts.concept) : CONCEPTS;
  if (!concepts.length) throw new Error(`no concept "${opts.concept}"; have ${CONCEPTS.map((c) => c.id).join(', ')}`);
  for (const t of opts.themes) themeFamily(t);
  mkdirSync(join(OUT, 'html'), { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const rows = [];
  let failures = 0;
  try {
    for (const concept of concepts) {
      if (opts.template && !concept.templates.includes(opts.template)) {
        console.log(`skip ${concept.id}: no ${opts.template} template`);
        continue;
      }
      const cells = [];
      for (const ground of concept.ground === 'both' ? ['dark', 'light'] : [undefined]) {
      for (const [i, theme] of opts.themes.entries()) {
        const template = opts.template ?? concept.templates[i % concept.templates.length];
        const ctx = compCtx(concept, { template, theme, variant: opts.variant ?? undefined, ground });
        const name = `${concept.id}-${theme}${opts.template ? `-${template}` : ''}${ground === 'light' ? '-light' : ''}${opts.variant !== null ? `-v${opts.variant}` : ''}`;
        const htmlFile = join(OUT, 'html', `${name}.html`);
        writeFileSync(htmlFile, wrapComp(concept, ctx));
        await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'load' });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => {
            img.addEventListener('load', r, { once: true });
            img.addEventListener('error', r, { once: true });
          }))));
        });
        const problems = await page.evaluate(pageCheck, BOTTOM_CLEAR);
        await page.screenshot({ path: join(OUT, `${name}.png`), clip: { x: 0, y: 0, width: W, height: H } });
        if (problems.length) failures += 1;
        console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}.png (${template}, variant ${ctx.variant})${problems.map((p) => `\n     ${p}`).join('')}`);
        cells.push({ ground: ctx.ground, theme, themeName: MASTER_ACCENTS[theme].name, template, variant: ctx.variant, png: `${name}.png`, problems });
      }
      }
      rows.push({ concept, cells });
    }
  } finally {
    await browser.close();
  }
  writeFileSync(join(OUT, 'index.html'), sheetHtml(rows, opts.themes));
  console.log(`sheet: ${join(OUT, 'index.html')}`);
  if (failures) {
    console.error(`${failures} comp(s) fail the layout checks`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
