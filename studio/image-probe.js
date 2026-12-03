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
  const whiteBox = borderCount > 0 && borderWhite / borderCount > WHITE_BOX_SHARE;
  const meanLum = opaqueCount ? lumSum / opaqueCount : 0;
  const warnings = whiteBox ? [WHITE_BACKGROUND_WARNING] : [];
  const guessGround = whiteBox || meanLum <= 128 ? 'light' : 'dark';
  return { hasAlpha, edgeAlpha, warnings, guessGround };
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

/**
 * @param {File} file
 * @returns {Promise<{info: {width: number, height: number, hasAlpha: boolean, edgeAlpha: number},
 *   guessGround: 'light'|'dark', warnings: string[], bitmap: ImageBitmap}>}
 */
export async function probeImage(file) {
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
  const { hasAlpha, edgeAlpha, warnings, guessGround } = analysePixels(data, w, h);
  return { info: { width: bitmap.width, height: bitmap.height, hasAlpha, edgeAlpha }, guessGround, warnings, bitmap };
}
