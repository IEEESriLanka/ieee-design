import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FOOTER_LINKS, META_NAV_LINKS, PRINT_FORBIDDEN_PATTERNS } from '../web/standards.js';
import { findDashes } from '../scripts/dash-guard.mjs';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../web/components/${rel}`, import.meta.url)), 'utf8');

test('reference meta-nav and footer components carry all verbatim IEEE links and zero inline handlers', () => {
  const metaHtml = read('ieee-meta-nav.html');
  const footerHtml = read('ieee-footer.html');
  const starterHtml = read('starter-page.html');
  for (const [, href] of META_NAV_LINKS) {
    assert.ok(metaHtml.includes(`href="${href}"`), `ieee-meta-nav.html carries ${href}`);
    assert.ok(starterHtml.includes(`href="${href}"`), `starter-page.html carries ${href}`);
  }
  for (const [label, href] of FOOTER_LINKS) {
    const htmlLabel = label.replace(/&/g, '&amp;');
    assert.ok(footerHtml.includes(`href="${href}">${htmlLabel}</a>`), `ieee-footer.html carries ${label}`);
    assert.ok(starterHtml.includes(`href="${href}">${htmlLabel}</a>`), `starter-page.html carries ${label}`);
  }
  for (const [name, src] of [['ieee-meta-nav.html', metaHtml], ['ieee-footer.html', footerHtml], ['ieee-cta-and-cards.html', read('ieee-cta-and-cards.html')], ['ieee-seo-head.html', read('ieee-seo-head.html')], ['starter-page.html', starterHtml]]) {
    assert.equal(/\son[a-z]+\s*=/i.test(src), false, `${name} has no inline event handler`);
    assert.deepEqual(findDashes(src), [], `${name} has no em/en dash`);
  }
});

test('ieee-seo-head.html declares canonical, 1200x630 OG/Twitter cards, theme-color and zero meta CSP', () => {
  const head = read('ieee-seo-head.html');
  assert.ok(head.includes('rel="canonical"'));
  assert.ok(head.includes('property="og:image:width" content="1200"'));
  assert.ok(head.includes('property="og:image:height" content="630"'));
  assert.ok(head.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(head.includes('name="theme-color" content="#00629B"'));
  assert.equal(/<meta[^>]+http-equiv=["']Content-Security-Policy["']/i.test(head), false, 'never sets a duplicate meta CSP tag');
});

test('ieee-chrome.css print media block contains zero forbidden blurred/translucent properties', () => {
  const css = read('ieee-chrome.css');
  assert.deepEqual(findDashes(css), []);
  const printIdx = css.indexOf('@media print');
  assert.ok(printIdx > 0, 'ieee-chrome.css has @media print');
  const printBlock = css.slice(printIdx);
  for (const { name, re } of PRINT_FORBIDDEN_PATTERNS) {
    assert.equal(re.test(printBlock), false, `ieee-chrome.css @media print must not contain ${name}`);
  }
});
