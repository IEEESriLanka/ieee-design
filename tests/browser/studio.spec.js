import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { briefToFragment, briefFromFragment } from '../../engine/brief.js';

// The studio at /studio/ (ruling R1), against the Vite dev server. The full set runs in
// Chromium; the brief link, broken link and no-image-bytes tests also run in Firefox and WebKit.

const sample = (profile, template) => JSON.parse(readFileSync(new URL(`../../samples/${profile}/flyer-${template}.json`, import.meta.url), 'utf8'));
const asset = (name) => new URL(`../../samples/assets/${name}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const fixture = (name) => new URL(`../fixtures/${name}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

// A chatbot brief: the photo is a placeholder the studio turns into an upload button.
const sampleSectionPerson = { ...sample('ieee-sri-lanka-section', 'person'), photo: 'upload: speaker cut-out' };
// Briefs whose image fields would need files the studio cannot read from a path.
const { qr: _q1, partners: _p1, ...sectionEvent } = sample('ieee-sri-lanka-section', 'event');
const { qr: _q2, partners: _p2, logos: _l2, ...masterEventNoLogo } = sample('ieee-master', 'event');
const { logos: _l3, ...masterPerson } = { ...sample('ieee-master', 'person'), photo: 'upload: speaker photo', logo: 'upload: unit logo' };
const { photo: _ph, ...sectionAwardBase } = sample('ieee-sri-lanka-section', 'award');

const chromiumOnly = (browserName) => test.skip(browserName !== 'chromium', 'the full set runs in Chromium');

/** Opens the studio on a brief and waits until every preview is drawn and checked. */
async function open(page, brief) {
  await page.goto('/studio/' + (brief ? briefToFragment(brief) : ''));
  await settle(page);
}
async function settle(page) {
  await page.waitForFunction(() => Boolean(window.__studio));
  await page.evaluate(() => window.__studio.ready());
}
/** Picks a file through the named upload button, as a volunteer would. */
async function upload(page, name, files) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name }).click()]);
  await chooser.setFiles(files);
  await settle(page);
}
const downloadButtons = (page) => page.getByRole('button', { name: /^Download PNG/ });

test('a chatbot link opens with the brief and asks for the photo', async ({ page }) => {
  await page.goto('/studio/' + briefToFragment(sampleSectionPerson));
  await expect(page.getByRole('button', { name: 'Upload speaker cut-out' })).toBeVisible();
});

test('a broken link shows the paste box', async ({ page }) => {
  await page.goto('/studio/#brief=eyJ2Ijox');
  await expect(page.getByText('could not be read')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Paste a brief' })).toBeVisible();
});

test('a HEIC upload gets a clear message', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await open(page, sampleSectionPerson);
  await upload(page, 'Upload speaker cut-out', fixture('fixture.heic'));
  await expect(page.getByText('convert to JPEG or PNG')).toBeVisible();
  // The renderer's hook says so too, rather than drawing without the photo.
  const message = await page.evaluate(async () => {
    const bytes = await (await fetch('/tests/fixtures/fixture.heic')).arrayBuffer();
    return window.__studio.setImage('photo', new File([bytes], 'fixture.heic', { type: 'image/heic' })).then(() => 'resolved', (e) => e.message);
  });
  expect(message).toMatch(/convert to JPEG or PNG/);
});

test('a 12 MB JPEG is downscaled before rendering', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  test.setTimeout(90_000);
  await open(page, masterPerson);
  const r = await page.evaluate(async () => {
    // Noise does not compress, so a 3200 x 2400 JPEG at full quality is well over 12 MB.
    const w = 3200;
    const h = 2400;
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 65536) crypto.getRandomValues(img.data.subarray(i, i + 65536));
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
    ctx.putImageData(img, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 1 });
    await window.__studio.setImage('photo', new File([blob], 'big.jpg', { type: 'image/jpeg' }));
    await window.__studio.ready();
    const frame = document.querySelector('iframe[data-treatment]');
    const photo = frame.contentDocument.querySelector('img.photo');
    return { bytes: blob.size, info: window.__studio.imageInfo('photo'), drawn: photo.naturalWidth };
  });
  expect(r.bytes).toBeGreaterThan(12 * 1024 * 1024);
  expect(r.info.original).toEqual({ width: 3200, height: 2400 });
  expect(r.info.downscaled).toBe(true);
  // The flyer photo slot is at most the page: 1080 px wide (scale 1 for flyers).
  expect(r.info.width).toBeLessThanOrEqual(1080);
  expect(r.info.width / r.info.height).toBeCloseTo(3200 / 2400, 2);
  expect(r.drawn).toBe(r.info.width);
});

test('master without a logo cannot be downloaded', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await open(page, masterEventNoLogo);
  const buttons = downloadButtons(page);
  await expect(buttons).toHaveCount(3);
  for (const b of await buttons.all()) await expect(b).toBeDisabled();
  await expect(page.getByText('add your unit logo to download').first()).toBeVisible();
  await expect(page.frameLocator('iframe[data-treatment]').first().getByText('Your unit logo')).toBeVisible();
  await expect(page.evaluate(() => window.__studio.download('feature', 'png'))).rejects.toThrow(/unit logo/);
});

test('no network request carries image bytes', async ({ page }) => {
  test.setTimeout(90_000);
  const requests = [];
  page.on('request', (req) => requests.push(req));
  await open(page, sampleSectionPerson);
  await upload(page, 'Upload speaker cut-out', asset('person-cutout.png'));
  const size = await page.evaluate(async () => {
    const id = window.__studio.treatments()[0];
    return (await window.__studio.download(id, 'png')).size;
  });
  expect(size).toBeGreaterThan(10_000);
  expect(requests.length).toBeGreaterThan(0);
  for (const req of requests) {
    const url = new URL(req.url());
    expect(['127.0.0.1', ''], `${req.url()} stays local`).toContain(url.hostname);
    expect(req.postDataBuffer()?.length ?? 0, `${req.method()} ${req.url()} body`).toBeLessThanOrEqual(1024);
  }
});

for (const width of [375, 650, 1440]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`layout at ${width} px in the ${colorScheme} theme has no horizontal scroll`, async ({ page, browserName }) => {
      chromiumOnly(browserName);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      for (const brief of [sampleSectionPerson, masterEventNoLogo, null]) {
        await open(page, brief);
        const r = await page.evaluate(() => ({
          scroll: document.documentElement.scrollWidth,
          inner: window.innerWidth,
          theme: getComputedStyle(document.documentElement).getPropertyValue('--theme').trim(),
        }));
        expect(r.scroll, JSON.stringify(brief?.template ?? 'opener')).toBeLessThanOrEqual(r.inner);
        expect(r.theme).toBe(colorScheme);
      }
    });
  }
}

test('the theme toggle overrides the system theme and is remembered', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await page.emulateMedia({ colorScheme: 'light' });
  await open(page, sectionEvent);
  await page.getByRole('button', { name: 'Dark theme' }).click();
  const theme = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--theme').trim());
  expect(await theme()).toBe('dark');
  await page.reload();
  await settle(page);
  expect(await theme()).toBe('dark');
  await page.getByRole('button', { name: 'Light theme' }).click();
  expect(await theme()).toBe('light');
});

test('a Section event downloads as a 1080 x 1350 PNG', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  test.setTimeout(60_000);
  await open(page, sectionEvent);
  expect(await page.evaluate(() => window.__studio.treatments())).toEqual(['navy', 'light', 'date']);
  const r = await page.evaluate(async () => {
    const blob = await window.__studio.download('navy', 'png');
    const bitmap = await createImageBitmap(blob);
    return [blob.type, bitmap.width, bitmap.height];
  });
  expect(r).toEqual(['image/png', 1080, 1350]);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PNG of navy' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('ieee-sri-lanka-section-event-navy-post.png');
});

test('a refusal names its rule, and the brand rules are one click away', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  const brief = { ...sectionAwardBase, awards: [{ award: 'Best Volunteer cash prize', recipient: 'Alex Sample' }] };
  await open(page, brief);
  await expect(page.getByText('Prize rule').first()).toBeVisible();
  for (const b of await downloadButtons(page).all()) await expect(b).toBeDisabled();
  await page.getByRole('button', { name: 'Brand rules' }).first().click();
  const dialog = page.getByRole('dialog', { name: /Brand rules/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Awards' })).toBeVisible();
  await expect(dialog.getByText('An award piece that names one is refused.')).toBeVisible();
});

test('the Section person slot refuses a photo that is not a cut-out', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await open(page, sampleSectionPerson);
  await upload(page, 'Upload speaker cut-out', asset('person-photo.png'));
  await expect(page.getByText(/Cut-out rule/).first()).toBeVisible();
  await expect(page.getByText(/remove the background with a free tool/i)).toBeVisible();
  for (const b of await downloadButtons(page).all()) await expect(b).toBeDisabled();
  // An ExCom headshot already on the gradient is accepted once it is marked as one.
  await page.getByRole('checkbox', { name: /already sits on the ExCom blue gradient/ }).check();
  await settle(page);
  await expect(page.getByText(/Cut-out rule/)).toHaveCount(0);
  expect(await page.evaluate(() => window.__studio.brief().photoOnGradient)).toBe(true);
});

test('a cut-out on the Section person piece can be downloaded', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await open(page, sampleSectionPerson);
  await upload(page, 'Upload speaker cut-out', asset('person-cutout.png'));
  const state = await page.evaluate(() => window.__studio.state());
  expect(state.refusals).toEqual([]);
  expect(state.treatments.map((t) => [t.id, t.downloadable, t.problems])).toEqual([
    ['spotlight', true, []], ['card', true, []], ['halo', true, []],
  ]);
});

test('a logo upload asks which ground it is for, prefilled from the file', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await open(page, masterEventNoLogo);
  await upload(page, 'Upload unit logo', fixture('sample-unit-logo-reversed.png'));
  await expect(page.getByRole('radio', { name: 'For dark grounds' })).toBeChecked();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await settle(page);
  const state = await page.evaluate(() => window.__studio.state());
  // A reversed logo only: the dark treatment opens up, the light ones ask for a full-colour file.
  const feature = state.treatments.find((t) => t.id === 'feature');
  expect(feature.downloadable).toBe(false);
  expect(feature.reasons.join(' ')).toMatch(/full-colour logo/);
  expect(state.treatments.filter((t) => t.downloadable).map((t) => t.id)).toEqual(['block']);
});

test('a white-boxed logo is flagged on upload', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await open(page, masterEventNoLogo);
  await upload(page, 'Upload unit logo', fixture('logo-white-box.png'));
  await expect(page.getByText(/white background/).first()).toBeVisible();
  await expect(page.getByRole('radio', { name: 'For light grounds' })).toBeChecked();
});

test('a recap takes 3 to 30 photos with a focal point per photo', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  const { photos: _photos, ...recap } = sample('ieee-sri-lanka-section', 'recap');
  await open(page, { ...recap, photos: ['upload: event photos'] });
  await upload(page, 'Upload event photos', [asset('photo-1.png'), asset('photo-2.png')]);
  await expect(page.getByText('a recap needs at least 3 photos').first()).toBeVisible();
  await upload(page, 'Add more photos', [asset('photo-3.png')]);
  await expect(page.getByText('a recap needs at least 3 photos')).toHaveCount(0);
  // Drag the first photo's focal point to its top left quarter.
  const tile = page.getByRole('group', { name: 'Photo 1' }).locator('img');
  const box = await tile.boundingBox();
  await page.getByRole('slider', { name: /Focal point of photo 1/ }).hover();
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.25, { steps: 5 });
  await page.mouse.up();
  await settle(page);
  const focal = await page.evaluate(() => window.__studio.brief().photos[0].focal);
  expect(focal.x).toBeCloseTo(0.25, 1);
  expect(focal.y).toBeCloseTo(0.25, 1);
  // The fragment carries the focal point, so a reload keeps it.
  const fromUrl = briefFromFragment(new URL(page.url()).hash).brief;
  expect(fromUrl.photos[0].focal).toEqual(focal);
  expect(fromUrl.photos).toHaveLength(3);
});

test('switching a unit brief to the Section profile warns', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await open(page, masterEventNoLogo);
  await page.getByRole('combobox', { name: 'Profile' }).selectOption('ieee-sri-lanka-section');
  await settle(page);
  await expect(page.getByText(/only for the IEEE Sri Lanka Section/)).toBeVisible();
  expect(await page.evaluate(() => window.__studio.treatments())).toEqual(['navy', 'light', 'date']);
});

test('editing a field updates the previews and the link', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await open(page, sectionEvent);
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Volunteer Fair');
  await settle(page);
  await expect(page.frameLocator('iframe[data-treatment="navy"]').getByText('Volunteer Fair')).toBeVisible();
  expect(briefFromFragment(new URL(page.url()).hash).brief.title).toBe('Volunteer Fair');
  // A dash in the copy is refused with its rule.
  await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Volunteer Fair \u2013 2027');
  await settle(page);
  await expect(page.getByText('Copy rule').first()).toBeVisible();
});

test('a pasted brief opens, and a blank form starts per template', async ({ page, browserName }) => {
  chromiumOnly(browserName);
  await open(page, null);
  await page.getByRole('textbox', { name: 'Paste a brief' }).fill(JSON.stringify(sectionEvent));
  await page.getByRole('button', { name: 'Open this brief' }).click();
  await settle(page);
  expect(await page.evaluate(() => window.__studio.treatments())).toEqual(['navy', 'light', 'date']);

  await open(page, null);
  await page.getByRole('combobox', { name: 'Template' }).selectOption('person');
  await page.getByRole('button', { name: 'Start a blank brief' }).click();
  await settle(page);
  await expect(page.getByRole('button', { name: 'Upload photo' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upload unit logo' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toBeVisible();
});

test('the page carries the IEEE meta-navigation and compliance footer', async ({ page }) => {
  await page.goto('/studio/');
  await expect(page.getByRole('link', { name: 'IEEE.org' })).toHaveAttribute('href', 'https://www.ieee.org/index.html');
  await expect(page.getByRole('link', { name: 'Join IEEE' })).toHaveAttribute('href', 'https://www.ieee.org/membership/join/index.html?WT.mc_id=hc_join');
  await expect(page.getByRole('link', { name: 'Nondiscrimination Policy' })).toHaveAttribute('href', 'http://www.ieee.org/p9-26.html');
  const year = new Date().getFullYear();
  await expect(page.getByText(`© Copyright ${year} IEEE - All rights reserved. A public charity, IEEE is the world's largest technical professional organization dedicated to advancing technology for the benefit of humanity.`)).toBeVisible();
});
