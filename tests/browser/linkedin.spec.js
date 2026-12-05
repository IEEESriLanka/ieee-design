import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildPiece } from '../../engine/pieces/index.js';
import { getProfile } from '../../engine/profiles/index.js';
import { STYLES } from '../../engine/pieces/linkedin/styles.js';
import { briefToFragment } from '../../engine/brief.js';
import { PIECES } from '../../engine/pieces/registry.js';
import { sampleCases, fullLinkedin } from '../helpers/samples.mjs';
import { diffRatio } from './helpers/diff.js';
import { loadImages } from '../../render/render.mjs';

const PROBE = fileURLToPath(new URL('./helpers/layout-probe.js', import.meta.url));

// The LinkedIn card. Every sample (its variants: no logo, no photo, the other kind of photo)
// and the fullest brief of each template is built in Node, drawn in an iframe at its true size
// and checked in the page: no inspectPage problems with the card's own 60 px safe area,
// nothing in the logo's clear space, every word and logo 60 px inside every edge (measured
// here too, to half a pixel), type that holds up at half size in a feed, and copy ending at
// least FIT_MARGIN above the floor inspectPage checks. Then the studio: a 1200 x 627 PNG, no
// PDF, and the photo slot on person and award cards. The sweep runs in Chromium (R8), the
// fullest briefs in Firefox and WebKit too; they also run one smoke case per profile.

const EDGE = PIECES.linkedin.check.safeEdge;
/** The page script ends the copy fit.safeBottom above the bottom; inspectPage checks 60. */
const FIT_MARGIN = PIECES.linkedin.fit.safeBottom - PIECES.linkedin.check.safeBottom;
/**
 * No type on a card renders under 22 px, sample or fullest: a card is never zoomed (zoomFloor 1);
 * a full one leaves out the lines it marks data-cut instead.
 */
const SMALLEST = 22;
const FULLEST = 'fullest';
const cases = sampleCases('/', 'linkedin');
cases.push(...cases.filter((x) => x.name === `${x.profile} ${x.brief.template}`).map(fullLinkedin));

async function open(page) {
  await page.goto('/tests/fixtures/flyer-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
}

/** Draws the card and measures it, in the page. */
async function inspectCard(page, built) {
  return page.evaluate(async ({ b, edge }) => {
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
      smallest = Math.min(smallest, parseFloat(view.getComputedStyle(el).fontSize) * zoomOf(el));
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
    const band = main.querySelector(':scope > .partners, :scope > .strip');
    const floor = (band ? band.getBoundingClientRect().top : main.clientHeight) - edge;
    const flow = [...main.children].filter((el) => view.getComputedStyle(el).position !== 'absolute' && el.getBoundingClientRect().height > 0);
    const bottomOf = (el) => (parseFloat(view.getComputedStyle(el).flexGrow) > 0 && el.children.length
      ? Math.max(...[...el.children].map((ch) => ch.getBoundingClientRect().bottom))
      : el.getBoundingClientRect().bottom);
    const margin = floor - Math.max(...flow.map(bottomOf));
    // The partner card never wider than the copy column it sits in.
    const co = main.querySelector('.partner-card');
    const column = main.getBoundingClientRect().right - parseFloat(view.getComputedStyle(main).paddingRight);
    const coOver = co ? co.getBoundingClientRect().right - column : null;
    // Measured layout facts (polish before review): the headline keeps 60 px from the panel
    // beside it; the award feature's left stack and card share a top and a bottom; the stage
    // card's talk sits on the column (its bar hangs in the margin); a button is one line.
    const inkRight = (el) => {
      const range = doc.createRange();
      range.selectNodeContents(el);
      return Math.max(...[...range.getClientRects()].map((q) => q.right));
    };
    const title = main.querySelector('.m-news .col-main > .title');
    const panel = main.querySelector('.m-news .feature-card');
    const gutter = title && panel ? panel.getBoundingClientRect().left - inkRight(title) : null;
    const stack = main.querySelector('.m-afeature .col-main');
    const card = main.querySelector('.m-afeature .award-card');
    const align = stack && card ? [stack, card].map((e) => e.getBoundingClientRect()).reduce((a, b) => [Math.abs(a.top - b.top), Math.abs(a.bottom - b.bottom)]) : null;
    const topic = main.querySelector('.m-stage .topic');
    const who = main.querySelector('.m-stage .who');
    const talk = topic && who ? topic.getBoundingClientRect().left - who.getBoundingClientRect().left : null;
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
    return { ...r, smallest, outside, margin, coOver, gutter, align, talk, ctaLines, cut: doc.body.dataset.cut ?? '' };
  }, { b: built, edge: EDGE });
}

for (const c of cases) {
  test(`linkedin: ${c.name}: every treatment fits inside the 60 px safe area`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium' && !c.name.endsWith(FULLEST), 'the full sweep runs in Chromium (R8); the fullest briefs run everywhere');
    test.setTimeout(90_000);
    await open(page);
    for (const t of getProfile(c.profile).treatments.linkedin[c.brief.template]) {
      const built = buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets });
      expect(built.check).toEqual({ safeBottom: 68, safeEdge: 60 });
      const r = await inspectCard(page, built);
      expect(r.problems, `${t.id}: inspectPage`).toEqual([]);
      expect(r.clear, `${t.id}: logo clear space`).toEqual([]);
      if (r.ink !== null) expect(Math.abs(r.ink), `${t.id}: logo mark on the column`).toBeLessThanOrEqual(1.5);
      expect(r.outside, `${t.id}: inside the ${EDGE} px safe area`).toEqual([]);
      expect(r.margin, `${t.id}: copy ends at least ${FIT_MARGIN} px above the checked floor (zoom ${r.zoom})`).toBeGreaterThanOrEqual(FIT_MARGIN - 0.5);
      expect(r.smallest, `${t.id}: smallest type`).toBeGreaterThanOrEqual(SMALLEST - 0.1);
      if (r.coOver !== null) expect(r.coOver, `${t.id}: the partner card stays in the copy column`).toBeLessThanOrEqual(0.5);
      if (r.gutter !== null) expect(r.gutter, `${t.id}: headline to panel`).toBeGreaterThanOrEqual(60);
      if (r.align !== null) for (const d of r.align) expect(d, `${t.id}: left stack and award card share top and bottom`).toBeLessThanOrEqual(1);
      if (r.talk !== null) expect(Math.abs(r.talk), `${t.id}: the talk sits on the column`).toBeLessThanOrEqual(0.5);
      for (const n of r.ctaLines) expect(n, `${t.id}: a button label is one line`).toBe(1);
      // Only the sample cards keep every line; a fullest card may leave out marked lines.
      if (!c.name.endsWith(FULLEST)) expect(r.cut, `${t.id}: lines left out`).toBe('');
    }
  });
}

// A bound pair cannot break: one wider than the card even at the title's fit floor (48 px) is
// reported as too long, never left to run past its box unseen. Latin and Sinhala.
test('a bound pair wider than the card at its fit floor is reported, never left to overflow', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'measured once, in Chromium');
  const c = cases.find((x) => x.name === 'ieee-sri-lanka-section announcement');
  await open(page);
  for (const title of ['Ultramicroelectromechanical\u00a0Nanotechnologies', 'විශ්වවිද්‍යාලයීයතාක්ෂණිකයන්ගේ\u00a0සම්මන්ත්‍රණසාකච්ඡාවලියසංවිධානය']) {
    const built = buildPiece({ brief: { ...c.brief, title }, treatment: 'navy', profile: c.profile, assets: c.assets });
    const r = await page.evaluate(async (b) => {
      const res = await window.__inspectPiece(b);
      const doc = document.getElementById('piece').contentDocument;
      const h1 = doc.querySelector('.title');
      return { problems: res.problems, size: parseFloat(getComputedStyle(h1).fontSize), over: h1.scrollWidth - h1.clientWidth };
    }, built);
    expect(r.size, title).toBe(48);
    expect(r.over, title).toBeGreaterThan(0);
    expect(r.problems, title).toContain('text in .title is too long to fit; shorten it');
  }
});

for (const profile of ['ieee-sri-lanka-section', 'ieee-master']) {
  test(`linkedin: ${profile} smoke case in every engine`, async ({ page }) => {
    const c = cases.find((x) => x.profile === profile && x.name.endsWith(' event'));
    await open(page);
    const r = await page.evaluate((b) => window.__inspectPiece(b), buildPiece({ brief: c.brief, profile, assets: c.assets }));
    expect(r.problems).toEqual([]);
    expect(r.clear).toEqual([]);
  });
}

test('a word inside the 60 px safe area is reported for a card, and the same page is clean for a flyer\'s rules', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'once, in Chromium');
  const c = cases.find((x) => x.profile === 'ieee-master' && x.name.endsWith(' announcement'));
  const built = buildPiece({ brief: c.brief, treatment: 'block', profile: c.profile, assets: c.assets });
  // Pull the copy 30 px into the left margin.
  const html = built.html.replace('</style>', '.body { margin-left: -30px; }\n</style>');
  await open(page);
  const card = await page.evaluate((b) => window.__inspectPiece(b), { ...built, html });
  // The headline moves into the margin; the kicker's words sit past its rule, so they stay out.
  // (headline() binds short words with no-break spaces, which \s matches.)
  expect(card.problems[0]).toMatch(/^"A\snew\sstudent\schapter\sis\sforme" sits inside the 60 px safe area at the left of the page; shorten the copy$/);
  expect(card.problems.some((p) => p.startsWith('"Unit news"'))).toBe(false);
  const asFlyer = await page.evaluate((b) => window.__inspectPiece(b), { ...built, html, check: {} });
  expect(asFlyer.problems).toEqual([]);
});

// The goldens spec holds the samples' export to Chrome's drawing line by line and at 0.5
// percent. The fullest briefs are zoomed to fractional sizes, where the export's anti-aliasing
// alone differs by up to 0.7 percent, so their pixels are held at 1 percent; their lines are
// held as the samples' are (helpers/layout-probe.js), since a line the export breaks
// differently moves too few pixels to see (the action row and column of Task 14: 0.5 and 0.6
// percent).
test('the PNG export of every fullest card draws what Chrome draws', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'export against Chrome, in Chromium');
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1300, height: 700 });
  await page.addInitScript({ path: PROBE });
  await open(page);
  for (const c of cases.filter((x) => x.name.endsWith(FULLEST))) {
    for (const t of getProfile(c.profile).treatments.linkedin[c.brief.template]) {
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

test('every declaration in the card CSS is one Chromium accepts', async ({ page, browserName }) => {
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

const linkedinSample = (profile, template) => JSON.parse(readFileSync(new URL(`../../samples/${profile}/linkedin-${template}.json`, import.meta.url), 'utf8'));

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

test('a Section LinkedIn card downloads as a 1200 x 627 PNG, and as nothing else', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  test.setTimeout(120_000);
  // The partner files are paths the studio cannot read from a link; the identifier is its own.
  const { partners: _p, ...brief } = linkedinSample('ieee-sri-lanka-section', 'event');
  await openStudio(page, brief);
  expect(await page.evaluate(() => window.__studio.treatments())).toEqual(['navy', 'light', 'date']);
  const state = await page.evaluate(() => window.__studio.state());
  for (const t of state.treatments) expect([t.id, t.problems, t.reasons, t.downloadable]).toEqual([t.id, [], [], true]);

  for (const id of ['navy', 'light', 'date']) {
    const png = await page.evaluate(async (t) => {
      const blob = await window.__studio.download(t, 'png');
      const bitmap = await createImageBitmap(blob);
      return [blob.type, bitmap.width, bitmap.height];
    }, id);
    expect(png, id).toEqual(['image/png', 1200, 627]);
  }
  const message = await page.evaluate(() => window.__studio.download('navy', 'pdf').then(() => 'no error', (e) => e.message));
  expect(message).toBe('download: "pdf" is not offered for LinkedIn cards; use "png"');
  await expect(page.getByRole('button', { name: /^Download PDF/ })).toHaveCount(0);

  await expect(page.getByText('1200 x 627 px').first()).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PNG of Navy', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('ieee-sri-lanka-section-event-navy-card.png');
  await expect(page.locator('#toolbar')).toContainText('Feed card');
  await expect(page.locator('#previews-lead')).toContainText('at feed card size, 1200 x 627 px');
  // A card in a feed is tapped, not scanned: no QR code slot.
  await expect(page.locator('#slot-qr')).toHaveCount(0);
});

test('person and award cards take a photo; the Section person card holds a non-cut-out to the cut-out rule', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  test.setTimeout(120_000);
  const { photo: _a, ...person } = linkedinSample('ieee-sri-lanka-section', 'person');
  await openStudio(page, person);
  await expect(page.locator('#slot-photo')).toHaveText(/Cut-out photo/);
  expect((await page.evaluate(() => window.__studio.state())).refusals).toEqual(['photo: the person LinkedIn card needs "photo"']);
  await setAsset(page, 'photo', 'person-cutout.png');
  await page.evaluate(() => window.__studio.ready());
  const state = await page.evaluate(() => window.__studio.state());
  expect(state.refusals).toEqual([]);
  for (const t of state.treatments) expect([t.id, t.problems, t.downloadable]).toEqual([t.id, [], true]);
  expect(await page.locator('iframe[data-treatment="arch"]').evaluate((f) => f.srcdoc)).toMatch(/<div class="side arch excom"><div class="photo-box"><img class="photo" src="blob:/);
  // An ordinary photo is refused on a Section person card, as on a flyer.
  await setAsset(page, 'photo', 'person-photo.png');
  await page.evaluate(() => window.__studio.ready());
  expect((await page.evaluate(() => window.__studio.state())).refusals[0]).toMatch(/^photo: cut-out rule/);

  const { photo: _b, ...award } = linkedinSample('ieee-master', 'award');
  await openStudio(page, award);
  await expect(page.locator('#slot-photo')).toBeVisible();
  await setAsset(page, 'photo', 'person-photo.png');
  await page.evaluate(() => window.__studio.ready());
  expect(await page.locator('iframe[data-treatment="hero"]').evaluate((f) => f.srcdoc)).toMatch(/<div class="side medal"><div class="ring"><\/div><div class="round"><img src="blob:/);
});

test('a blank LinkedIn announcement starts from the opener and draws as it is typed', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  await openStudio(page, null);
  await page.getByRole('combobox', { name: 'Piece' }).selectOption('linkedin');
  await expect(page.getByRole('combobox', { name: 'Template' }).locator('option')).toHaveText(['Event', 'Person', 'Award', 'Announcement']);
  await page.getByRole('combobox', { name: 'Template' }).selectOption('announcement');
  await page.getByRole('combobox', { name: 'Brand profile' }).selectOption('ieee-sri-lanka-section');
  await page.getByRole('button', { name: 'Start a blank brief' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect(await page.evaluate(() => window.__studio.brief())).toEqual({ v: 1, profile: 'ieee-sri-lanka-section', piece: 'linkedin', template: 'announcement' });
  expect((await page.evaluate(() => window.__studio.state())).refusals).toEqual(['title: the announcement LinkedIn card needs "title"']);
  await page.getByRole('textbox', { name: 'Title' }).fill('Nominations are open');
  await page.getByText('More fields').click();
  await page.getByRole('textbox', { name: 'Body line' }).fill('Put forward a volunteer whose work deserves it.');
  await page.evaluate(() => window.__studio.ready());
  const state = await page.evaluate(() => window.__studio.state());
  expect(state.refusals).toEqual([]);
  for (const t of state.treatments) expect([t.id, t.problems, t.downloadable]).toEqual([t.id, [], true]);
  const html = await page.locator('iframe[data-treatment="navy"]').evaluate((f) => f.srcdoc);
  expect(html).toContain('<p class="sub" data-fit-floor="22" data-fit="80" data-edit="description">Put forward a volunteer whose work deserves it.</p>');
  // No photo or QR code on an announcement.
  await expect(page.locator('#slot-photo')).toHaveCount(0);
  await expect(page.locator('#slot-qr')).toHaveCount(0);
});

// A full card leaves lines out rather than shrink its type, and never silently: the studio
// names each line it left out, with what the volunteer typed, under "Worth a look" on that
// treatment's card and in window.__studio (the local renderer logs the same). A sample card,
// which keeps every line, shows no such warning. A card that shows a talk says, for the brief,
// that it leaves out the event title.
test('a full card says which lines it left out; a sample card says nothing', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the studio set runs in Chromium');
  test.setTimeout(120_000);
  const file = fileURLToPath(new URL('../../samples/ieee-master/linkedin-person.json', import.meta.url));
  const sample = cases.find((x) => x.name === 'ieee-master person');
  const load = async (brief) => {
    await page.goto('about:blank');
    await page.goto('/studio/');
    await page.waitForFunction(() => Boolean(window.__studio));
    await page.evaluate((b) => window.__studio.loadBrief(b), brief);
    for (const img of loadImages(brief, file, () => {})) {
      await page.evaluate(async ({ slot, name, type, base64 }) => {
        const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
        await window.__studio.setImage(slot, new File([bytes], name, { type }));
      }, img);
    }
    await page.evaluate(() => window.__studio.ready());
    return page.evaluate(() => {
      const st = window.__studio.state();
      return { warnings: st.warnings, panel: document.querySelector('#problems')?.textContent ?? '', treatments: st.treatments.map((x) => ({
        id: x.id,
        warnings: x.warnings,
        downloadable: x.downloadable,
        cut: document.querySelector(`iframe[data-treatment="${x.id}"]`).contentDocument.body.dataset.cut ?? '',
        shown: document.querySelector(`.treatment[data-id="${x.id}"] .treatment-warn`)?.textContent ?? '',
        markup: document.querySelector(`.treatment[data-id="${x.id}"] .treatment-warn`)?.innerHTML ?? '',
        injected: Boolean(document.querySelector(`.treatment[data-id="${x.id}"] .treatment-warn a`)),
      })) };
    });
  };

  // A volunteer's < and & reach the warning as typed, and the card shows them escaped.
  const full = { ...fullLinkedin(sample).brief, venue: 'Example Hall <A> & B, Colombo' };
  const said = 'To fit, the LinkedIn card left out: the date, time and venue (Saturday, 10 April 2027, 9.00 am, Example Hall <A> & B, Colombo). Shorten the copy to keep it.';
  const fullRun = await load(full);
  // The card shows the talk, so it leaves out the event title, and says so for the brief.
  const titleNote = `eventTitle: this card shows the talk, so it leaves out the event title (${full.eventTitle}); name the event in your post`;
  expect(fullRun.warnings).toContain(titleNote);
  expect(fullRun.panel).toContain(`This card shows the talk, so it leaves out the event title (${full.eventTitle})`);
  for (const r of fullRun.treatments) {
    expect(r.markup, r.id).toContain('Example Hall &lt;A&gt; &amp; B, Colombo');
    expect(r.injected, r.id).toBe(false);
    expect(r.cut, r.id).toBe('event');
    expect(r.warnings, r.id).toEqual([said]);
    expect(r.shown, r.id).toBe(`Worth a look${said}`);
    // Worth a look, never a refusal.
    expect(r.downloadable, r.id).toBe(true);
  }
  for (const r of (await load(JSON.parse(readFileSync(file, 'utf8')))).treatments) {
    expect([r.id, r.cut, r.warnings, r.shown]).toEqual([r.id, '', [], '']);
    expect(r.downloadable, r.id).toBe(true);
  }
});
