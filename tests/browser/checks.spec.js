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
