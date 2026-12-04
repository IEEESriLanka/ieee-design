import { test, expect } from '@playwright/test';

// The profiles are plain ES modules with no Node APIs: they load in the page as they do in Node.
test('profiles load in the browser', async ({ page }) => {
  await page.goto('/tests/fixtures/fonts.html');
  const r = await page.evaluate(async () => {
    const { getProfile, chooseProfile, contrastRatio } = await import('/engine/profiles/index.js');
    const s = getProfile('ieee-sri-lanka-section');
    return {
      section: s.tokens.exTop,
      identifiers: Array.isArray(s.identifiers),
      choice: chooseProfile({ text: 'IEEE SL workshop' }).id,
      ratio: contrastRatio('#FFFFFF', '#000000'),
    };
  });
  expect(r).toEqual({ section: '#0F6092', identifiers: true, choice: 'ieee-sri-lanka-section', ratio: 21 });
});
