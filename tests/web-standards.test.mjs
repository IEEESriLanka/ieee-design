import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  FOOTER_LINKS,
  META_NAV_LINKS,
  PRINT_FORBIDDEN_PATTERNS,
  PROFILE_WEB_RULES,
  SECTION_WEB_THEME,
  WEB_PALETTES,
  copyrightText,
} from '../web/standards.js';
import { ACCENT_IDS } from '../engine/profiles/ieee-master/accents.js';
import { metaNav } from '../studio/ui/header.js';
import { complianceFooter } from '../studio/ui/footer.js';
import { findDashes } from '../scripts/dash-guard.mjs';

const TOKENS_CSS = readFileSync(fileURLToPath(new URL('../web/tokens.css', import.meta.url)), 'utf8');

function contrastRatio(hexA, hexB) {
  const lum = (hex) => {
    const c = hex.replace('#', '');
    const rgb = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
    const lin = rgb.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
  const l1 = lum(hexA);
  const l2 = lum(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('verbatim global meta-nav and compliance footer links match header.js and footer.js', () => {
  const navHtml = metaNav();
  assert.equal(META_NAV_LINKS.length, 7);
  for (const [, href] of META_NAV_LINKS) {
    assert.ok(navHtml.includes(`href="${href}"`), `metaNav carries ${href}`);
  }
  const footHtml = complianceFooter({ year: 2027 });
  assert.equal(FOOTER_LINKS.length, 9);
  for (const [label, href] of FOOTER_LINKS) {
    const htmlLabel = label.replace(/&/g, '&amp;');
    assert.ok(footHtml.includes(`href="${href}">${htmlLabel}</a>`), `complianceFooter carries ${label} -> ${href}`);
  }
  assert.match(copyrightText(2027), /^© Copyright 2027 IEEE - All rights reserved\. A public charity/);
});

test('every Chapter/AG web palette, unit theme and Section web theme meet WCAG AA >= 4.5:1 in light and dark modes', () => {
  assert.deepEqual(Object.keys(WEB_PALETTES), ACCENT_IDS);
  const themes = [...Object.values(WEB_PALETTES), SECTION_WEB_THEME];
  for (const t of themes) {
    for (const mode of ['light', 'dark']) {
      const m = t[mode];
      const checks = [
        ['ink on ground', m.ink, m.ground],
        ['ink on surface', m.ink, m.surface],
        ['muted on ground', m.muted, m.ground],
        ['muted on surface', m.muted, m.surface],
        ['link on ground', m.link, m.ground],
        ['link on surface', m.link, m.surface],
        ['buttonInk on buttonBg', m.buttonInk, m.buttonBg],
      ];
      for (const [label, fg, bg] of checks) {
        const ratio = contrastRatio(fg, bg);
        assert.ok(ratio >= 4.5, `${t.id} ${mode} ${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)} < 4.5`);
      }
    }
  }
});

test('web/tokens.css defines every Chapter/AG palette and unit theme, Section profile, dark mode, reduced motion and clean print CSS', () => {
  for (const id of ACCENT_IDS.filter((x) => x !== 'blue')) {
    assert.ok(TOKENS_CSS.includes(`[data-palette="${id}"]`), `tokens.css defines palette ${id}`);
  }
  assert.ok(TOKENS_CSS.includes('[data-profile="ieee-sri-lanka-section"]'));
  assert.ok(TOKENS_CSS.includes('[data-theme="dark"]'));
  assert.ok(TOKENS_CSS.includes('prefers-reduced-motion: reduce'));
  const printBlock = TOKENS_CSS.slice(TOKENS_CSS.indexOf('@media print {'));
  assert.ok(printBlock.length > 20, 'tokens.css has @media print block');
  for (const { name, re } of PRINT_FORBIDDEN_PATTERNS) {
    assert.equal(re.test(printBlock), false, `@media print must not contain ${name}`);
  }
  assert.deepEqual(findDashes(TOKENS_CSS), []);
  assert.ok(PROFILE_WEB_RULES['ieee-master'].palettes.length === ACCENT_IDS.length);
});
