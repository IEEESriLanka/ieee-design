// Pure opaque brand-tone pixel mapping for background visuals (zero DOM or Node dependencies).
// Shared by studio/images.js (browser canvas) and tests/helpers/samples.mjs (Node pngjs) so
// both paths produce identical 100% opaque, PDF-safe, WCAG AA-compliant background ramps.

/**
 * Palette presets for pre-baked opaque background atmospheres.
 * Every highlight stop stays strictly within WCAG AA contrast bounds for its treatment's text.
 */
export const BG_TONES = {
  sectionNavy: { shadow: [1, 12, 42], highlight: [22, 108, 178], ground: [0, 10, 39], fadeFrom: 0.62, fadeTo: 0.98, chroma: 0.28 },
  masterDark: { shadow: [0, 28, 64], highlight: [20, 104, 172], ground: [0, 40, 85], fadeFrom: 0.62, fadeTo: 0.98, chroma: 0.28 },
  masterBlue: { shadow: [0, 52, 94], highlight: [24, 132, 190], ground: [0, 98, 155], fadeFrom: 0.68, fadeTo: 1.0, chroma: 0.28 },
  sectionLight: { shadow: [188, 218, 242], highlight: [242, 245, 249], ground: [242, 245, 249], fadeFrom: 0.66, fadeTo: 1.0, chroma: 0.16 },
  masterLight: { shadow: [194, 212, 226], highlight: [241, 242, 242], ground: [241, 242, 242], fadeFrom: 0.66, fadeTo: 1.0, chroma: 0.14 },
};

/**
 * Maps an RGBA pixel buffer onto one opaque brand-tone preset with smooth bottom fade into
 * the treatment's ground colour.
 * @param {Uint8Array|Uint8ClampedArray} base source RGBA pixels
 * @param {number} w
 * @param {number} h
 * @param {number} meanLum average pixel luminance 0..255
 * @param {{shadow: number[], highlight: number[], ground: number[], fadeFrom: number, fadeTo: number, chroma: number}} preset
 * @param {Uint8Array|Uint8ClampedArray} dst output RGBA buffer of length w * h * 4
 */
export function tonePixels(base, w, h, meanLum, preset, dst) {
  const mean = Number.isFinite(meanLum) ? meanLum / 255 : 0.5;
  // Adaptive gamma keeps bright scenes controlled and dark scenes legible.
  const gamma = mean > 0.62 ? 1.32 : mean < 0.3 ? 0.78 : 1.02;
  const span = Math.max(0.01, preset.fadeTo - preset.fadeFrom);
  for (let y = 0; y < h; y++) {
    const yn = y / Math.max(1, h - 1);
    const fadeRaw = yn <= preset.fadeFrom ? 0 : yn >= preset.fadeTo ? 1 : (yn - preset.fadeFrom) / span;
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
      let tr = preset.shadow[0] + (preset.highlight[0] - preset.shadow[0]) * v;
      let tg = preset.shadow[1] + (preset.highlight[1] - preset.shadow[1]) * v;
      let tb = preset.shadow[2] + (preset.highlight[2] - preset.shadow[2]) * v;
      const cr = (r - lum * 255) * preset.chroma;
      const cg = (g - lum * 255) * preset.chroma;
      const cb = (b - lum * 255) * preset.chroma;
      tr = Math.min(255, Math.max(0, tr + cr));
      tg = Math.min(255, Math.max(0, tg + cg));
      tb = Math.min(255, Math.max(0, tb + cb));
      dst[i] = Math.round(tr * keep + preset.ground[0] * fade);
      dst[i + 1] = Math.round(tg * keep + preset.ground[1] * fade);
      dst[i + 2] = Math.round(tb * keep + preset.ground[2] * fade);
      dst[i + 3] = 255;
    }
  }
}
