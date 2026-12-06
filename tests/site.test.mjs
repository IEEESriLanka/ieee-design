// The site build (site/build.mjs) without a browser: the non-strict build (ensureBuilt's, for
// the local renderer and the tests) warns and leaves out what it cannot show, and never throws;
// the strict build (npm run build) refuses the same problems.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildSite } from '../site/build.mjs';
import { assetProblems } from '../site/asset-manifest.mjs';
import { readApprovals } from '../scripts/approvals.mjs';
import { loadCatalog, loadDocumentCatalog, loadDeckCatalog } from '../scripts/catalog.mjs';

/** A dist/ as Vite leaves it, as far as the site build reads it. */
function fakeDist() {
  const dir = mkdtempSync(join(tmpdir(), 'site-build-'));
  mkdirSync(join(dir, '.vite'), { recursive: true });
  mkdirSync(join(dir, 'studio'), { recursive: true });
  writeFileSync(join(dir, '.vite/manifest.json'), JSON.stringify({ 'site/site.js': { file: 'assets/site-x.js', css: ['assets/site-x.css'] } }));
  writeFileSync(join(dir, 'studio/index.html'), '<!doctype html><html><head><title>Studio</title>\n<meta name="description" content="x"></head><body></body></html>');
  return dir;
}

const HERO = 'flyer/ieee-sri-lanka-section/event-date.webp';
const withoutHero = () => readApprovals().filter((r) => !(r.piece === 'flyer' && r.profile === 'ieee-sri-lanka-section' && r.template === 'event' && r.treatment === 'date'));

test('a hero treatment pulled for re-approval: the non-strict build leaves it out and still writes every page', () => {
  const dir = fakeDist();
  try {
    const logs = [];
    const routes = buildSite({ outDir: dir, strict: false, log: (m) => logs.push(m), approvals: withoutHero() });
    assert.equal(routes.length, 21);
    const home = readFileSync(join(dir, 'index.html'), 'utf8');
    const block = (start) => home.slice(home.indexOf(start), home.indexOf('</section>', home.indexOf(start)));
    const hero = block('<section class="hero"');
    assert.ok(!hero.includes(HERO), 'the pulled treatment is not in the hero');
    assert.ok(!block('<div class="folder-shelf">').includes(HERO), 'nor in the flyer folder');
    assert.ok(hero.includes('flyer/ieee-master/event-calendar.webp'), 'the other hero images stay');
    // The ring's first card, and the caption that names it, move on to the next approved flyer.
    assert.match(home, /data-warp-caption aria-live="polite">Calendar event flyer, IEEE master brand</, 'the caption names the card in front');
    assert.ok(logs.some((m) => m.includes('hero images that are not approved') && m.includes(HERO)), logs.join('\n'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a hero treatment pulled for re-approval: the strict build refuses', () => {
  const dir = fakeDist();
  try {
    // With the derived images reported current, so the build gets as far as the hero check.
    assert.throws(() => buildSite({ outDir: dir, strict: true, approvals: withoutHero(), checkAssets: () => [] }), /hero images that are not approved/);
    // Left alone, it refuses earlier: the pulled treatment's thumbnail is no longer needed.
    assert.throws(() => buildSite({ outDir: dir, strict: true, approvals: withoutHero() }), /no longer needed/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a share card treatment with no golden: the non-strict build leaves the share image out and still writes every page', () => {
  const dir = fakeDist();
  try {
    const logs = [];
    const routes = buildSite({ outDir: dir, strict: false, log: (m) => logs.push(m), shareGoldenOf: () => join(dir, 'no-such-golden.png') });
    assert.equal(routes.length, 21);
    const home = readFileSync(join(dir, 'index.html'), 'utf8');
    assert.ok(!home.includes('og:image'), 'no share image tag points at a card that cannot be made');
    assert.match(home, /<meta name="twitter:card" content="summary">/);
    assert.match(readFileSync(join(dir, 'studio/index.html'), 'utf8'), /<link rel="canonical" href="https:\/\/design\.ieee\.lk\/studio\/">/);
    assert.ok(logs.some((m) => m.includes('cannot be made')), logs.join('\n'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a share card treatment with no golden: the strict build refuses', () => {
  const dir = fakeDist();
  try {
    assert.throws(() => buildSite({ outDir: dir, strict: true, shareGoldenOf: () => join(dir, 'no-such-golden.png') }), /cannot be made/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an approved treatment with no golden is reported, not silently left out of the gallery', () => {
  const catalog = loadCatalog();
  const i = catalog.findIndex((e) => e.piece === 'slide' && e.profile === 'ieee-master' && e.treatment === 'glow');
  const missing = [...catalog];
  missing[i] = { ...catalog[i], golden: join(tmpdir(), 'no-such-golden.png') };
  const problems = assetProblems({ catalog: missing });
  assert.ok(problems.some((p) => p.includes('slide ieee-master talk glow is approved but has no golden')), problems.join('\n'));
  const docCatalog = loadDocumentCatalog();
  const di = docCatalog.findIndex((e) => e.document === 'letter' && e.profile === 'ieee-master' && e.treatment === 'clean');
  const missingDoc = [...docCatalog];
  missingDoc[di] = { ...docCatalog[di], golden: join(tmpdir(), 'no-such-doc-golden.png') };
  const docProblems = assetProblems({ docCatalog: missingDoc });
  assert.ok(docProblems.some((p) => p.includes('document ieee-master letter clean a4 is approved but has no golden')), docProblems.join('\n'));
  const deckCatalog = loadDeckCatalog();
  const ki = deckCatalog.findIndex((e) => e.profile === 'ieee-master' && e.treatment === 'clean');
  const missingDeck = [...deckCatalog];
  missingDeck[ki] = { ...deckCatalog[ki], golden: join(tmpdir(), 'no-such-deck-golden.png') };
  const deckProblems = assetProblems({ deckCatalog: missingDeck });
  assert.ok(deckProblems.some((p) => p.includes('deck ieee-master showcase clean is approved but has no golden')), deckProblems.join('\n'));
  assert.deepEqual(assetProblems(), []);
});
