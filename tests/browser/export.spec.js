import { test, expect } from '@playwright/test';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { diffRatio } from './helpers/diff.js';

test.use({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });

test('export matches what the browser draws', async ({ page }) => {
  await page.goto('/tests/fixtures/export-sample.html');
  await page.waitForFunction(() => window.__sampleReady === true);
  const shot = await page.locator('#frame').screenshot();
  const exported = await page.evaluate(() => window.__exportSample());
  expect(diffRatio(shot, exported)).toBeLessThanOrEqual(0.005); // pixelmatch threshold 0.1
});

// The export lays the frame out again from a clone (studio/export-lock.js). Every line of text
// must break where the browser broke it and sit where it sat: rows and columns of actions that
// only just fit, balanced and no-break headlines, addresses in unbreakable parts, Sinhala, a
// zoomed border, a centred stack and a wrapping row of details, at every zoom the page script
// sets. A wrong break moves few pixels, so the lines are compared, not only the pixels.
const PROBE = fileURLToPath(new URL('./helpers/layout-probe.js', import.meta.url));

test.describe('wrapped text', () => {
  test.use({ viewport: { width: 1600, height: 1700 } });

  test('the export breaks every line where the browser does', async ({ page }) => {
    await page.addInitScript({ path: PROBE });
    await page.goto('/tests/fixtures/export-wrap.html');
    await page.waitForFunction(() => window.__wrapReady === true);
    const r = await page.evaluate(async () => window.__layoutProbe.checkClone(document.getElementById('frame').contentDocument, await window.__cloneWrap()));
    expect(r.lines).toBeGreaterThan(60);
    expect(r.problems).toEqual([]);
    const shot = await page.locator('#frame').screenshot();
    const exported = await page.evaluate(() => window.__exportWrap());
    await test.info().attach('frame.png', { body: shot, contentType: 'image/png' });
    await test.info().attach('export.png', { body: Buffer.from(exported.replace(/^data:[^,]*,/, ''), 'base64'), contentType: 'image/png' });
    // The line check above is the gate: every line breaks and sits where the frame put it.
    // The pixels then differ only by text anti-aliasing, which is engine and platform work:
    // 0.5 percent on Windows, and on Linux Chromium (CI) this text-heavy fixture measured
    // 1.08 percent with every line box equal, so Linux gets 1.5 percent.
    const limit = process.platform === 'linux' ? 0.015 : 0.005;
    expect(diffRatio(shot, exported)).toBeLessThanOrEqual(limit);
  });

  // Should the image measure text a shade wider than the frame did (another engine, another
  // rasteriser), the lines still break where the frame broke them.
  test('a clone that sets text a shade wider still breaks every line where the frame did', async ({ page }) => {
    await page.addInitScript({ path: PROBE });
    await page.goto('/tests/fixtures/export-wrap.html');
    await page.waitForFunction(() => window.__wrapReady === true);
    const r = await page.evaluate(async () => window.__layoutProbe.checkClone(document.getElementById('frame').contentDocument, await window.__cloneWrap(), '* { word-spacing: 3px !important; }'));
    expect(r.problems).toEqual([]);
  });

  test('the export draws only the frame, and leaves the frame as it was', async ({ page }) => {
    await page.goto('/tests/fixtures/export-wrap.html');
    await page.waitForFunction(() => window.__wrapReady === true);
    const r = await page.evaluate(async () => {
      const doc = document.getElementById('frame').contentDocument;
      const before = doc.documentElement.outerHTML;
      const svg = await window.__cloneWrap();
      await window.__exportWrap();
      const body = svg.querySelector('foreignObject > html > body');
      return {
        frame: [...doc.body.children].filter((e) => e.localName !== 'script').length,
        clone: body.children.length,
        unchanged: doc.documentElement.outerHTML === before,
      };
    });
    expect(r).toEqual({ frame: 6, clone: 6, unchanged: true });
  });
});

test('export honours scale', async ({ page }) => {
  await page.goto('/tests/fixtures/export-sample.html');
  const size = await page.evaluate(async () => {
    const { exportPng } = await import('/studio/export.js');
    const blob = await exportPng(document.getElementById('frame'), { width: 1080, height: 1350, scale: 2 });
    const bitmap = await createImageBitmap(blob);
    return [blob.type, bitmap.width, bitmap.height];
  });
  expect(size).toEqual(['image/png', 2160, 2700]);
});

for (const [orientation, cssW, cssH, pxW, pxH, box] of [
  ['portrait', 794, 1123, 2480, 3508, [0, 0, 595.28, 841.89]],
  ['landscape', 1123, 794, 3508, 2480, [0, 0, 841.89, 595.28]],
]) {
  test(`A4 ${orientation} PDF is a 300 dpi raster placed full page`, async ({ page }) => {
    await page.goto('/tests/fixtures/export-sample.html');
    const b64 = await page.evaluate(async ([orientation, w, h]) => {
      const { exportPdfA4 } = await import('/studio/export.js');
      const frame = document.createElement('iframe');
      frame.style.cssText = `border:0;width:${w}px;height:${h}px`;
      document.body.append(frame);
      const doc = frame.contentDocument;
      doc.open();
      doc.write('<!doctype html><body style="margin:0;background:#00629B"><p style="color:#FFFFFF;font:48px sans-serif;margin:40px">A4 sample</p></body>');
      doc.close();
      const bytes = new Uint8Array(await (await exportPdfA4(frame, { orientation })).arrayBuffer());
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(s);
    }, [orientation, cssW, cssH]);
    const pdf = Buffer.from(b64, 'base64').toString('latin1');
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);
    const mediaBox = pdf.match(/\/MediaBox \[([^\]]+)\]/)[1].split(/\s+/).map(Number);
    box.forEach((v, i) => expect(mediaBox[i]).toBeCloseTo(v, 2));
    const images = [...pdf.matchAll(/\/Subtype \/Image[\s\S]*?\/Width (\d+)[\s\S]*?\/Height (\d+)[\s\S]*?\/ColorSpace \/(\w+)/g)];
    expect(images.map((m) => [Number(m[1]), Number(m[2]), m[3]])).toEqual([[pxW, pxH, 'DeviceRGB']]); // one opaque image, no alpha mask
    // The page draws that image across the whole page: "w 0 0 h 0 0 cm" in points.
    const content = [...pdf.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)]
      .map((m) => { try { return inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1'); } catch { return m[1]; } })
      .find((s) => /\bDo\b/.test(s));
    const cm = content.match(/([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm/).slice(1).map(Number);
    [box[2], box[3], 0, 0].forEach((v, i) => expect(cm[i]).toBeCloseTo(v, 1));
  });
}

test('A4 PDF refuses a frame that would have to stretch', async ({ page }) => {
  await page.goto('/tests/fixtures/export-sample.html');
  const message = await page.evaluate(async () => {
    const { exportPdfA4 } = await import('/studio/export.js');
    const frame = document.createElement('iframe');
    frame.style.cssText = 'border:0;width:794px;height:1110px';
    document.body.append(frame);
    try { await exportPdfA4(frame, { orientation: 'portrait' }); return 'no error'; } catch (e) { return e.message; }
  });
  expect(message).toContain('not A4 portrait');
});

test('export waits for fonts', async ({ page }) => {
  await page.route('**/*.woff2', async r => { await new Promise(s => setTimeout(s, 1500)); r.continue(); });
  await page.goto('/tests/fixtures/export-sample.html?export=now');
  expect(await page.evaluate(() => window.__fontUsedInExport())).toBe('Open Sans');
});

// modern-screenshot fetches and embeds fonts itself, so the test above passes even without
// whenReady. This one holds whenReady to its own contract.
for (const [slow, pattern] of [['fonts', /\.woff2$/], ['images', /\.png$/]]) {
  test(`whenReady waits for slow ${slow}`, async ({ page }) => {
    await page.route(pattern, async r => { await new Promise(s => setTimeout(s, 1500)); r.continue(); });
    await page.goto('/tests/fixtures/export-sample.html');
    await page.waitForFunction(() => window.__sampleReady === true);
    expect(await page.evaluate(() => window.__readyState)).toEqual({ faces: ['Open Sans 400 loaded', 'Open Sans 700 loaded'], images: [true] });
  });
}

// A built piece (engine/pieces) marks its body data-ready="0" until its fit script has
// finished. whenReady is the single export path, so it waits for that, and fails clearly.
async function readyInFrame(page, srcdoc, { sandbox = null, timeout } = {}) {
  await page.goto('/tests/fixtures/export-sample.html');
  return page.evaluate(async ({ srcdoc, sandbox, timeout }) => {
    const { whenReady } = await import('/studio/export.js');
    const frame = document.createElement('iframe');
    if (sandbox !== null) frame.setAttribute('sandbox', sandbox);
    const loaded = new Promise((r) => frame.addEventListener('load', r, { once: true }));
    frame.srcdoc = srcdoc;
    document.body.append(frame);
    await loaded;
    const started = performance.now();
    try {
      await whenReady(frame.contentDocument, timeout === undefined ? undefined : { timeout });
      return { ok: true, ms: performance.now() - started };
    } catch (e) {
      return { ok: false, ms: performance.now() - started, message: e.message };
    }
  }, { srcdoc, sandbox, timeout });
}

test('whenReady waits for a piece fit script to set data-ready', async ({ page }) => {
  const r = await readyInFrame(page, '<!doctype html><body data-ready="0"><script>setTimeout(() => { document.body.dataset.ready = "1"; }, 1200);</script></body>');
  expect(r.ok).toBe(true);
  expect(r.ms).toBeGreaterThanOrEqual(900);
});

test('whenReady rejects when the fit script reports a failure', async ({ page }) => {
  const r = await readyInFrame(page, '<!doctype html><body data-ready="0"><script>setTimeout(() => { document.body.dataset.fitError = "boom"; document.body.dataset.ready = "1"; }, 100);</script></body>');
  expect(r).toMatchObject({ ok: false, message: "export: the page's fit script failed: boom" });
});

test('whenReady times out with a clear error when the fit script never finishes', async ({ page }) => {
  const r = await readyInFrame(page, '<!doctype html><body data-ready="0"></body>', { timeout: 400 });
  expect(r.ok).toBe(false);
  expect(r.message).toContain('did not finish within 400 ms');
  expect(r.ms).toBeGreaterThanOrEqual(350);
});

test('a frame sandboxed without scripts never runs the fit script, and whenReady says so', async ({ page }) => {
  const doc = '<!doctype html><body data-ready="0"><script>document.body.dataset.ready = "1";</script></body>';
  const r = await readyInFrame(page, doc, { sandbox: 'allow-same-origin', timeout: 400 });
  expect(r.ok).toBe(false);
  expect(r.message).toContain('allow scripts');
  expect((await readyInFrame(page, doc, { sandbox: 'allow-same-origin allow-scripts', timeout: 400 })).ok).toBe(true);
});
