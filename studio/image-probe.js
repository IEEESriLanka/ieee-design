// Reads an uploaded logo's pixels in the browser (nothing leaves the page) to fill ImageInfo,
// guess which ground it is for, and flag a white box around the artwork.

const ANALYSIS_MAX_SIDE = 1024; // larger images are scaled down for analysis only
const BORDER_PX = 2; // the "border" is the outermost 2 px ring
const NEAR_WHITE_MIN = 240; // "near white": every colour channel at least this
const OPAQUE_MIN = 128; // pixels with alpha at or above this count as artwork
const WHITE_BOX_SHARE = 0.9; // more than this share of border pixels opaque and near white

export const WHITE_BACKGROUND_WARNING = 'this file has a white background';
export const DECODE_ERROR = 'this file could not be read: convert to JPEG or PNG and try again';

function luminance(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b; // 0..255
}

/**
 * White box inside a transparent margin: take the bounding box of pixels with alpha >= 128 and
 * test the 2 px ring inside it the same way as the image border (more than 90% opaque near-white;
 * rounded corners and antialiasing stay well inside that share).
 */
function contentRingIsWhite(data, width, height) {
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] >= OPAQUE_MIN) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return false;
  let ring = 0;
  let white = 0;
  for (let y = y0; y <= y1; y++) {
    const yEdge = y < y0 + BORDER_PX || y > y1 - BORDER_PX;
    for (let x = x0; x <= x1; x++) {
      if (!(yEdge || x < x0 + BORDER_PX || x > x1 - BORDER_PX)) continue;
      ring++;
      const i = (y * width + x) * 4;
      if (data[i + 3] >= OPAQUE_MIN && data[i] >= NEAR_WHITE_MIN && data[i + 1] >= NEAR_WHITE_MIN && data[i + 2] >= NEAR_WHITE_MIN) white++;
    }
  }
  return white / ring > WHITE_BOX_SHARE;
}

/**
 * Pure pixel analysis (RGBA bytes, row major).
 * Ground naming: `guessGround` is the ground the FILE is meant to sit on. Light-coloured
 * artwork (mean luminance of opaque pixels above 128, e.g. white) is meant for a DARK ground;
 * dark artwork is meant for a LIGHT ground. A white background box only works on light grounds.
 */
export function analysePixels(data, width, height) {
  let hasAlpha = false;
  let lumSum = 0;
  let opaqueCount = 0;
  let borderCount = 0;
  let borderAlpha = 0;
  let borderWhite = 0;
  for (let y = 0; y < height; y++) {
    const yEdge = y < BORDER_PX || y >= height - BORDER_PX;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = data[i + 3];
      if (a < 255) hasAlpha = true;
      const lum = luminance(data[i], data[i + 1], data[i + 2]);
      if (a >= OPAQUE_MIN) {
        lumSum += lum;
        opaqueCount++;
      }
      if (yEdge || x < BORDER_PX || x >= width - BORDER_PX) {
        borderCount++;
        borderAlpha += a;
        if (a === 255 && data[i] >= NEAR_WHITE_MIN && data[i + 1] >= NEAR_WHITE_MIN && data[i + 2] >= NEAR_WHITE_MIN) {
          borderWhite++;
        }
      }
    }
  }
  const edgeAlpha = borderCount ? borderAlpha / borderCount / 255 : 0;
  const whiteBox = (borderCount > 0 && borderWhite / borderCount > WHITE_BOX_SHARE) || contentRingIsWhite(data, width, height);
  const meanLum = opaqueCount ? lumSum / opaqueCount : 0;
  const warnings = whiteBox ? [WHITE_BACKGROUND_WARNING] : [];
  const guessGround = whiteBox || meanLum <= 128 ? 'light' : 'dark';
  return { hasAlpha, edgeAlpha, meanLum: Math.round(meanLum), warnings, guessGround };
}

function makeContext(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d', { willReadFrequently: true });
}

export const isSvg = (file) => file?.type === 'image/svg+xml' || /\.svg$/i.test(file?.name ?? '');

const LENGTH = /^\s*(\d+(?:\.\d+)?)\s*(px)?\s*$/;

/**
 * An SVG's intrinsic size: its width and height in px, else its viewBox, one from the other
 * when only one is given. Null when it states neither.
 * @param {Element} root the <svg> element
 */
export function svgSize(root) {
  const len = (v) => {
    const m = LENGTH.exec(v ?? '');
    return m ? Number(m[1]) : null;
  };
  let w = len(root.getAttribute('width'));
  let h = len(root.getAttribute('height'));
  const vb = String(root.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  const box = vb.length === 4 && vb[2] > 0 && vb[3] > 0 ? { width: vb[2], height: vb[3] } : null;
  if (box && w && !h) h = (w * box.height) / box.width;
  else if (box && h && !w) w = (h * box.width) / box.height;
  else if (box && !w && !h) [w, h] = [box.width, box.height];
  return w > 0 && h > 0 ? { width: w, height: h, viewBox: box } : null;
}

/**
 * Reads an SVG's pixels for the same analysis as a raster. The analysis draws a COPY sized to
 * ANALYSIS_MAX_SIDE (every engine can draw an SVG with an explicit size); the file itself is
 * what the piece places, unchanged.
 */
async function probeSvg(file) {
  let doc;
  try {
    doc = new DOMParser().parseFromString(await file.text(), 'image/svg+xml');
  } catch {
    throw new Error(DECODE_ERROR);
  }
  const root = doc.documentElement;
  const size = root && root.localName === 'svg' && !doc.getElementsByTagName('parsererror').length ? svgSize(root) : null;
  if (!size) throw new Error(DECODE_ERROR);
  const scale = ANALYSIS_MAX_SIDE / Math.max(size.width, size.height);
  const w = Math.max(1, Math.round(size.width * scale));
  const h = Math.max(1, Math.round(size.height * scale));
  if (!size.viewBox) root.setAttribute('viewBox', `0 0 ${size.width} ${size.height}`);
  root.setAttribute('width', String(w));
  root.setAttribute('height', String(h));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));
  const ctx = makeContext(w, h);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    ctx.drawImage(img, 0, 0, w, h);
  } catch {
    throw new Error(DECODE_ERROR);
  } finally {
    URL.revokeObjectURL(url);
  }
  const { data } = ctx.getImageData(0, 0, w, h);
  const { hasAlpha, edgeAlpha, meanLum, warnings, guessGround } = analysePixels(data, w, h);
  const bitmap = await createImageBitmap(ctx.canvas);
  const info = { width: Math.round(size.width), height: Math.round(size.height), hasAlpha, edgeAlpha };
  return { info, meanLum, guessGround, warnings, bitmap, vector: true };
}

/**
 * @param {File} file a raster the browser decodes, or an SVG
 * @returns {Promise<{info: {width: number, height: number, hasAlpha: boolean, edgeAlpha: number},
 *   guessGround: 'light'|'dark', warnings: string[], bitmap: ImageBitmap, vector?: boolean}>}
 *   For an SVG, info holds its intrinsic size, vector is true and the bitmap is the analysis
 *   copy; place the file itself, never the bitmap.
 */
export async function probeImage(file) {
  if (isSvg(file)) return probeSvg(file);
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(DECODE_ERROR);
  }
  const scale = Math.min(1, ANALYSIS_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = makeContext(w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const { hasAlpha, edgeAlpha, meanLum, warnings, guessGround } = analysePixels(data, w, h);
  return { info: { width: bitmap.width, height: bitmap.height, hasAlpha, edgeAlpha }, meanLum, guessGround, warnings, bitmap };
}
