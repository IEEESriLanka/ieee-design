// The studio's single export path. The local renderer (render/) calls these same functions
// through the studio page, so the two cannot drift. Capture library chosen by the Task 2
// spike (docs/decisions.md): modern-screenshot, an SVG foreignObject capture. Its clone of the
// frame is held to the layout the frame drew (studio/export-lock.js), so a PNG breaks every
// line where Chrome broke it on screen, where the fit checks ran.
// jsPDF loads on the first PDF export only, so the studio page stays small.
import { domToCanvas, domToForeignObjectSvg } from 'modern-screenshot';
import { isCaptureSandbox, lockClone } from './export-lock.js';

const A4_MM = { portrait: [210, 297], landscape: [297, 210] };
const MM_PER_INCH = 25.4;

/** How long whenReady waits for a piece's fit script before it gives up. */
export const FIT_TIMEOUT_MS = 10_000;

/**
 * Resolves once every font the document uses has loaded and every image has decoded,
 * so no export ships in a fallback face or with a missing image. A built piece
 * (engine/pieces) also runs a fit script that marks the body data-ready="0" until it has
 * finished shrinking and squeezing the copy; when that attribute is present, this also
 * waits for data-ready="1", and rejects if the script failed (data-fit-error) or did not
 * finish within the timeout (a frame sandboxed without allow-scripts never runs it).
 * @param {Document} doc
 * @param {{timeout?: number}} [opts] fit script timeout in ms, default FIT_TIMEOUT_MS
 * @returns {Promise<void>}
 */
export async function whenReady(doc, { timeout = FIT_TIMEOUT_MS } = {}) {
  // Force style and layout so the engine has started loading every face the page uses;
  // fonts.ready only waits for loads already in flight.
  void doc.documentElement.offsetHeight;
  await doc.fonts.ready;
  const images = [...doc.images].filter((img) => img.getAttribute('src'));
  await Promise.all(images.map((img) => img.decode()));
  const body = doc.body;
  if (body && body.hasAttribute('data-ready')) await fitDone(body, timeout);
}

/** Waits for body[data-ready="1"], watching the attribute, with a bounded timeout. */
function fitDone(body, timeout) {
  const settled = () => body.dataset.ready === '1';
  const result = () => (body.dataset.fitError
    ? Promise.reject(new Error(`export: the page's fit script failed: ${body.dataset.fitError}`))
    : Promise.resolve());
  if (settled()) return result();
  const View = body.ownerDocument.defaultView;
  return new Promise((resolve, reject) => {
    const observer = new View.MutationObserver(() => {
      if (!settled()) return;
      observer.disconnect();
      clearTimeout(timer);
      result().then(resolve, reject);
    });
    const timer = setTimeout(() => {
      observer.disconnect();
      reject(new Error(`export: the page's fit script did not finish within ${timeout} ms; if the frame is sandboxed, allow scripts`));
    }, timeout);
    observer.observe(body, { attributes: true, attributeFilter: ['data-ready', 'data-fit-error'] });
  });
}

/**
 * @param {HTMLIFrameElement} frame
 * @param {{width: number, height: number, scale?: number, backgroundColor?: string | null}} opts
 *   CSS size, pixel ratio, and an optional ground under the page (default transparent)
 * @returns {Promise<HTMLCanvasElement>} a canvas of width x height times scale
 */
async function captureCanvas(frame, { width, height, scale = 1, backgroundColor = null }) {
  const doc = await readyDocument(frame);
  return domToCanvas(doc.documentElement, { width, height, scale, backgroundColor, ...cloneOptions(doc) });
}

/** The frame's document once whenReady has resolved. */
async function readyDocument(frame) {
  const doc = frame.contentDocument;
  if (!doc) throw new Error('export: the frame has no readable document');
  await whenReady(doc);
  return doc;
}

/**
 * How every capture clones the frame: without the hidden iframe modern-screenshot adds to the
 * frame while it reads default styles (it would be drawn as a stray block after the page),
 * and held to the frame's layout.
 * @param {Document} doc
 */
const cloneOptions = (doc) => ({
  filter: (node) => !isCaptureSandbox(node),
  onCloneNode: (clone) => lockClone(doc, clone),
});

/**
 * The SVG a PNG of the frame is drawn from: the capture's clone of the frame's document in a
 * foreignObject, with its fonts and images embedded. exportPng draws exactly this; the export
 * checks (tests/browser/goldens.spec.js, export.spec.js) lay it out to hold it to the frame.
 * @param {HTMLIFrameElement} frame
 * @param {{width: number, height: number}} opts CSS size
 * @returns {Promise<SVGSVGElement>}
 */
export async function exportClone(frame, { width, height }) {
  const doc = await readyDocument(frame);
  return domToForeignObjectSvg(doc.documentElement, { width, height, ...cloneOptions(doc) });
}

/** @param {HTMLCanvasElement} canvas */
function pngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('export: PNG encoding failed'))), 'image/png');
  });
}

/**
 * The frame's document as a PNG of width x height times scale pixels.
 * @param {HTMLIFrameElement} frame
 * @param {{width: number, height: number, scale?: number}} opts
 * @returns {Promise<Blob>}
 */
export async function exportPng(frame, opts) {
  return pngBlob(await captureCanvas(frame, opts));
}

/**
 * The frame as a raster at dpi (default 300) placed full page in an A4 PDF.
 * The frame's viewport must have A4 proportions for the orientation: scaled to the raster
 * width, its height must land within one pixel of the raster height, or this throws.
 * @param {HTMLIFrameElement} frame
 * @param {{orientation: 'portrait'|'landscape', dpi?: number}} opts
 * @returns {Promise<Blob>}
 */
export async function exportPdfA4(frame, { orientation, dpi = 300 }) {
  const mm = A4_MM[orientation];
  if (!mm) throw new Error(`exportPdfA4: unknown orientation ${orientation}`);
  const [pageW, pageH] = mm;
  const pxW = Math.round((pageW / MM_PER_INCH) * dpi);
  const pxH = Math.round((pageH / MM_PER_INCH) * dpi);
  const width = frame.contentWindow.innerWidth;
  const height = frame.contentWindow.innerHeight;
  // The scaled height must land within a pixel of the raster, so the resample below only
  // absorbs rounding and never stretches the artwork (logos included).
  if (Math.abs(height * (pxW / width) - pxH) > 1) {
    throw new Error(`exportPdfA4: frame ${width}x${height} is not A4 ${orientation}`);
  }
  // Opaque white under the page: print files should carry no transparency.
  let canvas = await captureCanvas(frame, { width, height, scale: pxW / width, backgroundColor: '#FFFFFF' });
  if (canvas.width !== pxW || canvas.height !== pxH) {
    // Rounding can leave the capture a pixel off the exact A4 raster; resample onto it.
    const exact = document.createElement('canvas');
    exact.width = pxW;
    exact.height = pxH;
    exact.getContext('2d').drawImage(canvas, 0, 0, pxW, pxH);
    canvas = exact;
  }
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation, unit: 'mm', format: 'a4', compress: true });
  pdf.addImage(canvas, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST');
  return pdf.output('blob');
}
