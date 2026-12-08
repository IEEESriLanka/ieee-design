// Verifies every IEEE Master Brand Chapter/AG palette family uses valid opaque hex colours,
// passes WCAG AA (>= 4.5:1) for all text/ground combinations, and remaps Master CSS cleanly
// while leaving default 'blue' byte-identical.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCENT_IDS,
  MASTER_ACCENTS,
  UNIT_THEME_IDS,
  applyMasterPaletteCss,
  resolveMasterAccent,
  themeCssVars,
} from '../engine/profiles/ieee-master/accents.js';
import { profile } from '../engine/profiles/ieee-master/profile.js';
import { readFileSync } from 'node:fs';
import { validateBriefShape } from '../engine/brief.js';

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const chan = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

function contrast(a, b) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('every IEEE Master Brand palette family meets WCAG AA contrast across light and dark grounds', () => {
  assert.deepEqual(Object.keys(MASTER_ACCENTS), ACCENT_IDS);
  for (const id of ACCENT_IDS) {
    const a = MASTER_ACCENTS[id];
    assert.ok(contrast('#FFFFFF', a.deep) >= 4.5, `${id}: white on deep (${a.deep}) >= 4.5`);
    assert.ok(contrast(a.onDark, a.deep) >= 4.5, `${id}: onDark (${a.onDark}) on deep (${a.deep}) >= 4.5`);
    assert.ok(contrast(a.onLight, '#FFFFFF') >= 4.5, `${id}: onLight (${a.onLight}) on white >= 4.5`);
    assert.ok(contrast(a.onLight, a.tint10) >= 4.5, `${id}: onLight (${a.onLight}) on tint10 (${a.tint10}) >= 4.5`);
    assert.ok(contrast('#FFFFFF', a.surfaceDark) >= 4.5, `${id}: white on surfaceDark (${a.surfaceDark}) >= 4.5`);
  }
  assert.equal(resolveMasterAccent('unknown').id, 'blue');
  assert.equal(resolveMasterAccent('purple').id, 'purple');
});

test('applyMasterPaletteCss leaves default blue byte-identical and remaps WIE purple and PES green cleanly', () => {
  const sample = '.hero { background: #002855; color: #FFFFFF; border-color: #00629B; } .glow { background: #E6EFF5; }';
  assert.equal(applyMasterPaletteCss(sample, undefined), sample);
  assert.equal(applyMasterPaletteCss(sample, 'blue'), sample);

  const wie = applyMasterPaletteCss(sample, 'purple');
  assert.ok(wie.includes('#772583') && wie.includes('#981D97') && wie.includes('#F5EBF6'));
  assert.ok(!wie.includes('#00629B') && !wie.includes('#002855'));

  const pes = applyMasterPaletteCss(sample, 'green');
  assert.ok(pes.includes('#006341') && pes.includes('#00843D') && pes.includes('#E6F3EC'));
});

// Today's six families, as they shipped before unit themes. Only `second`, `third` and `logoPage` may
// be added; the two `units` strings are the only text edits.
const FROZEN = {
  blue: {
    id: 'blue', name: 'IEEE Blue', units: 'Student Branches, Sections, ComSoc',
    primary: '#00629B', deep: '#002855', hairline: '#00B5E2', onLight: '#00629B', onDark: '#CCE0EB',
    tint10: '#E6EFF5', tint20: '#CCE0EB', surfaceDark: '#003566', borderDark: '#1C5C8E', footerDark: '#001D3D',
    glowDark: ['#00578F', '#004478', '#00335F', '#004A80', '#00386A'], glowLight: ['#D9E8F0', '#ECF0F3'],
  },
  teal: {
    id: 'teal', name: 'IEEE Teal', units: 'RAS, EMBS, Signal Processing, Systems',
    primary: '#009CA6', deep: '#007377', hairline: '#78BE20', onLight: '#007377', onDark: '#D1EEF0',
    tint10: '#E6F5F6', tint20: '#C4E7E9', surfaceDark: '#005B5E', borderDark: '#1F8B8F', footerDark: '#00484B',
    glowDark: ['#008E97', '#008188', '#007A7E', '#00858C', '#00787C'], glowLight: ['#D5EFF1', '#EDF6F6'],
  },
  purple: {
    id: 'purple', name: 'IEEE Purple', units: 'Photonics, Education Society',
    primary: '#981D97', deep: '#772583', hairline: '#00B5E2', onLight: '#772583', onDark: '#EDD7EF',
    tint10: '#F5EBF6', tint20: '#E5CBE7', surfaceDark: '#5E1B68', borderDark: '#9A4AA6', footerDark: '#4B1454',
    glowDark: ['#8F1F90', '#85228B', '#7D2486', '#89218D', '#7E2387'], glowLight: ['#EEDDF0', '#F5EFF6'],
  },
  green: {
    id: 'green', name: 'IEEE Green', units: 'PES, Power & Energy, Sustainability',
    primary: '#00843D', deep: '#006341', hairline: '#78BE20', onLight: '#006341', onDark: '#D2ECDD',
    tint10: '#E6F3EC', tint20: '#C3E3D1', surfaceDark: '#004D32', borderDark: '#23805F', footerDark: '#003D27',
    glowDark: ['#007C3E', '#00723F', '#006A40', '#00763E', '#006B40'], glowLight: ['#D5ECDF', '#EEF5F1'],
  },
  orange: {
    id: 'orange', name: 'Computer Society Orange & Blue', units: 'Computer Society (CS), Circuits, Hardware',
    primary: '#00629B', deep: '#002855', hairline: '#FFA300', highlight: '#E87722', onLight: '#00629B',
    onDark: '#FFE1B3', tint10: '#FDF1E6', tint20: '#F8D8B8', surfaceDark: '#003566', borderDark: '#1C5C8E',
    footerDark: '#001D3D', glowDark: ['#00578F', '#004478', '#00335F', '#004A80', '#00386A'],
    glowLight: ['#FBE5CE', '#F8F2EC'],
  },
  red: {
    id: 'red', name: 'IEEE Crimson', units: 'IAS, MTT-S, Industrial, Aerospace',
    primary: '#BA0C2F', deep: '#861F41', hairline: '#FFA300', onLight: '#861F41', onDark: '#F5D3DC',
    tint10: '#F8E9ED', tint20: '#EDC8D2', surfaceDark: '#691732', borderDark: '#A63D5E', footerDark: '#521127',
    glowDark: ['#AE1134', '#9F1739', '#921B3D', '#A41537', '#941A3C'], glowLight: ['#F2D9E0', '#F6EFF1'],
  },
};

test('the six existing families are unchanged', () => {
  assert.deepEqual(ACCENT_IDS, ['blue', 'teal', 'purple', 'green', 'orange', 'red', 'yp', 'wie', 'sight', 'lm']);
  assert.deepEqual(UNIT_THEME_IDS, ['yp', 'wie', 'sight', 'lm']);
  for (const id of Object.keys(FROZEN)) {
    // eslint-disable-next-line no-unused-vars
    const { second, third, logoPage, ...rest } = MASTER_ACCENTS[id];
    assert.deepEqual(rest, FROZEN[id], `${id} changed`);
  }
});

test('every family has a second colour equal to its hairline', () => {
  for (const id of ACCENT_IDS) {
    assert.equal(MASTER_ACCENTS[id].second, MASTER_ACCENTS[id].hairline, id);
  }
});

test('unit themes carry the official colours', () => {
  const want = {
    yp: ['#00629B', '#002855', '#00843D'],
    wie: ['#772583', '#4B1454', '#78BE20'],
    sight: ['#00629B', '#002855', '#E87722'],
    lm: ['#007377', '#00484B', '#E87722'],
  };
  for (const [id, [primary, deep, second]] of Object.entries(want)) {
    const a = MASTER_ACCENTS[id];
    assert.deepEqual([a.primary, a.deep, a.second], [primary, deep, second], id);
  }
});

test('unit themes pass every master text pair through the palette swap', () => {
  for (const id of UNIT_THEME_IDS) {
    const swap = (name) => applyMasterPaletteCss(profile.tokens[name], id);
    for (const [fg, bg] of profile.textPairs) {
      const ratio = contrast(swap(fg), swap(bg));
      assert.ok(ratio >= 4.5, `${id}: ${fg} on ${bg} (${swap(fg)} on ${swap(bg)}) is ${ratio.toFixed(2)}`);
    }
    const a = MASTER_ACCENTS[id];
    for (const stop of a.glowDark) {
      assert.ok(contrast(a.tint20, stop) >= 4.5, `${id}: tint20 on glowDark ${stop}`);
    }
    for (const stop of a.glowLight) {
      assert.ok(contrast(a.deep, stop) >= 4.5, `${id}: deep on glowLight ${stop}`);
    }
  }
});

test('the swap maps IEEE Cyan to the second colour for unit themes', () => {
  const x = '.a{border:3px solid #00B5E2}';
  assert.ok(applyMasterPaletteCss(x, 'yp').includes('#00843D'));
  assert.equal(applyMasterPaletteCss(x, 'blue'), x);
});

test('themeCssVars writes the theme as custom properties', () => {
  const wie = themeCssVars('wie');
  assert.ok(wie.includes('--t-primary: #772583;'));
  assert.ok(wie.includes('--t-deep: #4B1454;'));
  assert.ok(wie.includes('--t-second: #78BE20;'));
  assert.ok(themeCssVars(undefined).includes('--t-primary: #00629B;'));
  assert.ok(wie.includes('--t-glow-dark-4: #5C1A66;') && wie.includes('--t-glow-light-1: #F7F2F8;'));
});

test('themeCssVars writes --t-mark for the unit themes only', () => {
  assert.ok(themeCssVars('yp').includes('--t-mark: #00843D;'));
  assert.ok(themeCssVars('lm').includes('--t-mark: #E87722;'));
  for (const id of ['blue', 'teal', undefined]) assert.ok(!themeCssVars(id).includes('--t-mark'), String(id));
});

test('every family has a third colour; the six old ones repeat their second', () => {
  for (const id of ACCENT_IDS) assert.match(MASTER_ACCENTS[id].third, /^#[0-9A-F]{6}$/, id);
  for (const id of ['blue', 'teal', 'purple', 'green', 'orange', 'red']) {
    assert.equal(MASTER_ACCENTS[id].third, MASTER_ACCENTS[id].second, id);
  }
  const want = { yp: '#E87722', wie: '#00629B', sight: '#BA0C2F', lm: '#E87722' };
  for (const [id, third] of Object.entries(want)) assert.equal(MASTER_ACCENTS[id].third, third, id);
});

test('themeCssVars writes --t-third for all and --t-mark2 for the unit themes only', () => {
  assert.ok(themeCssVars('yp').includes('--t-third: #E87722;'));
  assert.ok(themeCssVars('yp').includes('--t-mark2: #E87722;'));
  assert.ok(themeCssVars('blue').includes('--t-third: #00B5E2;'));
  assert.ok(!themeCssVars('blue').includes('--t-mark2'));
});

test('unit themes name an official logo page', () => {
  for (const id of UNIT_THEME_IDS) {
    assert.match(MASTER_ACCENTS[id].logoPage, /^https:\/\//, id);
  }
});

test('brief, document and deck schemas list exactly ACCENT_IDS', () => {
  for (const file of ['brief', 'document', 'deck']) {
    const schema = JSON.parse(readFileSync(new URL(`../engine/${file}.schema.json`, import.meta.url), 'utf8'));
    assert.deepEqual(schema.properties.palette.enum, ACCENT_IDS, file);
  }
});

test('a mistyped palette is refused with the valid list', () => {
  const minimalFlyerBrief = JSON.parse(readFileSync(new URL('../samples/ieee-master/flyer-event.json', import.meta.url), 'utf8'));
  const shape = validateBriefShape({ ...minimalFlyerBrief, palette: 'YP' });
  const errors = Array.isArray(shape) ? shape : shape.errors;
  assert.ok(errors.some((e) => /palette must be one of blue, .*yp, wie, sight, lm/.test(e)), JSON.stringify(shape));
});
