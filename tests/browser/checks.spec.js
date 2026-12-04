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

test('Sinhala and Tamil words are counted in graphemes; a word broken across lines counts on each line it reaches', async ({ page }) => {
  const tail = 'reword or shorten the headline so it sits with another word';
  // The broken word is on two lines, its tail beside "now": measured first, so the fixture is
  // known to break where it means to.
  await page.goto('/tests/fixtures/lone-word-scripts.html');
  const lines = await page.evaluate(async () => {
    await document.fonts.ready;
    const t = document.querySelector('.broken').lastChild;
    const range = document.createRange();
    range.setStart(t, 0);
    range.setEnd(t, t.data.indexOf(' '));
    return new Set([...range.getClientRects()].map((q) => Math.round(q.top))).size;
  });
  expect(lines).toBe(2);
  expect(await inspect(page, 'lone-word-scripts')).toEqual([
    `"விழா" sits alone on a line of the headline in .ta-short; ${tail}`,
    `"උළෙල" sits alone on a line of the headline in .si-short; ${tail}`,
  ]);
});

// The studio calls inspectPage on a template iframe's contentDocument, so test that route.
// The page is built in an iframe from inline markup; fonts are awaited inside the iframe.
async function inspectInFrame(page, css, body, opts) {
  await page.goto('/tests/fixtures/clean.html');
  return page.evaluate(async ({ css: c, body: b, opts: o }) => {
    const { inspectPage } = await import('/engine/checks.js');
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:1080px;height:1350px;border:0';
    frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${location.origin}/engine/fonts.css"><style>
      html,body{margin:0} body{font-family:"Open Sans","Noto Sans Sinhala","Noto Sans Tamil",sans-serif}
      .flyer{position:relative;width:1080px;height:1350px;overflow:hidden}
      ${c}</style></head><body><main class="flyer">${b}</main></body></html>`;
    const loaded = new Promise((r) => frame.addEventListener('load', r, { once: true }));
    document.body.append(frame);
    await loaded;
    const doc = frame.contentDocument;
    await doc.fonts.ready;
    await Promise.all(['700 48px "Open Sans"', '700 48px "Noto Sans Sinhala"'].map((f) => doc.fonts.load(f, b.includes('\u0dc0') ? '\u0dc0' : 'A')));
    return inspectPage(doc, o);
  }, { css, body, opts });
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

// A pair of words headline() binds (or the copy binds with a no-break space) cannot break, so
// one wider than its column must never overflow unseen. Outside a fit box it is caught by the
// safe edge: here a bound Latin pair and a bound Sinhala pair in a narrow column.
test('a bound pair wider than its column, outside a fit box, is caught by the safe edge', async ({ page }) => {
  const css = '.col{position:absolute;left:600px;top:200px;width:360px;font-size:48px;font-weight:700;line-height:1.2}.col + .col{top:500px}';
  const latin = '<div class="col"><!--headline-->Ultramicroscopic\u00a0Nanotechnologies</div>';
  const sinhala = '<div class="col"><!--headline-->විශ්වවිද්‍යාලයීය\u00a0තාක්ෂණිකයන්ගේ</div>';
  const r = await inspectInFrame(page, css, latin + sinhala, { safeEdge: 60 });
  expect(r).toEqual([
    '"Ultramicroscopic\u00a0Nanotechnolog" sits inside the 60 px safe area at the right of the flyer; shorten the copy',
    '"විශ්වවිද්‍යාලයීය\u00a0තාක්ෂණිකයන්ගේ" sits inside the 60 px safe area at the right of the flyer; shorten the copy',
  ]);
});
