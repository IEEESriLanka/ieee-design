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

test('an SVG logo is probed at its viewBox size, from a sized copy', async ({ page }) => {
  const r = await probeFixture(page, 'tests/fixtures/sample-unit-logo.svg');
  expect(r.info).toEqual({ width: 400, height: 120, hasAlpha: true, edgeAlpha: 0 });
  expect(r.guessGround).toBe('light');
  expect(r.warnings).toEqual([]);
  // The bitmap is the analysis copy, drawn at 1024 px on its long side.
  expect(r.bitmap).toEqual([1024, 307]);
});

test('an SVG states its size by width and height, by one of them and the viewBox, or by the viewBox', async ({ page }) => {
  await page.goto('/tests/fixtures/fonts.html');
  const sizes = await page.evaluate(async () => {
    const { svgSize } = await import('/studio/image-probe.js');
    const root = (attrs) => new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" ${attrs}/>`, 'image/svg+xml').documentElement;
    return [
      'width="200" height="50"',
      'width="200px" viewBox="0 0 40 10"',
      'height="30" viewBox="0 0 40 10"',
      'viewBox="0,0,40,10"',
      'width="50%" height="2cm"',
      '',
    ].map((a) => {
      const s = svgSize(root(a));
      return s && [s.width, s.height];
    });
  });
  expect(sizes).toEqual([[200, 50], [200, 50], [120, 30], [40, 10], null, null]);
});

test('an SVG without a size, or that is not an SVG, asks for JPEG or PNG', async ({ page }) => {
  await page.goto('/tests/fixtures/fonts.html');
  const messages = await page.evaluate(async () => {
    const { probeImage } = await import('/studio/image-probe.js');
    const probe = (text) => probeImage(new File([text], 'logo.svg', { type: 'image/svg+xml' })).then(() => 'resolved', (e) => e.message);
    return Promise.all([probe('<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>'), probe('not svg at all')]);
  });
  for (const m of messages) expect(m).toContain('convert to JPEG or PNG');
});
