import { test, expect } from '@playwright/test';
import { inflateSync } from 'node:zlib';
import { diffRatio } from './helpers/diff.js';

test.use({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });

test('export matches what the browser draws', async ({ page }) => {
  await page.goto('/tests/fixtures/export-sample.html');
  await page.waitForFunction(() => window.__sampleReady === true);
  const shot = await page.locator('#frame').screenshot();
  const exported = await page.evaluate(() => window.__exportSample());
  expect(diffRatio(shot, exported)).toBeLessThanOrEqual(0.005); // pixelmatch threshold 0.1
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
