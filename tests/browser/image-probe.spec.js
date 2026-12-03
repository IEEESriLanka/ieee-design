import { test, expect } from '@playwright/test';

// Runs probeImage in the page on a fixture file; the ImageBitmap is reported as a size only.
async function probeFixture(page, path) {
  await page.goto('/tests/fixtures/fonts.html');
  return page.evaluate(async (p) => {
    const { probeImage } = await import('/studio/image-probe.js');
    const blob = await (await fetch('/' + p)).blob();
    const r = await probeImage(new File([blob], p.split('/').pop(), { type: blob.type }));
    return { info: r.info, guessGround: r.guessGround, warnings: r.warnings, bitmap: [r.bitmap.width, r.bitmap.height] };
  }, path);
}

test('a white-boxed logo is flagged before it is used on navy', async ({ page }) => {
  const r = await probeFixture(page, 'tests/fixtures/logo-white-box.png');
  expect(r.warnings).toContain('this file has a white background');
  expect(r.guessGround).toBe('light');
  expect(r.info.hasAlpha).toBe(false);
  expect(r.info.edgeAlpha).toBe(1);
  expect(r.bitmap).toEqual([r.info.width, r.info.height]);
});

for (const name of ['logo-white-box-margin', 'logo-white-box-rounded']) {
  test(`a white box inside a transparent margin is flagged (${name})`, async ({ page }) => {
    const r = await probeFixture(page, `tests/fixtures/${name}.png`);
    expect(r.info.hasAlpha).toBe(true);
    expect(r.info.edgeAlpha).toBeLessThan(0.05);
    expect(r.warnings).toContain('this file has a white background');
    expect(r.guessGround).toBe('light');
  });
}

test('white artwork on transparent is guessed for dark grounds', async ({ page }) => {
  const r = await probeFixture(page, 'tests/fixtures/logo-reversed.png');
  expect(r.guessGround).toBe('dark');
  expect(r.warnings).toEqual([]);
  expect(r.info.hasAlpha).toBe(true);
  expect(r.info.edgeAlpha).toBe(0);
});

test('dark artwork on transparent is guessed for light grounds', async ({ page }) => {
  const r = await probeFixture(page, 'tests/fixtures/logo-dark.png');
  expect(r.guessGround).toBe('light');
  expect(r.warnings).toEqual([]);
  expect(r.info.hasAlpha).toBe(true);
});

test('a file that cannot be decoded asks for JPEG or PNG', async ({ page }) => {
  await page.goto('/tests/fixtures/fonts.html');
  const message = await page.evaluate(async () => {
    const { probeImage } = await import('/studio/image-probe.js');
    try {
      await probeImage(new File([new Uint8Array([1, 2, 3, 4])], 'x.heic', { type: 'image/heic' }));
      return 'resolved';
    } catch (e) {
      return e instanceof Error ? e.message : 'not an Error';
    }
  });
  expect(message).toContain('convert to JPEG or PNG');
});
