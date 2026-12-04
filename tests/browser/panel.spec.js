import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const photo = fileURLToPath(new URL('../../samples/assets/person-cutout.png', import.meta.url));
const scene = fileURLToPath(new URL('../../samples/assets/photo-1.png', import.meta.url));
const frame = (page) => page.frameLocator('iframe[data-treatment="navy"]');

test('a panel flyer opens directly, attaches portraits to the correct speaker, and exports both sizes', async ({ page }) => {
  await page.goto('/studio/?starter=panel-sample');
  await expect(frame(page).locator('.panel-name')).toHaveText(['Alex Silva', 'Jamie Rao', 'Sam Lee', 'Taylor Perera']);
  await page.locator('[data-input="speakers[1]"]').setInputFiles(photo);
  await expect(frame(page).locator('.panel-speaker').nth(1).locator('img')).toHaveCount(1);

  await page.getByRole('button', { name: 'Remove speaker 1', exact: true }).click();
  await expect(frame(page).locator('.panel-name').first()).toHaveText('Jamie Rao');
  await expect(frame(page).locator('.panel-speaker').first().locator('img')).toHaveCount(1);
  await expect(frame(page).locator('.panel-face')).toHaveCount(1);

  const makePng = () => page.evaluate(async () => {
    const png = await window.__studio.download('navy', 'png');
    const bitmap = await createImageBitmap(png);
    const dimensions = [bitmap.width, bitmap.height];
    bitmap.close();
    return dimensions;
  });
  expect(await makePng()).toEqual([1080, 1350]);

  await page.getByRole('radio', { name: /story/i }).check();
  expect(await makePng()).toEqual([1080, 1920]);
});

test('a background scene enriches event and panel flyers in atmosphere and banner styles, and protocol order sorts speakers', async ({ page }) => {
  await page.goto('/studio/?starter=panel-sample');
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());

  // Upload a scene image as background
  await page.locator('[data-input="background"]').setInputFiles(scene);
  await page.evaluate(() => window.__studio.ready());
  await expect(frame(page).locator('.bg-backdrop img')).toHaveCount(1);

  // Switch visual style to framed banner
  await page.getByLabel('Visual style').selectOption('banner');
  await page.evaluate(() => window.__studio.ready());
  await expect(frame(page).locator('.p-banner img')).toHaveCount(1);

  // Switch back to auto (atmosphere) and verify clean PNG export
  await page.getByLabel('Visual style').selectOption('auto');
  await page.evaluate(() => window.__studio.ready());
  const dims = await page.evaluate(async () => {
    const png = await window.__studio.download('navy', 'png');
    const bmp = await createImageBitmap(png);
    const out = [bmp.width, bmp.height];
    bmp.close();
    return out;
  });
  expect(dims).toEqual([1080, 1350]);

  // Put speakers out of Section protocol order and use one-click protocol sort
  await page.getByLabel("Speaker's name 1").fill('Roshan Dias');
  await page.getByLabel('Role 1').fill('Panelist');
  await page.getByLabel("Speaker's name 2").fill('Prof. Nimal Silva');
  await page.getByLabel('Role 2').fill('Moderator');
  const sortBtn = page.getByRole('button', { name: 'Order by IEEE protocol' });
  await expect(sortBtn).toBeVisible();
  await sortBtn.click();
  await expect(frame(page).locator('.panel-name').first()).toHaveText('Prof. Nimal Silva');
});

test('studio at 375 px shows previews before the form and keeps comfortable card padding', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/studio/');
  await page.waitForFunction(() => Boolean(window.__studio));
  const opener = await page.evaluate(() => {
    const tile = document.querySelector('.starter-tile');
    const cs = getComputedStyle(tile);
    return {
      padX: parseFloat(cs.paddingLeft),
      padY: parseFloat(cs.paddingTop),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  expect(opener.overflow).toBeLessThanOrEqual(0);
  expect(opener.padX).toBeGreaterThanOrEqual(16);
  expect(opener.padY).toBeGreaterThanOrEqual(14);

  await page.goto('/studio/?starter=panel-sample');
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
  const layout = await page.evaluate(() => {
    const previews = document.querySelector('.previews-head').getBoundingClientRect().top;
    const form = document.querySelector('#brief-form').getBoundingClientRect().top;
    return { previews, form, overflow: document.documentElement.scrollWidth - window.innerWidth };
  });
  expect(layout.overflow).toBeLessThanOrEqual(0);
  expect(layout.previews).toBeLessThan(layout.form);
});

test('a blank panel supports six speakers and keeps each name editable', async ({ page }) => {
  await page.goto('/studio/?starter=panel');
  await expect(page.getByLabel("Speaker's name 2")).toBeVisible();
  for (let i = 3; i <= 6; i++) {
    await page.getByRole('button', { name: 'Add a speaker' }).click();
    await expect(page.getByLabel("Speaker's name " + i)).toBeFocused();
  }
  await expect(page.getByRole('button', { name: 'Add a speaker' })).toHaveCount(0);
  await page.getByLabel("Speaker's name 6").fill('Casey Example');
  await expect(frameOrMaster(page).locator('.panel-name').last()).toHaveText('Casey Example');
});

const frameOrMaster = (page) => page.frameLocator('iframe[data-treatment="feature"]');
