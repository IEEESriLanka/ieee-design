// Automated IEEE Web Compliance Checker (Spec 7.7 & Section 9).
// Loads a running URL (or local static dist/ served with Cloudflare _headers) in headless
// Chromium at 375, 650 and 1440 px in both light and dark themes, and reports any missing
// IEEE global elements, SEO/meta gaps, duplicate/weak CSP, WCAG AA contrast failures,
// horizontal overflow, broken images, reduced-motion issues, blurred print styles or dashes.

import http from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import {
  FOOTER_LINKS,
  META_NAV_LINKS,
  PRINT_FORBIDDEN_PATTERNS,
  PROFILE_WEB_RULES,
  SEO_REQUIREMENTS,
  WEB_VIEWPORTS,
  copyrightText,
} from '../standards.js';

const DASH_RE = /[\u2013\u2014]/;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.zip': 'application/zip',
};

/** Parses Cloudflare Pages `_headers` rules for `/*` so local dist/ checks see the exact CSP header. */
function parseGlobalHeaders(dir) {
  const file = join(dir, '_headers');
  if (!existsSync(file)) return {};
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  const headers = {};
  let active = false;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line || line.trimStart().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      active = line.trim() === '/*';
      continue;
    }
    if (active) {
      const idx = line.indexOf(':');
      if (idx > 0) {
        const k = line.slice(0, idx).trim();
        const v = line.slice(idx + 1).trim();
        headers[k] = v;
      }
    }
  }
  return headers;
}

/** Serves a static directory on 127.0.0.1:0 with its Cloudflare `_headers` applied. */
export async function serveStaticSite(dir) {
  const root = resolve(dir);
  const globalHeaders = parseGlobalHeaders(root);
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
    const clean = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    let target = join(root, clean);
    if (existsSync(target) && statSync(target).isDirectory()) target = join(target, 'index.html');
    if (!existsSync(target) || !statSync(target).isFile()) {
      const notFound = join(root, '404.html');
      if (existsSync(notFound)) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', ...globalHeaders });
        res.end(readFileSync(notFound));
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
      }
      return;
    }
    const ext = extname(target).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', ...globalHeaders });
    res.end(readFileSync(target));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const addr = server.address();
  return {
    origin: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise((done) => server.close(done)),
  };
}

/** In-page WCAG AA contrast evaluation (checks every visible text node against its computed ground). */
async function evaluateContrast(page) {
  return page.evaluate(() => {
    const parse = (c) => {
      const m = /rgba?\(([^)]+)\)/.exec(c);
      if (!m) return null;
      const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      return { r, g, b, a };
    };
    const lum = ({ r, g, b }) => [r, g, b].map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (x, y) => {
      const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p);
      return (a + 0.05) / (b + 0.05);
    };
    const grounds = (el) => {
      for (let n = el; n; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.backgroundImage.includes('gradient')) {
          const stops = [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map((m) => parse(m[0])).filter((c) => c && c.a > 0);
          const bg = parse(cs.backgroundColor);
          if (bg && bg.a > 0) stops.push(bg);
          if (stops.length) return stops;
        }
        const bg = parse(cs.backgroundColor);
        if (bg && bg.a > 0) return [bg];
      }
      return [parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 }];
    };
    const failures = [];
    const seen = new Set();
    const visible = (el) => {
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
      const rects = el.getClientRects();
      if (!rects.length) return false;
      const r = rects[0];
      return r.width > 0 && r.height > 0 && r.right > 0;
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const el = t.parentElement;
      const txt = t.textContent.trim();
      if (!txt || !el || !visible(el)) continue;
      if (el.closest('[aria-hidden="true"], script, style, iframe, option, :disabled, .skip-link, .ieee-skip-link')) continue;
      const cs = getComputedStyle(el);
      const fg = parse(cs.color);
      if (!fg) continue;
      const size = parseFloat(cs.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
      const need = large ? 3 : 4.5;
      for (const bg of grounds(el)) {
        const r = ratio(fg, bg);
        const key = `${el.tagName}|${cs.color}|${bg.r},${bg.g},${bg.b}`;
        if (r < need && !seen.has(key)) {
          seen.add(key);
          failures.push(`${el.tagName.toLowerCase()} "${txt.slice(0, 28)}": ${r.toFixed(2)}:1 (needs ${need}:1)`);
        }
      }
    }
    return failures;
  });
}

/** Extracts all `@media print` CSS blocks from loaded stylesheets and <style> elements on the page. */
async function collectPrintCss(page) {
  return page.evaluate(() => {
    const blocks = [];
    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      for (const rule of rules) {
        if (rule.type === CSSRule.MEDIA_RULE && /print/i.test(rule.conditionText || rule.media?.mediaText || '')) {
          blocks.push(rule.cssText);
        }
      }
    }
    for (const st of document.querySelectorAll('style')) {
      const txt = st.textContent || '';
      const idx = txt.search(/@media\s+print\b/i);
      if (idx >= 0) blocks.push(txt.slice(idx));
    }
    return blocks.join('\n');
  });
}

/**
 * Audits one or more routes of an IEEE website.
 * @param {{
 *   baseUrl: string,
 *   routes?: string[],
 *   profile?: 'ieee-master' | 'ieee-sri-lanka-section',
 *   themeStorageKey?: string,
 *   requireCspHeader?: boolean,
 *   checkSiteFiles?: boolean,
 *   checkFonts?: boolean,
 *   browser?: import('@playwright/test').Browser
 * }} opts
 * @returns {Promise<{ok: boolean, profile: string, baseUrl: string, routesChecked: number, errors: string[], warnings: string[], details: object[]}>}
 */
export async function checkSite({
  baseUrl,
  routes = ['/'],
  profile = 'ieee-master',
  themeStorageKey = 'ieee-design-theme',
  requireCspHeader = true,
  checkSiteFiles = true,
  checkFonts = false,
  browser: externalBrowser,
}) {
  const origin = baseUrl.replace(/\/$/, '');
  const rules = PROFILE_WEB_RULES[profile] ?? PROFILE_WEB_RULES['ieee-master'];
  const errors = [];
  const warnings = [];
  const details = [];
  const titlesSeen = new Map();
  const browser = externalBrowser ?? await chromium.launch();
  const year = new Date().getFullYear();

  try {
    // Optional site-level files (robots.txt and sitemap.xml)
    if (checkSiteFiles) {
      const ctx = await browser.newContext();
      try {
        for (const f of ['/robots.txt', '/sitemap.xml']) {
          const res = await ctx.request.get(`${origin}${f}`);
          if (res.status() !== 200) warnings.push(`Site file ${f} returned HTTP ${res.status()}`);
        }
      } finally {
        await ctx.close();
      }
    }

    for (const route of routes) {
      const url = `${origin}${route.startsWith('/') ? route : `/${route}`}`;
      const routeErrors = [];
      const routeWarnings = [];

      // 1. Desktop (1440 px) light audit: HTTP status, CSP, SEO, global chrome, print CSS, dashes, reduced motion
      const desktopCtx = await browser.newContext({ viewport: WEB_VIEWPORTS[2], reducedMotion: 'reduce' });
      const page = await desktopCtx.newPage();
      try {
        await page.addInitScript((k) => {
          try { localStorage.setItem(k, 'light'); } catch { /* ignore */ }
        }, themeStorageKey);
        const res = await page.goto(url, { waitUntil: 'networkidle' });
        if (!res || res.status() !== 200) {
          routeErrors.push(`HTTP status ${res?.status() ?? 'none'} (expected 200)`);
        }

        const headers = res ? await res.allHeaders() : {};
        const cspHeader = headers['content-security-policy'] || '';
        if (requireCspHeader && !cspHeader) {
          routeErrors.push('Missing HTTP Content-Security-Policy header');
        }
        if (cspHeader && /'unsafe-eval'/i.test(cspHeader)) {
          routeErrors.push("HTTP Content-Security-Policy contains forbidden 'unsafe-eval'");
        }

        await page.evaluate(() => document.fonts.ready);

        const audit = await page.evaluate(({ metaNavExpected, footerExpected, expectedCopyright }) => {
          const meta = (sel) => document.querySelector(sel)?.getAttribute('content') ?? '';
          const metaCsp = document.querySelectorAll('meta[http-equiv="Content-Security-Policy" i]').length;
          const inlineScripts = [...document.querySelectorAll('script')].filter((s) => !s.src && s.type !== 'application/ld+json').length;
          const inlineHandlers = [...document.querySelectorAll('*')].filter((el) => [...el.attributes].some((a) => /^on/i.test(a.name))).length;

          // Global IEEE meta-navigation links
          const metaNavEl = document.querySelector('.ieee-meta-nav, nav[aria-label="IEEE sites"]');
          const metaHrefs = metaNavEl ? [...metaNavEl.querySelectorAll('a')].map((a) => a.getAttribute('href')) : [];
          const missingMeta = metaNavExpected.filter(([, href]) => !metaHrefs.includes(href)).map(([name]) => name);

          // Global IEEE compliance footer links & copyright
          const footerEl = document.querySelector('footer.ieee-footer');
          const footerHrefs = footerEl ? [...footerEl.querySelectorAll('.footer-links a')].map((a) => a.getAttribute('href')) : [];
          const missingFooter = footerExpected.filter(([, href]) => !footerHrefs.includes(href)).map(([name]) => name);
          const copyrightActual = footerEl?.querySelector('.copyright')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

          // Images
          const imgs = [...document.querySelectorAll('img')];
          const missingAlt = imgs.filter((i) => !i.hasAttribute('alt')).length;
          const brokenImgs = imgs.filter((i) => i.complete && i.naturalWidth === 0 && getComputedStyle(i).display !== 'none').map((i) => i.getAttribute('src'));

          // Visible text dashes
          const visibleText = document.body?.innerText ?? '';

          // Reduced-motion check
          const activeAnims = document.getAnimations().length;

          // Fonts
          const faceOf = (sel) => {
            const el = document.querySelector(sel);
            return el ? getComputedStyle(el).fontFamily.split(',')[0].replace(/["']/g, '').trim() : null;
          };

          return {
            lang: document.documentElement.lang,
            title: document.title.trim(),
            h1Count: document.querySelectorAll('h1').length,
            description: meta('meta[name="description"]').trim(),
            canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? '',
            og: {
              title: meta('meta[property="og:title"]'),
              description: meta('meta[property="og:description"]'),
              url: meta('meta[property="og:url"]'),
              type: meta('meta[property="og:type"]'),
              image: meta('meta[property="og:image"]'),
              width: meta('meta[property="og:image:width"]'),
              height: meta('meta[property="og:image:height"]'),
            },
            twitter: {
              card: meta('meta[name="twitter:card"]'),
              title: meta('meta[name="twitter:title"]'),
              description: meta('meta[name="twitter:description"]'),
              image: meta('meta[name="twitter:image"]'),
            },
            icon: document.querySelector('link[rel="icon"]')?.getAttribute('href') ?? '',
            themeColor: meta('meta[name="theme-color"]'),
            metaCsp,
            inlineScripts,
            inlineHandlers,
            hasMetaNav: Boolean(metaNavEl),
            missingMeta,
            hasFooter: Boolean(footerEl),
            missingFooter,
            copyrightMatches: copyrightActual === expectedCopyright,
            copyrightActual,
            missingAlt,
            brokenImgs,
            hasDash: /[\u2013\u2014]/.test(visibleText),
            activeAnims,
            faces: {
              body: faceOf('body'),
              h1: faceOf('h1'),
              metaBar: faceOf('.ieee-meta-nav'),
              footerLinks: faceOf('.ieee-footer .footer-links a'),
            },
          };
        }, { metaNavExpected: META_NAV_LINKS, footerExpected: FOOTER_LINKS, expectedCopyright: copyrightText(year) });

        if (!audit.hasMetaNav) routeErrors.push('Missing IEEE global meta-navigation bar (.ieee-meta-nav)');
        else if (audit.missingMeta.length) routeErrors.push(`IEEE meta-navigation missing links: ${audit.missingMeta.join(', ')}`);

        if (!audit.hasFooter) routeErrors.push('Missing IEEE compliance footer (footer.ieee-footer)');
        else {
          if (audit.missingFooter.length) routeErrors.push(`IEEE compliance footer missing links: ${audit.missingFooter.join(', ')}`);
          if (!audit.copyrightMatches) routeErrors.push(`IEEE copyright line mismatch: got "${audit.copyrightActual}"`);
        }

        if (audit.lang !== 'en') routeErrors.push(`Expected <html lang="en">, got "${audit.lang}"`);
        if (audit.h1Count !== 1) routeErrors.push(`Expected exactly 1 <h1>, found ${audit.h1Count}`);
        if (!audit.title) routeErrors.push('Missing <title>');
        else if (titlesSeen.has(audit.title)) routeWarnings.push(`Title "${audit.title}" duplicates ${titlesSeen.get(audit.title)}`);
        else titlesSeen.set(audit.title, route);

        if (audit.description.length < SEO_REQUIREMENTS.minDescriptionLength) {
          routeErrors.push(`Meta description too short (${audit.description.length} chars; need >= ${SEO_REQUIREMENTS.minDescriptionLength})`);
        }
        if (!audit.canonical) routeErrors.push('Missing <link rel="canonical">');
        if (!audit.og.title || !audit.og.description || !audit.og.url || !audit.og.type || !audit.og.image) {
          routeErrors.push('Missing required Open Graph tags (og:title, og:description, og:url, og:type, og:image)');
        }
        if (audit.og.width !== String(SEO_REQUIREMENTS.shareImageWidth) || audit.og.height !== String(SEO_REQUIREMENTS.shareImageHeight)) {
          routeWarnings.push(`Open Graph image dimensions are ${audit.og.width || '?'}x${audit.og.height || '?'} (recommended 1200x630)`);
        }
        if (audit.twitter.card !== 'summary_large_image' || !audit.twitter.image) {
          routeErrors.push('Missing Twitter summary_large_image card or twitter:image');
        }
        if (!audit.icon) routeErrors.push('Missing favicon <link rel="icon">');
        if (audit.themeColor.toUpperCase() !== SEO_REQUIREMENTS.themeColor) {
          routeErrors.push(`Expected theme-color ${SEO_REQUIREMENTS.themeColor}, got "${audit.themeColor}"`);
        }

        if (audit.metaCsp > 0) routeErrors.push(`Found ${audit.metaCsp} duplicate <meta http-equiv="Content-Security-Policy"> tag (set CSP via HTTP header only)`);
        if (audit.inlineScripts > 0) routeErrors.push(`Found ${audit.inlineScripts} inline <script> block(s)`);
        if (audit.inlineHandlers > 0) routeErrors.push(`Found ${audit.inlineHandlers} element(s) with inline on* event handlers`);
        if (audit.missingAlt > 0) routeErrors.push(`${audit.missingAlt} <img> element(s) missing alt attribute`);
        if (audit.brokenImgs.length) routeErrors.push(`Broken image(s): ${audit.brokenImgs.join(', ')}`);
        if (audit.hasDash) routeErrors.push('Visible page text contains an em dash or en dash');
        if (audit.activeAnims > 0) routeErrors.push(`${audit.activeAnims} animation(s) still active under prefers-reduced-motion: reduce`);

        if (audit.faces.metaBar && audit.faces.metaBar !== rules.globalBarFont) {
          routeWarnings.push(`IEEE meta-nav font is "${audit.faces.metaBar}" (expected ${rules.globalBarFont})`);
        }
        if (checkFonts && audit.faces.body && !rules.bodyFonts.includes(audit.faces.body)) {
          routeWarnings.push(`Body font is "${audit.faces.body}" (profile ${profile} allows ${rules.bodyFonts.join(', ')})`);
        }

        const printCss = await collectPrintCss(page);
        if (printCss) {
          for (const { name, re } of PRINT_FORBIDDEN_PATTERNS) {
            if (re.test(printCss)) routeErrors.push(`@media print CSS uses forbidden ${name}`);
          }
        }
      } finally {
        await desktopCtx.close();
      }

      // 2. Responsive layout (375, 650, 1440 px) + WCAG AA contrast in both light and dark themes
      for (const theme of ['light', 'dark']) {
        for (const vp of WEB_VIEWPORTS) {
          const ctx = await browser.newContext({ viewport: vp, reducedMotion: 'reduce' });
          const p = await ctx.newPage();
          try {
            await p.addInitScript(({ k, th }) => {
              try {
                localStorage.setItem(k, th);
                localStorage.setItem('ieee-web-theme', th);
              } catch { /* ignore */ }
            }, { k: themeStorageKey, th: theme });
            await p.goto(url, { waitUntil: 'networkidle' });
            await p.evaluate((th) => {
              document.documentElement.dataset.theme = th;
            }, theme);
            await p.evaluate(() => document.fonts.ready);

            const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            if (overflow > 1) {
              routeErrors.push(`Horizontal overflow of ${overflow}px at ${vp.width}px (${theme} theme)`);
            }

            // Full WCAG AA contrast audit at desktop (1440px) in both light & dark themes
            if (vp.width === 1440) {
              const contrast = await evaluateContrast(p);
              for (const fail of contrast.slice(0, 12)) {
                routeErrors.push(`WCAG AA contrast (${theme}): ${fail}`);
              }
            }
          } finally {
            await ctx.close();
          }
        }
      }

      for (const e of routeErrors) errors.push(`${route}: ${e}`);
      for (const w of routeWarnings) warnings.push(`${route}: ${w}`);
      details.push({ route, ok: routeErrors.length === 0, errors: routeErrors, warnings: routeWarnings });
    }
  } finally {
    if (!externalBrowser) await browser.close();
  }

  return {
    ok: errors.length === 0,
    profile,
    baseUrl: origin,
    routesChecked: routes.length,
    errors,
    warnings,
    details,
  };
}
