import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { buildPiece } from '../../engine/pieces/index.js';
import { getProfile } from '../../engine/profiles/index.js';
import { STYLES } from '../../engine/pieces/poster/styles.js';
import { briefToFragment } from '../../engine/brief.js';
import { sampleCases, fullAgenda } from '../helpers/samples.mjs';
import { readPdf } from '../helpers/pdf.mjs';
import { SAFE_BOTTOM } from '../../engine/checks.js';
import { PIECES } from '../../engine/pieces/registry.js';

// The A4 poster. Every sample (and the fullest brief a poster takes: eight agenda rows, a
// labelled partner band) is built in Node, drawn in an iframe at its true size and checked in
// the page: no inspectPage problems (lone words in headlines too), nothing in the logo's clear space, and the print rules
// (a QR code that scans, type that reads at arm's length, everything inside a 12 mm safe area).
// Every page that fits also keeps FIT_MARGIN px clear of the floor inspectPage checks, so it
// holds against font hinting and small edits. Then the studio's downloads: a 2x PNG and a
// one-page A4 PDF of a 300 dpi raster. The sweep runs in Chromium (R8), and the fullest brief
// in Firefox and WebKit too; they also run one smoke case per profile.

const MM = 96 / 25.4;
/** inspectPage's floor is SAFE_BOTTOM - 8 above the band; the poster's copy ends 12 px above it. */
const CHECKED_FLOOR = SAFE_BOTTOM - 8;
const FIT_MARGIN = 12;
const FULLEST = 'with eight agenda rows';
const cases = sampleCases('/', 'poster');
for (const c of cases.filter((x) => x.name.endsWith(' event'))) {
  cases.push({ ...c, name: `${c.name} ${FULLEST}`, brief: fullAgenda({ ...c.brief, partnersLabel: 'With thanks to' }) });
}

async function open(page) {
  await page.goto('/tests/fixtures/flyer-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
}

/** Draws the poster and measures it for print, in the page. */
async function inspectPoster(page, built) {
  return page.evaluate(async ({ b, mm, checkedFloor }) => {
    const r = await window.__inspectPiece(b);
    const doc = document.getElementById('piece').contentDocument;
    const view = doc.defaultView;
    const zoomOf = (el) => {
      let z = 1;
      for (let e = el; e && e.nodeType === 1; e = e.parentElement) z *= parseFloat(view.getComputedStyle(e).zoom) || 1;
      return z;
    };
    const W = doc.documentElement.clientWidth;
    const H = doc.documentElement.clientHeight;
    const safe = 12 * mm;
    let smallest = Infinity;
    let smallestBody = Infinity;
    const outside = [];
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!n.textContent.trim() || el.closest('script, style')) continue;
      const px = parseFloat(view.getComputedStyle(el).fontSize) * zoomOf(el);
      smallest = Math.min(smallest, px);
      // Body copy: the description, the agenda items and the details (a row's who is a label).
      if (el.closest('.sub, .a-item, .drow') && !el.closest('.a-who')) smallestBody = Math.min(smallestBody, px);
      const range = doc.createRange();
      range.selectNodeContents(n);
      for (const q of range.getClientRects()) {
        if (q.left < safe - 0.5 || q.right > W - safe + 0.5 || q.top < safe - 0.5 || q.bottom > H - safe + 0.5) {
          outside.push(n.textContent.trim().slice(0, 30));
          break;
        }
      }
    }
    for (const img of doc.querySelectorAll('img')) {
      const q = img.getBoundingClientRect();
      if (q.left < safe - 0.5 || q.right > W - safe + 0.5 || q.top < safe - 0.5 || q.bottom > H - safe + 0.5) outside.push(`img.${img.className}`);
    }
    const qr = doc.querySelector('.qr img')?.getBoundingClientRect();
    // How far the copy ends above the floor inspectPage checks (a block that grows to fill
    // space, such as the columns, by its content, as inspectPage and the page script judge it).
    const main = doc.querySelector('.piece');
    const band = main.querySelector(':scope > .partners, :scope > .strip');
    const floor = (band ? band.getBoundingClientRect().top : main.clientHeight) - checkedFloor;
    const flow = [...main.children].filter((el) => view.getComputedStyle(el).position !== 'absolute' && el.getBoundingClientRect().height > 0);
    const bottomOf = (el) => (parseFloat(view.getComputedStyle(el).flexGrow) > 0 && el.children.length
      ? Math.max(...[...el.children].map((ch) => ch.getBoundingClientRect().bottom))
      : el.getBoundingClientRect().bottom);
    const margin = floor - Math.max(...flow.map(bottomOf));
    // Measured layout facts (polish before review): the two columns end together; the master
    // block's rings stay clear of every word and image; a button label is one line.
    const pair = [['.columns > .col-main', '.columns > .col-side'], ['.sheet > .agenda-block', '.sheet > .facts']]
      .map(([a, b]) => [main.querySelector(a), main.querySelector(b)]).find(([a, b]) => a && b);
    const ends = pair ? Math.abs(pair[0].getBoundingClientRect().bottom - pair[1].getBoundingClientRect().bottom) : null;
    const meets = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const rings = [...main.querySelectorAll('.deco.ring')].map((el) => el.getBoundingClientRect());
    const onRing = [];
    if (rings.length) {
      const tw = doc.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        if (!n.textContent.trim()) continue;
        const range = doc.createRange();
        range.selectNodeContents(n);
        if ([...range.getClientRects()].some((q) => rings.some((g) => meets(q, g)))) onRing.push(n.textContent.trim().slice(0, 30));
      }
      for (const img of main.querySelectorAll('img')) if (rings.some((g) => meets(img.getBoundingClientRect(), g))) onRing.push(`img.${img.className}`);
    }
    // The lines a button's words take (its icon is not a word).
    const ctaLines = [...main.querySelectorAll('.cta')].map((el) => {
      const tops = new Set();
      const tw = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        if (!n.textContent.trim()) continue;
        const range = doc.createRange();
        range.selectNodeContents(n);
        for (const q of range.getClientRects()) if (q.width) tops.add(Math.round(q.top));
      }
      return tops.size;
    });
    return { ...r, smallest, smallestBody, outside, margin, qr: qr ? [qr.width, qr.height] : null, ends, onRing, ctaLines };
  }, { b: built, mm: MM, checkedFloor: CHECKED_FLOOR });
}

for (const c of cases) {
  test(`poster: ${c.name}: every treatment fits and keeps the print rules`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium' && !c.name.endsWith(FULLEST), 'the full sweep runs in Chromium (R8); the fullest brief runs everywhere');
    test.setTimeout(90_000);
    await open(page);
    for (const t of getProfile(c.profile).treatments.poster[c.brief.template]) {
      const built = buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets });
      const r = await inspectPoster(page, built);
      expect(r.problems, `${t.id}: inspectPage`).toEqual([]);
      expect(r.clear, `${t.id}: logo clear space`).toEqual([]);
      if (r.ink !== null) expect(Math.abs(r.ink), `${t.id}: logo mark on the column`).toBeLessThanOrEqual(1.5);
      expect(r.outside, `${t.id}: inside the 12 mm safe area`).toEqual([]);
      // The details card sits on the bottom of the copy area, so a page that fits ends exactly
      // FIT_MARGIN above the floor; half a pixel allows for sub-pixel layout (Firefox 11.99998).
      expect(r.margin, `${t.id}: copy ends at least ${FIT_MARGIN} px above the checked floor (zoom ${r.zoom})`).toBeGreaterThanOrEqual(FIT_MARGIN - 0.5);
      // 10 pt for the smallest labels, 11 pt for body copy, on the printed page.
      expect(r.smallest, `${t.id}: smallest type`).toBeGreaterThanOrEqual(13.2);
      expect(r.smallestBody, `${t.id}: body copy`).toBeGreaterThanOrEqual(14.6);
      if (r.ends !== null) expect(r.ends, `${t.id}: the two columns end together`).toBeLessThanOrEqual(2);
      expect(r.onRing, `${t.id}: nothing under the rings`).toEqual([]);
      for (const n of r.ctaLines) expect(n, `${t.id}: a button label is one line`).toBe(1);
      if (c.assets.qr) {
        expect(r.qr, `${t.id}: QR code drawn`).not.toBeNull();
        for (const side of r.qr) expect(side / MM, `${t.id}: QR code side in mm`).toBeGreaterThanOrEqual(25);
      }
    }
  });
}

for (const profile of ['ieee-sri-lanka-section', 'ieee-master']) {
  test(`poster: ${profile} smoke case in every engine`, async ({ page }) => {
    const c = cases.find((x) => x.profile === profile && x.name.endsWith(' event'));
    await open(page);
    const r = await page.evaluate((b) => window.__inspectPiece(b), buildPiece({ brief: c.brief, profile, assets: c.assets }));
    expect(r.problems).toEqual([]);
    expect(r.clear).toEqual([]);
  });
}

test('every declaration in the poster CSS is one Chromium accepts', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'parsed once, in Chromium');
  await open(page);
  const decls = Object.entries(STYLES).flatMap(([part, css]) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .flatMap(([, selector, body]) => body.split(';').map((d) => d.trim()).filter(Boolean)
      .map((d) => ({ part, selector: selector.trim(), prop: d.slice(0, d.indexOf(':')).trim(), value: d.slice(d.indexOf(':') + 1).trim() }))));
  expect(decls.length).toBeGreaterThan(200);
  const rejected = await page.evaluate((list) => list.filter((d) => !CSS.supports(d.prop, d.value)), decls);
  expect(rejected).toEqual([]);
});

// ------------------------------------------------------------------ the studio

const posterSample = (profile) => JSON.parse(readFileSync(new URL(`../../samples/${profile}/poster-event.json`, import.meta.url), 'utf8'));
// The images are paths the studio cannot read from a link; the Section's identifier is its own.
const { qr: _q, partners: _p, ...sectionPoster } = posterSample('ieee-sri-lanka-section');

async function openStudio(page, brief) {
  await page.goto('about:blank');
  await page.goto('/studio/' + (brief ? briefToFragment(brief) : ''));
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
}
const blobBase64 = (page, id, format) => page.evaluate(async ([t, f]) => {
  const blob = await window.__studio.download(t, f);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { type: blob.type, base64: btoa(s) };
}, [id, format]);

test('a Section poster downloads as a 1588 x 2246 PNG and a one-page A4 PDF of a 300 dpi raster', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  test.setTimeout(120_000);
  await openStudio(page, sectionPoster);
  expect(await page.evaluate(() => window.__studio.treatments())).toEqual(['navy', 'light', 'programme']);
  const state = await page.evaluate(() => window.__studio.state());
  for (const t of state.treatments) expect([t.id, t.problems, t.reasons, t.downloadable]).toEqual([t.id, [], [], true]);

  const png = await page.evaluate(async () => {
    const blob = await window.__studio.download('navy', 'png');
    const bitmap = await createImageBitmap(blob);
    return [blob.type, bitmap.width, bitmap.height];
  });
  expect(png).toEqual(['image/png', 1588, 2246]);

  const pdf = await blobBase64(page, 'navy', 'pdf');
  expect(pdf.type).toBe('application/pdf');
  const { pages, images } = readPdf(Buffer.from(pdf.base64, 'base64'));
  expect(pages).toHaveLength(1);
  [0, 0, 595.28, 841.89].forEach((v, i) => expect(pages[0].mediaBox[i]).toBeCloseTo(v, 2));
  expect(images).toEqual([{ width: 2480, height: 3508 }]);

  await expect(page.getByText('PDF: A4, 210 x 297 mm at 300 dpi. PNG: 1588 x 2246 px.').first()).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PDF of Navy', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('ieee-sri-lanka-section-event-navy-a4.pdf');
  const [png2] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PNG of Navy', exact: true }).click(),
  ]);
  expect(png2.suggestedFilename()).toBe('ieee-sri-lanka-section-event-navy-a4.png');
});

test('a flyer is a PNG only: asking for its PDF says so', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  const { qr, partners, ...flyer } = JSON.parse(readFileSync(new URL('../../samples/ieee-sri-lanka-section/flyer-event.json', import.meta.url), 'utf8'));
  await openStudio(page, flyer);
  const message = await page.evaluate(() => window.__studio.download('navy', 'pdf').then(() => 'no error', (e) => e.message));
  expect(message).toBe('download: "pdf" is not offered for flyers; use "png"');
  await expect(page.getByRole('button', { name: /^Download PDF/ })).toHaveCount(0);
});

test('a blank A4 poster starts from the opener, with its size and an agenda to fill in', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  await openStudio(page, null);
  await page.getByRole('combobox', { name: 'Piece' }).selectOption('poster');
  await expect(page.getByRole('combobox', { name: 'Template' }).locator('option')).toHaveText(['Event']);
  await page.getByRole('combobox', { name: 'Brand profile' }).selectOption('ieee-sri-lanka-section');
  await page.getByRole('button', { name: 'Start a blank brief' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect(await page.evaluate(() => window.__studio.brief())).toEqual({ v: 1, profile: 'ieee-sri-lanka-section', piece: 'poster', template: 'event' });
  await expect(page.locator('#toolbar')).toContainText('A4 portrait');
  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(page.locator('#previews-lead')).toContainText('on A4 portrait paper, 210 x 297 mm');

  await page.getByText('More fields').click();
  await page.getByRole('textbox', { name: 'Time 1' }).fill('9.30 am');
  await page.getByRole('textbox', { name: 'What happens 1' }).fill('Registration');
  await page.getByRole('button', { name: 'Add a row' }).click();
  await page.getByRole('textbox', { name: 'Time 2' }).fill('10.00 am');
  await page.getByRole('textbox', { name: 'What happens 2' }).fill('Welcome');
  await page.getByRole('textbox', { name: 'Who (optional) 2' }).fill('Dr. Jordan Example');
  await page.evaluate(() => window.__studio.ready());
  expect((await page.evaluate(() => window.__studio.brief())).agenda).toEqual([
    { time: '9.30 am', item: 'Registration' },
    { time: '10.00 am', item: 'Welcome', who: 'Dr. Jordan Example' },
  ]);
  const html = await page.locator('iframe[data-treatment="navy"]').evaluate((f) => f.srcdoc);
  expect(html).toContain('<td class="a-item"><span data-edit="agenda[1].item">Welcome</span><span class="a-who" data-edit="agenda[1].who">Dr. Jordan Example</span></td>');
});

test('the last agenda row can be removed, and a row cleared to nothing goes, so no empty row is left refused', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  const { agenda: _a, ...noAgenda } = sectionPoster;
  await openStudio(page, noAgenda);
  const brief = () => page.evaluate(() => window.__studio.brief());
  const refusals = async () => (await page.evaluate(() => window.__studio.state())).refusals;
  await page.getByText('More fields').click();
  // One empty row to fill; its Remove is there already, as typing does not redraw the form.
  await expect(page.getByRole('button', { name: 'Remove agenda row 1' })).toHaveCount(1);

  // Typed, then cleared: the row goes with the last character, and so does the refusal.
  const time = page.getByRole('textbox', { name: 'Time 1' });
  await time.fill('9.30 am');
  await page.evaluate(() => window.__studio.ready());
  expect((await brief()).agenda).toEqual([{ time: '9.30 am' }]);
  expect(await refusals()).toEqual(['agenda[0].item: each agenda row needs what happens']);
  await time.fill('');
  await page.evaluate(() => window.__studio.ready());
  expect((await brief()).agenda).toBeUndefined();
  expect(await refusals()).toEqual([]);
  await expect(page.getByRole('textbox', { name: 'Time 1' })).toBeFocused();

  // A half-filled only row has a Remove button too.
  await page.getByRole('textbox', { name: 'What happens 1' }).fill('Registration');
  await page.evaluate(() => window.__studio.ready());
  await page.getByRole('button', { name: 'Remove agenda row 1' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect((await brief()).agenda).toBeUndefined();
  expect(await refusals()).toEqual([]);
  await expect(page.getByRole('textbox', { name: 'What happens 1' })).toHaveValue('');
});
