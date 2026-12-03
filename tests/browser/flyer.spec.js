import { test, expect } from '@playwright/test';
import { buildPiece } from '../../engine/pieces/index.js';
import { getProfile } from '../../engine/profiles/index.js';
import { sampleCases } from '../helpers/samples.mjs';
import { STYLES } from '../../engine/pieces/flyer/styles.js';

// Every sample (and the variants in sampleCases) is built in Node, loaded into an iframe
// srcdoc at its true size, and checked in the page: no inspectPage problems, nothing in the
// logo's clear space, and on the Section's ExCom gradient the surname sits low enough to be
// on the dark end (it fails AA on the middle stop). The sweep runs in Chromium (R8); Firefox
// and WebKit run one smoke case per profile.

const cases = sampleCases();
// Below 0.6 of its height the spotlight gradient is at #052F4E or darker; the card's at 0.64.
const SURNAME_DEPTH = { spotlight: 0.6, card: 0.64 };

async function open(page) {
  await page.goto('/tests/fixtures/flyer-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
}

for (const c of cases) {
  for (const size of ['post', 'story']) {
    test(`${c.name} at ${size} size: every treatment fits`, async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'the full sweep runs in Chromium (R8)');
      test.setTimeout(90_000);
      await open(page);
      for (const t of getProfile(c.profile).treatments.flyer[c.brief.template]) {
        const built = buildPiece({ brief: c.brief, treatment: t.id, size, profile: c.profile, assets: c.assets });
        const r = await page.evaluate((b) => window.__inspectPiece(b), built);
        expect(r.problems, `${t.id}: inspectPage`).toEqual([]);
        expect(r.clear, `${t.id}: logo clear space`).toEqual([]);
        // A unit logo on the left of its column: its visible mark, not its file's padding, is on the column.
        if (r.ink !== null) expect(Math.abs(r.ink), `${t.id}: logo mark on the column`).toBeLessThanOrEqual(1.5);
        if (c.profile === 'ieee-sri-lanka-section' && SURNAME_DEPTH[t.id]) {
          expect(r.surname, `${t.id}: surname on the dark end of the gradient`).toBeGreaterThanOrEqual(SURNAME_DEPTH[t.id]);
        }
      }
    });
  }
}

for (const profile of ['ieee-sri-lanka-section', 'ieee-master']) {
  test(`${profile} event smoke case in every engine`, async ({ page }) => {
    const c = cases.find((x) => x.profile === profile && x.name.endsWith(' event'));
    await open(page);
    const built = buildPiece({ brief: c.brief, size: 'post', profile, assets: c.assets });
    const r = await page.evaluate((b) => window.__inspectPiece(b), built);
    expect(r.problems).toEqual([]);
    expect(r.clear).toEqual([]);
  });
}

// A declaration the browser cannot parse is dropped without a word (a gradient with an empty
// stop silently fell back to the rule before it). Every declaration in every part must parse.
test('every declaration in the flyer CSS is one Chromium accepts', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'parsed once, in Chromium');
  await open(page);
  const decls = Object.entries(STYLES).flatMap(([part, css]) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .flatMap(([, selector, body]) => body.split(';').map((d) => d.trim()).filter(Boolean)
      .map((d) => ({ part, selector: selector.trim(), prop: d.slice(0, d.indexOf(':')).trim(), value: d.slice(d.indexOf(':') + 1).trim() }))));
  expect(decls.length).toBeGreaterThan(500);
  const rejected = await page.evaluate((list) => list.filter((d) => !CSS.supports(d.prop, d.value)), decls);
  expect(rejected).toEqual([]);
});
