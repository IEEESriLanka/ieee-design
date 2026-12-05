// The checks a deployment of design.ieee.lk must pass, shared by csp.spec.js (dist/ served
// locally with its _headers, the way Workers static assets serve it) and deployed.spec.js (a
// live deployment at DEPLOY_URL): one Content-Security-Policy header and no meta CSP; the
// studio draws every treatment of every piece and downloads under that policy with no
// violation at all; a sample brief link opens in the studio; every site page loads under it;
// an unknown path gets the 404 page with a 404 status; robots.txt and sitemap.xml are served.
//
// Why the policy holds what it holds (public/_headers; tests/deploy.test.mjs pins it):
// - script-src 'self' plus one hash per piece: each piece is an iframe srcdoc, which runs
//   under the studio's policy, and its fit script is inline. A hash, never 'unsafe-inline'.
// - style-src 'self' 'unsafe-inline': a piece's <style> block is written per brief (its size,
//   its face, the profile's CSS), so no hash can name it, and the studio's own markup and the
//   pieces carry style attributes (a photo's focal point, a frame's size). Styles cannot run
//   code, so this is the one inline source the policy allows.
// - img-src and font-src blob: data:: uploads are blob: URLs that never leave the device, and
//   the export (modern-screenshot) inlines every font and image as a data: URL into the SVG it
//   draws, which it loads as a data: image.
// - connect-src 'self' blob:: the export fetches the fonts and images it inlines, and the
//   uploads among them are blob: URLs (without blob:, every export of an upload is blocked).
// Nothing needs 'unsafe-eval' or another origin. Proved by removing each source in turn: the
// checks below then fail with the violation (Task 17 report).
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { briefToFragment } from '../../../engine/brief.js';
import { documentToFragment } from '../../../engine/document.js';
import { deckToFragment } from '../../../engine/deck.js';
import { PIECES } from '../../../engine/pieces/registry.js';
import { parseHeaders } from '../../../scripts/assets-server.mjs';
import { loadPages } from '../../../site/pages.mjs';
import { readPdf } from '../../helpers/pdf.mjs';

const ROOT = new URL('../../../', import.meta.url);
const sample = (name) => JSON.parse(readFileSync(new URL(`samples/ieee-sri-lanka-section/${name}.json`, ROOT), 'utf8'));
const without = (brief, ...keys) => Object.fromEntries(Object.entries(brief).filter(([k]) => !keys.includes(k)));

/**
 * A Section brief for every piece as a chatbot link carries it: an image the link cannot carry
 * is left out or is an upload placeholder, and `uploads` (slot, sample file) fills it, so the
 * export has an uploaded blob: image to inline too.
 */
export const PIECE_BRIEFS = [
  { piece: 'flyer', brief: without(sample('flyer-event'), 'qr', 'partners'), uploads: [] },
  { piece: 'poster', brief: without(sample('poster-event'), 'qr', 'partners'), uploads: [] },
  {
    piece: 'certificate',
    brief: ((b) => ({ ...b, signatures: b.signatures.map((s) => ({ ...s, image: 'upload:' })) }))(sample('certificate-participation')),
    uploads: [['signatures[0]', 'signature-1.png']],
  },
  { piece: 'linkedin', brief: without(sample('linkedin-event'), 'partners'), uploads: [] },
  { piece: 'slide', brief: { ...sample('slide-talk'), photo: 'upload: speaker cut-out' }, uploads: [['photo', 'person-cutout.png']] },
];

/** A known-good brief link from the samples, as a chatbot writes it: the home page, #brief=. */
export const SAMPLE_LINK = `/${briefToFragment(PIECE_BRIEFS[0].brief)}`;

/** A known-good Section letter link from the home page, #doc=, to verify redirect + Documents CSP. */
export const SAMPLE_DOC_LINK = `/${documentToFragment(
  readFileSync(new URL('samples/ieee-sri-lanka-section/document-letter.md', ROOT), 'utf8')
    .replace(/^\s*image:.*$/gm, ''),
)}`;

/** A known-good Section deck link from the home page, #deck=, to verify redirect + Decks CSP. */
export const SAMPLE_DECK_LINK = `/${deckToFragment({
  profile: 'ieee-sri-lanka-section',
  title: 'IEEE Sri Lanka Section Update',
  subtitle: 'Annual technical overview',
  event: 'Section Annual Sessions 2026',
  date: '14 November 2026',
  venue: 'Colombo',
  body: `## Welcome
layout: title

notes:
Welcome delegates to the annual technical session.

## Session agenda
layout: agenda
- Opening remarks
- Technical milestones
- Closing Q&A

## Thank you
layout: closing
- Website: ieee.lk
- Email: info@ieee.lk`,
})}`;

const SITE_ROUTES = loadPages().filter((p) => p.indexed && p.id !== 'studio').map((p) => p.route);
const NOT_FOUND_HEADING = 'This page is not here';

/**
 * Collects every CSP violation in the page and in each of its frames (the previews are
 * srcdoc frames), as the browser reports it in the console and as a securitypolicyviolation
 * event, plus every uncaught page error.
 * @returns {Promise<string[]>}
 */
export async function watchCsp(page) {
  const seen = [];
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      console.error(`CSP violation: ${e.effectiveDirective} blocked ${e.blockedURI || 'an inline source'} in ${e.documentURI}`);
    }, true);
  });
  page.on('console', (m) => {
    if (/CSP violation|Content.Security.Policy|Refused to/i.test(m.text())) seen.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => seen.push(`page error: ${e.message}`));
  return seen;
}

/** The response's Content-Security-Policy headers, each as sent. */
const cspHeaders = (response) => response.headersArray().then((all) => all.filter((h) => h.name.toLowerCase() === 'content-security-policy').map((h) => h.value));

/** The policy public/_headers declares for every path: what a deployment must send as it is. */
const DECLARED_CSP = parseHeaders(readFileSync(new URL('public/_headers', ROOT), 'utf8'))
  .flatMap((rule) => rule.headers).find(([name]) => name.toLowerCase() === 'content-security-policy')[1];

/** Asserts the policy headers every response of the site carries, the CSP being the declared one. */
async function expectPolicy(response, what) {
  const csp = await cspHeaders(response);
  expect(csp, `${what}: one Content-Security-Policy header`).toHaveLength(1);
  expect(csp[0], `${what}: the Content-Security-Policy of public/_headers`).toBe(DECLARED_CSP);
  const headers = await response.allHeaders();
  expect(headers['referrer-policy'], what).toBe('no-referrer');
  expect(headers['x-content-type-options'], what).toBe('nosniff');
}

const noMetaCsp = async (page, what) => expect(page.locator('meta[http-equiv="content-security-policy" i]'), what).toHaveCount(0);

/** Opens the studio on a brief and waits until every preview is drawn and checked. */
async function openStudio(page, origin, brief) {
  await page.goto('about:blank');
  const response = await page.goto(`${origin}/studio/${briefToFragment(brief)}`);
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
  return response;
}

/** Every preview frame's fit script ran to the end, which a blocked inline script never does. */
const framesDrawn = (page) => page.evaluate(() => [...document.querySelectorAll('iframe[data-treatment]')].map((f) => ({
  id: f.dataset.treatment,
  ready: f.contentDocument?.body?.dataset.ready ?? null,
  error: f.contentDocument?.body?.dataset.fitError ?? null,
})));

const download = (page, id, format) => page.evaluate(async ([t, f]) => {
  const blob = await window.__studio.download(t, f);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const size = f === 'png' ? await createImageBitmap(blob).then((b) => [b.width, b.height]) : null;
  return { type: blob.type, base64: btoa(s), size };
}, [id, format]);

/**
 * Defines the deployment checks against the site at origin().
 * @param {() => string} origin the site's origin, no trailing slash
 */
export function deploymentTests(origin) {
  test('the studio is served with one CSP header and declares no CSP of its own', async ({ page }) => {
    const problems = await watchCsp(page);
    const response = await page.goto(`${origin()}/studio/`);
    expect(response.status()).toBe(200);
    await expectPolicy(response, '/studio/');
    await page.waitForFunction(() => Boolean(window.__studio));
    await expect(page.getByRole('button', { name: 'Start a blank brief' })).toBeVisible();
    await noMetaCsp(page, '/studio/');
    expect(problems).toEqual([]);
  });

  test('a sample brief link on the home page opens in the studio', async ({ page }) => {
    const problems = await watchCsp(page);
    await page.goto(`${origin()}${SAMPLE_LINK}`);
    await page.waitForURL(/\/studio\/#brief=/);
    await page.waitForFunction(() => Boolean(window.__studio));
    await page.evaluate(() => window.__studio.ready());
    expect(problems).toEqual([]);
    expect(await page.evaluate(() => window.__studio.brief().title)).toBe(PIECE_BRIEFS[0].brief.title);
    const state = await page.evaluate(() => window.__studio.state());
    for (const t of state.treatments) expect([t.id, t.downloadable]).toEqual([t.id, true]);
    expect(problems).toEqual([]);
  });

  test('a #doc= document link on the home page opens Studio Documents mode and draws under CSP with no violation', async ({ page }) => {
    const problems = await watchCsp(page);
    await page.goto(`${origin()}${SAMPLE_DOC_LINK}`);
    await page.waitForURL(/\/studio\/#docz?=/);
    await page.waitForFunction(() => window.__studio && window.__studio.mode() === 'document');
    await page.evaluate(() => window.__studio.ready());
    expect(problems).toEqual([]);
    const state = await page.evaluate(() => window.__studio.state());
    expect(state.refusals).toEqual([]);
    expect(state.treatments.length).toBe(2);
    for (const t of state.treatments) {
      expect([t.id, t.problems, t.downloadable]).toEqual([t.id, [], true]);
    }
    const printable = await page.evaluate(() => window.__studio.printDocument('classic'));
    expect(printable.pageCount).toBeGreaterThanOrEqual(1);
    expect(printable.html).toContain('paginateDocument');
    expect(problems).toEqual([]);
  });

  test('a #deck= slide deck link on the home page opens Studio Decks mode and builds a PPTX under CSP with no violation', async ({ page }) => {
    const problems = await watchCsp(page);
    await page.goto(`${origin()}${SAMPLE_DECK_LINK}`);
    await page.waitForURL(/\/studio\/#deckz?=/);
    await page.waitForFunction(() => window.__studio && window.__studio.mode() === 'deck');
    await page.evaluate(() => window.__studio.ready());
    expect(problems).toEqual([]);
    const state = await page.evaluate(() => window.__studio.state());
    expect(state.refusals).toEqual([]);
    expect(state.treatments.length).toBe(2);
    for (const t of state.treatments) {
      expect([t.id, t.problems, t.downloadable]).toEqual([t.id, [], true]);
    }
    const pptx = await page.evaluate(async () => {
      const blob = await window.__studio.downloadPptx('editorial');
      const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
      return { size: blob.size, sig: [...head] };
    });
    expect(pptx.size).toBeGreaterThan(2000);
    expect(pptx.sig).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(problems).toEqual([]);
  });

  for (const { piece, brief, uploads } of PIECE_BRIEFS) {
    const formats = PIECES[piece].formats;
    test(`${piece}: every treatment draws and one downloads as ${formats.join(' and ')}, with no CSP violation`, async ({ page, browserName }) => {
      test.setTimeout(120_000);
      const problems = await watchCsp(page);
      await openStudio(page, origin(), brief);
      for (const [slot, file] of uploads) {
        const base64 = readFileSync(new URL(`samples/assets/${file}`, ROOT)).toString('base64');
        await page.evaluate(async ([s, name, b64]) => {
          const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
          await window.__studio.setImage(s, new File([bytes], name, { type: 'image/png' }));
        }, [slot, file, base64]);
      }
      expect(problems, 'drawing the previews').toEqual([]);
      for (const f of await framesDrawn(page)) expect(f).toEqual({ id: f.id, ready: '1', error: null });
      const state = await page.evaluate(() => window.__studio.state());
      expect(state.refusals).toEqual([]);
      for (const t of state.treatments) expect([t.id, t.problems, t.reasons, t.downloadable]).toEqual([t.id, [], [], true]);
      const srcdocs = await page.locator('iframe[data-treatment]').evaluateAll((frames) => frames.map((f) => f.srcdoc));
      const withUpload = state.treatments.filter((t, i) => srcdocs[i].includes('blob:'));
      if (uploads.length) expect(withUpload.length, 'a treatment draws the upload').toBeGreaterThan(0);

      // The default treatment, or one that draws the upload, so the export inlines a blob: image.
      const chosen = withUpload[0] ?? state.treatments[0];
      for (const format of formats) {
        const file = await download(page, chosen.id, format);
        if (format === 'png') {
          expect(file.type).toBe('image/png');
          expect(file.size[0]).toBeGreaterThan(0);
        } else {
          expect(file.type).toBe('application/pdf');
          expect(readPdf(Buffer.from(file.base64, 'base64')).pages).toHaveLength(1);
        }
      }
      // A real download through the button, as a volunteer makes one.
      if (browserName === 'chromium') {
        const [saved] = await Promise.all([
          page.waitForEvent('download'),
          page.getByRole('button', { name: new RegExp(`^Download PNG of ${chosen.title}$`) }).click(),
        ]);
        expect(saved.suggestedFilename()).toMatch(/\.png$/);
        expect(await saved.failure()).toBeNull();
      }
      expect(problems).toEqual([]);
    });
  }

  test('every site page carries the one CSP header and loads under it', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'the site pages are checked once, in Chromium');
    const problems = await watchCsp(page);
    for (const route of SITE_ROUTES) {
      const response = await page.goto(`${origin()}${route}`, { waitUntil: 'load' });
      expect(response.status(), route).toBe(200);
      await expectPolicy(response, route);
      await noMetaCsp(page, route);
      await page.evaluate(async () => {
        for (const img of document.images) {
          img.loading = 'eager';
          await img.decode().catch(() => {});
        }
        await document.fonts.ready;
      });
      const broken = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')));
      expect(broken, route).toEqual([]);
    }
    expect(problems).toEqual([]);
  });

  test('an unknown path gets the 404 page with a 404 status', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'once, in Chromium');
    const problems = await watchCsp(page);
    for (const path of [`/404-check-${Math.random().toString(36).slice(2)}/`, `/guides/404-check-${Date.now()}`]) {
      const response = await page.goto(`${origin()}${path}`);
      expect(response.status(), path).toBe(404);
      await expectPolicy(response, path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(NOT_FOUND_HEADING);
    }
    expect(problems).toEqual([]);
  });

  test('robots.txt and sitemap.xml are served', async ({ request, browserName }) => {
    test.skip(browserName !== 'chromium', 'once, in Chromium');
    const robots = await request.get(`${origin()}/robots.txt`);
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain('Sitemap: https://design.ieee.lk/sitemap.xml');
    const sitemap = await request.get(`${origin()}/sitemap.xml`);
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain('<loc>https://design.ieee.lk/studio/</loc>');
  });
}
