import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildPiece } from '../../engine/pieces/index.js';
import { getProfile } from '../../engine/profiles/index.js';
import { STYLES } from '../../engine/pieces/slide/styles.js';
import { briefToFragment } from '../../engine/brief.js';
import { PIECES } from '../../engine/pieces/registry.js';
import { sampleCases, fullSlide } from '../helpers/samples.mjs';
import { diffRatio } from './helpers/diff.js';

const PROBE = fileURLToPath(new URL('./helpers/layout-probe.js', import.meta.url));

// The slide cover. Every sample (its variants: two speakers, no photo, the other kind of photo,
// no logo) and the fullest brief, with two speakers and with one, is built in Node, drawn in an
// iframe at its true size and checked in the page: no inspectPage problems with the slide's own
// 80 px safe area, nothing in the logo's clear space, every word and logo 80 px inside every
// edge (measured here too, to half a pixel), type that reads from the back of a room (the title
// about 96 px and up, the speaker line about 36 px and up, nothing under 24 px), and, beside a
// photo, nothing in the photo's column running into the photo or the words running into the
// column. Then the studio: a 1920 x 1080 PNG, no PDF, the speaker-led treatment once there is
// a photo and one speaker, and the speakers in the form. The sweep runs in Chromium (R8), the
// fullest briefs in Firefox and WebKit too; they also run one smoke case per profile.

const EDGE = PIECES.slide.check.safeEdge;
/** The page script ends the copy fit.safeBottom above the bottom; inspectPage checks 80. */
const FIT_MARGIN = PIECES.slide.fit.safeBottom - PIECES.slide.check.safeBottom;
/** Where the zoom stops: the first step of 0.03 at or below the floor. */
const ZOOM = PIECES.slide.fit.zoomFloor - 0.01;
const FULLEST = 'fullest';
const cases = sampleCases('/', 'slide');
for (const c of cases.filter((x) => x.name === `${x.profile} talk`)) cases.push(fullSlide(c), fullSlide(c, 1));
const usable = (c) => getProfile(c.profile).treatments.slide.talk.filter((t) => (!t.needsPhoto || c.assets.photo) && (!t.oneSpeaker || c.brief.speakers.length < 2));

async function open(page) {
  await page.setViewportSize({ width: 2000, height: 1200 });
  await page.goto('/tests/fixtures/flyer-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
}

/** Draws the slide and measures it, in the page. */
async function inspectSlide(page, built) {
  return page.evaluate(async ({ b, edge }) => {
    // The lone-word check is on here (off in the studio until the flyer's call is made).
    const r = await window.__inspectPiece({ ...b, check: { ...b.check, loneWords: true } });
    const doc = document.getElementById('piece').contentDocument;
    const view = doc.defaultView;
    const zoomOf = (el) => {
      let z = 1;
      for (let e = el; e && e.nodeType === 1; e = e.parentElement) z *= parseFloat(view.getComputedStyle(e).zoom) || 1;
      return z;
    };
    const px = (el) => (el ? parseFloat(view.getComputedStyle(el).fontSize) * zoomOf(el) : null);
    const W = doc.documentElement.clientWidth;
    const H = doc.documentElement.clientHeight;
    const out = (q) => q.left < edge - 0.5 || q.right > W - edge + 0.5 || q.top < edge - 0.5 || q.bottom > H - edge + 0.5;
    // A text rect is the font's content area; clip it to its line boxes, as inspectPage does.
    const blockOf = (el) => {
      while (el.parentElement && view.getComputedStyle(el).display.startsWith('inline')) el = el.parentElement;
      return el.getBoundingClientRect();
    };
    let smallest = Infinity;
    const outside = [];
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!n.textContent.trim() || el.closest('script, style')) continue;
      smallest = Math.min(smallest, px(el));
      const range = doc.createRange();
      range.selectNodeContents(n);
      const block = blockOf(el);
      for (const q of range.getClientRects()) {
        if (out({ left: q.left, right: q.right, top: Math.max(q.top, block.top), bottom: Math.min(q.bottom, block.bottom) })) {
          outside.push(n.textContent.trim().slice(0, 30));
          break;
        }
      }
    }
    for (const img of doc.querySelectorAll('.logo, .partner')) {
      const q = img.getBoundingClientRect();
      const inset = Number(img.dataset.inset ?? 0) * q.width;
      if (out({ left: q.left + inset, right: q.right, top: q.top, bottom: q.bottom })) outside.push(`.${img.className}`);
    }
    const main = doc.querySelector('.piece');
    const flow = [...main.children].filter((el) => view.getComputedStyle(el).position !== 'absolute' && el.getBoundingClientRect().height > 0);
    const margin = main.clientHeight - edge - Math.max(...flow.map((el) => el.getBoundingClientRect().bottom));
    // Beside a photo: the event and partners end above the photo, and the words end before the
    // photo's column starts.
    const col = main.querySelector('.side-col');
    let side = null;
    if (col) {
      const aside = col.querySelector('.aside').getBoundingClientRect();
      const photo = col.querySelector('.arch, .portrait').getBoundingClientRect();
      const words = Math.max(...flow.flatMap((el) => [...el.querySelectorAll('*')].map((x) => x.getBoundingClientRect().right)));
      side = { gap: photo.top - aside.bottom, photoHeight: photo.height, beforeColumn: col.getBoundingClientRect().left - words };
    }
    // The partners: under the top half, and smaller together than the identifier.
    const card = main.querySelector('.partner-card');
    const area = (q) => q.width * q.height;
    const partners = card ? {
      top: card.getBoundingClientRect().top,
      total: [...card.querySelectorAll('.partner')].reduce((a, img) => a + area(img.getBoundingClientRect()), 0),
      identifier: area(doc.querySelector('.logo').getBoundingClientRect()),
    } : null;
    const sizes = (q) => [...doc.querySelectorAll(q)].map(px);
    return { ...r, smallest, outside, margin, side, partners, title: px(doc.querySelector('.title')), speaker: Math.min(...sizes('.sp-name, .sp-role, .sp-aff')) };
  }, { b: built, edge: EDGE });
}

for (const c of cases) {
  test(`slide: ${c.name}: every treatment fits inside the 80 px safe area and reads from the back`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium' && !c.name.includes(FULLEST), 'the full sweep runs in Chromium (R8); the fullest briefs run everywhere');
    test.setTimeout(90_000);
    await open(page);
    for (const t of usable(c)) {
      const built = buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets });
      expect(built.check).toEqual({ safeBottom: 88, safeEdge: 80 });
      const r = await inspectSlide(page, built);
      expect(r.problems, `${t.id}: inspectPage`).toEqual([]);
      expect(r.clear, `${t.id}: logo clear space`).toEqual([]);
      if (r.ink !== null) expect(Math.abs(r.ink), `${t.id}: logo mark on the column`).toBeLessThanOrEqual(1.5);
      expect(r.outside, `${t.id}: inside the ${EDGE} px safe area`).toEqual([]);
      expect(r.margin, `${t.id}: copy ends at least ${FIT_MARGIN} px above the checked floor (zoom ${r.zoom})`).toBeGreaterThanOrEqual(FIT_MARGIN - 0.5);
      expect(r.smallest, `${t.id}: smallest type`).toBeGreaterThanOrEqual(26 * ZOOM - 0.1);
      expect(r.title, `${t.id}: the title`).toBeGreaterThanOrEqual(95.5);
      expect(r.speaker, `${t.id}: the speaker line`).toBeGreaterThanOrEqual(35.5);
      if (t.id === 'speaker') {
        expect(r.side.gap, `${t.id}: the event ends above the photo`).toBeGreaterThanOrEqual(0);
        expect(r.side.photoHeight, `${t.id}: the photo keeps its size`).toBeGreaterThanOrEqual(380);
        expect(r.side.beforeColumn, `${t.id}: the words end before the photo's column`).toBeGreaterThanOrEqual(79.5);
      }
      if (r.partners) {
        // The identifier leads: the partners sit in the lower half and weigh less than it.
        expect(r.partners.top, `${t.id}: the partner card is out of the top half`).toBeGreaterThanOrEqual(540);
        expect(r.partners.total, `${t.id}: the partners together are smaller than the identifier`).toBeLessThan(r.partners.identifier);
      }
    }
  });
}

for (const profile of ['ieee-sri-lanka-section', 'ieee-master']) {
  test(`slide: ${profile} smoke case in every engine`, async ({ page }) => {
    const c = cases.find((x) => x.name === `${profile} talk`);
    await open(page);
    for (const t of usable(c)) {
      const r = await page.evaluate((b) => window.__inspectPiece(b), buildPiece({ brief: c.brief, treatment: t.id, profile, assets: c.assets }));
      expect(r.problems, t.id).toEqual([]);
      expect(r.clear, t.id).toEqual([]);
    }
  });
}

test('a short, wide logo with a two-line unit name: the dividing line runs the words\' height, and the header never meets the event', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'once, in Chromium');
  const c = fullSlide(cases.find((x) => x.name === 'ieee-master talk'));
  // A 10 to 1 logo: 400 x 40 in its slot, shorter than the two lines of the unit's name.
  const assets = { ...c.assets, logo: c.assets.logo.map((l) => ({ ...l, width: 1000, height: 100 })) };
  await open(page);
  for (const t of usable(c)) {
    const built = buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets });
    const r = await page.evaluate(async (b) => {
      const res = await window.__inspectPiece(b);
      const doc = document.getElementById('piece').contentDocument;
      const box = (q) => doc.querySelector(q)?.getBoundingClientRect();
      const lockup = box('.lockup');
      const words = box('.lockup span');
      // Where the event's words start (its box carries the 64 px padding).
      const ev = doc.querySelector('.top .event');
      const event = ev ? { left: Math.min(...[...ev.children].map((c) => c.getBoundingClientRect().left)) } : null;
      return { problems: res.problems, clear: res.clear, logo: box('.logo').height, lockup: lockup.height, over: words.bottom - lockup.bottom, under: lockup.top - words.top, gap: event ? event.left - lockup.right : null };
    }, built);
    expect(r.problems, t.id).toEqual([]);
    expect(r.clear, t.id).toEqual([]);
    expect(r.logo, `${t.id}: the wide logo`).toBeLessThan(45);
    expect(r.lockup, `${t.id}: the line grows with the words`).toBeGreaterThan(r.logo + 20);
    expect(Math.max(r.over, r.under), `${t.id}: the words stay inside the line's height`).toBeLessThanOrEqual(0.5);
    if (r.gap !== null) expect(r.gap, `${t.id}: lockup to event`).toBeGreaterThanOrEqual(63.5);
  }
});

test('a word inside the 80 px safe area is reported for a slide', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'once, in Chromium');
  const c = cases.find((x) => x.name === 'ieee-sri-lanka-section talk');
  const built = buildPiece({ brief: c.brief, treatment: 'navy', profile: c.profile, assets: c.assets });
  // Pull the title 40 px into the left margin.
  const html = built.html.replace('</style>', '.title { margin-left: -40px; }\n</style>');
  await open(page);
  const slide = await page.evaluate((b) => window.__inspectPiece(b), { ...built, html });
  // (The message quotes the first 30 characters.)
  expect(slide.problems[0]).toMatch(/^"Designing\sMachine\sLearning\sSys" sits inside the 80 px safe area at the left of the page; shorten the copy$/);
});

// As the LinkedIn spec: the export against Chrome's own drawing, line by line
// (helpers/layout-probe.js) and, for gross breaks, at 1 percent of pixels.
test('the PNG export of every fullest slide draws what Chrome draws', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'export against Chrome, in Chromium');
  test.setTimeout(180_000);
  await page.addInitScript({ path: PROBE });
  await open(page);
  for (const c of cases.filter((x) => x.name.includes(FULLEST))) {
    for (const t of usable(c)) {
      const built = buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets });
      const { png, lines } = await page.evaluate(async (b) => {
        await window.__inspectPiece(b);
        const frame = document.getElementById('piece');
        const { exportPng, exportClone } = await import('/studio/export.js');
        const blob = await exportPng(frame, { width: b.width, height: b.height, scale: 1 });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let s = '';
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return { png: btoa(s), lines: await window.__layoutProbe.checkClone(frame.contentDocument, await exportClone(frame, b)) };
      }, built);
      expect.soft(lines.problems, `${c.name} ${t.id}: the export's clone breaks or places text differently`).toEqual([]);
      const shot = await page.locator('#piece').screenshot();
      expect.soft(diffRatio(shot, png), `${c.name} ${t.id}: export against a Chrome screenshot`).toBeLessThanOrEqual(0.01);
    }
  }
});

test('every declaration in the slide CSS is one Chromium accepts', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'parsed once, in Chromium');
  await open(page);
  const decls = Object.entries(STYLES).flatMap(([part, css]) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .flatMap(([, selector, body]) => body.split(';').map((d) => d.trim()).filter(Boolean)
      .map((d) => ({ part, selector: selector.trim(), prop: d.slice(0, d.indexOf(':')).trim(), value: d.slice(d.indexOf(':') + 1).trim() }))));
  expect(decls.length).toBeGreaterThan(150);
  const rejected = await page.evaluate((list) => list.filter((d) => !d.prop.startsWith('--') && !CSS.supports(d.prop, d.value)), decls);
  expect(rejected).toEqual([]);
});

// ------------------------------------------------------------------ the studio

const slideSample = (profile) => JSON.parse(readFileSync(new URL(`../../samples/${profile}/slide-talk.json`, import.meta.url), 'utf8'));

async function openStudio(page, brief) {
  await page.goto('about:blank');
  await page.goto('/studio/' + (brief ? briefToFragment(brief) : ''));
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
}
/** Reads a sample asset into a slot through the studio's hook, as the local renderer does. */
const setAsset = (page, slot, name) => page.evaluate(async ([s, n]) => {
  const bytes = await (await fetch(`/samples/assets/${n}`)).arrayBuffer();
  await window.__studio.setImage(s, new File([bytes], n, { type: 'image/png' }));
}, [slot, name]);
const PHOTO_REASON = 'this one needs the speaker\'s photo; add it under Your images';

test('a Section slide cover downloads as a 1920 x 1080 PNG, and the speaker-led one once its photo is in', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  test.setTimeout(180_000);
  // The photo is a path the studio cannot read from a link; the identifier is its own.
  const { photo: _p, ...brief } = slideSample('ieee-sri-lanka-section');
  await openStudio(page, brief);
  expect(await page.evaluate(() => window.__studio.treatments())).toEqual(['navy', 'light', 'speaker']);
  let state = await page.evaluate(() => window.__studio.state());
  expect(state.refusals).toEqual([]);
  expect(state.treatments.map((t) => [t.id, t.reasons, t.downloadable])).toEqual([['navy', [], true], ['light', [], true], ['speaker', [PHOTO_REASON], false]]);
  await expect(page.locator('#slot-photo')).toHaveText(/Speaker's cut-out/);

  await setAsset(page, 'photo', 'person-cutout.png');
  state = await page.evaluate(() => window.__studio.state());
  for (const t of state.treatments) expect([t.id, t.problems, t.reasons, t.downloadable]).toEqual([t.id, [], [], true]);
  expect(await page.locator('iframe[data-treatment="speaker"]').evaluate((f) => f.srcdoc)).toMatch(/<div class="arch excom"><div class="photo-box"><img class="photo" src="blob:/);
  for (const id of ['navy', 'light', 'speaker']) {
    const png = await page.evaluate(async (t) => {
      const blob = await window.__studio.download(t, 'png');
      const bitmap = await createImageBitmap(blob);
      return [blob.type, bitmap.width, bitmap.height];
    }, id);
    expect(png, id).toEqual(['image/png', 1920, 1080]);
  }
  const message = await page.evaluate(() => window.__studio.download('navy', 'pdf').then(() => 'no error', (e) => e.message));
  expect(message).toBe('download: "pdf" is not offered for slide covers; use "png"');
  await expect(page.getByRole('button', { name: /^Download PDF/ })).toHaveCount(0);
  await expect(page.getByText('1920 x 1080 px').first()).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PNG of Navy', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('ieee-sri-lanka-section-talk-navy-slide.png');
  await expect(page.locator('#toolbar')).toContainText('16:9 slide');
  await expect(page.locator('#previews-lead')).toContainText('at 16:9 slide size, 1920 x 1080 px');
  await expect(page.locator('#slot-qr')).toHaveCount(0);

  // An ordinary photo is refused on a Section slide, as on any Section person piece.
  await setAsset(page, 'photo', 'person-photo.png');
  expect((await page.evaluate(() => window.__studio.state())).refusals[0]).toMatch(/^photo: cut-out rule/);
});

test('a master slide takes an ordinary photo, framed, and its unit lockup line', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  test.setTimeout(120_000);
  const { photo: _p, logos: _l, ...brief } = slideSample('ieee-master');
  await openStudio(page, brief);
  await expect(page.locator('#slot-photo')).toHaveText(/Speaker's photo/);
  await setAsset(page, 'logo', 'sample-unit-logo.png');
  await setAsset(page, 'photo', 'person-photo.png');
  const state = await page.evaluate(() => window.__studio.state());
  expect(state.refusals.filter((r) => !r.startsWith('logo:'))).toEqual([]);
  const html = await page.locator('iframe[data-treatment="speaker"]').evaluate((f) => f.srcdoc);
  expect(html).toMatch(/<div class="portrait"><div class="round"><img class="photo" src="blob:/);
  expect(html).toContain('<span>IEEE Student Branch, Example University</span>');
});

test('a blank slide cover starts from the opener, and its speakers are edited in the form', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  test.setTimeout(120_000);
  await openStudio(page, null);
  await expect(page.getByRole('combobox', { name: 'Piece' }).locator('option[value="slide"]')).toHaveText('Slide cover');
  await page.getByRole('combobox', { name: 'Piece' }).selectOption('slide');
  await expect(page.getByRole('combobox', { name: 'Template' }).locator('option')).toHaveText(['Talk']);
  await page.getByRole('combobox', { name: 'Brand profile' }).selectOption('ieee-sri-lanka-section');
  await page.getByRole('button', { name: 'Start a blank brief' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect(await page.evaluate(() => window.__studio.brief())).toEqual({ v: 1, profile: 'ieee-sri-lanka-section', piece: 'slide', template: 'talk' });
  expect((await page.evaluate(() => window.__studio.state())).refusals).toEqual([
    'title: the talk slide cover needs "title"',
    'speakers: the talk slide cover needs "speakers"',
    'eventTitle: the talk slide cover needs "eventTitle"',
    'date: the talk slide cover needs "date"',
  ]);
  await page.getByRole('textbox', { name: 'Talk title' }).fill('Signals and Systems for Everyone');
  await page.getByRole('textbox', { name: 'Speaker\'s name 1' }).fill('Dr. Jordan Example');
  await page.getByRole('textbox', { name: 'Role 1' }).fill('Senior Lecturer');
  await page.getByRole('textbox', { name: 'Event', exact: true }).fill('Sample Tech Talks 2027');
  await page.getByRole('textbox', { name: 'Date' }).fill('Saturday, 10 April 2027');
  await page.evaluate(() => window.__studio.ready());
  expect((await page.evaluate(() => window.__studio.brief())).speakers).toEqual([{ name: 'Dr. Jordan Example', role: 'Senior Lecturer' }]);
  let state = await page.evaluate(() => window.__studio.state());
  expect(state.refusals).toEqual([]);
  expect(state.treatments.map((t) => [t.id, t.downloadable])).toEqual([['navy', true], ['light', true], ['speaker', false]]);
  expect(await page.locator('iframe[data-treatment="navy"]').evaluate((f) => f.srcdoc)).toContain('<div class="speaker"><div class="sp-name">Dr. Jordan Example</div><div class="sp-role">Senior Lecturer</div></div>');

  // A second speaker, then no more: the slide names at most two, and the speaker-led one is for one.
  await page.getByRole('button', { name: 'Add a speaker' }).click();
  await page.getByRole('textbox', { name: 'Speaker\'s name 2' }).fill('Riley Placeholder');
  await expect(page.getByRole('button', { name: 'Add a speaker' })).toHaveCount(0);
  await setAsset(page, 'photo', 'person-cutout.png');
  await page.evaluate(() => window.__studio.ready());
  state = await page.evaluate(() => window.__studio.state());
  expect(state.treatments.find((t) => t.id === 'speaker').reasons).toEqual(['this one is led by one speaker and their photo; the slide names two, so use another treatment']);
  expect(await page.locator('iframe[data-treatment="light"]').evaluate((f) => f.srcdoc)).toContain('<section class="foot n-2">');
  // Removing the first speaker leaves the second, and the speaker-led one comes back.
  await page.getByRole('button', { name: 'Remove speaker 1' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect((await page.evaluate(() => window.__studio.brief())).speakers).toEqual([{ name: 'Riley Placeholder' }]);
  expect((await page.evaluate(() => window.__studio.state())).treatments.every((t) => t.downloadable)).toBe(true);
});
