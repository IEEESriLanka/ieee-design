import { test, expect } from '@playwright/test';
import { buildPiece } from '../../engine/pieces/index.js';
import { getProfile } from '../../engine/profiles/index.js';
import { sampleCases, fullFlyer, fullPerson, fullAward, fullRecap } from '../helpers/samples.mjs';
import { STYLES } from '../../engine/pieces/flyer/styles.js';

// Every sample (and the variants in sampleCases) is built in Node, loaded into an iframe
// srcdoc at its true size, and checked in the page: no inspectPage problems, nothing in the
// logo's clear space, and on the Section's ExCom gradient the surname sits low enough to be
// on the dark end (it fails AA on the middle stop). The sweep runs in Chromium (R8); Firefox
// and WebKit run one smoke case per profile. The fullest event brief (fullFlyer: a
// 60-character title, a long venue, three labelled partners) is swept too, from each master
// event sample with a logo and no speaker lineup, in every concept treatment, so each meets
// long copy and a partner band at both sizes; so is the fullest person brief (fullPerson).

const cases = sampleCases();
const fullest = cases
  .filter((c) => c.profile === 'ieee-master' && c.brief.template === 'event' && !c.brief.speakers && c.assets.logo?.length)
  .map((c) => ({ ...fullFlyer(c), conceptsOnly: true }));
// The fullest person brief (a long name, role, talk, event and quote, three labelled partners), in every person concept, from each master person sample.
const fullestPerson = cases
  .filter((c) => c.profile === 'ieee-master' && c.brief.template === 'person')
  .map((c) => ({ ...fullPerson(c), conceptsOnly: true }));
// The fullest award brief (a long award name, recipient, citation, title, two other honours, three labelled partners, the cut-out) and the fullest recap brief (a long title and thanks, six photos, three partners), in every concept, from each master award and recap sample.
const fullestAward = cases
  .filter((c) => c.profile === 'ieee-master' && c.brief.template === 'award')
  .map((c) => ({ ...fullAward(c), conceptsOnly: true }));
const fullestRecap = cases
  .filter((c) => c.profile === 'ieee-master' && c.brief.template === 'recap')
  .map((c) => ({ ...fullRecap(c), conceptsOnly: true }));
// Below 0.6 of its height the spotlight gradient is at #052F4E or darker; the card's at 0.64.
const SURNAME_DEPTH = { spotlight: 0.6, card: 0.64 };

async function open(page) {
  await page.goto('/tests/fixtures/flyer-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
}

for (const c of [...cases, ...fullest, ...fullestPerson, ...fullestAward, ...fullestRecap]) {
  for (const size of ['post', 'story']) {
    test(`${c.name} at ${size} size: every treatment fits`, async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'the full sweep runs in Chromium (R8)');
      test.setTimeout(90_000);
      await open(page);
      for (const t of getProfile(c.profile).treatments.flyer[c.brief.template].filter((x) => !c.conceptsOnly || x.concept)) {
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

// "Unit awards 2026" is bound whole (headline()), so in a story it is one run wider than the
// column at its set size: it must shrink to fit its column, not grow its box off the page.
test('a headline bound into one run shrinks into its column on every master award story', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'measured once, in Chromium');
  const c = cases.find((x) => x.name === 'ieee-master award');
  await open(page);
  for (const t of getProfile(c.profile).treatments.flyer.award.filter((x) => !x.concept)) {
    const built = buildPiece({ brief: c.brief, treatment: t.id, size: 'story', profile: c.profile, assets: c.assets });
    const r = await page.evaluate(async (b) => {
      const res = await window.__inspectPiece(b);
      const doc = document.getElementById('piece').contentDocument;
      const title = doc.querySelector('.list-title, .two-tone');
      const range = doc.createRange();
      range.selectNodeContents(title);
      const rects = [...range.getClientRects()].filter((x) => x.width);
      const col = title.parentElement.getBoundingClientRect();
      return {
        problems: res.problems,
        lines: new Set(rects.map((x) => Math.round(x.top))).size,
        inside: rects.every((x) => x.left >= col.left - 1 && x.right <= col.right + 1),
      };
    }, built);
    expect(r.problems, t.id).toEqual([]);
    expect(r.lines, `${t.id}: one line`).toBe(1);
    expect(r.inside, `${t.id}: inside its column`).toBe(true);
  }
});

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
