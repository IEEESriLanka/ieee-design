import { test, expect } from '@playwright/test';

const SHELL = (pagesHtml) => `<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; font-family: Arial, sans-serif; font-size: 10pt; }
  .doc-page { width: 794px; height: 1123px; padding: 56px 72px 48px; display: flex; flex-direction: column; overflow: hidden; background: #fff; }
  .page-header { flex: 0 0 auto; height: 26px; border-bottom: 1px solid #ccc; margin-bottom: 18px; }
  .page-body { flex: 1 1 auto; min-height: 0; overflow: hidden; }
  .page-footer { flex: 0 0 auto; height: 24px; border-top: 1px solid #ccc; margin-top: 16px; }
  .doc-figure, .doc-callout { border: 1px solid #ccc; padding: 12px; }
</style></head><body data-ready="1"><div class="doc-pages">${pagesHtml}</div></body></html>`;

// 1x1 tiny PNG data URL (definitely under 150 dpi when rendered at 600px wide)
const TINY_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAADklEQVR42mNk+M9QzwAEAAgAAf/8K2sAAAAASUVORK5CYII=';

test('inspectDocument passes a clean two-page document', async ({ page }) => {
  await page.goto('/tests/fixtures/doc-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
  const res = await page.evaluate((html) => window.__inspectHtml(html), SHELL(`
    <section class="doc-page doc-page-flow">
      <header class="page-header">Header</header>
      <div class="page-body"><h2>Section One</h2><p>Clean body text on page one.</p></div>
      <footer class="page-footer">Page 1 of 2</footer>
    </section>
    <section class="doc-page doc-page-flow">
      <header class="page-header">Header</header>
      <div class="page-body"><h2>Section Two</h2><p>Clean body text on page two.</p></div>
      <footer class="page-footer">Page 2 of 2</footer>
    </section>
  `));
  expect(res.problems).toEqual([]);
  expect(res.pageCount).toBe(2);
});

test('inspectDocument catches split/overflowing figure or callout', async ({ page }) => {
  await page.goto('/tests/fixtures/doc-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
  const res = await page.evaluate((html) => window.__inspectHtml(html), SHELL(`
    <section class="doc-page doc-page-flow">
      <header class="page-header">Header</header>
      <div class="page-body">
        <div style="height:860px">Spacer</div>
        <aside class="doc-callout" style="height:220px">Tall callout clipped at bottom</aside>
      </div>
      <footer class="page-footer">Page 1 of 1</footer>
    </section>
  `));
  expect(res.problems.some((p) => /callout overflows the page bottom/i.test(p))).toBe(true);
});

test('inspectDocument catches an orphan heading left alone at the bottom of a page', async ({ page }) => {
  await page.goto('/tests/fixtures/doc-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
  const res = await page.evaluate((html) => window.__inspectHtml(html), SHELL(`
    <section class="doc-page doc-page-flow">
      <header class="page-header">Header</header>
      <div class="page-body">
        <p>Intro paragraph.</p>
        <h2>Orphan Chapter Title</h2>
      </div>
      <footer class="page-footer">Page 1 of 1</footer>
    </section>
  `));
  expect(res.problems.some((p) => /heading "Orphan Chapter Title" sits alone at the bottom/i.test(p))).toBe(true);
});

test('inspectDocument catches body text colliding with the running footer', async ({ page }) => {
  await page.goto('/tests/fixtures/doc-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
  const res = await page.evaluate((html) => window.__inspectHtml(html), SHELL(`
    <section class="doc-page doc-page-flow">
      <header class="page-header">Header</header>
      <div class="page-body">
        <div style="height:980px">Very tall block pushing into footer</div>
      </div>
      <footer class="page-footer">Page 1 of 1</footer>
    </section>
  `));
  expect(res.problems.some((p) => /overflows the printable area|collides with the running footer/i.test(p))).toBe(true);
});

test('inspectDocument catches an empty trailing page', async ({ page }) => {
  await page.goto('/tests/fixtures/doc-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
  const res = await page.evaluate((html) => window.__inspectHtml(html), SHELL(`
    <section class="doc-page doc-page-flow">
      <header class="page-header">Header</header>
      <div class="page-body"><p>Page one content.</p></div>
      <footer class="page-footer">Page 1 of 2</footer>
    </section>
    <section class="doc-page doc-page-flow">
      <header class="page-header">Header</header>
      <div class="page-body"></div>
      <footer class="page-footer">Page 2 of 2</footer>
    </section>
  `));
  expect(res.problems.some((p) => /page 2: page is empty/i.test(p))).toBe(true);
});

test('inspectDocument catches a raster image printed below 150 dpi', async ({ page }) => {
  await page.goto('/tests/fixtures/doc-host.html');
  await page.waitForFunction(() => window.__hostReady === true);
  const res = await page.evaluate((html) => window.__inspectHtml(html), SHELL(`
    <section class="doc-page doc-page-flow">
      <header class="page-header">Header</header>
      <div class="page-body">
        <figure class="doc-figure">
          <img src="${TINY_PNG}" data-slot="images.screenshot" style="width:600px;height:400px">
          <figcaption>Blurry screenshot</figcaption>
        </figure>
      </div>
      <footer class="page-footer">Page 1 of 1</footer>
    </section>
  `));
  expect(res.problems.some((p) => /images\.screenshot prints at \d+ dpi \(minimum 150 dpi\)/i.test(p))).toBe(true);
});
