// The strict print-safety and palette guards for flyer concepts: the engine's concept
// treatments (tests/concepts.test.mjs) and the comps not yet ported (tests/comps.test.mjs).
// Moved here from tests/comps.test.mjs so both hold every concept to one rule. Node only.
import { MASTER_ACCENTS } from '../../engine/profiles/ieee-master/accents.js';

/** The neutrals a concept may use besides its theme family. */
export const NEUTRALS = ['#FFFFFF', '#000000', '#75787B', '#F1F2F2', '#D6D7D7'];

/** Masks, blends and filters as CSS properties. */
export const BANNED_MOTION = /\b(mask|mix-blend-mode|filter)\s*:/;

// The brief's money words. "Rs" is anchored at a word start and may not be followed by a
// letter, so "Rs50,000" and "Rs." match while the "rs" inside "members" and "years" does not. "win" is the global constraint's word.
export const PRIZE_WORDS = /\$|\bRs(?![a-z])|LKR|cash|prize|\bwins?\b/i;

/** Every value of a theme family that is a hex colour, upper case, plus the neutrals. */
export function familyHexes(theme) {
  const out = new Set(NEUTRALS);
  for (const v of Object.values(theme)) {
    for (const x of [v].flat()) if (typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)) out.add(x.toUpperCase());
  }
  return out;
}

/**
 * The document with everything that is not markup or CSS removed, so the strict guards below
 * see style rules and attributes but never the flyer's words: HTML and CSS comments, every
 * text node outside <style> (copy, <title>, SVG <text>), and quoted url("...") strings (the
 * font file paths). What is left is the style blocks, the tags and their attributes.
 */
export function guardRegions(doc) {
  return doc
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/url\(\s*(["'])[^"']*\1\s*\)/g, 'url()')
    .replace(/(<style\b[^>]*>[\s\S]*?<\/style>)|>[^<]*(?=<)/gi, (m, style) => style ?? '>');
}

// Common CSS colour keywords. A named colour in a colour property is banned: the palette is
// hex only, and a keyword hides from the family check. currentColor, none, inherit, initial
// and unset are not in the list, so they stay legal. "transparent" is banned separately.
const NAMED_COLOURS = new Set(
  ('black white red green blue yellow orange purple pink brown grey gray silver gold maroon navy teal ' +
    'aqua cyan magenta fuchsia lime olive indigo violet coral crimson salmon khaki ivory beige tan ' +
    'turquoise lavender plum orchid azure bisque snow linen tomato chocolate firebrick skyblue ' +
    'steelblue slategray slategrey darkblue darkgreen darkred lightgray lightgrey lightblue ' +
    'lightgreen whitesmoke gainsboro').split(' '),
);
// Properties and presentation attributes that carry a colour.
const COLOUR_PROP =
  /(?<![\w-])(fill|stroke|stop-color|flood-color|lighting-color|color|caret-color|accent-color|(?:background|outline|text-decoration|column-rule|border(?:-(?:top|right|bottom|left))?)(?:-color)?)\s*[=:]\s*["']?([^;"'}]*)/gi;

// Each pattern bans one family of print-unsafe or off-palette forms; the label says which.
const STRICT_BANS = [
  ['mask', /mask/i],
  ['filter element or primitive', /<filter|<fe[A-Z]|feGaussian/],
  ['filter property or attribute', /filter\s*[=:]/i],
  ['hsl() or hsla() colour', /hsla?\s*\(/i],
  ['rgb() or rgba() colour', /rgba?\s*\(/i],
  ['color-mix', /color-mix/i],
  ['transparent keyword', /transparent/i],
  ['blend', /blend/i],
  ['drop-shadow', /drop-shadow/i],
  ['shadow', /shadow/i],
  ['blur', /blur\s*\(/i],
];

/**
 * Print-safety and colour problems in a document or fragment, as readable strings. Empty
 * means clean. Everything is read from guardRegions(doc). Opacity in any form (opacity, fill-,
 * stroke- or stop-opacity, as a CSS property or an SVG attribute) must be exactly 1. Colours
 * must be 3 or 6 digit hex, from the theme family or the neutrals.
 * @param {string} doc
 * @param {string} theme a MASTER_ACCENTS id
 */
export function printProblems(doc, theme) {
  const r = guardRegions(doc);
  const out = [];
  for (const [label, re] of STRICT_BANS) if (re.test(r)) out.push(label);
  for (const m of r.matchAll(/(?<![\w-])((?:(?:fill|stroke|stop|flood)-)?opacity)\s*[=:]\s*["']?([^"';}\s>/]*)/gi)) {
    if (!['1', '1.0', '100%'].includes(m[2])) out.push(`${m[1]} is not 1: "${m[2]}"`);
  }
  for (const m of r.matchAll(COLOUR_PROP)) {
    for (const word of m[2].toLowerCase().split(/[^a-z-]+/)) {
      if (NAMED_COLOURS.has(word)) out.push(`named colour "${word}" in ${m[1]}`);
    }
  }
  const allowed = familyHexes(MASTER_ACCENTS[theme]);
  for (const m of r.matchAll(/(?<!url\()(?<![&\w])#([0-9a-f]{3,8})(?![0-9a-z_-])/gi)) {
    const h = m[1];
    if (h.length !== 3 && h.length !== 6) out.push(`hex #${h} is ${h.length} digits (alpha or short form)`);
    else if (!allowed.has(`#${(h.length === 3 ? h.replace(/./g, '$&$&') : h).toUpperCase()}`)) {
      out.push(`hex #${h} is outside the ${theme} family`);
    }
  }
  return [...new Set(out)];
}

/** Snippets the strict guard must catch, one per banned form (the guard's negative cases). */
export const BANNED_SNIPPETS = {
  'svg opacity attribute': '<svg><rect opacity="0.4"/></svg>',
  'svg opacity zero': '<svg><rect opacity="0"/></svg>',
  'svg fill-opacity': '<svg><rect fill-opacity="0.5"/></svg>',
  'svg stroke-opacity': '<svg><path stroke-opacity=".5"/></svg>',
  'svg stop-opacity': '<svg><stop stop-opacity="0.2"/></svg>',
  'css opacity zero': '<style>.a { opacity: 0; }</style>',
  'css opacity percent': '<style>.a { opacity: 50%; }</style>',
  'css opacity decimal': '<style>.a { opacity: 0.5; }</style>',
  'filter attribute': '<svg><g filter="url(#f)"/></svg>',
  'filter element': '<svg><filter id="f"></filter></svg>',
  'feGaussianBlur': '<svg><feGaussianBlur stdDeviation="2"/></svg>',
  'css filter': '<style>.a { filter: grayscale(1); }</style>',
  'backdrop filter': '<style>.a { backdrop-filter: blur(4px); }</style>',
  'drop-shadow': '<style>.a { filter: drop-shadow(0 0 2px #000); }</style>',
  'box-shadow': '<style>.a { box-shadow: 0 2px 4px #000; }</style>',
  'text-shadow': '<style>.a { text-shadow: 0 1px #000; }</style>',
  'css blur': '<style>.a { filter: blur(2px); }</style>',
  'mask attribute': '<svg><g mask="url(#m)"/></svg>',
  'mask element': '<svg><mask id="m"></mask></svg>',
  'mask-image': '<style>.a { mask-image: linear-gradient(#000, #FFF); }</style>',
  'webkit mask-image': '<style>.a { -webkit-mask-image: none; }</style>',
  'hsla': '<style>.a { color: hsla(10, 50%, 50%, .5); }</style>',
  'hsl': '<style>.a { color: hsl(10, 50%, 50%); }</style>',
  'rgb space syntax': '<style>.a { color: rgb(0 0 0 / 50%); }</style>',
  'rgb': '<style>.a { color: rgb(0, 0, 0); }</style>',
  'rgba': '<style>.a { color: rgba(0, 0, 0, .5); }</style>',
  'color-mix': '<style>.a { color: color-mix(in srgb, #000, #FFF); }</style>',
  'transparent gradient': '<style>.a { background: linear-gradient(#000000, transparent); }</style>',
  'mix-blend-mode': '<style>.a { mix-blend-mode: multiply; }</style>',
  'blend attribute': '<svg><feBlend mode="multiply"/></svg>',
  '8 digit hex': '<style>.a { color: #772583CC; }</style>',
  '4 digit hex': '<style>.a { color: #7258; }</style>',
  'hex outside family': '<style>.a { color: #123456; }</style>',
  'named fill attribute': '<svg><rect fill="red"/></svg>',
  'named colour property': '<style>.a { color: navy; }</style>',
  'named background': '<style>.a { background: white; }</style>',
  'named in border shorthand': '<style>.a { border: 2px solid gold; }</style>',
};

/** A clean snippet the strict guard must pass: legal forms, and banned words only as copy. */
export const CLEAN_SNIPPET = '<style>.a { color: currentColor; fill: none; opacity: 1; stroke: #772583; background: #FFFFFF; }</style>' +
  '<svg><rect fill="#78BE20" opacity="1" fill-opacity="1" stroke="none"/><text fill="#FFF">filter, mask, transparent, red, rgba(0) and 50% opacity: 0.5</text></svg>';
