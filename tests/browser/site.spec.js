import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { briefFromFragment, briefToFragment, validateBriefShape } from '../../engine/brief.js';
import { documentFromFragment, documentToFragment, validateDocumentShape } from '../../engine/document.js';
import { deckFromFragment, deckToFragment, validateDeckShape } from '../../engine/deck.js';
import { getProfile } from '../../engine/profiles/index.js';
import { UNIT_THEME_IDS } from '../../engine/profiles/ieee-master/accents.js';
import { loadCatalog, loadDocumentCatalog, loadDeckCatalog, hasGolden, ROOT } from '../../scripts/catalog.mjs';
import { isApproved, readApprovals } from '../../scripts/approvals.mjs';
import { startPreview } from '../../render/server.mjs';
import { assetProblems } from '../../site/asset-manifest.mjs';
import { contrastFailures } from './helpers/contrast.js';

// The design.ieee.lk website around the studio (Task 16a), tested as it ships: the BUILT site
// in dist/ (global-setup.mjs builds it when stale), served by `vite preview`. Chromium runs the
// full set; the home page's #brief= forward also runs in Firefox and WebKit.

const SITE = 'https://design.ieee.lk';
const GUIDES = ['flyer', 'poster', 'certificate', 'linkedin-card', 'slide-cover', 'document', 'slide-deck', 'website', 'cut-out-photo', 'logos-for-dark-grounds', 'claude-ai', 'chatgpt', 'claude-code'];
const ROUTES = [
  '/',
  '/studio/',
  '/guides/',
  ...GUIDES.map((g) => `/guides/${g}/`),
  '/gallery/',
  '/brand/ieee-master/',
  '/brand/ieee-sri-lanka-section/',
  '/get-the-kit/',
];

// Copied verbatim from the ieee-benefits DESIGN.md, "Mandatory Global Page Elements" (pinned
// commit 3d5f3a44e0b6ecf40d4c6cee67cadc17ca4b1f4e, docs/sources.md).
const META_NAV = [
  ['IEEE.org', 'https://www.ieee.org/index.html'],
  ['IEEE Xplore\u00ae', 'https://www.ieeexplore.ieee.org/Xplore/guesthome.jsp'],
  ['IEEE Standards', 'https://standards.ieee.org/'],
  ['IEEE Spectrum', 'https://spectrum.ieee.org/'],
  ['More Sites', 'https://www.ieee.org/sitemap.html'],
  ['Join IEEE', 'https://www.ieee.org/membership/join/index.html?WT.mc_id=hc_join'],
  ['Donate', 'https://www.ieee.org/give'],
];
const FOOTER_LINKS = [
  ['Home', 'http://www.ieee.org/index.html'],
  ['Sitemap', 'http://www.ieee.org/sitemap.html'],
  ['Contact & Support', 'http://www.ieee.org/about/contact_center/index.html'],
  ['Accessibility', 'http://www.ieee.org/accessibility_statement.html'],
  ['Nondiscrimination Policy', 'http://www.ieee.org/p9-26.html'],
  ['IEEE Ethics Reporting', 'http://ieee-ethics-reporting.org/'],
  ['IEEE Privacy Policy', 'http://www.ieee.org/security_privacy.html'],
  ['Terms & Disclosures', 'https://www.ieee.org/about/help/site-terms-conditions.html'],
  ['Feedback', 'https://www.ieee.org/about/feedback-ieee-site.html'],
];
const COPYRIGHT = (year) => `\u00a9 Copyright ${year} IEEE - All rights reserved. A public charity, IEEE is the world's largest technical professional organization dedicated to advancing technology for the benefit of humanity.`;
const DASH = /[\u2013\u2014]/;

const chromiumOnly = (browserName) => test.skip(browserName !== 'chromium', 'the full set runs in Chromium');

const THEME_KEY = 'ieee-design-theme';
/**
 * Opens pages in a theme the way a volunteer gets it: the system always prefers dark, so light
 * is the default proving itself, and dark is a stored choice from the toggle.
 */
async function useTheme(page, theme) {
  await page.emulateMedia({ colorScheme: 'dark' });
  if (theme === 'dark') await page.addInitScript((key) => localStorage.setItem(key, 'dark'), THEME_KEY);
}
const themeOf = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--theme').trim());
/** The first family of an element's computed font stack. */
const faceOf = (page, sel) => page.evaluate((q) => {
  const el = document.querySelector(q);
  return el ? getComputedStyle(el).fontFamily.split(',')[0].replace(/"/g, '').trim() : null;
}, sel);

let preview;
let origin;
test.beforeAll(async () => {
  preview = await startPreview();
  origin = preview.origin;
});
test.afterAll(async () => {
  await preview?.close();
});

/** A page's head and landmarks, as the page itself reports them. */
const headOf = (page) => page.evaluate(() => {
  const meta = (sel) => document.querySelector(sel)?.getAttribute('content') ?? null;
  return {
    lang: document.documentElement.lang,
    title: document.title,
    h1: document.querySelectorAll('h1').length,
    description: meta('meta[name="description"]'),
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
    ogTitle: meta('meta[property="og:title"]'),
    ogDescription: meta('meta[property="og:description"]'),
    ogUrl: meta('meta[property="og:url"]'),
    ogType: meta('meta[property="og:type"]'),
    ogImage: meta('meta[property="og:image"]'),
    ogImageWidth: meta('meta[property="og:image:width"]'),
    ogImageHeight: meta('meta[property="og:image:height"]'),
    ogImageAlt: meta('meta[property="og:image:alt"]'),
    ogImageType: meta('meta[property="og:image:type"]'),
    twitterCard: meta('meta[name="twitter:card"]'),
    twitterImage: meta('meta[name="twitter:image"]'),
    icon: document.querySelector('link[rel="icon"]')?.getAttribute('href') ?? null,
    themeColor: meta('meta[name="theme-color"]'),
    inlineScripts: [...document.querySelectorAll('script')].filter((s) => !s.src).length,
    scriptOrigins: [...document.querySelectorAll('script[src]')].map((s) => new URL(s.src).origin),
    handlers: [...document.querySelectorAll('*')].filter((el) => [...el.attributes].some((a) => a.name.startsWith('on'))).length,
  };
});

/** Width and height from a JPEG's start of frame marker. */
function jpegSize(bytes) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < bytes.length;) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    const length = bytes.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { width: bytes.readUInt16BE(i + 7), height: bytes.readUInt16BE(i + 5) };
    }
    i += 2 + length;
  }
  return null;
}

test('every route returns 200 with one h1, a unique title, a canonical link and a 1200 x 630 share image', async ({ page, request, browserName }) => {
  chromiumOnly(browserName);
  test.setTimeout(120_000);
  const titles = new Map();
  const images = new Set();
  for (const route of ROUTES) {
    const res = await page.goto(`${origin}${route}`);
    expect(res.status(), route).toBe(200);
    const h = await headOf(page);
    expect(h.lang, route).toBe('en');
    expect(h.h1, route).toBe(1);
    expect(h.title, route).toMatch(/\S/);
    expect(titles.get(h.title), `${route} shares its title with ${titles.get(h.title)}`).toBeUndefined();
    titles.set(h.title, route);
    expect(h.description?.length ?? 0, route).toBeGreaterThan(50);
    expect(h.canonical, route).toBe(`${SITE}${route}`);
    expect(h.ogUrl, route).toBe(`${SITE}${route}`);
    expect(h.ogTitle, route).toBeTruthy();
    expect(h.ogDescription, route).toBeTruthy();
    expect(h.ogType, route).toBe('website');
    expect(h.ogImage, route).toMatch(new RegExp(`^${SITE}/share/[a-z0-9-]+\\.jpg$`));
    expect([h.ogImageWidth, h.ogImageHeight], route).toEqual(['1200', '630']);
    expect(h.ogImageAlt, route).toBeTruthy();
    expect(h.ogImageType, route).toBe('image/jpeg');
    expect(h.twitterCard, route).toBe('summary_large_image');
    expect(h.twitterImage, route).toBe(h.ogImage);
    expect(h.icon, route).toBeTruthy();
    expect(h.themeColor, route).toBe('#00629B');
    // No inline script and no inline handler: Task 17 sets a strict CSP.
    expect(h.inlineScripts, route).toBe(0);
    expect(h.handlers, route).toBe(0);
    expect(h.scriptOrigins.every((o) => o === origin), route).toBe(true);
    images.add(h.ogImage);
  }
  // One share image per page, each a real 1200 x 630 JPEG.
  expect(images.size).toBe(ROUTES.length);
  for (const url of images) {
    const res = await request.get(url.replace(SITE, origin));
    expect(res.status(), url).toBe(200);
    expect(jpegSize(await res.body()), url).toEqual({ width: 1200, height: 630 });
  }
});

test('every page carries the IEEE meta-navigation and the compliance footer, verbatim', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  test.setTimeout(90_000);
  const year = new Date().getFullYear();
  for (const route of [...ROUTES, '/404.html']) {
    await page.goto(`${origin}${route}`);
    const nav = page.getByRole('navigation', { name: 'IEEE sites' });
    for (const [name, href] of META_NAV) await expect(nav.getByRole('link', { name, exact: true }), route).toHaveAttribute('href', href);
    const footer = page.locator('footer.ieee-footer');
    const links = await footer.locator('.footer-links a').evaluateAll((as) => as.map((a) => [a.textContent, a.getAttribute('href')]));
    expect(links, route).toEqual(FOOTER_LINKS);
    await expect(footer.locator('.copyright'), route).toHaveText(COPYRIGHT(year));
    // The site header: the Section lockup, linking home.
    await expect(page.locator('.site-header .brand-group'), route).toHaveAttribute('href', '/');
    // Nothing paints over the footer (a page glow once did, on the short studio opener), and
    // the page ends where the footer ends.
    const cover = await footer.evaluate((f) => {
      f.scrollIntoView({ block: 'end' });
      const b = f.getBoundingClientRect();
      const hits = [0.05, 0.5, 0.95].map((x) => document.elementFromPoint(b.left + b.width * x, b.top + b.height / 2));
      return { covered: hits.filter((h) => !f.contains(h)).map((h) => h?.className ?? null), below: document.documentElement.scrollHeight - (b.bottom + window.scrollY) };
    });
    expect(cover.covered, route).toEqual([]);
    expect(cover.below, route).toBeLessThanOrEqual(1);
  }
});

test('no built page has an em or en dash', async ({ request, browserName }) => {
  chromiumOnly(browserName);
  const pages = [];
  const visit = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) visit(p);
      else if (e.name.endsWith('.html') || e.name.endsWith('.xml')) pages.push(p);
    }
  };
  visit(join(ROOT, 'dist'));
  expect(pages.length).toBeGreaterThanOrEqual(ROUTES.length + 1);
  for (const p of pages) expect(DASH.test(readFileSync(p, 'utf8')), relative(ROOT, p)).toBe(false);
  // And what each route serves, as the browser gets it.
  for (const route of ROUTES) expect(DASH.test(await (await request.get(`${origin}${route}`)).text()), route).toBe(false);
});

test('the gallery shows every approved treatment, and each link opens the studio with a valid brief or document', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  const approvals = readApprovals();
  const variantKey = (e) => (e.sample && e.sample !== e.template ? `${e.template}-${e.sample}` : e.template);
  const expected = new Set([
    ...loadCatalog()
      .filter((e) => isApproved(approvals, e) && hasGolden(e))
      .map((e) => `${e.piece}/${e.profile}/${variantKey(e)}/${e.treatment}`),
    ...loadDocumentCatalog()
      .filter((e) => isApproved(approvals, e) && hasGolden(e))
      .map((e) => `document/${e.profile}/${e.document}-${e.paper}/${e.treatment}`),
    ...loadDeckCatalog()
      .filter((e) => isApproved(approvals, e) && hasGolden(e))
      .map((e) => `deck/${e.profile}/${e.sample}/${e.treatment}`),
  ]);
  await page.goto(`${origin}/gallery/`);
  const tiles = await page.locator('.gallery-tile').evaluateAll((els) => els.map((el) => ({
    section: el.closest('section.gallery-piece')?.id ?? '',
    href: el.querySelector('a.tile-open')?.getAttribute('href') ?? '',
    link: el.querySelector('a.tile-open')?.textContent.trim() ?? '',
    title: el.querySelector('.tile-title')?.textContent.trim() ?? '',
    note: el.querySelector('.tile-note')?.textContent.trim() ?? '',
    img: el.querySelector('img') ? { w: el.querySelector('img').naturalWidth, alt: el.querySelector('img').alt, src: el.querySelector('img').getAttribute('src') } : null,
  })));
  const seen = new Set();
  let firstGraphic = null;
  let firstDocument = null;
  let firstDeck = null;
  for (const t of tiles) {
    expect(t.link).toBe('Open in the studio');
    expect(t.title).toBeTruthy();
    expect(t.note).toBeTruthy();
    if (t.section === 'document') {
      expect(/^\/studio\/#docz?=/.test(t.href), t.href).toBe(true);
      const { doc, markdown, error } = documentFromFragment(t.href.slice(t.href.indexOf('#')));
      expect(error, t.title).toBeNull();
      expect(validateDocumentShape(doc), t.title).toEqual({ ok: true, errors: [] });
      const treatments = getProfile(doc.profile).documents?.[doc.document] ?? [];
      expect(treatments.some((x) => x.id === doc.treatment), `${doc.document} ${doc.treatment}`).toBe(true);
      // Every image field is an upload placeholder: no sample file path leaks into a link.
      expect(markdown).not.toMatch(/assets\/|\.png|\.svg|\.jpe?g/i);
      seen.add(`document/${doc.profile}/${doc.document}-${doc.paper ?? 'a4'}/${doc.treatment}`);
      if (!firstDocument) firstDocument = { href: t.href, doc };
    } else if (t.section === 'deck') {
      expect(/^\/studio\/#deckz?=/.test(t.href), t.href).toBe(true);
      const { deck, markdown, error } = deckFromFragment(t.href.slice(t.href.indexOf('#')));
      expect(error, t.title).toBeNull();
      expect(validateDeckShape(deck), t.title).toEqual({ ok: true, errors: [] });
      const treatments = getProfile(deck.profile).slides ?? [];
      expect(treatments.some((x) => x.id === deck.treatment), `deck ${deck.treatment}`).toBe(true);
      expect(markdown).not.toMatch(/assets\/|\.png|\.svg|\.jpe?g/i);
      seen.add(`deck/${deck.profile}/showcase/${deck.treatment}`);
      if (!firstDeck) firstDeck = { href: t.href, deck };
    } else {
      expect(t.href.startsWith('/studio/#brief='), t.href).toBe(true);
      const { brief, error } = briefFromFragment(t.href.slice(t.href.indexOf('#')));
      expect(error).toBeNull();
      expect(validateBriefShape(brief)).toEqual({ ok: true, errors: [] });
      const treatments = getProfile(brief.profile).treatments[brief.piece]?.[brief.template] ?? [];
      expect(treatments.some((x) => x.id === brief.treatment), `${brief.piece} ${brief.template} ${brief.treatment}`).toBe(true);
      // Every image field is an upload placeholder: no sample file path leaks into a link.
      const json = JSON.stringify(brief);
      expect(json).not.toMatch(/assets\/|\.png|\.svg|\.jpe?g/i);
      const briefTemplate = brief.template === 'event' && brief.speakers?.length
        ? 'event-panel'
        : brief.template === 'event' && brief.background !== undefined
          ? 'event-scene'
          // The award concepts sample is the one master award flyer with a recipient photo.
          : brief.piece === 'flyer' && brief.profile === 'ieee-master' && brief.template === 'award' && brief.photo !== undefined
            ? 'award-award-concepts'
            : UNIT_THEME_IDS.includes(brief.palette)
              ? `${brief.template}-${brief.palette}`
              : brief.template;
      seen.add(`${brief.piece}/${brief.profile}/${briefTemplate}/${brief.treatment}`);
      if (!firstGraphic) firstGraphic = { href: t.href, brief };
    }
    expect(t.img?.alt, t.title).toBeTruthy();
    expect(t.img?.src, t.title).toMatch(/^\/gallery\/img\/.+\.webp$/);
  }
  expect([...seen].sort()).toEqual([...expected].sort());
  expect(tiles.length).toBe(expected.size);
  // Every thumbnail loads.
  await page.evaluate(async () => {
    for (const img of document.querySelectorAll('.gallery-tile img')) {
      img.loading = 'eager';
      await img.decode();
    }
  });
  const broken = await page.locator('.gallery-tile img').evaluateAll((els) => els.filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')));
  expect(broken).toEqual([]);
  // One graphic link and one document link both really open in the studio.
  await page.goto(`${origin}${firstGraphic.href}`);
  await page.waitForFunction(() => Boolean(window.__studio));
  const opened = await page.evaluate(() => window.__studio.brief());
  expect(opened.template).toBe(firstGraphic.brief.template);
  expect(firstDocument).toBeTruthy();
  await page.goto(`${origin}${firstDocument.href}`);
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
  const openedDoc = await page.evaluate(() => window.__studio.document());
  expect(openedDoc.document).toBe(firstDocument.doc.document);
  expect(openedDoc.profile).toBe(firstDocument.doc.profile);
  expect(firstDeck).toBeTruthy();
  await page.goto(`${origin}${firstDeck.href}`);
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
  const openedDeck = await page.evaluate(() => window.__studio.deck());
  expect(openedDeck.deck).toBe(true);
  expect(openedDeck.profile).toBe(firstDeck.deck.profile);
});

test('the home page forwards a #brief= or #doc= link to the studio with it loaded', async ({ page }) => {
  const brief = { v: 1, profile: 'ieee-sri-lanka-section', piece: 'linkedin', template: 'announcement', title: 'Nominations are open', kicker: 'Section news' };
  await page.goto(`${origin}/${briefToFragment(brief)}`);
  await page.waitForURL(`${origin}/studio/${briefToFragment(brief)}`);
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
  expect(await page.evaluate(() => window.__studio.brief())).toMatchObject(brief);
  const docFrag = documentToFragment({
    v: 1,
    profile: 'ieee-sri-lanka-section',
    document: 'letter',
    title: 'Forwarded Letter',
    date: '12 March 2027',
    recipient: 'Chair\nExample Branch',
    salutation: 'Dear Chair,',
    subject: 'Forwarded test letter',
    valediction: 'Yours sincerely,',
    body: 'This letter tests forwarding from the home page.',
  });
  await page.goto(`${origin}/${docFrag}`);
  await page.waitForURL(`${origin}/studio/${docFrag}`);
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
  expect(await page.evaluate(() => window.__studio.document())).toMatchObject({ document: 'letter', title: 'Forwarded Letter' });
  const deckFrag = deckToFragment(`---
v: 1
deck: true
profile: ieee-sri-lanka-section
title: Forwarded Deck
---

## Forwarded Deck
layout: title

---

## Thank you
layout: closing
`);
  await page.goto(`${origin}/${deckFrag}`);
  await page.waitForURL(`${origin}/studio/${deckFrag}`);
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
  expect(await page.evaluate(() => window.__studio.deck())).toMatchObject({ deck: true, title: 'Forwarded Deck' });
  // /index.html is the home page too.
  await page.goto(`${origin}/index.html${briefToFragment(brief)}`);
  await page.waitForURL(`${origin}/studio/${briefToFragment(brief)}`);
  // Without a brief or doc the home page stays put.
  await page.goto(`${origin}/`);
  await expect(page.locator('h1')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/');
});

test('get-the-kit offers all four skills (graphics, documents, slides, web) ZIP and Markdown downloads', async ({ page, request, browserName }) => {
  chromiumOnly(browserName);
  await page.goto(`${origin}/get-the-kit/`);
  const liveCards = page.locator('.skill-card.skill-live');
  await expect(liveCards).toHaveCount(4);
  await expect(liveCards.nth(0)).toContainText('ieee-graphics');
  await expect(liveCards.nth(1)).toContainText('ieee-documents');
  await expect(liveCards.nth(2)).toContainText('ieee-slides');
  await expect(liveCards.nth(3)).toContainText('ieee-web');
  for (const href of [
    '/kit/ieee-graphics.zip', '/kit/ieee-graphics.md',
    '/kit/ieee-documents.zip', '/kit/ieee-documents.md',
    '/kit/ieee-slides.zip', '/kit/ieee-slides.md',
    '/kit/ieee-web.zip', '/kit/ieee-web.md',
  ]) {
    await expect(page.locator(`main a[href="${href}"]`).first()).toBeVisible();
    const res = await request.get(`${origin}${href}`);
    expect(res.status(), href).toBe(200);
    expect((await res.body()).length, href).toBeGreaterThan(500);
  }
});

test('the copyright year is the current one when the page is read, not when it was built', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  // A later year than any build: the static pages and the studio must both follow the clock.
  await page.clock.install({ time: new Date('2031-01-02T10:00:00Z') });
  for (const route of ['/', '/guides/flyer/', '/404.html', '/studio/']) {
    await page.goto(`${origin}${route}`);
    await expect(page.locator('footer.ieee-footer .copyright'), route).toHaveText(COPYRIGHT(2031));
  }
});

test('the 404 page has the layout, says what happened and is not indexed', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  const res = await page.goto(`${origin}/404.html`);
  expect(res.status()).toBe(200);
  const h = await headOf(page);
  expect(h.h1).toBe(1);
  expect(h.inlineScripts).toBe(0);
  expect(await page.locator('meta[name="robots"]').getAttribute('content')).toBe('noindex');
  await expect(page.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
  await expect(page.getByRole('link', { name: 'Open the studio' }).first()).toHaveAttribute('href', '/studio/');
});

test('the sitemap lists every route at its canonical URL', async ({ request, browserName }) => {
  chromiumOnly(browserName);
  const res = await request.get(`${origin}/sitemap.xml`);
  expect(res.status()).toBe(200);
  const locs = [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(locs.sort()).toEqual(ROUTES.map((r) => `${SITE}${r}`).sort());
});

test('the gallery thumbnails and share images are current', async ({ browserName }) => {
  chromiumOnly(browserName);
  expect(assetProblems()).toEqual([]);
});

for (const width of [375, 650, 1440]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`site pages at ${width} px in the ${colorScheme} theme have no horizontal scroll`, async ({ page, browserName }) => {
      chromiumOnly(browserName);
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height: 900 });
      await useTheme(page, colorScheme);
      for (const route of [...ROUTES, '/404.html']) {
        await page.goto(`${origin}${route}`);
        const r = await page.evaluate(() => {
          // The page clips stray overflow (body overflow-x), so scrollWidth alone would hide a
          // cut-off element: every visible element must also end inside the window, unless it
          // sits in a box that scrolls on its own (a code block, a wide table).
          const scrolls = (el) => {
            // The hero stage clips its ring on purpose: cards run off its edges as they turn.
            if (el.closest('.warp-stage')) return true;
            for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
              if (['auto', 'scroll'].includes(getComputedStyle(n).overflowX)) return true;
            }
            return false;
          };
          const out = [...document.body.querySelectorAll('*')].filter((el) => {
            const b = el.getBoundingClientRect();
            return b.width && (b.right > window.innerWidth + 1 || b.left < -1) && !el.closest('.skip-link, [hidden]') && getComputedStyle(el).visibility !== 'hidden' && !scrolls(el);
          }).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`);
          return {
            scroll: document.documentElement.scrollWidth,
            inner: window.innerWidth,
            out,
            theme: getComputedStyle(document.documentElement).getPropertyValue('--theme').trim(),
          };
        });
        expect(r.scroll, route).toBeLessThanOrEqual(r.inner);
        expect(r.out, route).toEqual([]);
        if (route === '/') {
          // The hero's still fan of flyers stays on its stage, clear of the section below.
          const spill = await page.evaluate(() => {
            const stage = document.querySelector('.warp-stage').getBoundingClientRect();
            return Math.max(...[...document.querySelectorAll('.warp-still figure[class^="still-"]')]
              .filter((f) => getComputedStyle(f).display !== 'none')
              .map((f) => f.getBoundingClientRect().bottom - stage.bottom));
          });
          expect(spill, 'hero art below the stage').toBeLessThanOrEqual(0);
        }
        expect(r.theme, route).toBe(colorScheme);
      }
    });
  }
}

for (const colorScheme of ['light', 'dark']) {
  test(`site text meets WCAG AA in the ${colorScheme} theme`, async ({ page, browserName }) => {
    chromiumOnly(browserName);
    test.setTimeout(120_000);
    await useTheme(page, colorScheme);
    const failures = [];
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ROUTES.filter((r) => r !== '/studio/')) {
        await page.goto(`${origin}${route}`);
        failures.push(...(await contrastFailures(page)).map((f) => `${route} at ${width}: ${f}`));
      }
    }
    expect([...new Set(failures)]).toEqual([]);
  });
}

test('on a phone the site menu opens, links every section and closes on Escape', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(`${origin}/guides/poster/`);
  const menu = page.locator('details.site-menu');
  await menu.locator('summary').click();
  const links = menu.getByRole('navigation', { name: 'Site' }).getByRole('link');
  await expect(links).toHaveText(['Studio', 'Guides', 'Gallery', 'Brand rules', 'Get the kit']);
  await expect(menu.getByRole('link', { name: 'Guides' })).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('Escape');
  await expect(links.first()).toBeHidden();
});

test('the theme toggle switches a site page and is remembered across pages', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(`${origin}/guides/flyer/`);
  expect(await themeOf(page)).toBe('light');
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await expect.poll(() => themeOf(page)).toBe('dark');
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe('dark');
  await page.goto(`${origin}/gallery/`);
  expect(await themeOf(page)).toBe('dark');
  await expect(page.getByRole('button', { name: 'Light theme' })).toBeVisible();
  await page.getByRole('button', { name: 'Light theme' }).click();
  await expect.poll(() => themeOf(page)).toBe('light');
  await page.reload();
  expect(await themeOf(page)).toBe('light');
});

test('without a stored choice the site is light even when the system prefers dark, and a stored choice wins', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const route of ['/', '/guides/flyer/', '/gallery/', '/get-the-kit/', '/404.html']) {
    await page.goto(`${origin}${route}`);
    const r = await page.evaluate(() => ({
      theme: getComputedStyle(document.documentElement).getPropertyValue('--theme').trim(),
      ground: getComputedStyle(document.body).backgroundColor,
      attr: document.documentElement.getAttribute('data-theme'),
      scheme: document.querySelector('meta[name="color-scheme"]')?.content,
      lockup: getComputedStyle(document.querySelector('.brand-logo.for-light')).display,
    }));
    expect(r, route).toEqual({ theme: 'light', ground: 'rgb(242, 245, 249)', attr: null, scheme: 'light', lockup: 'block' });
  }
  // A stored dark choice is applied in the head, before the stylesheet paints, on a light system too.
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate((key) => localStorage.setItem(key, 'dark'), THEME_KEY);
  await page.goto(`${origin}/`);
  expect(await page.evaluate(() => [...document.head.querySelectorAll('script[src], link[rel="stylesheet"]')].map((e) => e.tagName.toLowerCase() + (e.type === 'module' ? ' module' : '')).slice(0, 2))).toEqual(['script', 'link']);
  expect(await themeOf(page)).toBe('dark');
  // Blocked storage leaves the light default and no error.
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
  await page.goto(`${origin}/guides/flyer/`);
  expect(await themeOf(page)).toBe('light');
  await page.getByRole('button', { name: 'Dark theme' }).click();
  await expect.poll(() => themeOf(page)).toBe('dark');
  expect(errors).toEqual([]);
});

test('site pages set body text, headings and controls in Outfit; the IEEE bars keep Verdana', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  const urls = [];
  for (const route of ['/', '/guides/flyer/', '/gallery/', '/brand/ieee-master/', '/brand/ieee-sri-lanka-section/', '/get-the-kit/']) {
    await page.goto(`${origin}${route}`);
    await page.evaluate(() => document.fonts.ready);
    for (const sel of ['body', 'main p', 'h1', 'main h2', '.brand-text', '.site-menu summary, .site-nav a', '.theme-label']) {
      expect(await faceOf(page, sel), `${route} ${sel}`).toBe('Outfit');
    }
    for (const sel of ['.ieee-meta-nav', '.ieee-footer .footer-links a', '.ieee-footer .copyright']) {
      expect(await faceOf(page, sel), `${route} ${sel}`).toBe('Verdana');
    }
    const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/"/g, '')} ${f.weight}`));
    expect(loaded, route).toEqual(expect.arrayContaining(['Outfit 400', 'Outfit 700']));
    expect(loaded.filter((f) => !f.startsWith('Outfit')), route).toEqual([]);
    urls.push(...await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\.woff2/.test(n))));
  }
  // Every face comes from this origin's own woff2 files, never a font CDN.
  expect(urls.length).toBeGreaterThan(0);
  for (const u of urls) expect(u, u).toMatch(new RegExp(`^${origin}/assets/outfit-latin(-ext)?-[4-7]00-normal-[\\w-]+\\.woff2$`));
});

test('sections below the fold rise in as they scroll into view, and the hero ring of flyers turns', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(`${origin}/`);
  const r = await page.evaluate(() => ({
    js: document.documentElement.classList.contains('js'),
    hidden: [...document.querySelectorAll('.reveal')].map((el) => [el.getBoundingClientRect().top > window.innerHeight, getComputedStyle(el).opacity]),
    onScreen: [...document.querySelectorAll('h1, .hero .lead, .hero .actions')].map((el) => getComputedStyle(el).opacity),
    glows: ['::before', '::after'].map((p) => getComputedStyle(document.querySelector('.site-main'), p).animationName),
  }));
  expect(r.js).toBe(true);
  expect(r.hidden.length).toBeGreaterThan(3);
  // Only blocks below the fold wait; what a reader sees first is there at once.
  for (const [below, opacity] of r.hidden) expect([below, opacity]).toEqual([true, '0']);
  expect(r.onScreen.every((o) => o === '1')).toBe(true);
  expect(r.glows).toEqual(['glow-drift-a', 'glow-drift-b']);
  // The ring goes live (the WebGL lens on a real GPU, the CSS 3D ring on a software renderer like
  // this headless one), and turns on its own: the caption follows the front card.
  await expect(page.locator('.warp[data-live]')).toHaveCount(1);
  expect(['gl', 'dom']).toContain(await page.locator('.warp').getAttribute('data-mode'));
  const first = await page.locator('[data-warp-caption]').textContent();
  await expect.poll(() => page.locator('[data-warp-caption]').textContent(), { timeout: 8000 }).not.toBe(first);
  // The pause button stops it, and says so.
  await page.locator('[data-warp-pause]').click();
  await expect(page.locator('[data-warp-pause]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-warp-pause]')).toHaveAccessibleName('Play the designs');
  // The folders hold real designs that open in the studio, and open with a click.
  const folder = page.locator('.gf-root').first();
  await folder.scrollIntoViewIfNeeded();
  const hit = folder.locator('.gf-hit');
  await expect(hit).toHaveAttribute('aria-expanded', 'false');
  expect(await folder.locator('.gf-files').evaluate((el) => el.inert)).toBe(true);
  await hit.click();
  await expect(hit).toHaveAttribute('aria-expanded', 'true');
  expect(await folder.locator('.gf-files').evaluate((el) => el.inert)).toBe(false);
  const hrefs = await folder.locator('a.gf-sheet').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs.length).toBeGreaterThan(1);
  for (const h of hrefs) expect(h.startsWith('/studio/#brief='), h).toBe(true);
  await page.keyboard.press('Escape');
  await expect(hit).toHaveAttribute('aria-expanded', 'false');
  // Scrolled to the end, every block has risen and handed back its own styles.
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 60));
    }
  });
  await expect.poll(() => page.evaluate(() => document.querySelectorAll('.reveal').length), { timeout: 5000 }).toBe(0);
  const after = await page.evaluate(() => [...document.querySelectorAll('.link-card, .piece-chip, .section-head')].map((el) => getComputedStyle(el).opacity));
  expect(after.every((o) => o === '1')).toBe(true);
});

test('with reduced motion nothing moves: no reveal, no float, no drift, no hover lift', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of ['/', '/guides/flyer/', '/gallery/']) {
    await page.goto(`${origin}${route}`);
    const r = await page.evaluate(() => ({
      reveal: document.querySelectorAll('.reveal').length,
      animations: document.getAnimations().length,
      hidden: [...document.querySelectorAll('main *')].filter((el) => getComputedStyle(el).opacity !== '1').length,
    }));
    expect(r, route).toEqual({ reveal: 0, animations: 0, hidden: 0 });
  }
  // The gallery tiles lift on hover without reduced motion (the home page has no hover cards).
  await page.goto(`${origin}/gallery/`);
  const card = page.locator('.gallery-tile').first();
  await card.scrollIntoViewIfNeeded();
  await card.hover();
  expect(await card.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('with JavaScript off every section is visible and nothing waits to be revealed', async ({ browser, browserName }) => {
  chromiumOnly(browserName);
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  const page = await context.newPage();
  for (const route of ['/', '/guides/flyer/', '/gallery/', '/brand/ieee-sri-lanka-section/', '/get-the-kit/']) {
    await page.goto(`${origin}${route}`);
    const r = await page.evaluate(() => ({
      js: document.documentElement.classList.contains('js'),
      hidden: [...document.querySelectorAll('main *')].filter((el) => getComputedStyle(el).opacity !== '1').map((el) => el.className),
      text: document.querySelector('main').innerText.length,
    }));
    expect(r.js, route).toBe(false);
    expect(r.hidden, route).toEqual([]);
    expect(r.text, route).toBeGreaterThan(200);
  }
  await context.close();
});

test('the motion moves nothing in the layout: no layout shift while the home page scrolls and the cards rise', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(`${origin}/`);
  await page.evaluate(() => document.fonts.ready);
  const shift = await page.evaluate(async () => {
    let total = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) total += e.value;
    }).observe({ type: 'layout-shift' });
    for (let y = 0; y < document.documentElement.scrollHeight; y += 300) {
      window.scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 80));
    }
    await new Promise((done) => setTimeout(done, 1200));
    return total;
  });
  expect(shift).toBeLessThan(0.01);
});

test('brand rules pages render visual palettes, blueprints, do/avoid cards and working hex copy buttons', async ({ page, context, browserName }) => {
  chromiumOnly(browserName);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  for (const route of ['/brand/ieee-sri-lanka-section/', '/brand/ieee-master/']) {
    await page.goto(`${origin}${route}`);
    await expect(page.locator('.swatch-card').first()).toBeVisible();
    await expect(page.locator('.blueprint-card')).toBeVisible();
    await expect(page.locator('.dodont-card')).toHaveCount(4);
    const btn = page.locator('.copy-button').first();
    await btn.click();
    await expect(btn).toHaveAttribute('data-copied', '');
    await expect(btn.locator('xpath=following-sibling::span[@role="status"]')).toContainText('Copied');
  }
});
