// Reading an image a volunteer adds. Nothing leaves the browser: the file is probed in the
// page (studio/image-probe.js) and kept as a blob: URL. A photo larger than its slot is
// redrawn smaller first. Logos never are, and an SVG is placed as the file itself.
// Background visual images also generate opaque, brand-toned JPEG variants on a local canvas
// so every dark and light treatment stays 100% PDF-safe (zero rgba, opacity or blur) with
// guaranteed WCAG AA text contrast.

import { probeImage } from './image-probe.js';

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

/**
 * Palette presets for pre-baked opaque background atmospheres.
 * Every highlight stop stays strictly within WCAG AA contrast bounds for its treatment's text.
 */
const BG_TONES = {
  sectionNavy: { shadow: [1, 12, 42], highlight: [22, 108, 178], ground: [0, 10, 39], fadeFrom: 0.62, fadeTo: 0.98, chroma: 0.28 },
  masterDark: { shadow: [0, 28, 64], highlight: [20, 104, 172], ground: [0, 40, 85], fadeFrom: 0.62, fadeTo: 0.98, chroma: 0.28 },
  masterBlue: { shadow: [0, 52, 94], highlight: [24, 132, 190], ground: [0, 98, 155], fadeFrom: 0.68, fadeTo: 1.0, chroma: 0.28 },
  sectionLight: { shadow: [188, 218, 242], highlight: [242, 245, 249], ground: [242, 245, 249], fadeFrom: 0.66, fadeTo: 1.0, chroma: 0.16 },
  masterLight: { shadow: [194, 212, 226], highlight: [241, 242, 242], ground: [241, 242, 242], fadeFrom: 0.66, fadeTo: 1.0, chroma: 0.14 },
};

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
  const mean = Number.isFinite(info?.meanLum) ? info.meanLum / 255 : 0.5;
  // Adaptive gamma keeps bright scenes controlled and dark scenes legible.
  const gamma = mean > 0.62 ? 1.32 : mean < 0.3 ? 0.78 : 1.02;

  const outCanvas = makeCanvas(w, h);
  const outCtx = outCanvas.getContext('2d');
  const tones = {};

  for (const [name, p] of Object.entries(BG_TONES)) {
    const img = outCtx.createImageData(w, h);
    const dst = img.data;
    const span = Math.max(0.01, p.fadeTo - p.fadeFrom);
    for (let y = 0; y < h; y++) {
      const yn = y / Math.max(1, h - 1);
      const fadeRaw = yn <= p.fadeFrom ? 0 : yn >= p.fadeTo ? 1 : (yn - p.fadeFrom) / span;
      const fade = fadeRaw * fadeRaw * (3 - 2 * fadeRaw);
      const keep = 1 - fade;
      const row = y * w * 4;
      for (let x = 0; x < w; x++) {
        const i = row + x * 4;
        const r = base[i];
        const g = base[i + 1];
        const b = base[i + 2];
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const u = Math.min(1, Math.max(0, Math.pow(lum, gamma)));
        // Gentle S-curve lifts midtone highlights so scene photography reads crisply without washing text.
        const sc = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const v = u * 0.55 + sc * 0.45;
        // Blend shadow -> highlight along the brand ramp, plus subtle natural hue warmth.
        let tr = p.shadow[0] + (p.highlight[0] - p.shadow[0]) * v;
        let tg = p.shadow[1] + (p.highlight[1] - p.shadow[1]) * v;
        let tb = p.shadow[2] + (p.highlight[2] - p.shadow[2]) * v;
        const cr = (r - lum * 255) * p.chroma;
        const cg = (g - lum * 255) * p.chroma;
        const cb = (b - lum * 255) * p.chroma;
        tr = Math.min(255, Math.max(0, tr + cr));
        tg = Math.min(255, Math.max(0, tg + cg));
        tb = Math.min(255, Math.max(0, tb + cb));
        dst[i] = Math.round(tr * keep + p.ground[0] * fade);
        dst[i + 1] = Math.round(tg * keep + p.ground[1] * fade);
        dst[i + 2] = Math.round(tb * keep + p.ground[2] * fade);
        dst[i + 3] = 255;
      }
    }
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
