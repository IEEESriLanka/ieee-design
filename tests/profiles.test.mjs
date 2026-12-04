import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { getProfile, chooseProfile, contrastRatio } from '../engine/profiles/index.js';
import { PROFILES, PIECES, TEMPLATES } from '../engine/brief.js';
import { FONTS, fontsCss, fontStack } from '../engine/fonts.js';

const SECTION = 'ieee-sri-lanka-section';
const MASTER = 'ieee-master';
const IDENTIFIERS = `engine/profiles/${SECTION}/identifiers`;

// ------------------------------------------------------------------ the brief's tests

test('the Section is chosen only for the Section', () => {
  assert.equal(chooseProfile({ text: 'flyer for IEEE Sri Lanka Section AGM' }).id, 'ieee-sri-lanka-section');
  assert.equal(chooseProfile({ text: 'IEEE SL workshop' }).id, 'ieee-sri-lanka-section');
  assert.equal(chooseProfile({ text: 'IEEE Student Branch of University of Moratuwa' }).id, 'ieee-master');
  assert.equal(chooseProfile({ text: 'IEEE WIE Sri Lanka affinity group' }).id, 'ieee-master');
  assert.equal(chooseProfile({}).id, 'ieee-master');
  assert.equal(chooseProfile({ text: 'Section', pinned: 'ieee-master' }).id, 'ieee-master');
});

test('every text and ground pair a profile allows meets WCAG AA', () => {
  for (const p of ['ieee-master', 'ieee-sri-lanka-section'].map(getProfile))
    for (const [fg, bg] of p.textPairs) assert.ok(contrastRatio(p.tokens[fg], p.tokens[bg]) >= 4.5, `${p.id} ${fg} on ${bg}`);
});

test('identifier files match the manifest', () => {
  const manifest = JSON.parse(readFileSync(join(IDENTIFIERS, 'manifest.json'), 'utf8'));
  assert.equal(typeof manifest.source, 'string');
  assert.ok(Array.isArray(manifest.files));
  for (const entry of manifest.files) {
    const path = join(IDENTIFIERS, entry.file);
    assert.ok(existsSync(path), `${entry.file} is listed in the manifest but missing`);
    const sha = createHash('sha256').update(readFileSync(path)).digest('hex');
    assert.equal(sha, entry.sha256, `${entry.file} differs from the official pack file`);
  }
  const listed = new Set(manifest.files.map((f) => f.file));
  for (const name of readdirSync(IDENTIFIERS)) {
    if (name === 'manifest.json') continue;
    assert.ok(listed.has(name), `${name} is in the identifiers folder but not in the manifest`);
  }
});

test('Outfit and Poppins are Section-only', () => {
  assert.deepEqual(getProfile('ieee-master').fonts.allowed, ['open-sans', 'lora']);
});

// ------------------------------------------------------------------ profile choice

test('a profile pinned in the project instructions wins', () => {
  assert.equal(chooseProfile({ text: 'IEEE Student Branch of Somewhere', pinned: SECTION }).id, SECTION);
  assert.equal(chooseProfile({ text: 'flyer for IEEE Sri Lanka Section AGM', pinned: MASTER }).id, MASTER);
  assert.match(chooseProfile({ pinned: SECTION }).reason, /pinned/);
});

test('an unknown pinned profile is ignored, and the reason says so', () => {
  const r = chooseProfile({ text: 'IEEE SL workshop', pinned: 'ieee-sl' });
  assert.equal(r.id, SECTION);
  assert.match(r.reason, /ieee-sl/);
});

test('units of the Section get the master profile', () => {
  for (const text of [
    'IEEE Sri Lanka Section WIE Affinity Group bootcamp',
    'IEEE Sri Lanka Section Women in Engineering meetup',
    "IEEE Sri Lanka Section's Young Professionals hackathon",
    'IEEE SL YP talk',
    'IEEE SL SB networking night',
    'IEEE SL Life Members tea',
    'IEEE SL SIGHT project day',
    'IEEE SL CS Chapter webinar',
    'IEEE Sri Lanka Section PES Chapter AGM',
    'IEEE Sri Lanka Section Power and Energy Society Chapter AGM',
    'IEEE SL ComSoc and SPS joint chapter talk',
    'IEEE SL EMBS chapter',
    'IEEE SL GRSS chapter',
    'IEEE Computer Society Sri Lanka Chapter',
    'IEEE SLIIT Student Branch open day',
    // units named before the Section's name
    'IEEE Student Branch of University of Moratuwa, IEEE Sri Lanka Section',
    'WIE Affinity Group of IEEE SL',
    'IEEE SB UoM | IEEE Sri Lanka Section',
    'IEEE YP / IEEE SL meetup',
    'IEEE PES Student Chapter under IEEE Sri Lanka Section',
  ]) {
    const r = chooseProfile({ text });
    assert.equal(r.id, MASTER, text);
  }
});

test('a unit named before the Section gets master with a pin hint, also for "the Section"', () => {
  const r = chooseProfile({ text: 'WIE Affinity Group of IEEE SL' });
  assert.match(r.reason, /WIE/);
  assert.match(r.reason, /pin ieee-sri-lanka-section/);
  const the = chooseProfile({ text: 'Women in Engineering affinity group of the Section', logoNames: ['ieee-sl-section.png'] });
  assert.equal(the.id, MASTER);
});

test('units mentioned elsewhere in the request do not move a Section piece', () => {
  for (const text of [
    'IEEE SL workshop for student branches',
    'Student branches welcome: IEEE SL workshop',
    'Our chapters joined us. IEEE Sri Lanka Section thanks every volunteer',
    'Hosted by IEEE SL for the WIE community',
  ]) {
    assert.equal(chooseProfile({ text }).id, SECTION, text);
  }
});

test('a Student Branch Congress named after the Section is treated as a unit, not the Section', () => {
  // Ambiguous: the congress is run for the branches. The spec says conflicting signals
  // fall back to master and say so; the reason tells the user how to pin the Section.
  const r = chooseProfile({ text: 'IEEE Sri Lanka Section Student Branch Congress 2027' });
  assert.equal(r.id, MASTER);
  assert.match(r.reason, /Student Branch/);
  assert.match(r.reason, /pin/);
  assert.equal(chooseProfile({ text: 'IEEE Sri Lanka Section Student Branch Congress 2027', pinned: SECTION }).id, SECTION);
});

test('the Section named in full or short is the Section', () => {
  for (const text of [
    'IEEE Sri Lanka Section AGM',
    'IEEE SL Section volunteer call',
    "IEEE Sri Lanka Section's annual awards night",
    'ieee sri lanka section members night',
    'Thank-you post from IEEE SL',
    'IEEE SL, Colombo',
  ]) {
    assert.equal(chooseProfile({ text }).id, SECTION, text);
  }
});

test('"the Section" needs a Section identifier among the logos', () => {
  const text = 'a thank-you flyer for the Section';
  const without = chooseProfile({ text });
  assert.equal(without.id, MASTER);
  assert.match(without.reason, /identifier/);
  assert.equal(chooseProfile({ text, logoNames: ['sample-unit-logo.png'] }).id, MASTER);
  for (const name of ['IEEE-Sri-Lanka-Section-Horizontal-Blue.png', 'ieee_sl_section_white.svg', 'IEEE SL Section.png']) {
    assert.equal(chooseProfile({ text, logoNames: [name] }).id, SECTION, name);
  }
});

test('a Section identifier alone does not choose the Section', () => {
  const r = chooseProfile({ text: 'flyer for our AGM', logoNames: ['IEEE-Sri-Lanka-Section-Horizontal-Blue.png'] });
  assert.equal(r.id, MASTER);
});

test('every reason is one plain line', () => {
  const inputs = [
    {}, { pinned: SECTION }, { text: 'IEEE SL workshop' }, { text: 'IEEE SL WIE talk' },
    { text: 'the Section AGM' }, { text: 'the Section AGM', logoNames: ['ieee-sl-section.png'] },
    { text: 'IEEE Student Branch of Somewhere' }, { pinned: 'nope' },
  ];
  for (const input of inputs) {
    const { reason } = chooseProfile(input);
    assert.equal(typeof reason, 'string');
    assert.ok(reason.length > 10, JSON.stringify(input));
    assert.doesNotMatch(reason, /[\n\u2013\u2014]/);
  }
});

// ------------------------------------------------------------------ contrast

test('contrastRatio follows WCAG 2', () => {
  assert.equal(contrastRatio('#FFFFFF', '#000000'), 21);
  assert.equal(contrastRatio('#000000', '#FFFFFF'), 21);
  assert.equal(contrastRatio('#00629B', '#00629B'), 1);
  assert.ok(Math.abs(contrastRatio('#00629B', '#FFFFFF') - 6.5) < 0.05);
  assert.equal(contrastRatio('#fff', '#000'), 21);
  assert.throws(() => contrastRatio(undefined, '#FFFFFF'), /colour/);
  assert.throws(() => contrastRatio('rgba(0,0,0,.5)', '#FFFFFF'), /colour/);
});

test('every text pair names tokens the profile has', () => {
  for (const p of PROFILES.map(getProfile)) {
    assert.ok(p.textPairs.length > 0, p.id);
    for (const [fg, bg] of p.textPairs) {
      assert.ok(fg in p.tokens, `${p.id}: no token ${fg}`);
      assert.ok(bg in p.tokens, `${p.id}: no token ${bg}`);
    }
  }
});

// ------------------------------------------------------------------ the profiles themselves

test('getProfile knows exactly the brief schema profiles', () => {
  for (const id of PROFILES) assert.equal(getProfile(id).id, id);
  assert.throws(() => getProfile('ieee-region-10'), /ieee-master/);
});

test('master tokens are the IEEE palette plus tints of it no lighter than 10 per cent', () => {
  const palette = {
    blue: '#00629B',
    cyan: '#00B5E2', teal: '#009CA6', darkTeal: '#007377', darkGreen: '#006341', green: '#00843D',
    olive: '#658D1B', brightGreen: '#78BE20', yellow: '#FFD100', darkYellow: '#FFC72C', orange: '#FFA300',
    darkOrange: '#E87722', red: '#BA0C2F', darkRed: '#861F41', purple: '#981D97', darkPurple: '#772583',
    darkBlue: '#002855', black: '#000000', gray: '#75787B', white: '#FFFFFF',
  };
  const tints = { blue10: ['blue', 0.1], blue20: ['blue', 0.2], gray10: ['gray', 0.1], gray30: ['gray', 0.3] };
  const t = getProfile(MASTER).tokens;
  assert.deepEqual(Object.keys(t).sort(), [...Object.keys(palette), ...Object.keys(tints)].sort());
  for (const [k, v] of Object.entries(palette)) assert.equal(t[k], v, k);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (const [k, [of, share]] of Object.entries(tints)) {
    assert.ok(share >= 0.1, k);
    const want = rgb(palette[of]).map((c) => 255 - (255 - c) * share);
    rgb(t[k]).forEach((c, i) => assert.ok(Math.abs(c - want[i]) <= 1, `${k} channel ${i}: ${c} vs ${want[i]}`));
  }
});

test('Section tokens carry the flyer palette and the ExCom gradient', () => {
  const t = getProfile(SECTION).tokens;
  assert.equal(t.blue, '#00629B');
  assert.equal(t.exTop, '#0F6092');
  assert.equal(t.exBot, '#011F32');
  assert.equal(t.navy, '#05223E');
  assert.equal(t.gold, '#D4A84B');
  // 24 from ieee.lk TOKENS, plus exLabel and haze from Task 8.
  assert.equal(Object.keys(t).length, 26);
  assert.ok(!Object.values(t).includes('#9ED2F6'), '#9ED2F6 fails AA on exTop');
  assert.ok(getProfile(SECTION).textPairs.some(([fg, bg]) => fg === 'exLabel' && bg === 'exTop'));
});

test('master never carries the ExCom gradient', () => {
  const values = Object.values(getProfile(MASTER).tokens);
  assert.ok(!values.includes('#0F6092') && !values.includes('#011F32'));
});

test('rules per profile', () => {
  assert.deepEqual(getProfile(SECTION).rules, { prize: 'refuse', cutout: 'required', personGround: 'excom' });
  assert.deepEqual(getProfile(MASTER).rules, { prize: 'warn', cutout: 'preferred', personGround: null });
});

test('fonts per profile, all of them shipped', () => {
  assert.deepEqual(getProfile(SECTION).fonts, { body: 'open-sans', heading: 'open-sans', allowed: ['open-sans', 'outfit', 'poppins'] });
  assert.deepEqual(getProfile(MASTER).fonts, { body: 'open-sans', heading: 'open-sans', allowed: ['open-sans', 'lora'] });
  for (const p of PROFILES.map(getProfile)) {
    for (const id of [p.fonts.body, p.fonts.heading, ...p.fonts.allowed]) assert.ok(id in FONTS, `${p.id}: ${id}`);
  }
});

test('pieces list treatments by piece and template', () => {
  for (const p of PROFILES.map(getProfile)) {
    assert.deepEqual(Object.keys(p.pieces), PIECES, p.id);
    for (const piece of PIECES) {
      for (const [template, treatments] of Object.entries(p.pieces[piece])) {
        assert.ok(TEMPLATES[piece].includes(template), `${p.id} ${piece}/${template}`);
        assert.ok(treatments.length > 0 && treatments.every((t) => typeof t === 'string'));
      }
    }
  }
  assert.deepEqual(getProfile(SECTION).pieces.flyer, {
    event: ['navy', 'light', 'date'],
    person: ['spotlight', 'card', 'halo'],
    award: ['navy-gold', 'light-band', 'frame'],
    recap: ['wall', 'band', 'thanks'],
  });
});

test('logo clear space and minimum width per profile, in the shape clearSpace() reads', () => {
  // Factors are multiples of the whole logo height, which is never less than the
  // identifier text height the guides measure from, so the space is never too small.
  assert.deepEqual(getProfile(MASTER).logo, {
    clearSpace: { print: { unit: 'height', factor: 1 }, screen: { unit: 'height', factor: 0.5 } },
    minWidth: { print: { mm: 31.75 }, screen: { px: null } },
  });
  assert.deepEqual(getProfile(SECTION).logo, {
    clearSpace: { print: { unit: 'height', factor: 1 }, screen: { unit: 'height', factor: 1 } },
    minWidth: { print: { mm: 22.225 }, screen: { px: 100 } },
  });
  assert.match(getProfile(MASTER).brandNote, /clear space/i);
  assert.match(getProfile(MASTER).brandNote, /31\.75 mm/);
  assert.match(getProfile(SECTION).brandNote, /100 px/);
});

test('identifiers come from the manifest; master bundles none', () => {
  const manifest = JSON.parse(readFileSync(join(IDENTIFIERS, 'manifest.json'), 'utf8'));
  assert.deepEqual(getProfile(SECTION).identifiers, manifest.files);
  assert.deepEqual(getProfile(MASTER).identifiers, []);
  assert.ok(!existsSync(`engine/profiles/${MASTER}/identifiers`));
  for (const f of manifest.files) {
    assert.ok(['full-colour', 'reversed-white', 'monochrome'].includes(f.variation), `${f.file} variation`);
    assert.ok(['light', 'dark'].includes(f.ground), `${f.file} ground`);
    if (f.layout !== undefined) assert.ok(['horizontal', 'stacked', 'web'].includes(f.layout), `${f.file} layout`);
    assert.match(f.sha256, /^[0-9a-f]{64}$/);
  }
});

test('brand notes are Markdown the skills can show', () => {
  const s = getProfile(SECTION).brandNote;
  const m = getProfile(MASTER).brandNote;
  for (const note of [s, m]) {
    assert.match(note, /^# /);
    assert.doesNotMatch(note, /[\u2013\u2014]/);
  }
  assert.match(s, /#0F6092/);
  assert.match(s, /#011F32/);
  assert.match(s, /cut-out/i);
  assert.match(m, /#00629B/);
  assert.match(m, /Lora/);
});

test('profiles are frozen', () => {
  const p = getProfile(SECTION);
  assert.throws(() => { p.tokens.blue = '#000000'; });
  assert.throws(() => { p.textPairs.push(['white', 'white']); });
});

// ------------------------------------------------------------------ fonts

test('engine/fonts.css is what fontsCss writes', () => {
  assert.equal(readFileSync('engine/fonts.css', 'utf8'), fontsCss());
});

test('fontsCss points at a base URL, with Sinhala and Tamil limited to their scripts', () => {
  const css = fontsCss('https://design.ieee.lk/engine/fonts/');
  assert.match(css, /url\("https:\/\/design\.ieee\.lk\/engine\/fonts\/open-sans\/open-sans-latin-400-normal\.woff2"\)/);
  const blocks = css.split('@font-face').slice(1);
  assert.ok(blocks.every((b) => /unicode-range: U\+/.test(b)));
  for (const b of blocks.filter((x) => x.includes('Noto Sans Sinhala'))) assert.match(b, /U\+0D81-0DF4/);
  for (const b of blocks.filter((x) => x.includes('Noto Sans Tamil'))) assert.match(b, /U\+0B82-0BFA/);
  assert.equal(fontsCss('fonts'), fontsCss('fonts/'));
});

test('every font face file is shipped and every shipped file is used', () => {
  const used = new Set([...fontsCss().matchAll(/url\("fonts\/([^"]+)"\)/g)].map((m) => m[1]));
  for (const f of used) assert.ok(existsSync(join('engine/fonts', f)), f);
  const shipped = [];
  for (const dir of readdirSync('engine/fonts')) {
    assert.ok(statSync(join('engine/fonts', dir)).isDirectory(), dir);
    assert.ok(existsSync(join('engine/fonts', dir, 'OFL.txt')), `${dir} has OFL.txt`);
    for (const f of readdirSync(join('engine/fonts', dir))) if (f !== 'OFL.txt') shipped.push(`${dir}/${f}`);
  }
  assert.deepEqual(shipped.sort(), [...used].sort());
  assert.deepEqual(readdirSync('engine/fonts').sort(), Object.values(FONTS).map((f) => f.dir).sort());
});

test('no licensed faces ship', () => {
  const names = readdirSync('engine/fonts', { recursive: true }).join('\n');
  assert.doesNotMatch(names, /calibri|formata|caslon|cambria/i);
});

test('display stacks fall back to Noto Sans Sinhala and Tamil', () => {
  assert.equal(fontStack('open-sans'), '"Open Sans", "Noto Sans Sinhala", "Noto Sans Tamil", sans-serif');
  assert.equal(fontStack('lora'), '"Lora", "Noto Sans Sinhala", "Noto Sans Tamil", serif');
  assert.throws(() => fontStack('calibri'), /open-sans/);
});
