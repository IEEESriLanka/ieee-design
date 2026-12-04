// Reading an image a volunteer adds. Nothing leaves the browser: the file is probed in the
// page (studio/image-probe.js) and kept as a blob: URL. A photo larger than its slot is
// redrawn smaller first. Logos never are, and an SVG is placed as the file itself.
// Background visual images also generate opaque, brand-toned JPEG variants on a local canvas
// so every dark and light treatment stays 100% PDF-safe (zero rgba, opacity or blur) with
// guaranteed WCAG AA text contrast.

import { probeImage } from './image-probe.js';
import { BG_TONES, tonePixels } from '../engine/tone.js';

/**
 * The box each photo slot must cover, by piece, in export pixels.
 */
export const PHOTO_BOX = {
  flyer: {
    photo: { width: 1080, height: 1260 },
    photos: { width: 1080, height: 1920 },
    background: { width: 1080, height: 1920 },
  },
  poster: {
    background: { width: 1120, height: 1580 },
  },
  linkedin: {
    photo: { width: 480, height: 580 },
    background: { width: 1200, height: 627 },
  },
  slide: {
    photo: { width: 640, height: 860 },
    background: { width: 1920, height: 1080 },
  },
};

/**
 * The scale that makes an image just cover the box, never above 1.
 * @param {{width: number, height: number}} image
 * @param {{width: number, height: number}} box
 */
export const coverScale = (image, box) => Math.min(1, Math.max(box.width / image.width, box.height / image.height));

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

async function canvasToBlob(canvas, type, quality) {
  if (typeof canvas.convertToBlob === 'function') return canvas.convertToBlob({ type, quality });
  return new Promise((r) => canvas.toBlob(r, type, quality));
}

/**
 * Generates five opaque brand-toned JPEG blob URLs from an uploaded background bitmap.
 * Luminance-adaptive: bright photos get a stronger dark grade, moody photos keep their highlights.
 * @param {ImageBitmap} bitmap
 * @param {{meanLum?: number}} info
 * @returns {Promise<Record<string, string>>}
 */
async function bakeBackgroundTones(bitmap, info) {
  const maxSide = 1080;
  const s = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * s));
  const h = Math.max(1, Math.round(bitmap.height * s));
  const srcCanvas = makeCanvas(w, h);
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  srcCtx.drawImage(bitmap, 0, 0, w, h);
  const base = srcCtx.getImageData(0, 0, w, h).data;
  const outCanvas = makeCanvas(w, h);
  const outCtx = outCanvas.getContext('2d');
  const tones = {};

  for (const [name, preset] of Object.entries(BG_TONES)) {
    const img = outCtx.createImageData(w, h);
    tonePixels(base, w, h, info?.meanLum, preset, img.data);
    outCtx.putImageData(img, 0, 0);
    const blob = await canvasToBlob(outCanvas, 'image/jpeg', 0.9);
    if (blob) tones[name] = URL.createObjectURL(blob);
  }
  return tones;
}

/** Redraws a raster at w x h, keeping transparency in a PNG and writing other files as JPEG. */
async function resample(file, fallback, w, h, hasAlpha) {
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
  } catch {
    bitmap = null;
  }
  const type = hasAlpha ? 'image/png' : 'image/jpeg';
  const source = bitmap ?? fallback;
  const canvas = makeCanvas(w, h);
  canvas.getContext('2d').drawImage(source, 0, 0, w, h);
  const blob = await canvasToBlob(canvas, type, 0.92);
  bitmap?.close();
  if (!blob) throw new Error('this file could not be resized: convert to JPEG or PNG and try again');
  return blob;
}

/**
 * Reads one file: probe it, redraw to cover `box` when larger, and optionally bake brand-toned
 * opaque background variants when `opts.toneBackground` is set.
 * @param {File} file
 * @param {{width: number, height: number}|null} box
 * @param {{toneBackground?: boolean}} [opts]
 * @returns {Promise<object>}
 */
export async function ingest(file, box, opts = {}) {
  let probe;
  try {
    probe = await probeImage(file);
  } catch (e) {
    return { name: file.name, error: e instanceof Error ? e.message : String(e) };
  }
  const { info, meanLum, guessGround, warnings, bitmap, vector = false } = probe;
  let blob = file;
  let width = info.width;
  let height = info.height;
  let downscaled = false;
  let tones = null;
  try {
    const s = box && !vector ? coverScale(info, box) : 1;
    if (s < 1) {
      width = Math.max(1, Math.round(info.width * s));
      height = Math.max(1, Math.round(info.height * s));
      blob = await resample(file, bitmap, width, height, info.hasAlpha);
      downscaled = true;
    }
    if (opts.toneBackground) {
      tones = await bakeBackgroundTones(bitmap, { ...info, meanLum });
    }
  } catch (e) {
    return { name: file.name, error: e instanceof Error ? e.message : String(e) };
  } finally {
    bitmap.close();
  }
  return {
    name: file.name,
    url: URL.createObjectURL(blob),
    width,
    height,
    original: { width: info.width, height: info.height },
    box: box ?? null,
    downscaled,
    vector,
    info,
    warnings,
    guess: guessGround,
    ...(tones ? { tones } : {}),
  };
}

/** Releases an entry's blob: URLs (including any pre-baked background tone URLs). */
export const release = (e) => {
  if (e?.url) URL.revokeObjectURL(e.url);
  if (e?.tones) {
    for (const u of Object.values(e.tones)) URL.revokeObjectURL(u);
  }
};
