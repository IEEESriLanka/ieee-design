import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { briefFromFragment, briefToFragment, validateBriefShape } from '../../engine/brief.js';
import { getProfile } from '../../engine/profiles/index.js';
import { loadCatalog, hasGolden, ROOT } from '../../scripts/catalog.mjs';
import { isApproved, readApprovals } from '../../scripts/approvals.mjs';
import { startPreview } from '../../render/server.mjs';
import { assetProblems } from '../../site/asset-manifest.mjs';
import { contrastFailures } from './helpers/contrast.js';

// The design.ieee.lk website around the studio (Task 16a), tested as it ships: the BUILT site
// in dist/ (global-setup.mjs builds it when stale), served by `vite preview`. Chromium runs the
// full set; the home page's #brief= forward also runs in Firefox and WebKit.

const SITE = 'https://design.ieee.lk';
const GUIDES = ['flyer', 'poster', 'certificate', 'linkedin-card', 'slide-cover', 'cut-out-photo', 'logos-for-dark-grounds', 'claude-ai', 'chatgpt', 'claude-code'];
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

test('the gallery shows every approved treatment, and each link opens the studio with a valid brief', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  const approvals = readApprovals();
  const expected = new Set(loadCatalog()
    .filter((e) => isApproved(approvals, e) && hasGolden(e))
    .map((e) => `${e.piece}/${e.profile}/${e.template}/${e.treatment}`));
  await page.goto(`${origin}/gallery/`);
  const tiles = await page.locator('.gallery-tile').evaluateAll((els) => els.map((el) => ({
    href: el.querySelector('a.tile-open')?.getAttribute('href') ?? '',
    link: el.querySelector('a.tile-open')?.textContent.trim() ?? '',
    title: el.querySelector('.tile-title')?.textContent.trim() ?? '',
    note: el.querySelector('.tile-note')?.textContent.trim() ?? '',
    img: el.querySelector('img') ? { w: el.querySelector('img').naturalWidth, alt: el.querySelector('img').alt, src: el.querySelector('img').getAttribute('src') } : null,
  })));
  const seen = new Set();
  for (const t of tiles) {
    expect(t.href.startsWith('/studio/#brief='), t.href).toBe(true);
    expect(t.link).toBe('Open in the studio');
    expect(t.title).toBeTruthy();
    expect(t.note).toBeTruthy();
    const { brief, error } = briefFromFragment(t.href.slice(t.href.indexOf('#')));
    expect(error).toBeNull();
    expect(validateBriefShape(brief)).toEqual({ ok: true, errors: [] });
    const treatments = getProfile(brief.profile).treatments[brief.piece]?.[brief.template] ?? [];
    expect(treatments.some((x) => x.id === brief.treatment), `${brief.piece} ${brief.template} ${brief.treatment}`).toBe(true);
    // Every image field is an upload placeholder: no sample file path leaks into a link.
    const json = JSON.stringify(brief);
    expect(json).not.toMatch(/assets\/|\.png|\.svg|\.jpe?g/i);
    seen.add(`${brief.piece}/${brief.profile}/${brief.template}/${brief.treatment}`);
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
  // And one link really opens in the studio.
  await page.goto(`${origin}${tiles[0].href}`);
  await page.waitForFunction(() => Boolean(window.__studio));
  const opened = await page.evaluate(() => window.__studio.brief());
  expect(opened.template).toBe(briefFromFragment(tiles[0].href.slice(tiles[0].href.indexOf('#'))).brief.template);
});

test('the home page forwards a #brief= link to the studio with that brief loaded', async ({ page }) => {
  const brief = { v: 1, profile: 'ieee-sri-lanka-section', piece: 'linkedin', template: 'announcement', title: 'Nominations are open', kicker: 'Section news' };
  await page.goto(`${origin}/${briefToFragment(brief)}`);
  await page.waitForURL(`${origin}/studio/${briefToFragment(brief)}`);
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
  expect(await page.evaluate(() => window.__studio.brief())).toMatchObject(brief);
  // /index.html is the home page too.
  await page.goto(`${origin}/index.html${briefToFragment(brief)}`);
  await page.waitForURL(`${origin}/studio/${briefToFragment(brief)}`);
  // Without a brief the home page stays put.
  await page.goto(`${origin}/`);
  await expect(page.locator('h1')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/');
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
      await page.emulateMedia({ colorScheme });
      for (const route of [...ROUTES, '/404.html']) {
        await page.goto(`${origin}${route}`);
        const r = await page.evaluate(() => {
          // The page clips stray overflow (body overflow-x), so scrollWidth alone would hide a
          // cut-off element: every visible element must also end inside the window, unless it
          // sits in a box that scrolls on its own (a code block, a wide table).
          const scrolls = (el) => {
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
          // The hero's floating cards stay in the hero, clear of the section below.
          const spill = await page.evaluate(() => {
            const hero = document.querySelector('.hero').getBoundingClientRect();
            return Math.max(...[...document.querySelectorAll('.hero-art figure')].map((f) => f.getBoundingClientRect().bottom - hero.bottom));
          });
          expect(spill, 'hero art below the hero').toBeLessThanOrEqual(0);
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
    await page.emulateMedia({ colorScheme });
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
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(`${origin}/guides/flyer/`);
  await page.getByRole('button', { name: 'Dark theme' }).click();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await page.goto(`${origin}/gallery/`);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--theme').trim())).toBe('dark');
  await expect(page.getByRole('button', { name: 'Light theme' })).toBeVisible();
});
