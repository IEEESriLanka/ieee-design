import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { documentToFragment } from '../../engine/document.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SECTION_LETTER_MD = [
  '---',
  'profile: ieee-sri-lanka-section',
  'document: letter',
  'title: Letter of Service',
  'date: 12 March 2027',
  'recipient: The Dean, Example University',
  'subject: Letter of Service for Sam Sample',
  'salutation: Dear Sir/Madam,',
  'valediction: Yours sincerely,',
  'signatures:',
  '  - name: Alex Sample',
  '    role: Chair',
  '---',
  '',
  'This confirms dedicated volunteer service during 2027.',
].join('\n');

const MASTER_GUIDE_MD = [
  '---',
  'profile: ieee-master',
  'document: guide',
  'title: Branch Onboarding Guide',
  'images:',
  '  portal:',
  '    src: upload: portal dashboard screenshot',
  '    frame: laptop',
  '---',
  '',
  '## First Step',
  '',
  '![Dashboard screen](slot:portal)',
].join('\n');

test('a #doc= link opens a Section letter in Studio Documents mode with zero problems and Save as PDF enabled', async ({ page }) => {
  await page.goto('/studio/' + documentToFragment(SECTION_LETTER_MD));
  await page.waitForFunction(() => window.__studio && window.__studio.mode() === 'document');
  await page.evaluate(() => window.__studio.ready());

  const state = await page.evaluate(() => window.__studio.state());
  expect(state.refusals).toEqual([]);
  expect(state.treatments.length).toBe(2);
  for (const t of state.treatments) {
    expect(t.problems).toEqual([]);
    expect(t.pageCount).toBe(1);
    expect(t.downloadable).toBe(true);
  }
  await expect(page.getByRole('button', { name: /Save as PDF of Section letterhead/i })).toBeEnabled();
});

test('a broken #docz= link shows the paste box with a clear message and never throws', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/studio/#docz=eJxLzs_JT0');
  await expect(page.getByText(/could not be read/i)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Paste a brief' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('master guide blocks Save as PDF without a logo or with a low-DPI screenshot, and unblocks when sharp', async ({ page }) => {
  const largeRequests = [];
  page.on('request', (req) => {
    const body = req.postDataBuffer();
    if (body && body.length > 1024) largeRequests.push(req.url());
  });

  await page.goto('/studio/' + documentToFragment(MASTER_GUIDE_MD));
  await page.waitForFunction(() => window.__studio && window.__studio.mode() === 'document');
  await page.evaluate(() => window.__studio.ready());

  // Blocked initially: missing unit logo and missing portal figure
  await expect(page.getByRole('button', { name: /Save as PDF of Editorial wash/i })).toBeDisabled();

  // Upload and confirm light unit logo
  const logoBytes = readFileSync(`${ROOT}/samples/assets/sample-unit-logo.png`).toString('base64');
  await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    await window.__studio.setImage('logo', new File([bytes], 'unit-logo.png', { type: 'image/png' }));
  }, logoBytes);
  await page.locator('button[data-doc-confirm="logo"]').click();
  await page.evaluate(() => window.__studio.ready());

  // Upload a tiny 40x30 PNG into images.portal -> flagged as < 150 dpi
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 30;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#00629B';
    ctx.fillRect(0, 0, 40, 30);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    await window.__studio.setImage('images.portal', new File([blob], 'tiny.png', { type: 'image/png' }));
  });
  let state = await page.evaluate(() => window.__studio.state());
  expect(state.treatments[0].problems.some((p) => /150 dpi/i.test(p))).toBe(true);
  await expect(page.getByRole('button', { name: /Save as PDF of Editorial wash/i })).toBeDisabled();

  // Replace with crisp 1280x800 screenshot -> clears DPI problem and enables Save as PDF
  const sharpBytes = readFileSync(`${ROOT}/samples/assets/sample-screen-laptop.png`).toString('base64');
  await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    await window.__studio.setImage('images.portal', new File([bytes], 'portal.png', { type: 'image/png' }));
  }, sharpBytes);
  state = await page.evaluate(() => window.__studio.state());
  expect(state.refusals).toEqual([]);
  expect(state.treatments[0].problems).toEqual([]);
  expect(state.treatments[0].downloadable).toBe(true);
  await expect(page.getByRole('button', { name: /Save as PDF of Editorial wash/i })).toBeEnabled();

  // Privacy invariant: zero uploaded image bytes sent over the network
  expect(largeRequests).toEqual([]);
});

test('Documents mode has zero horizontal scroll at 375, 650 and 1440 px in light and dark themes', async ({ page }) => {
  await page.goto('/studio/?starter=letter-sample');
  await page.waitForFunction(() => window.__studio && window.__studio.mode() === 'document');
  await page.evaluate(() => window.__studio.ready());

  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    for (const width of [375, 650, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${theme} @ ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});

test('master letter without a logo renders Your unit logo placeholder and blocks Save as PDF; pasting Markdown opens Documents mode', async ({ page }) => {
  await page.goto('/studio/');
  await page.waitForFunction(() => Boolean(window.__studio));

  const masterLetter = [
    '---',
    'profile: ieee-master',
    'document: letter',
    'title: Invitation Letter',
    'date: 15 March 2027',
    'recipient: The Principal, Example College',
    'subject: Student Workshop Invitation',
    'salutation: Dear Sir/Madam,',
    'valediction: Yours sincerely,',
    'signatures:',
    '  - name: Alex Sample',
    '    role: Chair',
    '---',
    '',
    'We invite your students to our robotics workshop.',
  ].join('\n');

  await page.getByRole('textbox', { name: 'Paste a brief' }).fill(masterLetter);
  await page.getByRole('button', { name: 'Open this brief' }).click();
  await page.waitForFunction(() => window.__studio && window.__studio.mode() === 'document');
  await page.evaluate(() => window.__studio.ready());

  const frameText = await page.locator('iframe[data-treatment="clean"]').evaluate((f) => f.contentDocument?.body?.textContent ?? '');
  expect(frameText).toContain('Your unit logo');
  await expect(page.getByRole('button', { name: /Save as PDF of Clean letterhead/i })).toBeDisabled();
});
