// Reading an image a volunteer adds. Nothing leaves the browser: the file is probed in the
// page (studio/image-probe.js) and kept as a blob: URL. A photo larger than its slot is
// redrawn smaller first. Logos never are, and an SVG is placed as the file itself.

import { probeImage } from './image-probe.js';

/**
 * The box each photo slot must cover, by piece, in export pixels: the largest box any
 * treatment draws that slot in, at the largest size (the story), times the export scale (1
 * for flyers). From engine/pieces/flyer/flyer.css: a person photo is at most the page width
 * and 1260 px high (the master card's photo area in a story); a recap photo can take up to
 * the whole story page. Covering this box covers every smaller one, so a photo is never drawn
 * above 1x.
 */
export const PHOTO_BOX = {
  flyer: { photo: { width: 1080, height: 1260 }, photos: { width: 1080, height: 1920 } },
  // engine/pieces/linkedin/linkedin.css: a person photo is at most 470 by 567 px (the master
  // stage panel) and 440 px wide in the Section arch; an award photo fills a 420 px circle.
  linkedin: { photo: { width: 480, height: 580 } },
  // engine/pieces/slide/slide.css: the speaker's photo fills an arch 600 px wide and up to about
  // 800 px tall (the Section), or a circle up to 560 px across (master).
  slide: { photo: { width: 640, height: 860 } },
};

/**
 * The scale that makes an image just cover the box, never above 1.
 * @param {{width: number, height: number}} image
 * @param {{width: number, height: number}} box
 */
export const coverScale = (image, box) => Math.min(1, Math.max(box.width / image.width, box.height / image.height));

/**
 * A file read for a slot.
 * @typedef {object} Entry
 * @property {string} name the file's name
 * @property {string} [url] blob: URL of the file, or of the smaller copy
 * @property {number} [width] pixel size of what is drawn (an SVG's intrinsic size)
 * @property {number} [height]
 * @property {{width: number, height: number}} [original]
 * @property {{width: number, height: number}|null} [box] the box a photo was sized to cover
 * @property {boolean} [downscaled]
 * @property {boolean} [vector] an SVG, placed as it is
 * @property {{width: number, height: number, hasAlpha: boolean, edgeAlpha: number}} [info]
 * @property {string[]} [warnings]
 * @property {'light'|'dark'} [guess] the probe's guess at the ground the file sits on
 * @property {'light'|'dark'} [ground] logos: the ground the file sits on
 * @property {boolean} [confirmed] logos: the user confirmed the ground
 * @property {{x: number, y: number}} [focal] photos
 * @property {string} [src] photos: the value written back to the brief
 * @property {string} [error] why the file could not be used
 */

/** Redraws a raster at w x h, keeping transparency in a PNG and writing other files as JPEG. */
async function resample(file, fallback, w, h, hasAlpha) {
  let bitmap = null;
  try {
    bitmap = await createImageBitmap(file, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
  } catch {
    bitmap = null; // engines without resize options: draw the full-size bitmap scaled instead
  }
  const type = hasAlpha ? 'image/png' : 'image/jpeg';
  const source = bitmap ?? fallback;
  let blob;
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(w, h);
    canvas.getContext('2d').drawImage(source, 0, 0, w, h);
    blob = await canvas.convertToBlob({ type, quality: 0.92 });
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(source, 0, 0, w, h);
    blob = await new Promise((r) => canvas.toBlob(r, type, 0.92));
  }
  bitmap?.close();
  if (!blob) throw new Error('this file could not be resized: convert to JPEG or PNG and try again');
  return blob;
}

/**
 * Reads one file: probe it and, for a photo slot, redraw it to just cover `box` when larger.
 * @param {File} file
 * @param {{width: number, height: number}|null} box
 * @returns {Promise<Entry>} with `error` set when the file cannot be used
 */
export async function ingest(file, box) {
  let probe;
  try {
    probe = await probeImage(file);
  } catch (e) {
    return { name: file.name, error: e instanceof Error ? e.message : String(e) };
  }
  const { info, guessGround, warnings, bitmap, vector = false } = probe;
  let blob = file;
  let width = info.width;
  let height = info.height;
  let downscaled = false;
  try {
    const s = box && !vector ? coverScale(info, box) : 1;
    if (s < 1) {
      width = Math.max(1, Math.round(info.width * s));
      height = Math.max(1, Math.round(info.height * s));
      blob = await resample(file, bitmap, width, height, info.hasAlpha);
      downscaled = true;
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
  };
}

/** Releases an entry's blob: URL. */
export const release = (e) => {
  if (e?.url) URL.revokeObjectURL(e.url);
};
