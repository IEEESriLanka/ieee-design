import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { briefToFragment } from '../../engine/brief.js';

// The Studio's two preview groups, "Classic" and "Concepts", and "Try another variation".

const sample = (profile, template) => JSON.parse(readFileSync(new URL(`../../samples/${profile}/flyer-${template}.json`, import.meta.url), 'utf8'));
const fixture = (name) => new URL(`../fixtures/${name}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const { qr: _q, partners: _p, logos: _l, ...masterEvent } = sample('ieee-master', 'event');
const { qr: _q2, partners: _p2, ...sectionEvent } = sample('ieee-sri-lanka-section', 'event');

async function settle(page) {
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
}
async function open(page, brief) {
  await page.goto('about:blank');
  await page.goto('/studio/' + briefToFragment(brief));
  await settle(page);
}
async function addLogo(page) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Upload unit logo' }).click()]);
  await chooser.setFiles(fixture('sample-unit-logo.png'));
  await settle(page);
  const confirm = page.getByRole('button', { name: 'Confirm' });
  if (await confirm.count()) {
    await confirm.click();
    await settle(page);
  }
}
const frameHtml = (page, id) => page.evaluate((i) => document.querySelector(`iframe[data-treatment="${i}"]`).contentDocument.documentElement.outerHTML, id);

test('the previews group Classic and Concepts, and a concept steps its variation', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the full set runs in Chromium');
  test.setTimeout(120_000);
  await open(page, { ...masterEvent, logo: 'upload:' });
  await addLogo(page);

  await expect(page.getByRole('heading', { name: 'Classic', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Concepts', exact: true })).toBeVisible();
  expect(await page.locator('#previews article.treatment[data-concept="true"]').count()).toBeGreaterThanOrEqual(9);
  await expect(page.locator('article.treatment[data-id="spotlight"] .treatment-title')).toHaveText('Spotlight');
  // A classic card has no variation button.
  await expect(page.locator('article.treatment[data-id="feature"] [data-variant-step]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Back to the default variation' })).toHaveCount(0);

  const before = await frameHtml(page, 'spotlight');
  await page.getByRole('button', { name: 'Try another variation of Spotlight' }).click();
  await settle(page);
  const after = await frameHtml(page, 'spotlight');
  expect(after).not.toBe(before);
  const url = await page.evaluate(() => location.href);
  expect(url).toContain('#');
  const variant = await page.evaluate(() => window.__studio.brief().variant);
  expect(Number.isInteger(variant)).toBe(true);
  // One reset control, however many concept cards there are; the two Big date grounds are told apart.
  await expect(page.getByRole('button', { name: 'Back to the default variation' })).toHaveCount(1);
  await expect(page.locator('article.treatment[data-id="big-date-dark"] .treatment-title')).toHaveText('Big date, dark');
  await expect(page.locator('article.treatment[data-id="big-date-light"] .treatment-title')).toHaveText('Big date, light');
  await expect(page.locator('iframe[data-treatment="big-date-dark"]')).toHaveAttribute('title', 'Preview of the Big date, dark treatment');
  await expect(page.locator('#preview-view option[value="big-date-light"]')).toHaveText('Big date, light');

  // Reloading the link shows the same variation.
  await page.reload();
  await settle(page);
  expect(await page.evaluate(() => window.__studio.brief().variant)).toBe(variant);

  // Back to the default variation deletes the field.
  await addLogo(page);
  await page.getByRole('button', { name: 'Back to the default variation' }).click();
  await settle(page);
  expect(await page.evaluate(() => window.__studio.brief().variant)).toBeUndefined();
});

test('a concept card says which filled fields its look leaves out, and a classic card says nothing', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the full set runs in Chromium');
  test.setTimeout(120_000);
  const { photo: _ph, logos: _lg, ...person } = sample('ieee-master', 'person');
  await open(page, { ...person, topicLabel: 'Speaking on' });
  const omits = (id) => page.locator(`article.treatment[data-id="${id}"] .note-omits`);
  await expect(omits('spotlight')).toHaveText('This look leaves out: the affiliation and the topic label.');
  // The canvas card shows its notes (the strip's cards hide theirs): a click makes Spotlight the canvas.
  await page.getByRole('button', { name: 'Edit the Spotlight look' }).click();
  await expect(page.locator('article.treatment[data-id="spotlight"]')).toHaveAttribute('data-canvas', '');
  await expect(omits('spotlight')).toBeVisible();
  // Quote draws the affiliation; the classic cards draw every field.
  await expect(omits('quote')).toHaveText('This look leaves out: the topic label.');
  await expect(omits('quote')).not.toHaveAttribute('hidden');
  await expect(omits('portrait')).toHaveAttribute('hidden', '');
  await expect(omits('portrait')).toHaveText('');
  // With neither field set, no concept card says anything.
  const { affiliation: _af, ...bare } = person;
  await open(page, bare);
  await expect(omits('spotlight')).toHaveAttribute('hidden', '');
  await expect(omits('spotlight')).toBeHidden();
  await expect(omits('quote')).toHaveAttribute('hidden', '');
});

test('the Section profile shows no group headings', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the full set runs in Chromium');
  await open(page, sectionEvent);
  await expect(page.getByRole('heading', { name: 'Classic', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Concepts', exact: true })).toHaveCount(0);
  await expect(page.locator('[data-variant-step]')).toHaveCount(0);
});
