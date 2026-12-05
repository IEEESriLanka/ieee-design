// Renders every page of a vector PDF Buffer to crisp PNG Buffers at a target DPI (default 150)
// using pdfjs-dist inside Playwright Chromium. Zero native binaries (no poppler/pdftoppm).
import { chromium } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PDFJS_ROOT = join(ROOT, 'node_modules/pdfjs-dist');
const ORIGIN = 'http://pdf-render.local';

const HOST_HTML = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>PDF page renderer</title></head>
<body style="margin:0;background:#ffffff">
<script type="module">
  import * as pdfjsLib from '/build/pdf.min.mjs';
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/build/pdf.worker.min.mjs';
  window.__renderPdf = async (base64, dpi) => {
    const bin = atob(base64);
    const data = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
    const loadingTask = pdfjsLib.getDocument({
      data,
      cMapUrl: '/cmaps/',
      cMapPacked: true,
      standardFontDataUrl: '/standard_fonts/',
      useSystemFonts: false,
    });
    const pdf = await loadingTask.promise;
    const scale = dpi / 72;
    const pages = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      const url = canvas.toDataURL('image/png');
      pages.push(url.slice(url.indexOf(',') + 1));
    }
    await loadingTask.destroy();
    return pages;
  };
  window.__pdfRendererReady = true;
</script>
</body>
</html>`;

const MIME = {
  '.mjs': 'application/javascript; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.bcmap': 'application/octet-stream',
  '.pfb': 'application/octet-stream',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
};

function mimeFor(pathname) {
  for (const [ext, type] of Object.entries(MIME)) {
    if (pathname.endsWith(ext)) return type;
  }
  return 'application/octet-stream';
}

/**
 * Opens a reusable Playwright page wired to pdfjs-dist so multiple PDFs can be rasterized
 * sequentially without relaunching Chromium. Always call `close()` in a finally block.
 * @param {import('@playwright/test').Browser} [sharedBrowser]
 */
export async function createPdfRenderer(sharedBrowser = null) {
  const ownsBrowser = !sharedBrowser;
  const browser = sharedBrowser ?? await chromium.launch();
  const page = await browser.newPage();
  await page.route(`${ORIGIN}/**`, (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === '/' || pathname === '/index.html') {
      return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: HOST_HTML });
    }
    const rel = pathname.replace(/^\/+/, '');
    if (rel.includes('..')) return route.fulfill({ status: 403, body: 'forbidden' });
    const full = join(PDFJS_ROOT, rel);
    if (!existsSync(full)) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, contentType: mimeFor(rel), body: readFileSync(full) });
  });
  await page.goto(`${ORIGIN}/index.html`);
  await page.waitForFunction(() => window.__pdfRendererReady === true, null, { timeout: 30_000 });

  return {
    /**
     * @param {Buffer|Uint8Array} pdfBuffer
     * @param {{dpi?: number}} [opts]
     * @returns {Promise<Buffer[]>}
     */
    async render(pdfBuffer, { dpi = 150 } = {}) {
      const b64 = Buffer.from(pdfBuffer).toString('base64');
      const pngs = await page.evaluate(([data, targetDpi]) => window.__renderPdf(data, targetDpi), [b64, dpi]);
      return pngs.map((s) => Buffer.from(s, 'base64'));
    },
    async close() {
      await page.close().catch(() => {});
      if (ownsBrowser) await browser.close().catch(() => {});
    },
  };
}

/**
 * Renders every page of a vector PDF Buffer to PNG Buffers at the requested DPI (default 150).
 * @param {Buffer|Uint8Array} pdfBuffer
 * @param {{dpi?: number, browser?: import('@playwright/test').Browser}} [opts]
 * @returns {Promise<Buffer[]>}
 */
export async function renderPdfPages(pdfBuffer, { dpi = 150, browser = null } = {}) {
  const renderer = await createPdfRenderer(browser);
  try {
    return await renderer.render(pdfBuffer, { dpi });
  } finally {
    await renderer.close();
  }
}
