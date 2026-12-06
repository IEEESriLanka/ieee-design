import { test, expect } from '@playwright/test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../../scripts/catalog.mjs';
import { checkSite, serveStaticSite } from '../../web/checker/check-site.mjs';

// Spec Section 9: "The website checker runs against design.ieee.lk itself."
// Also verifies web/components/starter-page.html passes and an intentionally broken page fails.

test('IEEE web compliance checker passes on design.ieee.lk (dist/)', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'web checker runs in Chromium');
  test.setTimeout(120_000);
  const server = await serveStaticSite(join(ROOT, 'dist'));
  try {
    const report = await checkSite({
      baseUrl: server.origin,
      routes: ['/', '/guides/slide-deck/', '/guides/website/', '/gallery/', '/get-the-kit/', '/brand/ieee-master/'],
      profile: 'ieee-sri-lanka-section',
      requireCspHeader: true,
      checkSiteFiles: true,
      checkFonts: true,
      browser,
    });
    expect(report.errors, report.errors.join('\n')).toEqual([]);
    expect(report.ok).toBe(true);
  } finally {
    await server.close();
  }
});

test('IEEE web compliance checker passes on web/components/starter-page.html', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'web checker runs in Chromium');
  test.setTimeout(90_000);
  const server = await serveStaticSite(join(ROOT, 'web'));
  try {
    const report = await checkSite({
      baseUrl: server.origin,
      routes: ['/components/starter-page.html'],
      profile: 'ieee-master',
      themeStorageKey: 'ieee-web-theme',
      requireCspHeader: false,
      checkSiteFiles: false,
      browser,
    });
    expect(report.errors, report.errors.join('\n')).toEqual([]);
    expect(report.ok).toBe(true);
  } finally {
    await server.close();
  }
});

test('IEEE web compliance checker catches missing global elements, duplicate CSP, em dashes, low contrast and blurred print shadows', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'web checker runs in Chromium');
  const dir = mkdtempSync(join(tmpdir(), 'ieee-web-bad-'));
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'">
  <title>Broken</title>
  <style>
    body { background: #ffffff; color: #cccccc; margin: 0; }
    @media print { .card { box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25); } }
  </style>
</head>
<body>
  <main class="card" onclick="alert(1)">Hello \u2014 low contrast text with no header or footer.</main>
</body>
</html>`);
    const server = await serveStaticSite(dir);
    try {
      const report = await checkSite({
        baseUrl: server.origin,
        routes: ['/'],
        profile: 'ieee-master',
        requireCspHeader: true,
        checkSiteFiles: false,
        browser,
      });
      expect(report.ok).toBe(false);
      const joined = report.errors.join('\n');
      expect(joined).toContain('Missing HTTP Content-Security-Policy header');
      expect(joined).toContain('duplicate <meta http-equiv="Content-Security-Policy">');
      expect(joined).toContain('Missing IEEE global meta-navigation bar');
      expect(joined).toContain('Missing IEEE compliance footer');
      expect(joined).toContain('inline on* event handlers');
      expect(joined).toContain('em dash or en dash');
      expect(joined).toContain('@media print CSS uses forbidden blurred box-shadow');
      expect(joined).toContain('WCAG AA contrast');
    } finally {
      await server.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
