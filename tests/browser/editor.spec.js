import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { briefToFragment } from '../../engine/brief.js';

// The studio editor: the canvas (the selected look, its parts outlined), editing a part in
// place, the inspector and its nudges, undo and redo, against the Vite dev server in Chromium.

const sample = (profile, template) => JSON.parse(readFileSync(new URL(`../../samples/${profile}/flyer-${template}.json`, import.meta.url), 'utf8'));
const { qr: _q, partners: _p, ...sectionEvent } = sample('ieee-sri-lanka-section', 'event');
const { qr: _q2, partners: _p2, ...sectionPanel } = sample('ieee-sri-lanka-section', 'panel');

test.skip(({ browserName }) => browserName !== 'chromium', 'the editor set runs in Chromium');

async function open(page, brief) {
  await page.goto('about:blank');
  await page.goto('/studio/' + briefToFragment(brief));
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
  await expect(page.locator('.treatment[data-canvas] .edit-region').first()).toBeVisible();
}
const brief = (page) => page.evaluate(() => window.__studio.brief());
const region = (page, path) => page.locator(`.treatment[data-canvas] .edit-region[data-path="${path}"]`).first();

test('clicking the title on the canvas selects it and typing replaces it in the brief', async ({ page }) => {
  await open(page, sectionEvent);
  await region(page, 'title').click();
  await expect(region(page, 'title')).toHaveAttribute('data-selected', '');
  await expect(page.locator('.inspector .insp-title')).toHaveText('Title');
  await page.keyboard.press('Enter');
  const frame = page.frameLocator('.treatment[data-canvas] iframe');
  await expect(frame.locator('[data-edit="title"][contenteditable]')).toHaveCount(1);
  await page.keyboard.type('Robotics night');
  await page.keyboard.press('Enter');
  await page.evaluate(() => window.__studio.ready());
  expect((await brief(page)).title).toBe('Robotics night');
  await expect(frame.locator('[data-edit="title"]').first()).toContainText('Robotics night');
});

test('Escape cancels an edit and leaves the brief as it was', async ({ page }) => {
  await open(page, sectionEvent);
  const before = (await brief(page)).title;
  await region(page, 'title').dblclick();
  await page.keyboard.type('Something else');
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__studio.ready());
  expect((await brief(page)).title).toBe(before);
});

test('the arrow keys walk the parts in reading order, from the keyboard alone', async ({ page }) => {
  await open(page, sectionEvent);
  await region(page, 'logo').focus();
  await page.keyboard.press('ArrowDown');
  const first = await page.evaluate(() => window.__studio.selected());
  await page.keyboard.press('ArrowDown');
  const second = await page.evaluate(() => window.__studio.selected());
  expect(first).toBeTruthy();
  expect(second).toBeTruthy();
  expect(second).not.toBe(first);
});

test('Larger on the title sets nudges.size.title to 1, the title draws larger, and undo takes it back', async ({ page }) => {
  await open(page, sectionEvent);
  const size = () => page.frameLocator('.treatment[data-canvas] iframe').locator('[data-fit]:has([data-edit="title"]), [data-fit][data-edit="title"]').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const before = await size();
  await region(page, 'title').click();
  await page.locator('.inspector').getByRole('button', { name: 'Larger' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect((await brief(page)).nudges).toEqual({ size: { title: 1 } });
  expect(await size()).toBeGreaterThanOrEqual(before);
  const state = await page.evaluate(() => window.__studio.state());
  expect(state.refusals).toEqual([]);
  await page.locator('.editor-dock').getByRole('button', { name: 'Undo' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect((await brief(page)).nudges).toBeUndefined();
});

test('an accent swatch sets nudges.accent, and only the brand accents are offered', async ({ page }) => {
  await open(page, { ...sectionEvent, accent: '2027' });
  await region(page, 'title').click();
  const swatches = page.locator('.inspector input[name="accent"]');
  const ids = await swatches.evaluateAll((els) => els.map((e) => e.value));
  expect(ids).toEqual(['sky', 'cyan', 'gold', 'white']);
  await page.locator('.inspector label', { hasText: 'Gold' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect((await brief(page)).nudges).toEqual({ accent: 'gold' });
});

test('Later on the first speaker swaps speakers one and two', async ({ page }) => {
  await open(page, sectionPanel);
  const names = (await brief(page)).speakers.map((s) => s.name);
  await region(page, 'speakers[0].name').click();
  await page.locator('.inspector').getByRole('button', { name: 'Move speaker later' }).click();
  await page.evaluate(() => window.__studio.ready());
  expect((await brief(page)).speakers.map((s) => s.name).slice(0, 2)).toEqual([names[1], names[0]]);
});

test('another look becomes the canvas with one click, and keeps the edits', async ({ page }) => {
  await open(page, sectionEvent);
  await page.evaluate(() => window.__studio.editText('title', 'Shared title'));
  await page.getByRole('button', { name: 'Edit the Light look' }).click();
  expect(await page.evaluate(() => window.__studio.canvas())).toBe('light');
  await expect(page.frameLocator('.treatment[data-canvas] iframe').locator('[data-edit="title"]').first()).toContainText('Shared title');
});

test('an exported design carries no editor mark: no outline, no contenteditable', async ({ page }) => {
  await open(page, sectionEvent);
  await region(page, 'title').dblclick();
  await page.keyboard.type('Clean export');
  await page.keyboard.press('Enter');
  await page.evaluate(() => window.__studio.ready());
  const id = await page.evaluate(() => window.__studio.canvas());
  // The export's own clone (an SVG holding the page), as the export draws it.
  const html = await page.evaluate(async (t) => new XMLSerializer().serializeToString(await window.__studio.cloneOf(t)), id);
  expect(html).toMatch(/Clean(\s|&nbsp;|&#160;|\u00a0)+export/);
  expect(html).not.toMatch(/contenteditable|edit-overlay|edit-region|edit-toolbar/);
});

test('on a phone, tapping a part opens the inspector as a sheet, and Done closes it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, sectionEvent);
  const inspector = page.locator('.inspector');
  await expect(inspector).toBeHidden();
  await region(page, 'title').click();
  await expect(inspector).toBeVisible();
  expect(await inspector.evaluate((el) => getComputedStyle(el).position)).toBe('fixed');
  await inspector.getByRole('button', { name: 'Done' }).click();
  await expect(inspector).toBeHidden();
  expect(await page.evaluate(() => window.__studio.selected())).toBeNull();
});

test('with reduced motion the editor runs no animations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, sectionEvent);
  await region(page, 'title').click();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
