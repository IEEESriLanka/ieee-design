// The fonts the kit ships, as data, and the @font-face CSS built from it.
// Plain ES module, no Node APIs. engine/fonts.css is fontsCss() written to disk by
// scripts/copy-fonts.mjs; tests keep the two in step.
//
// Files are the @fontsource builds (OFL), copied into engine/fonts/<dir>/ with the
// package's licence as OFL.txt. Versions are recorded in docs/sources.md.

// unicode-range per subset, copied from each @fontsource package's unicode.json.
const RANGES = {
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  sinhala: 'U+0964-0965,U+0D81-0DF4,U+1CF2,U+200C-200D,U+25CC,U+111E1-111F4',
  tamil: 'U+0964-0965,U+0B82-0BFA,U+200C-200D,U+20B9,U+25CC',
};

// The flyer templates set type at 300 to 800; Lora is only for web headings.
const TEMPLATE_WEIGHTS = [300, 400, 500, 600, 700, 800];

/**
 * @typedef {object} FontFamily
 * @property {string} family CSS family name
 * @property {string} dir folder under engine/fonts/ (and the @fontsource package name)
 * @property {number[]} weights
 * @property {string[]} subsets
 * @property {'sans-serif'|'serif'} generic
 */

/** @type {Record<string, FontFamily>} keyed by the font id a brief and a profile use */
export const FONTS = {
  'open-sans': { family: 'Open Sans', dir: 'open-sans', weights: TEMPLATE_WEIGHTS, subsets: ['latin', 'latin-ext'], generic: 'sans-serif' },
  lora: { family: 'Lora', dir: 'lora', weights: [400, 700], subsets: ['latin', 'latin-ext'], generic: 'serif' },
  outfit: { family: 'Outfit', dir: 'outfit', weights: TEMPLATE_WEIGHTS, subsets: ['latin', 'latin-ext'], generic: 'sans-serif' },
  poppins: { family: 'Poppins', dir: 'poppins', weights: TEMPLATE_WEIGHTS, subsets: ['latin', 'latin-ext'], generic: 'sans-serif' },
  'noto-sans-sinhala': { family: 'Noto Sans Sinhala', dir: 'noto-sans-sinhala', weights: TEMPLATE_WEIGHTS, subsets: ['sinhala'], generic: 'sans-serif' },
  'noto-sans-tamil': { family: 'Noto Sans Tamil', dir: 'noto-sans-tamil', weights: TEMPLATE_WEIGHTS, subsets: ['tamil'], generic: 'sans-serif' },
};

// Fallbacks for scripts the display faces do not cover. unicode-range keeps each one to
// its own script, so the browser fetches it only when that script is on the page.
const SCRIPT_FALLBACKS = ['noto-sans-sinhala', 'noto-sans-tamil'];

/** The script fallbacks every display stack carries, so a piece embeds them with its faces. */
export const FALLBACK_FONTS = [...SCRIPT_FALLBACKS];

/**
 * Face files, as paths relative to engine/fonts/.
 * @param {string[]} [ids] font ids to include; every shipped family by default
 */
export function fontFiles(ids) {
  if (ids) {
    const unknown = ids.filter((id) => !Object.hasOwn(FONTS, id));
    if (unknown.length) throw new Error(`unknown font "${unknown[0]}"; use one of ${Object.keys(FONTS).join(', ')}`);
  }
  const out = [];
  const families = Object.entries(FONTS).filter(([id]) => !ids || ids.includes(id)).map(([, f]) => f);
  for (const f of families) {
    for (const subset of f.subsets) {
      for (const weight of f.weights) {
        out.push({ family: f.family, weight, subset, path: `${f.dir}/${f.dir}-${subset}-${weight}-normal.woff2` });
      }
    }
  }
  return out;
}

/**
 * The @font-face rules for every shipped face.
 * @param {string} [base] URL of the engine/fonts/ folder; the default suits engine/fonts.css.
 *   Template iframes pass an absolute URL, since their documents have no useful base.
 * @param {string[]} [ids] font ids to declare; every shipped family by default
 * @returns {string}
 */
export function fontsCss(base = 'fonts/', ids) {
  const root = base.endsWith('/') ? base : `${base}/`;
  return fontFiles(ids)
    .map((f) => `@font-face {
  font-family: "${f.family}";
  font-style: normal;
  font-weight: ${f.weight};
  font-display: block;
  src: url("${root}${f.path}") format("woff2");
  unicode-range: ${RANGES[f.subset]};
}
`)
    .join('');
}

/**
 * The CSS font-family stack for a font id: the face, then the script fallbacks.
 * @param {string} id
 * @returns {string}
 */
export function fontStack(id) {
  const f = FONTS[id];
  if (!f || SCRIPT_FALLBACKS.includes(id)) {
    throw new Error(`unknown display font "${id}"; use one of ${Object.keys(FONTS).filter((k) => !SCRIPT_FALLBACKS.includes(k)).join(', ')}`);
  }
  return [f, ...SCRIPT_FALLBACKS.map((k) => FONTS[k])].map((x) => `"${x.family}"`).concat(f.generic).join(', ');
}
