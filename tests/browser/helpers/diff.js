import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

/** @param {Buffer | string} png A PNG buffer, a base64 string or a data URL. */
export function decodePng(png) {
  const buf = typeof png === 'string' ? Buffer.from(png.replace(/^data:[^,]*,/, ''), 'base64') : png;
  return PNG.sync.read(buf);
}

/**
 * Share of pixels that differ between two PNGs of the same size (pixelmatch, threshold 0.1).
 * @param {Buffer | string} a
 * @param {Buffer | string} b
 * @returns {number} 0 for identical, 1 for every pixel different
 */
export function diffRatio(a, b) {
  const A = decodePng(a);
  const B = decodePng(b);
  if (A.width !== B.width || A.height !== B.height) {
    throw new Error(`diffRatio: size mismatch ${A.width}x${A.height} vs ${B.width}x${B.height}`);
  }
  const changed = pixelmatch(A.data, B.data, null, A.width, A.height, { threshold: 0.1 });
  return changed / (A.width * A.height);
}
