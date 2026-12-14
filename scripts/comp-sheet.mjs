// node scripts/comp-sheet.mjs [--themes yp,wie,sight,lm] [--concept <id>] [--variant <n>]
//                             [--template <event|person|award|recap>] [--sizes post,story]
// The flyer concept comp sheet Sachintha reviews (spec section 6.4). Renders every kept
// concept (engine/pieces/flyer/concepts/index.js CONCEPTS, in the spec's order) in each theme, to
// output/comp-sheet/<concept>-<theme>[-<template>][-light][-story][-v<n>].png, and writes
// output/comp-sheet/index.html: one row per concept, ground and size, one column per theme,
// each cell the PNG at half size linked to the full one. Each document is written to
// output/comp-sheet/html/ and opened by file URL in Playwright Chromium at device scale 1.
//
// Every concept is in the engine: each cell is built by buildPiece, as the studio builds it,
// from a brief made from comps/flyer-concepts/copy.json (the theme is the brief's palette; the
// copy's images are the brief's image slots, resolved as the tests resolve a sample's), at every
// size in --sizes (default post and story).
//
// Which template a cell shows: --template if given, else the concept's templates in turn
// across the themes (the first theme gets the first template). Which variant: --variant if
// given, else the brief's seed (seedVariant over the title, template and theme).
//
// In the page, after the fonts, the images and the page script, each is checked: no text runs outside
// the flyer, no text sits within 48 px of the bottom, no text enters the logo's clear space
// (half its height), every image loads and Open Sans is in use. Text inside an SVG or a
// .deco element is decoration and is not checked. A failing comp is still screenshotted and
// carries a red label in the sheet; the script then exits with code 1.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MASTER_ACCENTS } from '../engine/profiles/ieee-master/accents.js';
import { CONCEPTS, conceptById } from '../engine/pieces/flyer/concepts/index.js';
import { buildPiece } from '../engine/pieces/index.js';
import { pieceSize } from '../engine/pieces/registry.js';
import { variantFor } from '../engine/variant.js';
// The tests' sample image resolver: pixel sizes, cut-out detection and background tones, as
// the studio works them out after an upload.
import { sampleAssets } from '../tests/helpers/samples.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const COMP_DIR = join(ROOT, 'comps/flyer-concepts');
export const OUT = join(ROOT, 'output/comp-sheet');
export const DEFAULT_THEMES = ['yp', 'wie', 'sight', 'lm'];
const W = 1080;
const H = 1350;
const BOTTOM_CLEAR = 48;
const SIZES = ['post', 'story'];
const ROOT_URL = pathToFileURL(ROOT).href;
/** Every kept concept id, in the spec's order (comps/flyer-concepts/decisions.md). */
export const CONCEPT_IDS = Object.keys(CONCEPTS);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The sample copy, by theme then template (comps/flyer-concepts/copy.json). */
export function loadCopy() {
  return JSON.parse(readFileSync(join(COMP_DIR, 'copy.json'), 'utf8'));
}

function themeFamily(theme) {
  if (!Object.hasOwn(MASTER_ACCENTS, theme)) throw new Error(`unknown theme "${theme}"; use one of ${Object.keys(MASTER_ACCENTS).join(', ')}`);
  return MASTER_ACCENTS[theme];
}

/** The treatment id a ported concept takes on a ground: its id, or <id>-<ground> on both. */
const treatmentId = (concept, ground) => (concept.grounds.length > 1 ? `${concept.id}-${ground}` : concept.id);

/** Copy images become the brief's image slots; an event's photo is its background image. */
const IMAGE_SLOTS = { event: { qr: 'qr', photo: 'background' }, person: { photo: 'photo' }, award: { photo: 'photo' }, recap: { photos: 'photos' } };

/**
 * The master brief a ported concept is built from: the theme's sample copy for the template
 * (comps/flyer-concepts/copy.json), the theme as the palette, the sample unit logos, and the
 * copy's images in the brief's image slots (paths from the repository root).
 * @param {object} concept an engine concept
 * @param {{template: string, theme: string, variant?: number, size?: string}} opts
 */
export function conceptBrief(concept, { template, theme, variant, size = 'post' }) {
  const all = loadCopy();
  if (!all[theme]?.[template]) throw new Error(`no sample copy for ${theme} ${template}`);
  themeFamily(theme);
  const { unit, web } = all[theme];
  const brief = { v: 1, profile: 'ieee-master', piece: 'flyer', template, size, palette: theme, unit, web };
  const slots = IMAGE_SLOTS[template] ?? {};
  for (const [k, v] of Object.entries(all[theme][template])) {
    if (Object.hasOwn(slots, k)) brief[slots[k]] = v;
    else brief[k] = v;
  }
  brief.logos = [{ src: 'samples/assets/sample-unit-logo.png', ground: 'light' }, { src: 'samples/assets/sample-unit-logo-reversed.png', ground: 'dark' }];
  if (Number.isInteger(variant)) brief.variant = variant;
  return brief;
}

/**
 * A ported concept's document, built by buildPiece with the sample images as file URLs.
 * @returns {{html: string, width: number, height: number, variant: number, ground: string}}
 */
export function conceptDoc(concept, { template, theme, variant, ground, size = 'post' }) {
  const g = ground ?? concept.grounds[0];
  const brief = conceptBrief(concept, { template, theme, variant, size });
  const assets = sampleAssets(join(ROOT, 'comp-sheet.json'), brief, ROOT_URL);
  const out = buildPiece({ brief, treatment: treatmentId(concept, g), size, profile: 'ieee-master', assets, base: ROOT_URL });
  return { ...out, variant: variantFor(brief, { concept: true, variants: concept.variants }), ground: g };
}

/** The command line, as options. */
export function parseArgs(argv) {
  const opts = { themes: DEFAULT_THEMES, concept: null, variant: null, template: null, sizes: SIZES };
  for (let i = 0; i < argv.length; i += 1) {
    const [flag, inline] = argv[i].split('=');
    const value = () => inline ?? argv[++i];
    if (flag === '--themes') opts.themes = value().split(',').map((s) => s.trim()).filter(Boolean);
    else if (flag === '--concept') opts.concept = value();
    else if (flag === '--variant') opts.variant = Number(value());
    else if (flag === '--template') opts.template = value();
    else if (flag === '--sizes') opts.sizes = value().split(',').map((s) => s.trim()).filter(Boolean);
    else throw new Error(`unknown option ${argv[i]}`);
  }
  for (const s of opts.sizes) if (!SIZES.includes(s)) throw new Error(`--sizes takes ${SIZES.join(' and ')}, not "${s}"`);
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

const groundsOf = (concept) => concept.grounds;

/** The sheet: one section per concept, one row per ground and size, one column per theme. */
function sheetHtml(rows, themes) {
  const body = rows
    .map(
      ({ concept, cells }) => `<section>
  <header><h2>${esc(concept.name)}</h2><p>${esc(concept.idea)}</p><p class="meta">${esc(concept.templates.join(', '))}; ${esc(groundsOf(concept).join(' and '))} ground; ${concept.variants} variants; built by the engine (buildPiece)</p></header>
  ${[...new Set(cells.map((c) => `${c.ground}|${c.size}`))]
    .map((key) => cells.filter((c) => `${c.ground}|${c.size}` === key))
    .map((cs) => `<div class="row">${cs
    .map(
      (c) => `<figure>
    <a href="${esc(c.png)}"><img class="${c.size}" src="${esc(c.png)}" width="540" height="${c.size === 'story' ? 960 : 675}" alt="${esc(`${concept.name}, ${c.theme}, ${c.size}`)}"></a>
    <figcaption><b>${esc(c.themeName)}</b> ${esc(c.template)}, ${esc(c.size)}${groundsOf(concept).length > 1 ? `, ${c.ground} ground` : ''}, variant ${c.variant}${c.problems.length ? `<span class="fail">FAILS CHECKS</span><ul>${c.problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}</figcaption>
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
.row { display: grid; grid-template-columns: repeat(${themes.length}, 540px); gap: 32px; margin-top: 18px; align-items: start; }
figure { margin: 0; }
figure img { display: block; width: 540px; height: 675px; border: 1px solid #D6D7D7; }
figure img.story { height: 960px; }
figcaption { margin-top: 8px; }
.fail { display: inline-block; margin-left: 10px; padding: 2px 10px; background: #BA0C2F; color: #FFFFFF; font-weight: 700; border-radius: 4px; }
figcaption ul { margin: 6px 0 0; padding-left: 18px; color: #BA0C2F; }
</style>
</head>
<body>
<h1>Flyer concept comps</h1>
<p class="intro">Post 1080 x 1350 and story 1080 x 1920, shown at half size. Each image links to the full PNG. Columns: ${esc(themes.join(', '))}.</p>
${body}
</body>
</html>
`;
}

/** Loads a document file into the page and waits for its fonts, images and (engine) page script. */
async function load(page, file, size) {
  await page.setViewportSize(pieceSize('flyer', size));
  await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => {
      img.addEventListener('load', r, { once: true });
      img.addEventListener('error', r, { once: true });
    }))));
  });
  await page.waitForFunction(() => !document.body.hasAttribute('data-ready') || document.body.dataset.ready === '1');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const ids = opts.concept ? CONCEPT_IDS.filter((id) => id === opts.concept) : CONCEPT_IDS;
  if (!ids.length) throw new Error(`no concept "${opts.concept}"; have ${CONCEPT_IDS.join(', ')}`);
  for (const t of opts.themes) themeFamily(t);
  mkdirSync(join(OUT, 'html'), { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const rows = [];
  let failures = 0;
  try {
    for (const id of ids) {
      const concept = conceptById(id);
      if (opts.template && !concept.templates.includes(opts.template)) {
        console.log(`skip ${id}: no ${opts.template} template`);
        continue;
      }
      const cells = [];
      for (const ground of groundsOf(concept)) {
        for (const size of opts.sizes) {
          for (const [i, theme] of opts.themes.entries()) {
            const template = opts.template ?? concept.templates[i % concept.templates.length];
            const variant = opts.variant ?? undefined;
            const { html, variant: v } = conceptDoc(concept, { template, theme, variant, ground, size });
            const name = `${id}-${theme}${opts.template ? `-${template}` : ''}${ground === 'light' && groundsOf(concept).length > 1 ? '-light' : ''}${size === 'story' ? '-story' : ''}${opts.variant !== null ? `-v${opts.variant}` : ''}`;
            const htmlFile = join(OUT, 'html', `${name}.html`);
            writeFileSync(htmlFile, html);
            await load(page, htmlFile, size);
            const problems = await page.evaluate(pageCheck, BOTTOM_CLEAR);
            const { width, height } = pieceSize('flyer', size);
            await page.screenshot({ path: join(OUT, `${name}.png`), clip: { x: 0, y: 0, width, height } });
            if (problems.length) failures += 1;
            console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}.png (${template}, ${size}, variant ${v})${problems.map((p) => `\n     ${p}`).join('')}`);
            cells.push({ ground, size, theme, themeName: MASTER_ACCENTS[theme].name, template, variant: v, png: `${name}.png`, problems });
          }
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
