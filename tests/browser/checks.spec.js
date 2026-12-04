import { test, expect } from '@playwright/test';

// Each fixture is a fixed-size template page. inspectPage reads layout and waits for
// nothing, so fonts are awaited here first, as the studio awaits whenReady.
async function inspect(page, name, opts) {
  await page.goto(`/tests/fixtures/${name}.html`);
  return page.evaluate(async (o) => {
    const { inspectPage } = await import('/engine/checks.js');
    await document.fonts.ready;
    await Promise.all(['400 32px "Open Sans"', '700 64px "Open Sans"'].map((f) => document.fonts.load(f, 'A')));
    return inspectPage(document, o);
  }, opts);
}

test('copy that cannot fit its data-fit box is reported', async ({ page }) => {
  expect(await inspect(page, 'overflow')).toEqual(['text in .title is too long to fit; shorten it']);
});

test('a block pushed up into the block above is reported once', async ({ page }) => {
  expect(await inspect(page, 'collide')).toEqual(['.lede overlaps .title; shorten the copy']);
});

test('a clean page reports nothing', async ({ page }) => {
  expect(await inspect(page, 'clean')).toEqual([]);
});

test('a larger safeBottom pushes the floor up and flags a block that sat inside it', async ({ page }) => {
  // The lede ends at 280 px of 1350; a safe margin of 1100 puts the floor at 258.
  expect(await inspect(page, 'clean', { safeBottom: 1100 })).toEqual(['.lede runs into the bottom of the flyer; shorten the copy or drop an optional field']);
});

test('safeEdge holds every word that far inside each edge; without it nothing more is checked', async ({ page }) => {
  // The title sits at the very top of the page, 60 px in from the left; the lede is 160 px down.
  expect(await inspect(page, 'clean', { safeEdge: 60 })).toEqual(['"Annual General Meeting" sits inside the 60 px safe area at the top of the flyer; shorten the copy']);
  expect(await inspect(page, 'clean', { safeEdge: 80 })).toEqual([
    '"Annual General Meeting" sits inside the 80 px safe area at the left of the flyer; shorten the copy',
    '"Join us on the evening of the " sits inside the 80 px safe area at the left of the flyer; shorten the copy',
  ]);
  expect(await inspect(page, 'clean', { safeEdge: 0 })).toEqual([]);
});

test('a short word alone on a headline line is reported by default; an accent line, a long word, a one-word headline and plain text are not', async ({ page }) => {
  const tail = 'reword or shorten the headline so it sits with another word';
  const found = [
    `"2027" sits alone on a line of the headline in .stranded; ${tail}`,
    `"now" sits alone on a line of the headline in .marked; ${tail}`,
  ];
  // On for every piece: the studio and every test host pass a piece's check options, and
  // none turns it off.
  expect(await inspect(page, 'lone-word')).toEqual(found);
  expect(await inspect(page, 'lone-word', { safeBottom: 56 })).toEqual(found);
  // Only an explicit loneWords: false leaves it out.
  expect(await inspect(page, 'lone-word', { loneWords: false })).toEqual([]);
});

// The studio calls inspectPage on a template iframe's contentDocument, so test that route.
// The page is built in an iframe from inline markup; fonts are awaited inside the iframe.
async function inspectInFrame(page, css, body) {
  await page.goto('/tests/fixtures/clean.html');
  return page.evaluate(async ({ css: c, body: b }) => {
    const { inspectPage } = await import('/engine/checks.js');
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:1080px;height:1350px;border:0';
    frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${location.origin}/engine/fonts.css"><style>
      html,body{margin:0} body{font-family:"Open Sans",sans-serif}
      .flyer{position:relative;width:1080px;height:1350px;overflow:hidden}
      ${c}</style></head><body><main class="flyer">${b}</main></body></html>`;
    const loaded = new Promise((r) => frame.addEventListener('load', r, { once: true }));
    document.body.append(frame);
    await loaded;
    const doc = frame.contentDocument;
    await doc.fonts.ready;
    return inspectPage(doc);
  }, { css, body });
}

test('inspectPage works on an iframe contentDocument', async ({ page }) => {
  const r = await inspectInFrame(page,
    '.title{font-size:64px;font-weight:700;height:160px;overflow:hidden}',
    '<div class="title" data-fit="160">An extremely long title that keeps going and going well past the space reserved for it in this fixed size layout so it cannot possibly fit</div>');
  expect(r).toEqual(['text in .title is too long to fit; shorten it']);
});

test('a block ending inside the floor above a .partners band is reported, one clear of it is not', async ({ page }) => {
  // Band top 1000, floor 1000 - 48 = 952.
  const css = '.body{height:900px}.partners{height:350px;margin-top:100px}';
  expect(await inspectInFrame(page, css, '<div class="body"></div><div class="partners"></div>')).toEqual([]);
  const tall = '.body{height:980px}.partners{height:350px;margin-top:20px}';
  expect(await inspectInFrame(page, tall, '<div class="body"></div><div class="partners"></div>'))
    .toEqual(['.body runs into the bottom of the flyer; shorten the copy or drop an optional field']);
});

test('a .strip band sets the floor the same way', async ({ page }) => {
  const css = '.body{height:980px}.strip{height:350px;margin-top:20px}';
  expect(await inspectInFrame(page, css, '<div class="body"></div><div class="strip"></div>'))
    .toEqual(['.body runs into the bottom of the flyer; shorten the copy or drop an optional field']);
});

test('a child spilling out of the top of its block collides with the block above', async ({ page }) => {
  // The .stage box itself starts at 200 px, clear of .head, but its photo is lifted to 100 px.
  const css = '.head{height:200px}.stage{height:300px}.photo{position:relative;top:-100px;height:100px}';
  expect(await inspectInFrame(page, css, '<div class="head"></div><div class="stage"><div class="photo"></div></div>'))
    .toEqual(['.stage overlaps .head; shorten the copy']);
});
