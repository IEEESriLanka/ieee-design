// The flyer concept comps (comps/flyer-concepts/) and their sheet harness
// (scripts/comp-sheet.mjs). Every test loops over CONCEPTS, so each concept added later is
// held to the same print-safety, dash, colour and copy rules without new tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONCEPTS, seedVariant, fnv1a32 } from '../comps/flyer-concepts/index.js';
import { compCtx, loadCopy, wrapComp } from '../scripts/comp-sheet.mjs';
import { stubSpec } from '../comps/flyer-concepts/event-pass.js';
import { alsoLine, backdropCore, contrast, darkGlow, featuredAward, initials, inkOn, leadTone, softInk, sparkInk, themeHex, whiteStops } from '../comps/flyer-concepts/parts.js';
import { haloInks } from '../comps/flyer-concepts/halo-portrait.js';
import { quoteInks } from '../comps/flyer-concepts/quote.js';
import { galleryInks, galleryLayout } from '../comps/flyer-concepts/gallery-wall.js';
import { medalInks, medalLayout } from '../comps/flyer-concepts/medal.js';
import { wallInks, wallLayout } from '../comps/flyer-concepts/photo-wall.js';
import { sheetFrames, sheetInks, stripSpec } from '../comps/flyer-concepts/contact-sheet.js';
import { routeStops, routeInk } from '../comps/flyer-concepts/route.js';
import { cardInks } from '../comps/flyer-concepts/floating-cards.js';
import { bandInks } from '../comps/flyer-concepts/photo-cover.js';
import { splitSpec } from '../comps/flyer-concepts/split.js';
import { MASTER_ACCENTS } from '../engine/profiles/ieee-master/accents.js';
import { PRINT_FORBIDDEN_PATTERNS } from '../web/standards.js';
import { findDashes } from '../scripts/dash-guard.mjs';
import { ROOT } from './helpers/samples.mjs';

const THEMES = ['yp', 'wie', 'sight', 'lm'];
const TEMPLATES = ['event', 'person', 'award', 'recap'];
const FIELDS = ['id', 'name', 'idea', 'templates', 'ground', 'needs', 'variants', 'css', 'render'];
const NEUTRALS = ['#FFFFFF', '#000000', '#75787B', '#F1F2F2', '#D6D7D7'];
const BANNED_MOTION = /\b(mask|mix-blend-mode|filter)\s*:/;
// The brief's money words. "Rs" is anchored at a word start and may not be followed by a
// letter, so "Rs50,000" and "Rs." match while the "rs" inside "members" and "years" does not. "win" is the global constraint's word.
const PRIZE_WORDS = /\$|\bRs(?![a-z])|LKR|cash|prize|\bwins?\b/i;

/** Every value of a theme family that is a hex colour, upper case. */
function familyHexes(theme) {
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
];

/**
 * Print-safety and colour problems in a comp document, as readable strings. Empty means
 * clean. Everything is read from guardRegions(doc). Opacity in any form (opacity, fill-,
 * stroke- or stop-opacity, as a CSS property or an SVG attribute) must be exactly 1. Colours
 * must be 3 or 6 digit hex, from the theme family or the neutrals.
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

/** Every comp document: concept x template x theme x variant. */
function* everyComp() {
  for (const concept of CONCEPTS) {
    for (const template of concept.templates) {
      for (const theme of THEMES) {
        for (const ground of concept.ground === 'both' ? ['dark', 'light'] : [undefined]) {
          for (let variant = 0; variant < concept.variants; variant += 1) {
            const ctx = compCtx(concept, { template, theme, variant, ground });
            yield { concept, template, theme, variant, ground: ctx.ground, doc: wrapComp(concept, ctx) };
          }
        }
      }
    }
  }
}

test('there is at least one concept, and spotlight comes first', () => {
  assert.ok(CONCEPTS.length >= 1);
  assert.equal(CONCEPTS[0].id, 'spotlight');
  assert.equal(new Set(CONCEPTS.map((c) => c.id)).size, CONCEPTS.length, 'concept ids are unique');
});

test('every concept has every field', () => {
  for (const c of CONCEPTS) {
    for (const f of FIELDS) assert.ok(Object.hasOwn(c, f), `${c.id ?? '?'} lacks ${f}`);
    assert.match(c.id, /^[a-z][a-z0-9-]*$/);
    for (const f of ['name', 'idea', 'css']) assert.ok(typeof c[f] === 'string' && c[f].trim(), `${c.id}.${f} is text`);
    assert.ok(Array.isArray(c.templates) && c.templates.length > 0, `${c.id}.templates`);
    for (const t of c.templates) assert.ok(TEMPLATES.includes(t), `${c.id} template ${t}`);
    assert.ok(['dark', 'light', 'both'].includes(c.ground), `${c.id}.ground`);
    assert.ok(Array.isArray(c.needs), `${c.id}.needs`);
    assert.ok(Number.isInteger(c.variants) && c.variants >= 2, `${c.id}.variants >= 2`);
    assert.equal(typeof c.render, 'function', `${c.id}.render`);
  }
});

test('wrapComp writes the fonts, the theme variables, the starter, the concept and the flyer', () => {
  const starter = readFileSync(join(ROOT, 'comps/flyer-concepts/starter.css'), 'utf8');
  for (const concept of CONCEPTS) {
    const ctx = compCtx(concept, { template: concept.templates[0], theme: 'wie', variant: 0 });
    const doc = wrapComp(concept, ctx);
    assert.match(doc, /^<!doctype html>/i);
    assert.match(doc, /@font-face \{\s*font-family: "Open Sans";/);
    assert.match(doc, /:root \{ --w: 1080px; --h: 1350px; --t-primary: #772583;/);
    const iStarter = doc.indexOf(starter.trim());
    const iConcept = doc.indexOf(concept.css.trim());
    const iFlyer = doc.indexOf(`<div class="flyer g-${ctx.ground}">`);
    assert.ok(iStarter > 0 && iConcept > iStarter && iFlyer > iConcept, `${concept.id}: starter, concept css, flyer in order`);
  }
});

test('every comp is print safe and on palette in every unit theme and variant', () => {
  let n = 0;
  for (const { concept, template, theme, variant, doc } of everyComp()) {
    const where = `${concept.id} ${template} ${theme} v${variant}`;
    for (const { name, re } of PRINT_FORBIDDEN_PATTERNS) assert.doesNotMatch(doc, re, `${where}: ${name}`);
    assert.doesNotMatch(doc, BANNED_MOTION, `${where}: mask, blend or filter`);
    assert.deepEqual(printProblems(doc, theme), [], `${where}: strict print and colour guard`);
    assert.deepEqual(findDashes(doc), [], `${where}: em or en dash`);
    n += 1;
  }
  assert.ok(n >= 16, `checked ${n} comps`);
});

test('the comp copy covers every theme and template, and award copy names no prizes', () => {
  const copy = loadCopy();
  for (const theme of [...THEMES, 'teal']) {
    assert.ok(copy[theme], `copy for ${theme}`);
    for (const t of TEMPLATES) assert.ok(copy[theme][t], `copy for ${theme} ${t}`);
    assert.doesNotMatch(JSON.stringify(copy[theme].award), PRIZE_WORDS, `${theme} award copy`);
  }
  assert.deepEqual(findDashes(JSON.stringify(copy)), []);
});

test('the comp copy uses only sample assets', () => {
  const copy = JSON.stringify(loadCopy());
  for (const [, path] of copy.matchAll(/"([^"]+\.(?:png|jpe?g|svg|webp))"/gi)) {
    assert.match(path, /^samples\/assets\/[\w.-]+$/, path);
  }
});

test('the seed is stable', () => {
  // FNV-1a 32-bit reference values.
  assert.equal(fnv1a32(''), 0x811c9dc5);
  assert.equal(fnv1a32('a'), 0xe40c292c);
  assert.equal(fnv1a32('foobar'), 0xbf9cf968);
  const brief = { title: 'YP Career Clinic 2027', template: 'event', palette: 'yp' };
  for (const variants of [2, 3, 4, 7]) {
    const first = seedVariant(brief, variants);
    for (let i = 0; i < 5; i += 1) assert.equal(seedVariant({ ...brief }, variants), first);
    assert.ok(Number.isInteger(first) && first >= 0 && first < variants, `${first} in [0, ${variants})`);
    assert.equal(first, fnv1a32(`${brief.title}|${brief.template}|${brief.palette}`) % variants);
  }
});

test('the site build does not ship the comps', () => {
  for (const f of ['site/build.mjs', 'vite.config.js']) {
    assert.doesNotMatch(readFileSync(join(ROOT, f), 'utf8'), /comps/, `${f} mentions comps`);
  }
});

test('the strict guard passes the real comps and a clean snippet', () => {
  assert.ok([...everyComp()].length >= 16);
  const clean = '<style>.a { color: currentColor; fill: none; opacity: 1; stroke: #772583; background: #FFFFFF; }</style>' +
    '<svg><rect fill="#78BE20" opacity="1" fill-opacity="1" stroke="none"/><text fill="#FFF">filter, mask, transparent, red, rgba(0) and 50% opacity: 0.5</text></svg>';
  assert.deepEqual(printProblems(clean, 'wie'), []);
  assert.deepEqual(guardRegions('<p>filter mask</p><!-- blend --><style>/* mask */ a{}</style>'), '<p></p><style> a{}</style>');
});

test('the strict guard catches each banned form', () => {
  const bad = {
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
  for (const [name, snippet] of Object.entries(bad)) {
    assert.ok(printProblems(snippet, 'wie').length > 0, `not caught: ${name}`);
  }
});

test('the award money regex matches Rs forms but not words that contain rs', () => {
  for (const hit of ['Rs50,000', 'Rs. 5000', 'RS 100', 'rs50', 'LKR 100', '$5']) assert.match(hit, PRIZE_WORDS, hit);
  for (const miss of ['members', 'years', 'Offers', 'Our partners']) assert.doesNotMatch(miss, PRIZE_WORDS, miss);
});

test('event pass: the stub label colour holds AA on the stub ground, for every theme', () => {
  for (const id of ['yp', 'wie', 'sight', 'lm', 'teal']) {
    const spec = stubSpec(MASTER_ACCENTS[id]);
    assert.ok(contrast(spec.ground, spec.label) >= 4.5, `${id}: label ${spec.label} on ${spec.ground} is ${contrast(spec.ground, spec.label).toFixed(2)}`);
    assert.ok(contrast(spec.ground, '#FFFFFF') >= 4.5, `${id}: white on ${spec.ground}`);
  }
});

test('big date renders with no date and with an odd date, without a gap or a stray word', () => {
  const concept = CONCEPTS.find((c) => c.id === 'big-date');
  const ctx = compCtx(concept, { template: 'event', theme: 'wie', variant: 0 });
  for (const date of [undefined, '', 'TBC']) {
    for (const variant of [0, 1, 2, 3]) {
      for (const ground of ['dark', 'light']) {
        const copy = { ...ctx.copy };
        if (date === undefined) delete copy.date;
        else copy.date = date;
        let out;
        assert.doesNotThrow(() => { out = concept.render({ ...ctx, copy, variant, ground }); }, `date ${date}`);
        assert.doesNotMatch(out, /undefined|NaN/, `date ${date} variant ${variant}`);
        assert.doesNotMatch(out, /<p class="(bd-m|bd-y|label)"[^>]*>\s*<\/p>/, `blank line for date ${date}`);
      }
    }
  }
});

const ALL_THEMES = ['yp', 'wie', 'sight', 'lm', 'teal'];
const aa = (a, b, where) => assert.ok(contrast(a, b) >= 4.5, `${where}: ${b} on ${a} is ${contrast(a, b).toFixed(2)}`);

test('inkOn picks the first ink that holds on every ground, else the best one', () => {
  assert.equal(inkOn(['#FFFFFF'], ['#D6D7D7', '#000000']), '#000000');
  assert.equal(inkOn(['#FFFFFF', '#F1F2F2'], ['#75787B', '#000000']), '#000000');
  assert.equal(inkOn(['#000000'], ['#333333', '#D6D7D7']), '#D6D7D7');
  assert.equal(inkOn(['#FFFFFF'], ['#F1F2F2', '#D6D7D7']), '#D6D7D7', 'none holds: the best one');
});

test('route, floating cards, photo cover and split: theme-coloured type holds AA in every theme', () => {
  for (const id of ALL_THEMES) {
    const t = MASTER_ACCENTS[id];
    for (const g of ['#FFFFFF', t.glowLight[0]]) aa(g, routeInk(t), `${id} route ink`);
    const ink = cardInks(t);
    for (const g of [t.tint10, t.glowLight[0]]) aa(g, ink.tone, `${id} floating title tone`);
    aa('#FFFFFF', ink.label, `${id} floating card label`);
    const lit = darkGlow(t).hex;
    for (const g of [t.deep, lit]) aa(g, '#FFFFFF', `${id} white on the dark glow`);
    for (const g of [t.deep, lit]) aa(g, ink.dark, `${id} feature card label`);
    for (const g of [t.deep, lit]) aa(g, bandInks(t).tone, `${id} photo cover band tone`);
    for (const tone of [routeInk(t), ink.tone]) {
      const lead = leadTone(t, tone) === 'deep' ? t.deep : t.footerDark;
      assert.notEqual(lead, tone, `${id} two-tone title has two tones`);
      for (const g of ['#FFFFFF', t.tint10, t.glowLight[0]]) aa(g, lead, `${id} title lead tone`);
    }
    const sp = splitSpec(t);
    assert.notEqual(sp.top, sp.foot, `${id} split has two colours`);
    aa(sp.top, '#FFFFFF', `${id} split title`);
    aa(sp.top, sp.tone, `${id} split title tone`);
    for (const g of [sp.foot, lit]) aa(g, '#FFFFFF', `${id} split foot type`);
    for (const g of [sp.foot, lit]) aa(g, sp.label, `${id} split foot label`);
  }
});

test('route stops: the highlights, padded with the venue and the time, capped at the variant', () => {
  const base = { venue: 'Hall', time: '6 pm', highlights: ['a', 'b', 'c'] };
  assert.deepEqual(routeStops(base, 3).map((s) => s.text), ['a', 'b', 'c']);
  assert.deepEqual(routeStops(base, 4).map((s) => s.text), ['a', 'b', 'c', 'Hall']);
  assert.deepEqual(routeStops({ ...base, highlights: ['a', 'b'] }, 4).map((s) => s.text), ['a', 'b', 'Hall', '6 pm']);
  assert.deepEqual(routeStops({ ...base, highlights: ['a', 'b', 'c', 'd', 'e'] }, 4).map((s) => s.text), ['a', 'b', 'c', 'd']);
  assert.deepEqual(routeStops({ ...base, highlights: ['a', ' ', null, 'b'] }, 3).map((s) => s.text), ['a', 'b', 'Hall']);
  assert.deepEqual(routeStops({}, 3), []);
});

test('the new event concepts render odd copy without a throw, a stray word or an empty line', () => {
  const odd = [
    {},
    { date: undefined },
    { date: '' },
    { date: 'TBC' },
    { highlights: [] },
    { highlights: ['Only one'] },
    { highlights: ['One', 'Two'] },
    { highlights: ['One', 'Two', 'Three', 'Four', 'Five'] },
    { qr: '', photo: '' },
    { cta: '', link: '', time: '', venue: '' },
    { description: '' },
  ];
  for (const id of ['route', 'floating-cards', 'photo-cover', 'split']) {
    const concept = CONCEPTS.find((c) => c.id === id);
    assert.ok(concept, `${id} is registered`);
    for (const theme of ALL_THEMES) {
      const ctx = compCtx(concept, { template: 'event', theme, variant: 0 });
      for (const change of odd) {
        const copy = { ...ctx.copy, ...change };
        for (const [k, v] of Object.entries(change)) if (v === undefined) delete copy[k];
        for (let variant = 0; variant < concept.variants; variant += 1) {
          const where = `${id} ${theme} v${variant} ${JSON.stringify(change)}`;
          let out;
          assert.doesNotThrow(() => { out = concept.render({ ...ctx, copy, variant }); }, where);
          assert.doesNotMatch(out, /undefined|NaN|null/, where);
          assert.doesNotMatch(out, /<(p|b|span)( class="[^"]*")?( style="[^"]*")?>\s*<\/\1>/, `${where}: empty text element`);
          assert.deepEqual(printProblems(out, theme), [], `${where}: print guard`);
        }
      }
    }
  }
});

test('the concepts are in the spec order', () => {
  assert.deepEqual(CONCEPTS.map((c) => c.id), ['spotlight', 'event-pass', 'big-date', 'cover-story', 'blueprint', 'route', 'floating-cards', 'photo-cover', 'split', 'halo-portrait', 'quote', 'gallery-wall', 'medal', 'photo-wall', 'contact-sheet']);
});

test('halo portrait, quote and gallery wall: every text colour holds AA on its ground in every theme', () => {
  for (const id of ALL_THEMES) {
    const t = MASTER_ACCENTS[id];
    // Halo: white and the soft ink on the deep and on every stop of the halo the copy can meet.
    const h = haloInks(t);
    const stops = [t.deep, h.glow.hex, ...[h.glow.mid].map((n) => (n === 'deep' ? t.deep : t.glowDark[Number(n.split('-').pop())]))];
    for (const g of stops) {
      aa(g, '#FFFFFF', `${id} halo white`);
      aa(g, h.soft, `${id} halo soft ink`);
    }
    assert.ok(['third', 'second', 'white'].includes(h.spark), `${id} halo sparkle`);
    // Quote: the two tones on the white page, the labels on the page and the tint band.
    const q = quoteInks(t);
    const qLead = leadTone(t, q.tone) === 'deep' ? t.deep : t.footerDark;
    assert.notEqual(qLead, q.tone, `${id} quote has two tones`);
    for (const ink of [q.tone, qLead, t.deep]) aa('#FFFFFF', ink, `${id} quote type`);
    for (const g of ['#FFFFFF', t.tint10]) {
      aa(g, q.label, `${id} quote label`);
      aa(g, t.deep, `${id} quote name and facts`);
    }
    // Gallery: the hero's two tones on the white lower wall; the labels on the wall's tint,
    // the picture light (white) and the plate (white); the plate name in the deep.
    const gw = galleryInks(t);
    const gLead = leadTone(t, gw.tone) === 'deep' ? t.deep : t.footerDark;
    assert.notEqual(gLead, gw.tone, `${id} gallery hero has two tones`);
    for (const ink of [gw.tone, gLead]) aa('#FFFFFF', ink, `${id} gallery hero`);
    for (const g of ['#FFFFFF', t.tint10]) aa(g, gw.label, `${id} gallery label`);
    aa('#FFFFFF', t.deep, `${id} gallery plate name`);
    // A monogram (no photo) is white on the portrait backdrop's bright centre and on the deep.
    const core = backdropCore(t) === 'primary' ? t.primary : t.glowDark[Number(backdropCore(t).split('-').pop())];
    for (const g of [core, t.deep]) aa(g, '#FFFFFF', `${id} monogram on the portrait backdrop`);
  }
});

test('the accents of halo portrait, quote and gallery wall show on their grounds in every theme', () => {
  for (const id of ALL_THEMES) {
    const t = MASTER_ACCENTS[id];
    // The halo arc on the deep, the quote mark on white, the nameplate rule on white.
    assert.ok(contrast(t.second, t.deep) >= 2, `${id} halo arc on the deep: ${contrast(t.second, t.deep).toFixed(2)}`);
    assert.ok(contrast(t.second, '#FFFFFF') >= 2, `${id} quote mark and plate rule on white: ${contrast(t.second, '#FFFFFF').toFixed(2)}`);
    if (haloInks(t).spark === 'third') assert.ok(contrast(t.third, t.deep) >= 2.2, `${id} halo sparkle`);
    if (haloInks(t).spark === 'second') assert.ok(contrast(t.second, t.deep) >= 3, `${id} halo sparkle in the second`);
  }
});

test('featuredAward: the first award is the hero, the rest are listed, the title falls back', () => {
  const copy = { title: 'Example Awards 2026', awards: [{ award: 'A', recipient: 'Ana Sample' }, { award: 'B', recipient: 'Ben' }, { award: 'C' }], photo: 'p.png' };
  assert.deepEqual(featuredAward(copy), { award: 'A', recipient: 'Ana Sample', photo: 'p.png', others: ['B, Ben', 'C'], year: '2026', label: 'Example Awards 2026' });
  assert.equal(featuredAward({ ...copy, awards: [{ award: 'A', photo: 'own.png' }] }).photo, 'own.png');
  assert.deepEqual(featuredAward({ title: 'Example Awards', awards: [] }), { award: 'Example Awards', recipient: '', photo: '', others: [], year: '', label: '' });
  assert.deepEqual(featuredAward({ awards: [null, { award: ' ' }, { recipient: 'Only' }] }).recipient, 'Only');
  assert.equal(featuredAward({}).award, '');
  assert.equal(alsoLine(['a', 'b', 'c']), 'a  ·  b  ·  c');
  assert.equal(alsoLine(['a', 'b', 'c', 'd']), 'a  ·  b  ·  and 2 more');
  assert.equal(alsoLine([]), '');
});

test('initials: first and last word, titles dropped, empty without letters', () => {
  assert.equal(initials('Dr. Amaya Sample'), 'AS');
  assert.equal(initials('Prof. Morgan Example'), 'ME');
  assert.equal(initials('The Example Rover Team'), 'ET');
  assert.equal(initials('Nimal'), 'N');
  assert.equal(initials('Dr.'), 'D');
  assert.equal(initials(''), '');
  assert.equal(initials(undefined), '');
  assert.equal(initials('2026'), '');
});

test('gallery wall: the plate grows with a long name and the rail stays under it', () => {
  for (const landscape of [false, true]) {
    const short = galleryLayout(landscape, false, 'Ana Sample');
    const long = galleryLayout(landscape, false, 'Professor Emeritus Wickramasinghe Arachchige Don Example Samplename');
    assert.ok(long.plate.h > short.plate.h, 'a long name makes a taller plate');
    for (const l of [short, long]) assert.ok(l.rail >= l.plate.bottom + 30, `rail ${l.rail} under plate ${l.plate.bottom}`);
    assert.equal(galleryLayout(landscape, false, '').plate.h, 0, 'no name, no plate');
    const beside = galleryLayout(landscape, true, 'Ana Sample', true);
    assert.equal(beside.plate.bottom, beside.frame.y + beside.frame.h, 'the label stands on the frame foot');
    assert.ok(beside.plate.top > beside.frame.y, 'the label is shorter than the frame');
  }
});

test('halo portrait, quote and gallery wall render odd copy without a throw, a stray word or an empty line', () => {
  const LONG_NAME = 'Professor Emeritus Wickramasinghe Arachchige Don Example Samplename';
  const LONG_AWARD = 'Outstanding Contribution to Humanitarian Engineering and Sustainable Community Development in Rural Sri Lanka';
  const person = [
    {},
    { photo: '' },
    { photo: undefined },
    { date: '' },
    { date: undefined },
    { date: 'TBC' },
    { name: LONG_NAME },
    { name: '' },
    { quote: '' },
    { quote: undefined },
    { quote: '', topic: '' },
    { quote: 'Short.' },
    { quote: 'One sentence with no break at all that keeps on going for a good long while before it stops' },
    { quote: 'Twenty years on, the lesson is the same, build with people and not for them, and listen first.' },
    { role: '', affiliation: '' },
    { role: 'Chief Engineer for Distribution Planning and Network Modernisation, Example Power Board' },
    { time: '', venue: '', eventTitle: '' },
    { kicker: '' },
    { topic: '' },
    { unit: '', web: '' },
  ];
  const award = [
    {},
    { photo: '' },
    { year: '' },
    { year: '', title: 'Chapter Awards' },
    { awards: [] },
    { awards: [], title: '' },
    { awards: [{ award: 'Volunteer of the Year', recipient: 'Ana Sample' }] },
    { awards: [{ award: LONG_AWARD, recipient: LONG_NAME }] },
    { awards: [{ award: 'A', recipient: 'Ana' }, { award: 'B', recipient: 'Ben' }, { award: 'C', recipient: 'Cal' }, { award: 'D', recipient: 'Dee' }] },
    { awards: [{ award: 'Solo Award' }] },
    { awards: [{ recipient: 'Only A Name' }] },
    { awards: [{ award: 'Solo Award' }], awardingBody: '' },
    { kicker: '', awardingBody: '' },
    { title: '' },
    { unit: '', web: '' },
  ];
  const EMPTY = /<(p|b|span|em|h1|blockquote)( class="[^"]*")?( style="[^"]*")?>\s*<\/\1>/;
  for (const id of ['halo-portrait', 'quote', 'gallery-wall']) {
    const concept = CONCEPTS.find((c) => c.id === id);
    assert.ok(concept, `${id} is registered`);
    for (const template of concept.templates) {
      for (const theme of ALL_THEMES) {
        const ctx = compCtx(concept, { template, theme, variant: 0 });
        for (const change of template === 'award' ? award : person) {
          const copy = { ...ctx.copy, ...change };
          for (const [k, v] of Object.entries(change)) if (v === undefined) delete copy[k];
          for (let variant = 0; variant < concept.variants; variant += 1) {
            const where = `${id} ${template} ${theme} v${variant} ${JSON.stringify(change).slice(0, 80)}`;
            let out;
            assert.doesNotThrow(() => { out = concept.render({ ...ctx, copy, variant }); }, where);
            assert.doesNotMatch(out, /undefined|NaN|null|Infinity/, where);
            assert.doesNotMatch(out, EMPTY, `${where}: empty text element`);
            assert.deepEqual(printProblems(out, theme), [], `${where}: print guard`);
            assert.deepEqual(findDashes(out), [], `${where}: dash`);
          }
        }
      }
    }
  }
});

test('award renders put the award name before the recipient, larger, and name no prize', () => {
  for (const id of ['halo-portrait', 'gallery-wall', 'medal']) {
    const concept = CONCEPTS.find((c) => c.id === id);
    for (const theme of ALL_THEMES) {
      for (let variant = 0; variant < concept.variants; variant += 1) {
        const ctx = compCtx(concept, { template: 'award', theme, variant });
        const out = concept.render(ctx);
        const a = ctx.copy.awards[0];
        const hero = /<h1 class="hero [^"]*" style="font-size: (\d+)px">([\s\S]*?)<\/h1>/.exec(out);
        assert.ok(hero, `${id} ${theme} v${variant}: a hero`);
        assert.equal(hero[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), a.award, `${id} ${theme}: the hero is the award name`);
        const rec = new RegExp(`font-size: (\\d+)px">${a.recipient.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<`).exec(out);
        assert.ok(rec, `${id} ${theme}: recipient shown`);
        assert.ok(Number(rec[1]) < Number(hero[1]), `${id} ${theme}: the recipient (${rec[1]} px) is smaller than the award (${hero[1]} px)`);
        assert.doesNotMatch(out.replace(/<style[\s\S]*?<\/style>/g, ''), PRIZE_WORDS, `${id} ${theme}: no prize words`);
      }
    }
  }
});

test('medal, photo wall and contact sheet: every text colour holds AA on its ground in every theme', () => {
  for (const id of ALL_THEMES) {
    const t = MASTER_ACCENTS[id];
    // Medal: white and the soft ink on the deep and the glow; the year on the medal's face;
    // the band's words on the deep enamel.
    const m = medalInks(t);
    for (const g of m.stops) {
      aa(g, '#FFFFFF', `${id} medal white`);
      aa(g, m.soft, `${id} medal soft ink`);
    }
    for (const g of ['#FFFFFF', t.tint10, t.tint20]) aa(g, m.face, `${id} medal year`);
    aa(t.deep, t.onDark, `${id} medal band words`);
    // Photo wall: the tile's white and soft type on the deep and every shade of its light.
    const w = wallInks(t);
    for (const g of w.stops) {
      aa(g, '#FFFFFF', `${id} wall tile white`);
      aa(g, w.soft, `${id} wall tile soft ink`);
    }
    // Contact sheet: the title's two tones and the labels on the light table, the deep on
    // the designed frames, the frame numbers on the film.
    const s = sheetInks(t);
    const lead = leadTone(t, s.tone) === 'deep' ? t.deep : t.footerDark;
    assert.notEqual(lead, s.tone, `${id} contact sheet title has two tones`);
    for (const g of s.grounds) {
      for (const ink of [s.tone, s.label, lead, t.deep]) aa(g, ink, `${id} contact sheet type`);
    }
    aa('#FFFFFF', s.tone, `${id} contact sheet "Thank you" frame`);
    aa('#FFFFFF', t.deep, `${id} contact sheet date frame`);
    aa(t.deep, s.edge, `${id} contact sheet frame numbers`);
  }
});

test('the accents of medal, photo wall and contact sheet show on their grounds in every theme', () => {
  for (const id of ALL_THEMES) {
    const t = MASTER_ACCENTS[id];
    const m = medalInks(t);
    // The ribbon on the deep; its stripe on the ribbon.
    assert.ok(contrast(t.second, t.deep) >= 2, `${id} medal ribbon on the deep: ${contrast(t.second, t.deep).toFixed(2)}`);
    const stripe = m.stripe === 'third' ? t.third : '#FFFFFF';
    assert.ok(contrast(stripe, t.second) >= 1.5, `${id} ribbon stripe on the ribbon: ${contrast(stripe, t.second).toFixed(2)}`);
    // The wall's rule sits on the dark side of the tile, between the mid shade and the deep.
    const w = wallInks(t);
    for (const g of [t.deep, w.mid]) assert.ok(contrast(t.second, g) >= 1.6, `${id} wall rule on ${g}: ${contrast(t.second, g).toFixed(2)}`);
    // The grease-pencil loop on the film.
    assert.ok(contrast(t.second, t.deep) >= 2, `${id} contact sheet loop on the film`);
    if (m.spark === 'third') assert.ok(contrast(t.third, t.deep) >= 2.2, `${id} medal sparkle`);
    if (m.spark === 'second') assert.ok(contrast(t.second, t.deep) >= 3, `${id} medal sparkle in the second`);
  }
});

test('medal: the detail stands clear of the copy in every variant', () => {
  for (let v = 0; v < 4; v += 1) {
    const d = medalLayout(v);
    assert.equal(d.kind, v % 2 ? 'rosette' : 'medal');
    assert.equal(d.beside, v >= 2);
    const bottom = d.kind === 'medal' ? d.cy + d.R : d.cy + d.R * 1.5;
    if (d.beside) assert.ok(d.copy.x + d.copy.w <= d.cx - d.R - 30, `v${v}: the column ends left of the detail`);
    else assert.ok(d.copy.top >= bottom + 30, `v${v}: the copy starts under the detail`);
    if (d.ribbon) assert.equal(d.cy, d.ribbon.y0 + d.ribbon.h + d.ribbon.v + 16 + d.R, `v${v}: the medal hangs from its ribbon`);
  }
});

test('photo wall: justified rows fill the flyer, photos are used once, nothing is squashed', () => {
  for (const rows of [2, 3]) {
    for (const first of [true, false]) {
      for (let n = 0; n <= 10; n += 1) {
        const where = `${rows} rows, tile ${first ? 'first' : 'last'}, ${n} photos`;
        const { tile, frames } = wallLayout(n, rows, first);
        assert.equal(frames.length, Math.min(n, 8), `${where}: one frame a photo, at most 8`);
        assert.deepEqual(frames.map((f) => f.photo), frames.map((_, i) => i), `${where}: each photo once, in order`);
        const boxes = [tile, ...frames];
        // Every row spans the width exactly, with one gap between neighbours, at one height.
        const byRow = new Map();
        for (const b of boxes) byRow.set(b.y, [...(byRow.get(b.y) ?? []), b]);
        let covered = 0;
        for (const [y, row] of byRow) {
          row.sort((a, b) => a.x - b.x);
          assert.equal(row[0].x, 0, `${where}: row ${y} starts at the left edge`);
          assert.equal(row.at(-1).x + row.at(-1).w, 1080, `${where}: row ${y} ends at the right edge`);
          for (let i = 1; i < row.length; i += 1) assert.equal(row[i].x, row[i - 1].x + row[i - 1].w + 8, `${where}: row ${y} gap`);
          assert.equal(new Set(row.map((b) => b.h)).size, 1, `${where}: row ${y} has one height`);
          covered += row[0].h;
        }
        assert.equal(covered + (byRow.size - 1) * 8, 1350, `${where}: the rows fill the height`);
        assert.equal(tile.y === 0, first || !frames.length, `${where}: the tile is first or last`);
        if (tile.band) assert.ok(tile.h >= 480, `${where}: a band is tall enough for its copy`);
        else assert.ok(tile.h >= 480 && tile.w >= 560, `${where}: a tile is big enough for its copy`);
        for (const f of frames) {
          const ratio = f.w / f.h;
          assert.ok(n < 4 || (ratio > 0.6 && ratio < 2.6), `${where}: frame ${f.photo} is ${f.w} x ${f.h}`);
        }
      }
    }
  }
  // Fewer rows when there are few photos.
  assert.equal(new Set(wallLayout(3, 3, true).frames.map((f) => f.y)).size, 1);
  assert.equal(new Set(wallLayout(4, 3, true).frames.map((f) => f.y)).size, 2);
});

test('contact sheet: frames past the photos are designed, never a repeated photo', () => {
  const p = (n) => Array.from({ length: n }, (_, i) => `p${i}.png`);
  assert.deepEqual(sheetFrames(p(6), 6).map((f) => f.kind), Array(6).fill('photo'));
  assert.deepEqual(sheetFrames(p(6), 8).map((f) => f.kind), [...Array(6).fill('photo'), 'thanks', 'date']);
  assert.deepEqual(sheetFrames(p(5), 6).map((f) => f.kind), [...Array(5).fill('photo'), 'thanks']);
  assert.deepEqual(sheetFrames([], 6).map((f) => f.kind), ['thanks', 'date', 'blank', 'blank', 'blank', 'blank']);
  assert.deepEqual(sheetFrames(p(10), 8).map((f) => f.src), p(8));
  assert.deepEqual(sheetFrames(['a.png', '', null, ' ', 'b.png'], 6).filter((f) => f.kind === 'photo').map((f) => f.src), ['a.png', 'b.png']);
  for (const cols of [3, 4]) {
    for (const n of [0, 1, 3, 5, 6, 7, 8, 12]) {
      const srcs = sheetFrames(p(n), cols * 2).filter((f) => f.kind === 'photo').map((f) => f.src);
      assert.equal(new Set(srcs).size, srcs.length, `${cols} x 2, ${n} photos: no photo twice`);
    }
    const s = stripSpec(cols);
    assert.ok(s.x0 >= 40 && s.x0 + cols * s.fw + (cols - 1) * s.gap <= 1040, `${cols} x 2 frames sit inside the sheet`);
    assert.equal(s.fh, Math.round((s.fw * 2) / 3), `${cols} x 2 frames are 3:2`);
  }
});

test('medal, photo wall and contact sheet render odd copy without a throw, a stray word or an empty line', () => {
  const LONG_NAME = 'Professor Emeritus Wickramasinghe Arachchige Don Example Samplename';
  const LONG_AWARD = 'Outstanding Contribution to Humanitarian Engineering and Sustainable Community Development in Rural Sri Lanka';
  const LONG_TITLE = 'International Conference on Sustainable Power and Energy Systems for Developing Regions 2027';
  // Distinct paths, so a photo shown twice is caught even past the six sample photos.
  const photos = (n) => Array.from({ length: n }, (_, i) => `samples/assets/photo-${(i % 6) + 1}.png?n=${i}`);
  const award = [
    {},
    { year: '' },
    { year: '', title: 'Chapter Awards' },
    { awards: [] },
    { awards: [], title: '' },
    { awards: [{ award: 'Volunteer of the Year', recipient: 'Ana Sample' }] },
    { awards: [{ award: LONG_AWARD, recipient: LONG_NAME }] },
    { awards: [{ award: 'A', recipient: 'Ana' }, { award: 'B', recipient: 'Ben' }, { award: 'C', recipient: 'Cal' }, { award: 'D', recipient: 'Dee' }] },
    { awards: [{ award: 'Solo Award' }] },
    { awards: [{ recipient: 'Only A Name' }] },
    { kicker: '', awardingBody: '' },
    { awardingBody: 'IEEE Power and Energy Society and the IEEE Industry Applications Society Joint Chapter' },
    { title: '' },
    { unit: '', web: '' },
  ];
  const recap = [
    {},
    { photos: [] },
    { photos: undefined },
    { photos: photos(1) },
    { photos: photos(2) },
    { photos: photos(3) },
    { photos: photos(4) },
    { photos: photos(5) },
    { photos: photos(7) },
    { photos: photos(8) },
    { photos: photos(11) },
    { photos: ['', null, 'samples/assets/photo-1.png'] },
    { date: '' },
    { date: undefined },
    { date: 'TBC' },
    { thanks: '' },
    { thanks: 'Thank you to every volunteer, speaker, mentor, sponsor and member who gave their time, their tools and their weekend to make this day happen for the school and the village.' },
    { title: LONG_TITLE },
    { title: '' },
    { title: '', date: '', thanks: '', photos: [] },
    { unit: '', web: '' },
  ];
  const EMPTY = /<(p|b|span|em|h1|blockquote)( class="[^"]*")?( style="[^"]*")?>\s*<\/\1>/;
  for (const id of ['medal', 'photo-wall', 'contact-sheet']) {
    const concept = CONCEPTS.find((c) => c.id === id);
    assert.ok(concept, `${id} is registered`);
    const template = concept.templates[0];
    for (const theme of ALL_THEMES) {
      const ctx = compCtx(concept, { template, theme, variant: 0 });
      for (const change of template === 'award' ? award : recap) {
        const copy = { ...ctx.copy, ...change };
        for (const [k, v] of Object.entries(change)) if (v === undefined) delete copy[k];
        for (let variant = 0; variant < concept.variants; variant += 1) {
          const where = `${id} ${theme} v${variant} ${JSON.stringify(change).slice(0, 80)}`;
          let out;
          assert.doesNotThrow(() => { out = concept.render({ ...ctx, copy, variant }); }, where);
          assert.doesNotMatch(out, /undefined|NaN|null|Infinity/, where);
          assert.doesNotMatch(out, EMPTY, `${where}: empty text element`);
          assert.deepEqual(printProblems(out, theme), [], `${where}: print guard`);
          assert.deepEqual(findDashes(out), [], `${where}: dash`);
          assert.doesNotMatch(out.replace(/<style[\s\S]*?<\/style>/g, ''), PRIZE_WORDS, `${where}: no prize words`);
          const hero = /<h1 class="hero md-hero" style="font-size: (\d+)px">/.exec(out);
          const name = /<p class="md-recipient" style="font-size: (\d+)px">/.exec(out);
          if (hero && name) assert.ok(Number(name[1]) < Number(hero[1]), `${where}: the recipient (${name[1]} px) is smaller than the award (${hero[1]} px)`);
          const srcs = [...out.matchAll(/<img class="(?:pw|cs)-photo" src="([^"]+)"/g)].map((m) => m[1]);
          assert.equal(new Set(srcs).size, srcs.length, `${where}: no photo shown twice`);
        }
      }
    }
  }
});

/** The stops of a gradient in a comp document, as [offset, hex], or null when it has none. */
function gradientStops(doc, id, theme) {
  const m = new RegExp(`<(?:radial|linear)Gradient id="${id}"[^>]*>(.*?)</(?:radial|linear)Gradient>`, 's').exec(doc);
  if (!m) return null;
  return [...m[1].matchAll(/offset="([\d.]+)" style="stop-color: (?:var\(--t-([\w-]+)\)|(#[0-9A-Fa-f]{6}))"/g)]
    .map(([, o, v, hex]) => [Number(o), hex ?? themeHex(theme, v)]);
}

test('white type holds AA on every light that spotlight, big date (dark) and blueprint draw under it, in every theme', () => {
  // The existing white-on-the-dark-glow test checks only darkGlow's own hex. These three comps
  // name glow shades themselves (glow-dark-0, border-dark, primary), and teal's brightest
  // shades (#008E97 and #1F8B8F) hold white at only 3.95:1 and 4.08:1, so it missed them.
  // A beam's first stop is the lamp end, above the type, and is left out.
  const lights = { spotlight: ['sl-halo', 'sl-pool', 'sl-main', 'sl-core', 'sl-fill'], 'big-date': ['bd-glow', 'bd-face'], blueprint: ['bp-glow'] };
  let checked = 0;
  for (const [id, gradients] of Object.entries(lights)) {
    const concept = CONCEPTS.find((c) => c.id === id);
    for (const theme of ALL_THEMES) {
      const t = MASTER_ACCENTS[theme];
      for (const template of concept.templates) {
        for (let variant = 0; variant < concept.variants; variant += 1) {
          const doc = concept.render(compCtx(concept, { template, theme, variant, ground: 'dark' }));
          for (const g of gradients) {
            const stops = gradientStops(doc, g, t);
            if (!stops) continue;
            // A beam's type zone starts half way from the lamp to the target; the numerals' face is
            // lit from its top, and the type stands from half way down it.
            let held = stops;
            if (g === 'bd-face') held = stops.filter(([o]) => o >= 0.5);
            else if (/^sl-(main|core|fill)$/.test(g)) {
              const [, y1, y2] = /y1="(-?[\d.]+)" x2="-?[\d.]+" y2="(-?[\d.]+)"/.exec(doc.slice(doc.indexOf(`id="${g}"`))).map(Number);
              const target = g === 'sl-fill' ? (template === 'person' ? 460 : 440) : (template === 'person' ? 420 : 430);
              held = stops.filter(([o]) => o >= (0.5 * (target - y1)) / (y2 - y1));
            }
            for (const [o, hex] of held) {
              assert.ok(contrast(hex, '#FFFFFF') >= 4.5, `${id} ${theme} ${template} v${variant} ${g} stop ${o}: white on ${hex} is ${contrast(hex, '#FFFFFF').toFixed(2)}`);
              checked += 1;
            }
          }
          for (const [, soft] of doc.matchAll(/--(?:sl|bd|bp)-soft: (#[0-9A-Fa-f]{6})/g)) {
            aa(t.deep, soft, `${id} ${theme} secondary type on the deep`);
            aa(themeHex(t, darkGlow(t).core), soft, `${id} ${theme} secondary type on the glow`);
          }
        }
      }
    }
  }
  assert.ok(checked > 200, `checked ${checked} stops`);
});

test('whiteStops and softInk: only a stop that fails white changes, and teal falls back to white type', () => {
  const stops = [[0, 'tint20'], [0.4, 'primary'], [0.7, 'glow-dark-0'], [1, 'deep']];
  for (const id of ['yp', 'wie', 'sight', 'lm']) {
    assert.deepEqual(whiteStops(MASTER_ACCENTS[id], stops.slice(2)), stops.slice(2), `${id} stops that hold are untouched`);
    assert.equal(softInk(MASTER_ACCENTS[id]), MASTER_ACCENTS[id].onDark, `${id} keeps its on-dark`);
  }
  const teal = MASTER_ACCENTS.teal;
  const held = whiteStops(teal, stops, 0.5);
  assert.deepEqual(held, [[0, 'tint20'], [0.4, 'primary'], [0.5, 'glow-dark-1'], [0.7, 'glow-dark-1'], [1, 'deep']]);
  assert.equal(softInk(teal), '#FFFFFF');
});

test('sparkInk: the WIE blue is too faint on purple, so its sparkles take the green; the rest are unchanged', () => {
  const pick = Object.fromEntries(ALL_THEMES.map((id) => [id, sparkInk(MASTER_ACCENTS[id])]));
  assert.deepEqual(pick, { yp: 'third', wie: 'second', sight: 'third', lm: 'white', teal: 'white' });
  const wie = MASTER_ACCENTS.wie;
  assert.ok(contrast(wie.second, wie.deep) >= 3, `WIE second on the deep: ${contrast(wie.second, wie.deep).toFixed(2)}`);
});

test('blueprint: a vertical dimension label that is too long for the title keeps its first part', () => {
  const concept = CONCEPTS.find((c) => c.id === 'blueprint');
  const ctx = compCtx(concept, { template: 'event', theme: 'yp', variant: 1 });
  const label = (doc) => /<span class="bp-dim-label"[^>]*>([^<]*)<\/span>/.exec(doc)[1];
  const render = (time, variant) => label(concept.render({ ...ctx, variant, copy: { ...ctx.copy, time } }));
  assert.equal(render('2.00 pm to 5.00 pm', 1), '2.00 pm', 'the vertical label drops its end time');
  assert.equal(render('2 pm', 1), '2 pm', 'a short label is kept whole');
  assert.equal(render('2.00 pm to 5.00 pm', 0), '2.00 pm to 5.00 pm', 'the flat label is whole');
});

test('cover story, event pass, floating cards, photo wall and route: type holds AA on every glow and line behind it, in every theme', () => {
  // Same cause as the test above: these comps name shades themselves. Teal's primary (3.33:1
  // on white), tint20 (deep type 4.29:1), border-dark (white 4.08:1) and glow-dark-0 fail.
  const render = (id, theme, variant) => {
    const concept = CONCEPTS.find((c) => c.id === id);
    return concept.render(compCtx(concept, { template: concept.templates[0], theme, variant }));
  };
  const hexOf = (t, v) => (v.startsWith('#') ? v : themeHex(t, /var\(--t-([\w-]+)\)/.exec(v)[1]));
  // A comp that sets no variable uses the fixed shade it had before this fix, so the check
  // fails on the old shade rather than on a missing variable.
  const OLD = { 'cs-tone': 'var(--t-primary)', 'cs-lead': 'var(--t-deep)', 'ep-soft': 'var(--t-on-dark)', 'ep-ring': 'var(--t-primary)', 'ep-ring-2': 'var(--t-border-dark)', 'fc-ring': 'var(--t-tint20)', 'rt-contour': 'var(--t-tint20)', 'pw-contour': 'var(--t-border-dark)' };
  const cssVar = (doc, name) => new RegExp(`--${name}: (#[0-9A-Fa-f]{6}|var\\(--t-[\\w-]+\\))`).exec(doc)?.[1] ?? OLD[name];
  let checked = 0;
  for (const theme of ALL_THEMES) {
    const t = MASTER_ACCENTS[theme];
    for (let variant = 0; variant < 4; variant += 1) {
      const where = `${theme} v${variant}`;
      let doc = render('cover-story', theme, variant);
      const tone = hexOf(t, cssVar(doc, 'cs-tone'));
      for (const g of ['#FFFFFF', ...t.glowLight]) aa(g, tone, `cover story ${where} masthead and title tone`);
      aa('#FFFFFF', hexOf(t, cssVar(doc, 'cs-lead')), `cover story ${where} title lead`);
      doc = render('event-pass', theme, variant);
      for (const [, hex] of gradientStops(doc, 'ep-body', t).map((s) => [0, s[1]])) aa(hex, '#FFFFFF', `event pass ${where} body glow`);
      for (const [, hex] of gradientStops(doc, 'ep-body', t).map((s) => [0, s[1]])) aa(hex, hexOf(t, cssVar(doc, 'ep-soft')), `event pass ${where} secondary type`);
      for (const v of ['ep-ring', 'ep-ring-2']) aa(hexOf(t, cssVar(doc, v)), '#FFFFFF', `event pass ${where} ${v}`);
      doc = render('floating-cards', theme, variant);
      const ring = hexOf(t, cssVar(doc, 'fc-ring'));
      for (const ink of [cssVar(doc, 'fc-tone'), cssVar(doc, 'fc-lead')].map((v) => hexOf(t, v)).concat(t.deep)) aa(ring, ink, `floating cards ${where} ring behind type`);
      doc = render('route', theme, variant);
      const contour = hexOf(t, cssVar(doc, 'rt-contour'));
      for (const ink of [cssVar(doc, 'rt-ink'), cssVar(doc, 'rt-lead')].filter(Boolean).map((v) => hexOf(t, v)).concat(t.deep)) aa(contour, ink, `route ${where} contours behind type`);
      doc = render('photo-wall', theme, variant);
      aa(hexOf(t, cssVar(doc, 'pw-contour')), '#FFFFFF', `photo wall ${where} rings behind type`);
      // Big date on the light ground: the title tones on the page and the echoes behind the type.
      const bigDate = CONCEPTS.find((c) => c.id === 'big-date');
      doc = bigDate.render(compCtx(bigDate, { template: 'event', theme, variant, ground: 'light' }));
      const bdTone = hexOf(t, cssVar(doc, 'bd-tone') ?? 'var(--t-primary)');
      for (const g of ['#FFFFFF', ...t.glowLight]) aa(g, bdTone, `big date light ${where} title tone`);
      const bdEcho = hexOf(t, cssVar(doc, 'bd-echo') ?? 'var(--t-tint20)');
      for (const ink of [t.deep, bdTone]) aa(bdEcho, ink, `big date light ${where} echoes behind type`);
      checked += 1;
    }
  }
  assert.equal(checked, 20);
});
