import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildPiece as buildTagged, availableTreatments } from '../engine/pieces/index.js';

// These tests read the piece's layout and copy; the studio editor's data-edit marks
// (tests/edit-tags.test.mjs) are attributes they do not care about.
const buildPiece = (opts) => {
  const built = buildTagged(opts);
  return { ...built, html: built.html.replace(/ data-edit="[^"]*"/g, '') };
};
import { PIECES, pieceSize } from '../engine/pieces/registry.js';
import { STYLES } from '../engine/pieces/poster/styles.js';
import { stylesModule, cssPath, modulePath } from '../scripts/build-styles.mjs';
import { getProfile, contrastRatio } from '../engine/profiles/index.js';
import { validateBriefShape } from '../engine/brief.js';
import { checkBrief, MAX_AGENDA } from '../engine/rules.js';
import { PARTNER_AREA_SHARE } from '../engine/slots.js';
import { SAFE_BOTTOM } from '../engine/checks.js';
import { loadSamples, sampleCases, fullAgenda, ROOT } from './helpers/samples.mjs';
import { wholeDate } from '../engine/pieces/flyer/parts.js';

const SECTION = 'ieee-sri-lanka-section';
const MASTER = 'ieee-master';
const EXCOM = ['exTop', 'exMid', 'exBot', 'surname'].map((t) => getProfile(SECTION).tokens[t]);

const cases = sampleCases('/', 'poster');
const treatmentsOf = (profile) => getProfile(profile).treatments.poster.event;

const built = cases.flatMap((c) => treatmentsOf(c.profile).map((t) => ({
  ...c, treatment: t, out: buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets }),
})));
const label = (b) => `${b.name} ${b.treatment.id}`;

// ------------------------------------------------------------------ the piece

test('the poster is A4 portrait at 96 px per inch, a 2x PNG and an A4 portrait PDF', () => {
  const { width, height, mm } = pieceSize('poster', 'a4');
  assert.deepEqual([width, height, mm], [794, 1123, [210, 297]]);
  // exportPdfA4 refuses a frame whose height, scaled to the 300 dpi raster width, is more than
  // a pixel off the raster height.
  const pxW = Math.round((210 / 25.4) * 300);
  const pxH = Math.round((297 / 25.4) * 300);
  assert.deepEqual([pxW, pxH], [2480, 3508]);
  assert.ok(Math.abs(height * (pxW / width) - pxH) <= 1);
  assert.deepEqual([PIECES.poster.pngScale, PIECES.poster.pdf, PIECES.poster.medium], [2, { orientation: 'portrait' }, 'print']);
  assert.deepEqual([...PIECES.poster.formats].sort(), ['pdf', 'png']);
});

test('the page script keeps the flyer at SAFE_BOTTOM and the poster 12 px clear of what inspectPage checks', () => {
  assert.equal(PIECES.flyer.fit.safeBottom, SAFE_BOTTOM);
  assert.equal(PIECES.poster.fit.safeBottom - (SAFE_BOTTOM - 8), 12);
  const html = buildPiece({ brief: cases[0].brief, profile: cases[0].profile, assets: cases[0].assets }).html;
  assert.match(html, /\.top : main\.clientHeight\) - 60;/);
  // At rest, every poster's copy ends exactly fit.safeBottom above its band (113 px with its
  // hairline, 131 px labelled, 12 px higher over the Section light strip) or the trim.
  for (const [cls, pb] of [['piece:has(> .partners)', 173], ['piece:has(> .partners .partners-label)', 191], ['p-light:has(> .partners)', 185], ['p-light:has(> .partners .partners-label)', 203]]) {
    assert.ok(Object.values(STYLES).some((css) => css.includes(`.${cls} { --pb: ${pb}px; }`)), cls);
  }
});

test('the registry names each piece on its own and in a sentence', () => {
  assert.deepEqual([PIECES.flyer.name, PIECES.flyer.noun], ['Flyer', 'flyer']);
  assert.deepEqual([PIECES.poster.name, PIECES.poster.noun], ['A4 poster', 'A4 poster']);
});

// ------------------------------------------------------------------ samples

test('there is one poster sample per profile, and each passes the schema and the brand rules', () => {
  const found = loadSamples('poster');
  assert.deepEqual(found.map((s) => `${s.profile}/${s.template}`), [`${MASTER}/event`, `${SECTION}/event`]);
  for (const s of found) {
    assert.deepEqual(validateBriefShape(s.brief).errors, [], s.file);
    assert.deepEqual(checkBrief(s.brief, getProfile(s.profile)).refusals, [], s.file);
    assert.equal(s.brief.size, undefined, 'a poster brief names no size');
    assert.ok(s.brief.agenda.length >= 4 && s.brief.agenda.length <= MAX_AGENDA, s.file);
    assert.ok(s.brief.qr, `${s.file} has a QR code`);
  }
});

// ------------------------------------------------------------------ building

test('every sample builds every treatment at 794 x 1123', () => {
  assert.ok(built.length >= 2 * 2 * 2, `${built.length} documents`);
  for (const b of built) {
    const { html, width, height, ground } = b.out;
    assert.deepEqual([width, height], [794, 1123], label(b));
    assert.equal(ground, b.treatment.ground, label(b));
    assert.match(html, /^<!doctype html>/, label(b));
    assert.match(html, /<main class="piece poster /, label(b));
    assert.match(html, /--w: 794px; --h: 1123px;/, label(b));
    assert.match(html, /@font-face/, label(b));
    assert.match(html, /<body data-ready="0" class="t-event v-[\w-]+ s-a4 /, label(b));
    assert.match(html, /document\.querySelector\('\.piece'\)/, label(b));
    assert.match(html, /document\.body\.dataset\.ready = '1'/, label(b));
  }
  assert.throws(() => buildPiece({ brief: cases[0].brief, size: 'post', profile: cases[0].profile, assets: cases[0].assets }), /no "post" size; use a4/);
});

test('no poster uses rgba, opacity, blur, filters, masks or a blurred box-shadow (they print as grey boxes)', () => {
  for (const b of built) {
    const { html } = b.out;
    for (const word of ['rgba(', 'opacity', 'blur']) assert.ok(!html.toLowerCase().includes(word), `${label(b)} contains ${word}`);
    const page = html.replace(/<script>[\s\S]*?<\/script>/g, '').toLowerCase();
    for (const word of ['hsla(', 'filter', 'mask', 'text-shadow', 'transparent', 'whitelogo']) {
      assert.ok(!page.includes(word), `${label(b)} contains ${word}`);
    }
    for (const [, value] of html.matchAll(/box-shadow:\s*([^;}]+)/g)) {
      for (const shadow of value.split(',')) {
        const lengths = shadow.trim().split(/\s+/).filter((t) => /^-?\d*\.?\d+(px)?$/.test(t));
        assert.ok(lengths.length < 3 || parseFloat(lengths[2]) === 0, `${label(b)}: blurred box-shadow "${shadow.trim()}"`);
      }
    }
  }
});

test('every gradient in the poster CSS has a full stop list and ends on an opaque colour', () => {
  for (const [part, css] of Object.entries(STYLES)) {
    for (const [g] of css.matchAll(/(?:linear|radial)-gradient\([^()]*\)/g)) {
      const args = g.slice(g.indexOf('(') + 1, -1).split(',').map((a) => a.trim());
      assert.ok(args.filter((a) => /#[0-9A-F]{6}/i.test(a)).length >= 2 && args.every(Boolean), `${part}: ${g}`);
    }
  }
});

test('master posters never carry ExCom tokens or the Section identifier', () => {
  for (const b of built.filter((x) => x.profile === MASTER)) {
    const html = b.out.html.toUpperCase();
    for (const hex of EXCOM) assert.ok(!html.includes(hex.toUpperCase()), `${label(b)} contains ${hex}`);
    assert.ok(!html.includes('IEEE SL LOGO'), label(b));
  }
});

test('Section posters use the pack: White on dark grounds, Original on light, in the header', () => {
  for (const b of built.filter((x) => x.profile === SECTION)) {
    const want = b.treatment.ground === 'dark' ? 'IEEE%20SL%20Logo%20-%20Horizontal%20-%20White.svg' : 'IEEE%20SL%20Logo%20-%20Horizontal%20-%20Original.svg';
    assert.match(b.out.html, new RegExp(`<header class="top"><img class="logo" src="/engine/profiles/${SECTION}/identifiers/${want.replace(/[.%]/g, '\\$&')}"`), label(b));
    assert.ok(!b.out.html.includes('sample-unit-logo'), label(b));
  }
});

test('the logo keeps the print clear space (the logo height all round) and the print minimum width', () => {
  for (const b of built.filter((x) => x.name.endsWith(' event'))) {
    const m = b.out.html.match(/<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*style="width:([\d.]+)px;height:([\d.]+)px"/);
    assert.ok(m, label(b));
    const [clear, width, height] = m.slice(1).map(Number);
    const rule = getProfile(b.profile).logo;
    assert.equal(clear, Math.round(height * rule.clearSpace.print.factor * 100) / 100, label(b));
    assert.ok(width >= (rule.minWidth.print.mm / 25.4) * 96, `${label(b)}: ${width} px is under the print minimum`);
  }
});

test('master without a logo shows the marked placeholder, and nothing can be downloaded', () => {
  const c = cases.find((x) => x.name === 'ieee-master event no logo');
  assert.ok(c);
  for (const t of treatmentsOf(MASTER)) {
    const { html } = buildPiece({ brief: c.brief, treatment: t.id, profile: MASTER, assets: c.assets });
    assert.ok(html.includes('Your unit logo'), t.id);
    assert.ok(!/<img class="logo"/.test(html), t.id);
  }
  for (const t of availableTreatments(c.brief, MASTER, [])) assert.deepEqual([t.ok, t.reason], [false, 'add your unit logo to download']);
});

test('partners sit on the white band at the foot, each smaller than the identifier', () => {
  for (const b of built.filter((x) => x.assets.partners?.length)) {
    const band = b.out.html.match(/<footer class="partners">([\s\S]*?)<\/footer>/);
    assert.ok(band, label(b));
    const boxes = [...band[1].matchAll(/<img class="partner"[^>]*width:([\d.]+)px;height:([\d.]+)px/g)].map((m) => Number(m[1]) * Number(m[2]));
    assert.equal(boxes.length, b.assets.partners.length, label(b));
    const logo = b.out.html.match(/class="logo[^"]*"[^>]*style="width:([\d.]+)px;height:([\d.]+)px"/);
    for (const area of boxes) assert.ok(area <= PARTNER_AREA_SHARE * Number(logo[1]) * Number(logo[2]) + 1, label(b));
  }
  assert.match(STYLES.shared, /\.partners \{[^}]*background: #FFFFFF;/);
});

// ------------------------------------------------------------------ the agenda and the QR code

test('the agenda is a table with a row per entry, and takes at most 8 rows', () => {
  for (const b of built.filter((x) => x.brief.agenda)) {
    const rows = [...b.out.html.matchAll(/<tr><td class="a-time">/g)];
    assert.equal(rows.length, b.brief.agenda.length, label(b));
  }
  const s = loadSamples('poster')[0];
  const profile = getProfile(s.profile);
  const eight = fullAgenda(s.brief);
  assert.deepEqual(checkBrief(eight, profile).refusals, []);
  const nine = { ...eight, agenda: [...eight.agenda, { time: '5.00 pm', item: 'One too many' }] };
  assert.deepEqual(checkBrief(nine, profile).refusals, ['agenda: agenda takes at most 8 rows; merge some, or link the full programme from the QR code']);
  const html = buildPiece({ brief: nine, profile: s.profile, assets: sampleCases('/', 'poster')[0].assets }).html;
  assert.equal([...html.matchAll(/<tr><td class="a-time">/g)].length, MAX_AGENDA, 'the poster never draws a ninth row');
  assert.deepEqual(checkBrief({ ...s.brief, agenda: [{ item: 'No time' }, { time: '9.00 am' }] }, profile).refusals, [
    'agenda[0].time: each agenda row needs a time, such as 9.30 am',
    'agenda[1].item: each agenda row needs what happens',
  ]);
  assert.match(checkBrief({ ...s.brief, agenda: 'all day' }, profile).refusals[0], /^agenda: must be a list/);
  assert.match(checkBrief({ ...s.brief, agenda: [{ time: '9.00 am', item: 'Tea \u2013 and talks' }] }, profile).refusals[0], /^agenda\[0\]\.item: copy rule/);
});

test('agenda copy is escaped and the agenda label can be changed', () => {
  const c = cases[0];
  const { html } = buildPiece({ brief: { ...c.brief, agendaTitle: 'Schedule', agenda: [{ time: '9 & 10', item: '<b>Talks</b>', who: 'A "B"' }] }, profile: c.profile, assets: c.assets });
  assert.ok(html.includes('<td class="a-time">9 &amp; 10</td><td class="a-item"><span>&lt;b&gt;Talks&lt;/b&gt;</span><span class="a-who">A &quot;B&quot;</span></td>'));
  assert.match(html, /<h2 class="agenda-title"><span>Schedule<\/span><\/h2>/);
  assert.match(buildPiece({ brief: c.brief, profile: c.profile, assets: c.assets }).html, /<span>Programme<\/span>/);
  assert.ok(!buildPiece({ brief: { ...c.brief, agenda: undefined }, profile: c.profile, assets: c.assets }).html.includes('class="agenda-title"'));
});

test('the QR code is printed at least 25 mm square, even zoomed down to fit', () => {
  const px = Number(STYLES.shared.match(/\.qr img \{ width: (\d+)px; height: (\d+)px;/)?.[1]);
  assert.ok(px, 'the shared CSS sizes the QR code');
  const zoomed = px * (PIECES.poster.fit.zoomFloor - 0.03);
  assert.ok(zoomed >= (25 / 25.4) * 96, `${zoomed} px`);
  for (const part of [SECTION, MASTER]) assert.doesNotMatch(STYLES[part], /\.qr img \{[^}]*width/, `${part} must not resize the QR code`);
  for (const b of built.filter((x) => x.assets.qr)) assert.match(b.out.html, /<div class="qr"><img src="[^"]+sample-qr\.png" alt=""><\/div>/, label(b));
});

// ------------------------------------------------------------------ print craft

test('type reads at arm\'s length: nothing set under 15 px (about 11 pt), body copy at 17 px and up', () => {
  for (const [part, css] of Object.entries(STYLES)) {
    for (const [decl, px] of css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) assert.ok(Number(px) >= 15, `${part}: ${decl}`);
  }
  for (const cls of ['sub', 'a-item', 'drow']) {
    const sizes = Object.values(STYLES).flatMap((css) => [...css.matchAll(new RegExp(`\\.${cls}\\b[^{]*\\{[^}]*font-size:\\s*(\\d+)px`, 'g'))].map((m) => Number(m[1])));
    assert.ok(sizes.length, cls);
    for (const s of sizes) assert.ok(s >= 17, `.${cls} at ${s}px`);
  }
  // Zoomed to its floor, 17 px body copy is still about 11 pt (14.67 px) on the page.
  assert.ok(17 * (PIECES.poster.fit.zoomFloor - 0.03) >= 14.6);
});

test('copy keeps a 12 mm safe area: every treatment is padded at least 46 px from each edge', () => {
  const pad = Number(STYLES.shared.match(/--side: (\d+)px/)?.[1]);
  assert.ok(pad >= (12 / 25.4) * 96, `side padding ${pad}`);
  assert.match(STYLES.shared, /\.top \{[^}]*padding-top: (\d+)px/);
  assert.ok(Number(STYLES.shared.match(/\.top \{[^}]*padding-top: (\d+)px/)[1]) >= 46);
});

test('text and ground pairs on posters pass AA in each profile', () => {
  for (const id of [SECTION, MASTER]) {
    const p = getProfile(id);
    for (const [fg, bg] of p.textPairs) assert.ok(contrastRatio(p.tokens[fg], p.tokens[bg]) >= 4.5, `${id}: ${fg} on ${bg}`);
  }
});

// ------------------------------------------------------------------ in step

test('every poster treatment has a builder, a note, and each profile has a light and a dark one', () => {
  for (const p of [SECTION, MASTER].map(getProfile)) {
    const list = p.treatments.poster.event;
    assert.ok(list.length >= 2 && list.length <= 3, p.id);
    assert.deepEqual(p.pieces.poster.event, list.map((t) => t.id));
    assert.ok(list.some((t) => t.ground === 'light') && list.some((t) => t.ground === 'dark'), p.id);
    for (const t of list) {
      assert.ok(t.note.length > 20 && !/[\u2013\u2014]/.test(t.note), `${p.id} ${t.id}`);
      assert.doesNotThrow(() => buildPiece({ brief: cases.find((c) => c.profile === p.id).brief, treatment: t.id, profile: p }), `${p.id} ${t.id}`);
    }
  }
});

test('the poster event declares exactly the fields its module reads, in brief.schema.json', () => {
  const schema = JSON.parse(readFileSync(join(ROOT, 'engine/brief.schema.json'), 'utf8'));
  const slotOf = { qr: ['qr'], background: ['background'], partners: ['partners'], logo: ['logo', 'logos'] };
  const read = (src) => [
    ...[...src.matchAll(/\bbrief\.([A-Za-z]+)/g)].map((x) => x[1]),
    ...[...src.matchAll(/\bassets\.([A-Za-z]+)/g)].flatMap((x) => slotOf[x[1]] ?? [`assets.${x[1]}`]),
  ];
  const src = readFileSync(join(ROOT, 'engine/pieces/poster/event.js'), 'utf8');
  // The logo slot and the partner band (flyer parts) read the logos, partners and their label;
  // detailRows reads date, time and venue.
  const used = new Set([...read(src), 'logo', 'logos', 'partners', 'partnersLabel', 'date', 'time', 'venue']);
  const { required, optional } = schema['x-templates'].poster.event;
  assert.deepEqual([...required, ...optional].sort(), [...used].sort());
  assert.deepEqual(schema.properties.agenda.items.required, ['time', 'item']);
  assert.equal(schema.properties.agenda.maxItems, MAX_AGENDA);
});

test('styles.js is poster.css as built by scripts/build-styles.mjs', () => {
  assert.equal(readFileSync(modulePath('poster'), 'utf8'), stylesModule(readFileSync(cssPath('poster'), 'utf8'), 'poster'));
  assert.deepEqual(Object.keys(STYLES).sort(), [MASTER, SECTION, 'shared'].sort());
  for (const hex of EXCOM) {
    assert.ok(!STYLES[MASTER].toUpperCase().includes(hex.toUpperCase()), hex);
    assert.ok(!STYLES.shared.toUpperCase().includes(hex.toUpperCase()), hex);
  }
});

test('the fullest brief (eight rows, every field) still builds every treatment', () => {
  for (const c of cases.filter((x) => x.name.endsWith(' event'))) {
    for (const t of treatmentsOf(c.profile)) {
      const { html } = buildPiece({ brief: fullAgenda(c.brief), treatment: t.id, profile: c.profile, assets: c.assets });
      assert.equal([...html.matchAll(/<tr><td class="a-time">/g)].length, MAX_AGENDA, `${c.name} ${t.id}`);
    }
  }
});


// ------------------------------------------------------------------ polish before review

test('the accent year runs on after the title, bound to its last word, never a block line of its own', () => {
  for (const b of built.filter((x) => x.brief.accent)) {
    assert.match(b.out.html, /<\/span>&nbsp;<span class="accent">/, label(b));
  }
  assert.doesNotMatch(STYLES.shared, /\.title > \* \{ display: block/);
});

test('date lines keep the day, month and year together; a break may only follow the weekday', () => {
  const NB = '\u00A0';
  assert.equal(wholeDate('Friday, 19 February 2027'), `Friday, 19${NB}February${NB}2027`);
  assert.equal(wholeDate('Saturday 13 March 2027'), `Saturday 13${NB}March${NB}2027`);
  assert.equal(wholeDate('February 19, 2027'), `February${NB}19,${NB}2027`);
  assert.equal(wholeDate('13 March'), `13${NB}March`);
  for (const b of built.filter((x) => /\d{4}/.test(x.brief.date ?? ''))) {
    assert.ok(!b.out.html.includes(b.brief.date.replace(/^.*?(\d{1,2} \w+ \d{4}).*$/, '$1')), `${label(b)}: the date's day, month and year are bound`);
  }
});

test('a hyphenated agenda word is held whole', () => {
  const c = cases.find((x) => x.profile === MASTER && x.name.endsWith(' event'));
  const { html } = buildPiece({ brief: c.brief, treatment: 'block', profile: MASTER, assets: c.assets });
  assert.ok(html.includes('team <span class="nobr">sign-in</span>'));
});
