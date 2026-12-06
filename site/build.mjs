// Pre-renders the design.ieee.lk website into dist/, around the studio Vite builds there:
// every content page in site/ as static HTML in the shared layout (the studio's own header and
// compliance footer modules, ruling R7), with its title, description, canonical URL, Open
// Graph and Twitter tags and its 1200 x 630 share image; the gallery; dist/404.html (R12); and
// dist/sitemap.xml (R10). It needs no browser (R11): the thumbnails and share images are made
// by `npm run site:assets` and only copied here.
//
//   node site/build.mjs      (npm run build) Vite build, then the site; fails on any stale or
//                            missing derived image
//   buildSite({strict: false})  what render/server.mjs ensureBuilt runs after its Vite build,
//                            for the local renderer and the tests: stale images only warn
import { writeGraphicsKit } from './kit.mjs';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Marked } from 'marked';
import { metaNav, siteHeader, siteNav } from '../studio/ui/header.js';
import { glassFoldersHtml } from './folders.mjs';
import { complianceFooter } from '../studio/ui/footer.js';
import { renderMarkdown } from '../studio/ui/brand-rules.js';
import { esc } from '../studio/ui/html.js';
import { getProfile } from '../engine/profiles/index.js';
import { GUIDE_GROUPS, PROFILE_NAMES, ORIGIN, SITE_DIR, documentTitle, guides, loadPages, partial } from './pages.mjs';
import { galleryEntries, galleryHtml } from './gallery.mjs';
import { brandVisualsHtml } from './brand-visuals.mjs';
import { ASSETS, assetProblems, readManifest } from './asset-manifest.mjs';
import { shareAlt, shareBrief } from './share.mjs';
import { loadCatalog } from '../scripts/catalog.mjs';
import { readApprovals } from '../scripts/approvals.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const DIST = join(ROOT, 'dist');
const LAYOUT = readFileSync(join(SITE_DIR, 'layout.html'), 'utf8');
const marked = new Marked({ gfm: true });

// ------------------------------------------------------------------ pieces of every page

const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const STUDIO_CTA = '<a class="btn btn-primary header-cta" href="/studio/">Launch Studio</a>';

/**
 * The head tags every page carries (the studio's too): description, canonical, Open Graph and
 * Twitter cards with the 1200 x 630 share image, favicons and the IEEE Blue brand colour.
 * @param {import('./pages.mjs').Page} page
 * @param {import('./pages.mjs').Page} [sharePage] whose share image to use (the 404 page has none)
 * @param {boolean} [withImage] false leaves the share image out (a non-strict build whose share
 *   card could not be made)
 */
export function headTags(page, sharePage = page, withImage = true) {
  const title = documentTitle(page);
  const description = page.meta.description;
  const url = `${ORIGIN}${page.route}`;
  const image = `${ORIGIN}/share/${sharePage.slug}.jpg`;
  const alt = shareAlt(sharePage);
  const tags = [
    `<meta name="description" content="${esc(description)}">`,
    page.indexed ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="IEEE Design Kit">',
    '<meta property="og:locale" content="en_GB">',
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    page.indexed ? `<meta property="og:url" content="${url}">` : '',
    ...(withImage ? [
      `<meta property="og:image" content="${image}">`,
      '<meta property="og:image:type" content="image/jpeg">',
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      `<meta property="og:image:alt" content="${esc(alt)}">`,
    ] : []),
    `<meta name="twitter:card" content="${withImage ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    ...(withImage ? [`<meta name="twitter:image" content="${image}">`, `<meta name="twitter:image:alt" content="${esc(alt)}">`] : []),
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    '<link rel="icon" href="/favicon-32x32.png" type="image/png" sizes="32x32">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">',
    '<meta name="theme-color" content="#00629B">',
    '<meta name="msapplication-TileColor" content="#00629B">',
  ];
  return tags.filter(Boolean).join('\n');
}

/** Markdown to HTML, tables wrapped so a wide one scrolls inside its card, not the page. */
const md = (text) => marked.parse(text).replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, '</table></div>');

/** A page's head block: crumbs, kicker, the one h1, the lead and its actions. */
function pageHead(page, { crumbs = [], extra = '', id = '' } = {}) {
  const m = page.meta;
  const trail = crumbs.length
    ? `<nav class="crumbs" aria-label="Breadcrumb">${crumbs.map(([text, href]) => `<a href="${href}">${esc(text)}</a><svg class="crumb-sep" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9.5,6l6,6l-6,6"/></svg>`).join('')}<span>${esc(m.label ?? m.heading)}</span></nav>`
    : '';
  const actions = [1, 2]
    .map((n) => [m[`action${n === 1 ? '' : n}`], m[`action${n === 1 ? '' : n}-href`]])
    .filter(([text]) => text)
    .map(([text, href], i) => `<a class="btn ${i === 0 ? 'btn-primary' : 'btn-secondary'}" href="${esc(href)}">${esc(text)}</a>`)
    .join('');
  return `<header class="page-head">
  ${trail}
  ${m.kicker ? `<p class="kicker">${esc(m.kicker)}</p>` : ''}
  <h1${id ? ` id="${id}"` : ''}>${esc(m.heading)}</h1>
  ${m.lead ? `<p class="lead">${esc(m.lead)}</p>` : ''}
  ${actions ? `<div class="actions">${actions}</div>` : ''}
  ${extra}
</header>`;
}

/** The side panel of a guide or a reading page: the studio, then the other guides. */
/** Section headings in rendered prose get ids, so the aside can link to them. */
const slug = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function withSectionIds(html) {
  const seen = new Map();
  const sections = [];
  const out = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, inner) => {
    let id = slug(inner) || 'section';
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    if (n > 1) id = `${id}-${n}`;
    sections.push([id, inner.replace(/<[^>]+>/g, '')]);
    return `<h2 id="${id}">${inner}</h2>`;
  });
  return { html: out, sections };
}

/** "On this page": the page's sections, the one in view marked as the reader moves (site/page-motion.js). */
function onThisPage(sections) {
  if (sections.length < 2) return '';
  return `<nav class="aside-card toc" aria-labelledby="aside-toc">
    <h2 id="aside-toc">On this page</h2>
    <ol>${sections.map(([id, text], i) => `<li><a href="#${id}"><span class="toc-n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>${esc(text)}</a></li>`).join('')}</ol>
  </nav>`;
}

function aside(page, all, sections = []) {
  const list = guides(all);
  const studio = `<section class="feature-card" aria-labelledby="aside-studio">
    <h2 id="aside-studio">Make it now</h2>
    <p>Open the studio, start from a blank brief or paste the one your AI assistant wrote.</p>
    <div class="actions"><a class="btn btn-on-blue" href="/studio/">Open the studio</a></div>
  </section>`;
  const more = `<nav class="aside-card" aria-labelledby="aside-guides">
    <h2 id="aside-guides">Guides</h2>
    <ul>${list.map((g) => `<li><a href="${g.route}"${g.route === page.route ? ' aria-current="page"' : ''}>${esc(g.meta.label)}</a></li>`).join('')}</ul>
  </nav>`;
  return `<aside class="guide-aside">${studio}${more}${onThisPage(sections)}</aside>`;
}

// ------------------------------------------------------------------ page kinds

/**
 * The hero's ring of flyers, in turning order, each with the colour of the light it casts on
 * the stage (the flyer's own accent: IEEE cyan and blue, or the Section's gold). Each must be
 * an approved gallery treatment; flyers are 4:5, the shape of a card on the ring.
 */
const HERO_CARDS = [
  ['flyer/ieee-sri-lanka-section/event-date.webp', '#00B5E2'],
  ['flyer/ieee-master/event-calendar.webp', '#7CCCF5'],
  ['flyer/ieee-sri-lanka-section/person-halo.webp', '#D4A84B'],
  ['flyer/ieee-sri-lanka-section/event-light-panel.webp', '#5DB8EC'],
  ['flyer/ieee-master/award-hero.webp', '#2E8BD8'],
  ['flyer/ieee-sri-lanka-section/recap-thanks.webp', '#E0A24E'],
  ['flyer/ieee-master/event-block-scene.webp', '#1F8FD6'],
  ['flyer/ieee-sri-lanka-section/award-navy-gold.webp', '#D4A84B'],
  ['flyer/ieee-sri-lanka-section/event-navy-panel.webp', '#00B5E2'],
];
const PROFILE_SHORT = { 'ieee-master': 'IEEE master brand', 'ieee-sri-lanka-section': 'IEEE Sri Lanka Section' };
const FLYER_KIND = { event: 'event flyer', person: 'speaker flyer', award: 'award flyer', recap: 'recap flyer' };
const PAUSE = '<svg class="warp-icon-pause" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6.5v11M15 6.5v11"/></svg><svg class="warp-icon-play" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.5 6.2v11.6L18 12z"/></svg>';
const CHEVRON = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;

function homeMain(page, ctx) {
  // A hero image must be an approved gallery treatment. The strict build refuses one that is
  // not; any other build leaves it out and says so, so a treatment pulled for re-approval
  // never stops the renderer that makes its new golden.
  const missing = HERO_CARDS.filter(([thumb]) => !ctx.entries.some((e) => e.thumb === thumb)).map(([t]) => t);
  if (missing.length) ctx.problem(`home: hero images that are not approved gallery treatments with a golden: ${missing.join(', ')}`);
  const cards = HERO_CARDS.filter(([thumb]) => !missing.includes(thumb)).map(([thumb, glow]) => {
    const e = ctx.entries.find((x) => x.thumb === thumb);
    const size = ctx.sizes[`gallery/${thumb}`] ?? { width: 640, height: 800 };
    const kind = e.sample === 'panel' ? 'speaker lineup flyer' : (FLYER_KIND[e.template] ?? 'flyer');
    const title = `${e.title} ${kind}, ${PROFILE_SHORT[e.profile]}`;
    return { thumb, glow, title, size };
  });
  // Five flyers make the still fan the page shows before the ring turns (and without script).
  const figures = cards.map((c, i) => `<figure data-glow="${c.glow}" data-title="${esc(c.title)}"${i < 5 ? ` class="still-${i + 1}"` : ''}><img src="/gallery/img/${c.thumb}" alt="${esc(c.title)}" width="${c.size.width}" height="${c.size.height}"${i < 5 ? (i < 3 ? ' fetchpriority="high"' : '') : ' loading="lazy"'} decoding="async"></figure>`).join('');
  const warp = cards.length ? `<div class="warp" data-warp data-interval="3.4" role="group" aria-roledescription="carousel" aria-label="Flyers made with the kit">
  <div class="warp-stage" style="--warp-glow: ${cards[0].glow}" tabindex="0" aria-label="Flyers made with the kit. Use the left and right arrow keys to turn the ring.">
    <div class="warp-still">${figures}</div>
  </div>
  <div class="warp-bar">
    <p class="warp-caption"><span class="warp-caption-k">Made with the kit</span><span class="warp-caption-v" data-warp-caption aria-live="polite">${esc(cards[0].title)}</span></p>
    <div class="warp-controls">
      <button type="button" class="warp-btn" data-warp-prev aria-label="Previous flyer">${CHEVRON('M14.5 6l-6 6 6 6')}</button>
      <button type="button" class="warp-btn warp-btn-pause" data-warp-pause aria-pressed="false">${PAUSE}<span class="visually-hidden" data-warp-pause-label>Pause the designs</span></button>
      <button type="button" class="warp-btn" data-warp-next aria-label="Next flyer">${CHEVRON('M9.5 6l6 6-6 6')}</button>
    </div>
  </div>
</div>` : '';
  const body = md(page.body).replace('<!-- folders -->', () => glassFoldersHtml(ctx.entries, ctx.thumbSizes));
  return `<section class="hero" aria-labelledby="hero-title">${pageHead(page, { id: 'hero-title' })}${warp}</section>
${body}`;
}

const VARIATION = { 'full-colour': 'Full colour', 'reversed-white': 'Reversed white', monochrome: 'Monochrome black' };

/** The Section identifier files from its pack manifest, each shown as it is on the ground it is made for. */
function identifiersHtml() {
  const section = getProfile('ieee-sri-lanka-section');
  // Horizontal, then stacked, then the flag; full colour, then reversed, then monochrome.
  const rank = (f) => (f.file.includes('Flag') ? 20 : f.layout === 'stacked' ? 10 : 0) + Object.keys(VARIATION).indexOf(f.variation);
  const tiles = [...section.identifiers].sort((a, b) => rank(a) - rank(b)).map((f) => {
    const name = f.file.replace(/\.svg$/i, '').replace(/\s+-\s+/g, ', ');
    const ground = f.ground === 'dark' ? 'navy' : 'light';
    const use = f.ground === 'dark' ? 'for dark, blue or black grounds' : 'for white and light grounds';
    const layout = f.file.includes('Flag') ? 'flag' : f.layout;
    return `<div class="ground-sample ground-${ground}"><img src="/engine/profiles/${section.id}/identifiers/${encodeURIComponent(f.file)}" alt="${esc(name)}" class="id-${layout}"><p><strong>${esc(VARIATION[f.variation] ?? f.variation)}, ${esc(layout)}</strong><br>${use}</p></div>`;
  });
  return `<div class="swatch-row">${tiles.join('')}</div>`;
}

function guideMain(page, ctx) {
  const { html, sections } = withSectionIds(md(page.body).replace('<!-- identifiers -->', () => identifiersHtml()));
  return `${pageHead(page, { crumbs: [['Guides', '/guides/']] })}
<div class="guide-layout"><article class="prose guide-prose">${html}</article>${aside(page, ctx.pages, sections)}</div>`;
}

/**
 * The picture at the top of each guide's card on the guides page (after 21st.dev's Bento Grid
 * by Manu Arora: a grid of cards, each led by a small visual). Piece guides show a real approved
 * design; the others draw what they are about. Decorative: the card's title and text carry it.
 */
const BENTO_THUMBS = {
  'guides/flyer': 'flyer/ieee-sri-lanka-section/event-date.webp',
  'guides/poster': 'poster/ieee-sri-lanka-section/event-navy.webp',
  'guides/certificate': 'certificate/ieee-sri-lanka-section/appreciation-classic.webp',
  'guides/linkedin-card': 'linkedin/ieee-sri-lanka-section/event-navy.webp',
  'guides/slide-cover': 'slide/ieee-sri-lanka-section/talk-navy.webp',
  'guides/document': 'document/ieee-sri-lanka-section/guide-editorial-a4.webp',
  'guides/slide-deck': 'deck/ieee-sri-lanka-section/showcase-editorial.webp',
};
const PROMPT = 'Make an IEEE flyer for our robotics panel. We have a moderator and four speakers.';
function bentoArt(g, ctx) {
  const thumb = BENTO_THUMBS[g.id];
  if (thumb && ctx.sizes[`gallery/${thumb}`]) {
    const s = ctx.sizes[`gallery/${thumb}`];
    return `<div class="bento-art bento-thumb" aria-hidden="true"><img src="/gallery/img/${thumb}" alt="" width="${s.width}" height="${s.height}" loading="lazy" decoding="async"></div>`;
  }
  const id = (file) => `/engine/profiles/ieee-sri-lanka-section/identifiers/${encodeURIComponent(file)}`;
  if (g.id === 'guides/website') {
    return '<div class="bento-art bento-web" aria-hidden="true"><div class="bw-meta"><span>IEEE.org</span><span>More Sites</span></div><div class="bw-hero"><b></b><i></i></div><div class="bw-cards"><span></span><span></span><span></span></div></div>';
  }
  if (g.id === 'guides/logos-for-dark-grounds') {
    return `<div class="bento-art bento-grounds" aria-hidden="true"><span class="g-light"><img src="${id('IEEE SL Logo - Horizontal - Original.svg')}" alt=""></span><span class="g-navy"><img src="${id('IEEE SL Logo - Horizontal - White.svg')}" alt=""></span></div>`;
  }
  if (g.id === 'guides/cut-out-photo') {
    return '<div class="bento-art bento-cutout" aria-hidden="true"><svg viewBox="0 0 120 120"><circle cx="60" cy="44" r="20"/><path d="M22,120c4-26,20-40,38-40s34,14,38,40z"/></svg></div>';
  }
  if (g.id === 'guides/claude-code') {
    return '<div class="bento-art bento-term" aria-hidden="true"><span class="t-dot"></span><span class="t-dot"></span><span class="t-dot"></span><code><b>&gt;</b> make the robotics panel flyer, section profile</code></div>';
  }
  return `<div class="bento-art bento-chat" aria-hidden="true"><span class="bubble">${esc(PROMPT)}</span><span class="bubble reply">Here is your Studio link.</span></div>`;
}

function guidesIndexMain(page, ctx) {
  const list = guides(ctx.pages);
  const groups = GUIDE_GROUPS.map(([id, title, lead]) => {
    const items = list.filter((g) => g.meta.group === id);
    if (!items.length) return '';
    return `<section aria-labelledby="group-${id}">
  <div class="section-head"><h2 id="group-${id}">${esc(title)}</h2><p>${esc(lead)}</p></div>
  <div class="card-grid bento bento-${items.length}">${items.map((g) => `<article class="link-card bento-card">
    ${bentoArt(g, ctx)}
    <h3><a href="${g.route}">${esc(g.meta.label)}</a></h3>
    <p>${esc(g.meta.description)}</p>
    <span class="more" aria-hidden="true">Read the guide ${ARROW}</span>
  </article>`).join('')}</div>
</section>`;
  }).join('\n');
  const stray = list.filter((g) => !GUIDE_GROUPS.some(([id]) => id === g.meta.group));
  if (stray.length) throw new Error(`guides with no known group: ${stray.map((g) => g.id).join(', ')}`);
  return `${pageHead(page)}\n${groups}\n${page.body.trim() ? md(page.body) : ''}`;
}

function galleryMain(page, ctx) {
  return `${pageHead(page)}\n${page.body.trim() ? `<div class="gallery-intro">${md(page.body)}</div>` : ''}\n${galleryHtml(ctx.entries, ctx.thumbSizes)}`;
}

function brandMain(page, ctx) {
  const id = page.id.slice('brand/'.length);
  const note = getProfile(id).brandNote.replace(/^#\s+.*\n/, '');
  const other = id === 'ieee-master' ? 'ieee-sri-lanka-section' : 'ieee-master';
  const sources = `<aside class="guide-aside">
    <section class="feature-card" aria-labelledby="aside-studio">
      <h2 id="aside-studio">The studio checks these</h2>
      <p>Every rule here is checked before a download. A refusal names the rule it comes from.</p>
      <div class="actions"><a class="btn btn-on-blue" href="/studio/">Open the studio</a></div>
    </section>
    <nav class="aside-card" aria-labelledby="aside-sources">
      <h2 id="aside-sources">The official sources</h2>
      <ul>
        <li><a href="https://www.ieee.lk/brand-guidelines">IEEE Sri Lanka Section brand guidelines</a></li>
        <li><a href="https://brand-experience.ieee.org/">IEEE Brand Experience portal</a></li>
        <li><a href="/brand/${other}/">${esc(PROFILE_NAMES[other])} rules</a></li>
      </ul>
    </nav>
  </aside>`;
  const body = md(page.body).replace('<!-- compare -->', md(partial('brand/_compare')));
  const visuals = brandVisualsHtml(id);
  return `${pageHead(page)}
${visuals}
${body}
<div class="guide-layout"><article class="prose brand-note" aria-label="${esc(PROFILE_NAMES[id])} brand note">${renderMarkdown(note, { headingOffset: 1 })}</article>${sources}</div>`;
}

function readingMain(page, ctx) {
  return `${pageHead(page)}\n<div class="guide-layout"><article class="prose">${md(page.body)}</article>${aside(page, ctx.pages)}</div>`;
}

function notFoundMain(page) {
  return `${pageHead(page)}\n${md(page.body)}`;
}

function mainFor(page, ctx) {
  if (page.id === 'home') return homeMain(page, ctx);
  if (page.id === 'guides/index') return guidesIndexMain(page, ctx);
  if (page.id.startsWith('guides/')) return guideMain(page, ctx);
  if (page.id === 'gallery') return galleryMain(page, ctx);
  if (page.id.startsWith('brand/')) return brandMain(page, ctx);
  if (page.id === '404') return notFoundMain(page, ctx);
  return readingMain(page, ctx);
}

// ------------------------------------------------------------------ the build

/** The site's script and stylesheet as Vite built them, from its manifest. */
function builtAssets(outDir) {
  const file = join(outDir, '.vite/manifest.json');
  if (!existsSync(file)) throw new Error(`site: ${file} is missing; vite.config.js must build with manifest: true`);
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  const entry = manifest['site/site.js'];
  if (!entry?.file || entry.css?.length !== 1) throw new Error('site: the Vite manifest has no site/site.js entry with one stylesheet');
  // The Outfit faces every page paints first, preloaded so a page change never flashes the
  // fallback face while the stylesheet finds them.
  const fonts = (entry.assets ?? []).filter((a) => /outfit-latin-(400|600|700)-normal-[\w-]+\.woff2$/.test(a)).map((a) => `/${a}`);
  return { js: `/${entry.file}`, css: `/${entry.css[0]}`, fonts };
}

const preloads = (fonts) => fonts.map((f) => `<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>`).join('\n');

function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`layout.html: no value for {{${key}}}`);
    return values[key];
  });
}

/**
 * Writes the site into a Vite-built dist/.
 * @param {{outDir?: string, strict?: boolean, log?: (m: string) => void, approvals?: object[], catalog?: object[], shareGoldenOf?: (t: string) => string, checkAssets?: typeof assetProblems}} [opts]
 *   strict: fail on a missing or stale derived image or hero image (npm run build); otherwise
 *   warn and leave out what cannot be shown. approvals, catalog and shareGoldenOf replace
 *   docs/approvals.md, the catalog and the share card goldens, and checkAssets the derived image
 *   check (assetProblems), for tests.
 * @returns {string[]} the routes written
 */
export function buildSite({ outDir = DIST, strict = false, log = () => {}, approvals = readApprovals(), catalog = loadCatalog(), shareGoldenOf, checkAssets = assetProblems } = {}) {
  const problem = (msg) => {
    if (strict) throw new Error(msg);
    log(`${msg}\n(continuing: only npm run build refuses)`);
  };
  const problems = checkAssets({ approvals, catalog, ...(shareGoldenOf ? { shareGoldenOf } : {}) });
  if (problems.length) problem(`site: derived images are not current:\n  ${problems.join('\n  ')}`);
  const { js, css, fonts } = builtAssets(outDir);
  const pages = loadPages();
  const entries = galleryEntries({ approvals, catalog });
  const manifest = readManifest();
  const sizes = Object.fromEntries(Object.entries(manifest.files).map(([path, f]) => [path, { width: f.width, height: f.height }]));
  const thumbSizes = Object.fromEntries(entries.map((e) => [e.thumb, sizes[`gallery/${e.thumb}`]]).filter(([, s]) => s));
  const ctx = { pages, entries, sizes, thumbSizes, problem };
  const shareMade = (p) => existsSync(join(ASSETS, 'share', `${p.slug}.jpg`)) && (!shareGoldenOf || existsSync(shareGoldenOf(shareBrief(p).treatment)));
  const home = pages.find((p) => p.id === 'home');

  // The derived images, as they are.
  const copy = (from, to) => {
    if (existsSync(join(ASSETS, from))) cpSync(join(ASSETS, from), join(outDir, to), { recursive: true });
  };
  writeGraphicsKit(outDir);
  copy('gallery', 'gallery/img');
  copy('share', 'share');
  copy('icons/favicon.svg', 'favicon.svg');
  copy('icons/favicon-32x32.png', 'favicon-32x32.png');
  copy('icons/apple-touch-icon.png', 'apple-touch-icon.png');

  const routes = [];
  for (const page of pages) {
    if (page.id === 'studio') {
      // The studio page is Vite's; it gets the same head tags as every other page.
      const file = join(outDir, 'studio/index.html');
      const html = readFileSync(file, 'utf8');
      const at = /<title>[^<]*<\/title>\s*<meta name="description" content="[^"]*">/;
      if (!at.test(html)) throw new Error('site: dist/studio/index.html has no <title> followed by a meta description to replace');
      writeFileSync(file, html.replace(at, `<title>${esc(documentTitle(page))}</title>\n${headTags(page, page, shareMade(page))}`));
      routes.push(page.route);
      continue;
    }
    const html = fill(LAYOUT, {
      title: esc(documentTitle(page)),
      head: `${headTags(page, page.indexed ? page : home, shareMade(page.indexed ? page : home))}\n${preloads(fonts)}`,
      css,
      js,
      bodyClass: `page-${page.id.replace(/\//g, '-')}`,
      metaNav: metaNav(),
      siteHeader: siteHeader({ home: '/', actions: siteNav(page.route), cta: STUDIO_CTA }),
      main: mainFor(page, ctx),
      footer: complianceFooter(),
    });
    const file = join(outDir, page.out);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, html);
    routes.push(page.route);
  }

  const urls = pages.filter((p) => p.indexed).map((p) => `  <url><loc>${ORIGIN}${p.route}</loc></url>`);
  writeFileSync(join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
  rmSync(join(outDir, '.vite'), { recursive: true, force: true });
  log(`site: ${routes.length} pages, the gallery's ${entries.length} treatments and sitemap.xml written to ${outDir}`);
  return routes;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { build } = await import('vite');
  await build({ root: ROOT });
  buildSite({ strict: true, log: console.log });
}
