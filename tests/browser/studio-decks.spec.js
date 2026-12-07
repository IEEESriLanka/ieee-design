// Studio Decks mode end-to-end tests: #deck=/#deckz= links, live editing, speaker notes,
// real in-browser .pptx download verified with readPptx(), Master logo gate, and responsive layout.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { deckToFragment } from '../../engine/deck.js';
import { readPptx } from '../../engine/slides/pptx-reader.js';

const ROOT = new URL('../../', import.meta.url);
const SECTION_DECK = {
  profile: 'ieee-sri-lanka-section',
  title: 'IEEE Sri Lanka Section Update',
  subtitle: 'Annual technical overview',
  event: 'Section Annual Sessions 2026',
  date: '14 November 2026',
  venue: 'Colombo',
  body: `## Session agenda
layout: agenda
- Opening remarks
- Technical milestones
- Student branch highlights

notes:
Welcome delegates and keep the opening under three minutes.

## Key metrics
layout: stats
- 4,200+ | Active members
- 24 | Student branches
- 18 | Technical chapters

notes:
Highlight growth across all Sri Lanka student branches.

## Thank you
layout: closing
- Website: ieee.lk
- Email: info@ieee.lk`,
};

test('opens #deck= link, renders speaker notes, edits live, and downloads a verified .pptx', async ({ page }) => {
  const hash = deckToFragment(SECTION_DECK);
  await page.goto(`/studio/${hash}`);
  await page.waitForFunction(() => window.__studio && window.__studio.mode() === 'deck');
  await page.evaluate(() => window.__studio.ready());

  const state = await page.evaluate(() => window.__studio.state());
  expect(state.refusals).toEqual([]);
  expect(state.treatments.map((t) => t.id)).toEqual(['editorial', 'navy']);
  for (const t of state.treatments) {
    expect([t.id, t.downloadable, t.slideCount]).toEqual([t.id, true, 4]);
  }

  // Speaker notes collapsible drawer is visible and lists both slides with notes.
  const notesSummary = page.locator('.deck-notes summary').first();
  await expect(notesSummary).toContainText('Speaker notes (2)');
  await notesSummary.click();
  await expect(page.locator('.deck-notes').first()).toContainText('Welcome delegates and keep the opening under three minutes.');

  // Live edit updates the deck title and URL hash.
  await page.locator('#dk-title').fill('IEEE Sri Lanka Technical Review');
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__studio.ready());
  expect(await page.evaluate(() => window.__studio.deck().title)).toBe('IEEE Sri Lanka Technical Review');

  // Click the real Download PPTX button and parse the downloaded file with readPptx().
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PPTX of Section editorial' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/ieee-sri-lanka-section-.*-editorial\.pptx$/);
  const path = await download.path();
  const bytes = new Uint8Array(readFileSync(path));
  const parsed = readPptx(bytes);
  expect(parsed.slideSize).toEqual({ cx: 12192000, cy: 6858000 });
  expect(parsed.slides).toHaveLength(4);
  expect(parsed.layouts).toHaveLength(13);
  expect(parsed.slides[0].images.length).toBeGreaterThanOrEqual(1);
  expect(parsed.slides[0].textBoxes.map((b) => b.text).join(' ')).toContain('IEEE Sri Lanka Technical Review');
  expect(parsed.slides[1].notes).toContain('Welcome delegates');
  expect(parsed.slides[0].textBoxes.flatMap((b) => b.fonts).every((f) => f === 'Calibri')).toBe(true);
});

test('Master deck requires a confirmed unit logo before download unlocks', async ({ page }) => {
  await page.goto('/studio/?starter=deck');
  await page.waitForFunction(() => window.__studio && window.__studio.mode() === 'deck');
  await page.evaluate(() => window.__studio.ready());

  const initial = await page.evaluate(() => window.__studio.state());
  expect(initial.treatments.map((t) => t.id)).toEqual(['clean', 'dark']);
  for (const t of initial.treatments) {
    expect(t.downloadable).toBe(false);
  }

  // Upload a full-colour (light-ground) logo and a reversed (dark-ground) logo, confirming both grounds.
  const lightLogoPath = new URL('samples/assets/sample-unit-logo.png', ROOT).pathname.replace(/^\/([A-Z]:)/, '$1');
  const darkLogoPath = new URL('samples/assets/sample-unit-logo-reversed.png', ROOT).pathname.replace(/^\/([A-Z]:)/, '$1');
  await page.locator('#deck-uploads input[data-upload="logo"]').setInputFiles(lightLogoPath);
  await page.evaluate(() => window.__studio.ready());
  await page.locator('#deck-uploads [data-confirm-logo="logo"]').click();
  await page.evaluate(() => window.__studio.ready());

  // Light-ground logo unlocks IEEE Master (clean), while Dark auditorium still needs a reversed logo.
  const mid = await page.evaluate(() => window.__studio.state());
  expect(mid.treatments.find((t) => t.id === 'clean').downloadable).toBe(true);
  expect(mid.treatments.find((t) => t.id === 'dark').downloadable).toBe(false);

  // Add the reversed logo and confirm its dark ground.
  await page.locator('#deck-uploads [data-add-logo]').click();
  await page.locator('#deck-uploads input[data-upload="logos[1]"]').setInputFiles(darkLogoPath);
  await page.evaluate(() => window.__studio.ready());
  await page.locator('#deck-uploads input[name="dk-g-logos[1]"][value="dark"]').check();
  await page.evaluate(() => window.__studio.ready());

  const after = await page.evaluate(() => window.__studio.state());
  for (const t of after.treatments) {
    expect([t.id, t.downloadable]).toEqual([t.id, true]);
  }
});

test('opener button starts a blank deck and layout has zero horizontal overflow on desktop and mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/studio/');
  await page.getByRole('button', { name: 'Start a blank slide deck' }).click();
  await page.waitForFunction(() => window.__studio && window.__studio.mode() === 'deck');
  await page.evaluate(() => window.__studio.ready());

  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(desktopOverflow).toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(200);
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(mobileOverflow).toBeLessThanOrEqual(1);
});
