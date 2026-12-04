import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const photo = fileURLToPath(new URL('../../samples/assets/person-cutout.png', import.meta.url));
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
