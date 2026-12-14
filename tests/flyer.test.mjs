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
import { IDENTIFIER_SIZE, parseDate, splitName, headline, cutHeadline, HEADLINE_MARK, LONE_WORD_MAX } from '../engine/pieces/flyer/parts.js';
import { STYLES } from '../engine/pieces/flyer/styles.js';
import { stylesModule, CSS_PATH, MODULE_PATH } from '../scripts/build-styles.mjs';
import { wallLayout } from '../engine/wall.js';
import { getProfile } from '../engine/profiles/index.js';
import { validateBriefShape } from '../engine/brief.js';
import { checkBrief } from '../engine/rules.js';
import { fontStack } from '../engine/fonts.js';
import { PARTNER_AREA_SHARE, fitPartners } from '../engine/slots.js';
import { PIECES } from '../engine/pieces/registry.js';
import { contrastRatio } from '../engine/profiles/index.js';
import { loadSamples, sampleCases, ROOT } from './helpers/samples.mjs';

const SECTION = 'ieee-sri-lanka-section';
const MASTER = 'ieee-master';
const SIZES = ['post', 'story'];
const EXCOM = [getProfile(SECTION).tokens.exTop, getProfile(SECTION).tokens.exMid, getProfile(SECTION).tokens.exBot, getProfile(SECTION).tokens.surname];

const cases = sampleCases();
const treatmentsOf = (c) => getProfile(c.profile).treatments.flyer[c.brief.template];

/** Every built document: each sample case, each treatment, each size. */
const built = cases.flatMap((c) => treatmentsOf(c).flatMap((t) => SIZES.map((size) => ({
  ...c, treatment: t, size, out: buildPiece({ brief: c.brief, treatment: t.id, size, profile: c.profile, assets: c.assets }),
}))));
const label = (b) => `${b.name} ${b.treatment.id} ${b.size}`;

// ------------------------------------------------------------------ samples

test('there is a sample brief per profile and flyer template, plus approved event variants', () => {
  const found = loadSamples().map((s) => `${s.profile}/${s.sample}`);
  const unitThemes = ['lm', 'sight', 'wie', 'yp'];
  const expected = [
    ...['award-concepts', 'award', 'event', 'lm', 'panel', 'person', 'recap', 'scene', 'sight', 'wie', 'yp'].map((t) => `${MASTER}/${t}`),
    ...['award', 'event', 'panel', 'person', 'recap', 'scene'].map((t) => `${SECTION}/${t}`),
  ];
  assert.ok(unitThemes.every((t) => found.includes(`${MASTER}/${t}`)));
  assert.deepEqual(found, expected);
});

test('every sample brief passes the schema and the brand rules', () => {
  for (const s of loadSamples()) {
    assert.deepEqual(validateBriefShape(s.brief).errors, [], s.file);
    const { refusals } = checkBrief(s.brief, getProfile(s.profile));
    assert.deepEqual(refusals, [], s.file);
  }
});

test('master samples use the SAMPLE UNIT logo, light and reversed', () => {
  for (const s of loadSamples().filter((x) => x.profile === MASTER)) {
    assert.deepEqual(s.brief.logos.map((l) => [l.src, l.ground]), [
      ['../assets/sample-unit-logo.png', 'light'], ['../assets/sample-unit-logo-reversed.png', 'dark'],
    ], s.file);
  }
});

// ------------------------------------------------------------------ building

test('every sample builds every treatment at post and story size', () => {
  assert.ok(built.length >= 8 * 3 * 2);
  for (const b of built) {
    const { html, width, height, ground } = b.out;
    assert.equal(width, 1080, label(b));
    assert.equal(height, b.size === 'post' ? 1350 : 1920, label(b));
    assert.equal(ground, b.treatment.ground, label(b));
    assert.match(html, /^<!doctype html>/, label(b));
    assert.match(html, /<main class="flyer[ "]/, label(b));
    assert.match(html, new RegExp(`--w: ${width}px; --h: ${height}px;`), label(b));
    assert.match(html, /@font-face/, label(b));
    assert.match(html, /document\.body\.dataset\.ready = '1'/, label(b));
  }
});

test('no piece uses rgba, opacity, blur, filters, masks or a blurred box-shadow', () => {
  for (const b of built) {
    // Strip base64 raster payloads (from Node test fixtures) so random base64 bytes are not matched as CSS tokens.
    const html = b.out.html.replace(/data:image\/[^"']+/g, 'data:image/stripped');
    for (const word of ['rgba(', 'opacity', 'blur']) assert.ok(!html.toLowerCase().includes(word), `${label(b)} contains ${word}`);
    // The page script calls Array.prototype.filter, so the CSS-only words skip the script.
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

test('the Section event/navy document in particular is PDF safe', () => {
  const b = built.find((x) => x.profile === SECTION && x.brief.template === 'event' && x.treatment.id === 'navy');
  assert.ok(b);
  assert.doesNotMatch(b.out.html, /rgba\(|opacity|blur/);
});

test('master pieces never carry ExCom tokens or the Section look', () => {
  for (const b of built.filter((x) => x.profile === MASTER)) {
    const html = b.out.html.toUpperCase();
    for (const hex of EXCOM) assert.ok(!html.includes(hex.toUpperCase()), `${label(b)} contains ${hex}`);
    assert.ok(!html.includes('IEEE SL LOGO'), `${label(b)} carries a Section identifier`);
  }
});

test('Section person treatments sit the person on the ExCom gradient', () => {
  const person = built.filter((x) => x.profile === SECTION && x.brief.template === 'person');
  const gradient = /linear-gradient\(180deg, #0F6092[^)]*#011F32/i;
  const onGradient = person.filter((b) => gradient.test(b.out.html));
  assert.ok(onGradient.some((b) => b.treatment.id === 'spotlight'));
  assert.ok(onGradient.some((b) => b.treatment.id === 'card'));
});

test('the Section uses its pack: White on dark grounds, Original on light, never an uploaded logo', () => {
  for (const b of built.filter((x) => x.profile === SECTION)) {
    const want = b.treatment.ground === 'dark' ? 'IEEE%20SL%20Logo%20-%20Horizontal%20-%20White.svg' : 'IEEE%20SL%20Logo%20-%20Horizontal%20-%20Original.svg';
    assert.ok(b.out.html.includes(`/engine/profiles/${SECTION}/identifiers/${want}`), label(b));
    assert.ok(!b.out.html.includes('sample-unit-logo'), label(b));
  }
});

test('master pieces pick the unit logo for the ground and keep its aspect', () => {
  for (const b of built.filter((x) => x.profile === MASTER && x.assets.logo)) {
    const want = b.treatment.ground === 'dark' ? 'sample-unit-logo-reversed.png' : 'sample-unit-logo.png';
    const m = b.out.html.match(new RegExp(`<img class="logo" src="/samples/assets/${want}"[^>]*style="width:([\\d.]+)px;height:([\\d.]+)px"`));
    assert.ok(m, `${label(b)} has no ${want}`);
    const file = b.assets.logo.find((l) => l.src.endsWith(`/${want}`));
    assert.ok(Math.abs(Number(m[1]) / Number(m[2]) - file.width / file.height) < 0.01, `${label(b)} stretches the logo`);
  }
});

test('the base URL prefixes fonts and identifiers', () => {
  const c = cases.find((x) => x.profile === SECTION);
  const { html } = buildPiece({ brief: c.brief, profile: SECTION, assets: c.assets, base: 'https://design.example.org/kit/' });
  assert.match(html, /url\("https:\/\/design\.example\.org\/kit\/engine\/fonts\/open-sans\//);
  assert.match(html, /src="https:\/\/design\.example\.org\/kit\/engine\/profiles\/ieee-sri-lanka-section\/identifiers\//);
});

test('treatment and size default to the brief, then the profile default and post', () => {
  const c = cases.find((x) => x.profile === SECTION && x.brief.template === 'event');
  assert.match(buildPiece({ brief: c.brief, profile: SECTION, assets: c.assets }).html, /class="flyer navy/);
  const story = buildPiece({ brief: { ...c.brief, treatment: 'light', size: 'story' }, profile: SECTION, assets: c.assets });
  assert.equal(story.height, 1920);
  assert.match(story.html, /class="flyer light/);
  assert.throws(() => buildPiece({ brief: c.brief, treatment: 'nope', profile: SECTION, assets: c.assets }), /navy, light, date/);
});

test('the brief font is used when the profile allows it, else the profile default', () => {
  const s = cases.find((x) => x.profile === SECTION);
  assert.ok(buildPiece({ brief: { ...s.brief, font: 'outfit' }, profile: SECTION, assets: s.assets }).html.includes(`--font: ${fontStack('outfit')};`));
  const m = cases.find((x) => x.profile === MASTER);
  assert.ok(buildPiece({ brief: { ...m.brief, font: 'outfit' }, profile: MASTER, assets: m.assets }).html.includes(`--font: ${fontStack('open-sans')};`));
  assert.match(fontStack('open-sans'), /Noto Sans Sinhala.*Noto Sans Tamil/);
});

test('copy is escaped', () => {
  const c = cases.find((x) => x.profile === MASTER && x.brief.template === 'event');
  const { html } = buildPiece({ brief: { ...c.brief, title: 'Tea & <b>talks</b>' }, profile: MASTER, assets: c.assets });
  // Headlines bind short words with a no-break space (see headline below).
  assert.ok(html.includes('Tea\u00A0&amp;\u00A0&lt;b&gt;talks&lt;/b&gt;'));
  assert.ok(!html.includes('<b>talks</b>'));
});

// ------------------------------------------------------------------ logo slots

test('master without a logo shows the marked placeholder, and nothing can be downloaded', () => {
  const c = cases.find((x) => x.name === 'ieee-master event no logo');
  for (const t of treatmentsOf(c)) {
    const { html } = buildPiece({ brief: c.brief, treatment: t.id, profile: MASTER, assets: c.assets });
    assert.ok(html.includes('Your unit logo'), t.id);
    assert.ok(!/<img class="logo"/.test(html), t.id);
  }
  const list = availableTreatments(c.brief, MASTER, []);
  assert.deepEqual(list.map((t) => t.id), treatmentsOf(c).map((t) => t.id));
  for (const t of list) assert.deepEqual([t.ok, t.reason], [false, 'add your unit logo to download']);
});

test('a dark master treatment without a dark logo is not available, and draws no light logo on dark', () => {
  // The sample with the recipient's cut-out, so the photo-led award concepts are open too.
  const c = cases.find((x) => x.name === `${MASTER} award single`);
  const light = [{ ...c.assets.logo[0] }];
  assert.equal(light[0].ground, 'light');
  const list = availableTreatments(c.brief, MASTER, light, c.assets);
  const dark = getProfile(MASTER).treatments.flyer.award.filter((t) => t.ground === 'dark');
  assert.ok(dark.length > 0);
  for (const t of list) {
    const isDark = dark.some((d) => d.id === t.id);
    assert.deepEqual([t.ok, t.reason], isDark ? [false, 'add a reversed logo to use this one'] : [true, undefined], t.id);
  }
  const { html } = buildPiece({ brief: c.brief, treatment: dark[0].id, profile: MASTER, assets: { ...c.assets, logo: light } });
  assert.ok(!html.includes('sample-unit-logo.png'));
  assert.ok(html.includes('Your reversed logo'));
});

test('the Section offers every treatment whatever logos are uploaded', () => {
  for (const s of loadSamples().filter((x) => x.profile === SECTION)) {
    for (const t of availableTreatments(s.brief, SECTION, [])) assert.equal(t.ok, true, `${s.template} ${t.id}`);
  }
});

test('availableTreatments carries every note, and date-led treatments need a day and month', () => {
  for (const s of loadSamples()) {
    const list = availableTreatments(s.brief, s.profile, [{ src: 'l.png', ground: 'light', confirmed: true }, { src: 'd.png', ground: 'dark', confirmed: true }]);
    for (const t of list) {
      assert.ok(t.note.length > 20, `${s.profile} ${s.template} ${t.id}`);
      assert.doesNotMatch(t.note, new RegExp('[\\u2013\\u2014]'));
      // A concept draws no speaker lineup, so a panel brief is not offered one; photo cover
      // needs the event's photo, which this call does not pass.
      const row = getProfile(s.profile).treatments.flyer[s.template].find((x) => x.id === t.id);
      const lineup = row.concept && s.brief.speakers?.length;
      // Nor a cut-out (halo portrait) or a photo (quote), which this call does not pass, or a quote the sample lacks.
      const unmet = row.needsPhoto || row.needsCutout || row.needsPhotos || (row.needsQuote && !s.brief.quote);
      assert.equal(t.ok, !lineup && !unmet, `${s.profile} ${s.template} ${t.id}`);
    }
  }
  for (const p of [SECTION, MASTER]) {
    const s = loadSamples().find((x) => x.profile === p && x.template === 'event');
    // The classic date-led treatment; the master's big date concept rows (big-date-dark and
    // big-date-light) need a date too, and tests/concepts.test.mjs holds them.
    const dated = getProfile(p).treatments.flyer.event.filter((t) => t.needsDate && !t.concept).map((t) => t.id);
    assert.equal(dated.length, 1, p);
    const files = [{ src: 'l.png', ground: 'light', confirmed: true }];
    const t = availableTreatments({ ...s.brief, date: 'Next Saturday' }, p, files).find((x) => x.id === dated[0]);
    assert.deepEqual([t.ok, t.reason], [false, 'this one needs a date with a day and a month, such as 13 March']);
    // It still builds, so the studio can show it.
    assert.match(buildPiece({ brief: { ...s.brief, date: 'Next Saturday' }, treatment: dated[0], profile: p, assets: { logo: files } }).html, /Next Saturday/);
  }
});

test('partners sit on the white band, each smaller than the identifier', () => {
  let checked = 0;
  for (const b of built.filter((x) => x.assets.partners?.length)) {
    const band = b.out.html.match(/<footer class="partners">([\s\S]*?)<\/footer>/);
    assert.ok(band, label(b));
    const drawn = [...band[1].matchAll(/<img class="partner"[^>]*width:([\d.]+)px;height:([\d.]+)px/g)].map((m) => [Number(m[1]), Number(m[2])]);
    assert.equal(drawn.length, b.assets.partners.length, label(b));
    const logo = b.out.html.match(/class="logo[^"]*"[^>]*style="width:([\d.]+)px;height:([\d.]+)px"/);
    const idBox = { width: Number(logo[1]), height: Number(logo[2]) };
    const identifier = idBox.width * idBox.height;
    // The unrounded boxes, as partnerBand lays them out (its default row on every flyer), which
    // the drawn boxes are to two decimals; the drawn ones' rounding is not held against the rule.
    const row = { width: 960, height: band[1].includes('class="partners-label"') ? 66 : 80, gap: 72 };
    const boxes = fitPartners(b.assets.partners, row, idBox);
    const r2 = (n) => Math.round(n * 100) / 100;
    assert.deepEqual(boxes.map((x) => [r2(x.width), r2(x.height)]), drawn, `${label(b)}: the drawn partners are the laid out ones`);
    for (const { width, height } of boxes) assert.ok(width * height <= PARTNER_AREA_SHARE * identifier + 1e-9, `${label(b)} partner ${width * height} vs identifier ${identifier}`);
    checked += boxes.length;
  }
  assert.ok(checked >= 10, `checked ${checked} partner boxes`);
  const c = cases.find((x) => x.profile === SECTION && x.brief.template === 'person');
  assert.ok(!buildPiece({ brief: c.brief, profile: SECTION, assets: c.assets }).html.includes('class="partners"'));
});

test('every treatment has a builder and every master template has a light and a dark treatment', () => {
  for (const p of [SECTION, MASTER].map(getProfile)) {
    for (const [template, list] of Object.entries(p.treatments.flyer)) {
      assert.deepEqual(p.pieces.flyer[template], list.map((t) => t.id));
      for (const t of list) assert.ok(['light', 'dark'].includes(t.ground), `${p.id} ${template} ${t.id}`);
      if (p.id === MASTER) {
        // Three classic treatments, then any concepts (tests/concepts.test.mjs holds those).
        const classic = list.filter((t) => !t.concept);
        assert.equal(classic.length, 3, template);
        assert.deepEqual(list.slice(0, 3), classic, `${template}: the classic three come first`);
        assert.ok(classic.some((t) => t.ground === 'light') && classic.some((t) => t.ground === 'dark'), template);
      }
    }
  }
});

// ------------------------------------------------------------------ parts

test('the identifier sizes match the Section SVG files', () => {
  const dir = join(ROOT, 'engine/profiles', SECTION, 'identifiers');
  for (const [layout, name] of [['horizontal', 'IEEE SL Logo - Horizontal - Original.svg'], ['stacked', 'IEEE SL Logo - Vertical - Original.svg']]) {
    const svg = readFileSync(join(dir, name), 'utf8');
    const m = svg.match(/<svg[^>]*\bwidth="(\d+)"[^>]*\bheight="(\d+)"/);
    assert.deepEqual([Number(m[1]), Number(m[2])], IDENTIFIER_SIZE[layout], layout);
  }
});

test('styles.js is flyer.css as built by scripts/build-styles.mjs', () => {
  assert.equal(readFileSync(MODULE_PATH, 'utf8'), stylesModule(readFileSync(CSS_PATH, 'utf8')));
  assert.deepEqual(Object.keys(STYLES).sort(), [MASTER, SECTION, 'shared'].sort());
  for (const hex of EXCOM) assert.ok(!STYLES[MASTER].toUpperCase().includes(hex.toUpperCase()), hex);
  assert.ok(!STYLES.shared.toUpperCase().includes(EXCOM[0].toUpperCase()));
});

test('parseDate and splitName', () => {
  assert.deepEqual(parseDate('Saturday, 13 March 2027'), { day: '13', month: 'MAR', weekday: 'Saturday' });
  assert.deepEqual(parseDate('March 7th'), { day: '07', month: 'MAR', weekday: '' });
  assert.equal(parseDate('Next Saturday'), null);
  assert.deepEqual(splitName('Dr. Jordan Example'), { first: 'Dr. Jordan', last: 'Example' });
  assert.deepEqual(splitName('Plato'), { first: '', last: 'Plato' });
});

test('wallLayout fills the box edge to edge with even gutters and no overlap', () => {
  const aspects = [1.5, 0.75, 1, 1.5, 1.33, 0.8];
  for (const reserve of [null, { width: 500, height: 400 }]) {
    const box = { width: 1080, height: 1200, gutter: 8, reserve };
    const { photos, tile } = wallLayout(aspects, box);
    assert.deepEqual(photos.map((p) => p.index).sort(), [0, 1, 2, 3, 4, 5]);
    const rects = tile ? [...photos, tile] : photos;
    const area = rects.reduce((s, r) => s + r.w * r.h, 0);
    assert.ok(area <= 1080 * 1200 && area > 1080 * 1200 * 0.95, `area ${area}`);
    assert.equal(Math.max(...rects.map((r) => r.x + r.w)), 1080);
    assert.equal(Math.max(...rects.map((r) => r.y + r.h)), 1200);
    for (const a of rects) {
      for (const b of rects) {
        if (a === b) continue;
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        assert.ok(!overlap, `${JSON.stringify(a)} overlaps ${JSON.stringify(b)}`);
      }
    }
    if (reserve) assert.deepEqual([tile.x, tile.y, tile.w], [0, 0, 500]);
  }
  assert.deepEqual(wallLayout([], { width: 10, height: 10 }), { photos: [], tile: null });
});

// ------------------------------------------------------------------ fix round 1

test('every gradient in the flyer CSS has a full stop list', () => {
  for (const [part, css] of Object.entries(STYLES)) {
    for (const [g] of css.matchAll(/(?:linear|radial)-gradient\([^()]*\)/g)) {
      const args = g.slice(g.indexOf('(') + 1, -1).split(',').map((a) => a.trim());
      assert.ok(args.filter((a) => /#[0-9A-F]{6}/i.test(a)).length >= 2 && args.every(Boolean), `${part}: ${g}`);
    }
    assert.doesNotMatch(css, /,\s*\)|\(\s*,/, part);
  }
});

test('on glowing dark master grounds, text is white or IEEE Blue at 20 per cent', () => {
  const m = getProfile(MASTER);
  const allowed = [m.tokens.white, m.tokens.blue20];
  for (const fg of ['white', 'blue20']) {
    for (const bg of ['blue', 'darkBlue']) assert.ok(m.textPairs.some(([a, b]) => a === fg && b === bg), `${fg} on ${bg}`);
  }
  // The glows run from IEEE Blue to Dark Blue, so every stop is at least as dark as IEEE Blue.
  for (const hex of allowed) assert.ok(contrastRatio(hex, m.tokens.blue) >= 4.5, hex);
  let seen = 0;
  for (const [, selector, body] of STYLES[MASTER].matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/\.m-(dark|hero|stage)\b/.test(selector)) continue;
    for (const [, value] of body.matchAll(/(?:^|;)\s*color:\s*([^;]+)/g)) {
      seen++;
      assert.ok(allowed.includes(value.trim().toUpperCase()), `${selector.trim()}: color ${value.trim()}`);
    }
  }
  assert.ok(seen >= 8, `only ${seen} colour declarations checked`);
});

test('each template declares exactly the fields its module reads, in brief.schema.json', () => {
  const schema = JSON.parse(readFileSync(join(ROOT, 'engine/brief.schema.json'), 'utf8'));
  const slotOf = { qr: ['qr'], photo: ['photo'], photos: ['photos'], background: ['background'], partners: ['partners'], logo: ['logo', 'logos'] };
  const read = (src) => ({
    brief: [...src.matchAll(/\bbrief\.([A-Za-z]+)/g)].map((x) => x[1]),
    assets: [...src.matchAll(/\bassets\.([A-Za-z]+)/g)].flatMap((x) => slotOf[x[1]] ?? [`assets.${x[1]}`]),
  });
  const parts = read(readFileSync(join(ROOT, 'engine/parts.js'), 'utf8'));
  for (const template of ['event', 'person', 'award', 'recap']) {
    const src = readFileSync(join(ROOT, `engine/pieces/flyer/${template}.js`), 'utf8');
    const own = read(src);
    // Every template uses the logo slot and the partner band; detailRows reads date, time and
    // venue; the person photo parts read the photo and photoOnGradient.
    const shared = [
      ...parts.assets.filter((f) => ['logo', 'logos', 'partners'].includes(f)), 'partnersLabel',
      ...(/detailRows\(brief\)/.test(src) ? ['date', 'time', 'venue'] : []),
      ...(/\bonGradient\(/.test(src) ? ['photoOnGradient'] : []),
      ...(/PhotoImg\(|isCutoutPhoto\(/.test(src) ? ['photo'] : []),
      ...(/backgroundMode\(/.test(src) ? ['background', 'backgroundStyle'] : []),
      // The person concepts (engine/pieces/flyer/concepts/) read the speaker's quote.
      ...(template === 'person' ? ['quote'] : []),
    ];
    const used = new Set([...own.brief, ...own.assets, ...shared]);
    const { required, optional } = schema['x-templates'].flyer[template];
    assert.deepEqual([...required, ...optional].sort(), [...used].sort(), template);
  }
});

test('pieces embed only the faces their profile allows, plus the script fallbacks', () => {
  for (const b of built.filter((x) => x.size === 'post')) {
    const faces = new Set([...b.out.html.matchAll(/font-family: "([^"]+)";\s*font-style/g)].map((x) => x[1]));
    if (b.profile === MASTER) {
      assert.deepEqual([...faces].sort(), ['Lora', 'Noto Sans Sinhala', 'Noto Sans Tamil', 'Open Sans'], label(b));
    } else {
      assert.deepEqual([...faces].sort(), ['Noto Sans Sinhala', 'Noto Sans Tamil', 'Open Sans', 'Outfit', 'Poppins'], label(b));
    }
  }
});

test('the page script always marks the piece ready, and records a failure', () => {
  const { html } = built[0].out;
  assert.match(html, /<body data-ready="0" class=/);
  assert.match(html, /\} catch \(e\) \{\s*document\.body\.dataset\.fitError = /);
  assert.match(html, /\} finally \{\s*document\.body\.dataset\.ready = '1';/);
});

// ------------------------------------------------------------------ polish before review

const NB = '\u00A0';

test('headlines keep short words and the last two words off the line ends', () => {
  // Each starts with the mark the page script balances and inspectPage checks.
  const M = `<!--${HEADLINE_MARK}-->`;
  assert.equal(headline('Thank you for a great Open Day'), `${M}Thank${NB}you for a${NB}great Open${NB}Day`);
  assert.equal(headline('Outstanding Volunteer of the Year'), `${M}Outstanding Volunteer of${NB}the${NB}Year`);
  assert.equal(headline('Robotics Build Night'), `${M}Robotics Build${NB}Night`);
  assert.equal(headline('Mentoring'), `${M}Mentoring`);
  assert.equal(headline('Tea & <talks> on 13 May'), `${M}Tea${NB}&amp;${NB}&lt;talks&gt; on${NB}13${NB}May`);
});

test('a short word (LONE_WORD_MAX letters or digits) at either end of a headline is bound to the word beside it', () => {
  const M = `<!--${HEADLINE_MARK}-->`;
  assert.equal(LONE_WORD_MAX, 6);
  // The year never ends a line alone, nor "Unit" starts one: the whole sets on one line.
  assert.equal(headline('Unit awards 2026'), `${M}Unit${NB}awards${NB}2026`);
  assert.equal(headline('Volunteer Open Day 2027'), `${M}Volunteer Open Day${NB}2027`);
  assert.equal(headline('Annual general meeting'), `${M}Annual${NB}general meeting`);
  assert.equal(headline('Awards 2026'), `${M}Awards${NB}2026`);
  assert.equal(headline('Two words'), `${M}Two${NB}words`);
  // Two long words, or a long first and last word, still break anywhere.
  assert.equal(headline('Distinguished Volunteer'), `${M}Distinguished Volunteer`);
  assert.equal(headline('Outstanding chapter volunteers'), `${M}Outstanding chapter volunteers`);
  // A word is measured in letters and digits, as inspectPage counts them: "(2026)" is short.
  assert.equal(headline('Outstanding volunteers (2026)'), `${M}Outstanding volunteers${NB}(2026)`);
  // A no-break space in the copy is kept.
  assert.equal(headline(`Distinguished${NB}Volunteer award`), `${M}Distinguished${NB}Volunteer${NB}award`);
});

test('Sinhala and Tamil headlines are bound between whole words only, their clusters untouched', () => {
  const M = `<!--${HEADLINE_MARK}-->`;
  // Words are counted in graphemes (engine/headline-mark.js): a letter with its vowel sign or
  // virama is one, so "ස්වේච්ඡා" counts four and "சேவை" two (bound to the next word, as "of" is).
  const si = 'ස්වේච්ඡා සේවක දිනය 2027';
  assert.equal(headline(si), `${M}ස්වේච්ඡා${NB}සේවක දිනය${NB}2027`);
  const ta = 'தன்னார்வலர் சேவை தினம் 2027';
  assert.equal(headline(ta), `${M}தன்னார்வலர் சேவை${NB}தினம்${NB}2027`);
  for (const s of [si, ta]) {
    const text = headline(s).slice(M.length);
    assert.equal(text.replaceAll(NB, ' '), s);
    assert.deepEqual(text.split(/\s/), s.split(' '));
  }
});

test('a two-tone title is cut where the bound headline may break, nearest its balance point', () => {
  // The roll's inline title: cut after the middle word, joined by the space that stood there.
  assert.deepEqual(cutHeadline('Unit awards 2026'), { first: `Unit${NB}awards`, second: '2026', joint: NB });
  assert.deepEqual(cutHeadline('Chapter volunteers of the year'), { first: 'Chapter volunteers of', second: `the${NB}year`, joint: NB });
  // The frame's title, set on two lines: at a break, the two parts as near equal as it allows.
  assert.deepEqual(cutHeadline('Outstanding volunteers of the year 2026', { atBreak: true }), { first: 'Outstanding volunteers', second: `of${NB}the year${NB}2026`, joint: ' ' });
  assert.deepEqual(cutHeadline('Chapter volunteers of the year', { atBreak: true }), { first: 'Chapter volunteers', second: `of${NB}the${NB}year`, joint: ' ' });
  // Bound whole: no break to cut at, so it stays one line, cut for colour in the middle.
  assert.deepEqual(cutHeadline('Awards 2026', { atBreak: true }), { first: 'Awards', second: '2026', joint: NB });
  assert.deepEqual(cutHeadline('Unit awards 2026', { atBreak: true }), { first: `Unit${NB}awards`, second: '2026', joint: NB });
  assert.deepEqual(cutHeadline('Awards'), { first: 'Awards', second: '', joint: '' });
});

test('no piece turns the lone-word check off: it blocks a download in the studio like any problem', () => {
  for (const [id, spec] of Object.entries(PIECES)) assert.ok(!('loneWords' in (spec.check ?? {})), id);
});

test('the award frame and roll titles never set a short word on a line of its own', () => {
  const c = cases.find((x) => x.name === 'ieee-sri-lanka-section award several');
  const frameTitle = (title) => buildPiece({ brief: { ...c.brief, title }, treatment: 'frame', profile: SECTION, assets: c.assets })
    .html.match(/<h1 class="frame-title"[^>]*>([\s\S]*?)<\/h1>/)[1];
  // Two or three words with a short one are bound whole: one line, ink then blue.
  assert.equal(frameTitle('Awards 2026'), `<span class="t-ink"><!--${HEADLINE_MARK}-->Awards</span>&nbsp;<span class="t-blue"><!--${HEADLINE_MARK}-->2026</span>`);
  assert.ok(!frameTitle('Unit awards 2026').includes('<br>'));
  // A longer title breaks between its two lines where the binding allows.
  assert.equal(frameTitle('Outstanding volunteers of the year 2026'), `<span class="t-ink"><!--${HEADLINE_MARK}-->Outstanding volunteers</span><br><span class="t-blue"><!--${HEADLINE_MARK}-->of${NB}the year${NB}2026</span>`);
  const m = cases.find((x) => x.name === 'ieee-master award');
  const roll = buildPiece({ brief: m.brief, treatment: 'roll', profile: MASTER, assets: m.assets }).html.match(/<h1 class="two-tone"[^>]*>([\s\S]*?)<\/h1>/)[1];
  assert.equal(roll, `<span class="t-dark"><!--${HEADLINE_MARK}-->Unit${NB}awards</span>&nbsp;<span class="t-blue"><!--${HEADLINE_MARK}-->2026</span>`);
});

test('event titles and their accent are two balanced block lines, never split by a forced break', () => {
  // Concepts set their own titles (a two-tone title breaks between its tones on purpose).
  for (const b of built.filter((x) => x.brief.template === 'event' && !x.treatment.concept)) {
    const title = b.out.html.match(/<h1 class="(?:title|panel-title)"[^>]*>([\s\S]*?)<\/h1>/)[1];
    assert.ok(!title.includes('<br>'), label(b));
  }
  for (const part of [SECTION, MASTER]) assert.match(STYLES[part], /\.title > \* \{ display: block; text-wrap: balance; \}/, part);
});

test('the Section halo shows the year in its kicker, with no hidden watermark', () => {
  const b = built.find((x) => x.profile === SECTION && x.treatment.id === 'halo' && x.brief.year);
  assert.ok(b);
  assert.ok(!b.out.html.includes('class="year"'));
  const kicker = b.out.html.match(/<div class="gold-kicker"><i><\/i><span>(.*?)<\/span><i><\/i><\/div>/)?.[1].replace(/<\/?span[^>]*>/g, '');
  assert.equal(kicker, `${b.brief.kicker} &#183; ${b.brief.year}`);
});

test('a thank-you title is not repeated in the line under the hero', () => {
  const c = cases.find((x) => x.profile === SECTION && x.brief.template === 'recap');
  const line = (brief) => buildPiece({ brief, treatment: 'thanks', profile: SECTION, assets: c.assets }).html.match(/<div class="thanks-title">(.*?)<\/div>/)?.[1].replace(/<\/?span[^>]*>/g, '');
  assert.match(c.brief.title, /^Thank you/);
  assert.equal(line(c.brief), `${c.brief.eventTitle} &#183; ${c.brief.date}`);
  assert.equal(line({ ...c.brief, title: 'Open Day 2027' }), `Open Day 2027 &#183; ${c.brief.date}`);
  assert.equal(line({ ...c.brief, eventTitle: undefined }), c.brief.date);
});

test('start-aligned unit logos and pill rows are marked for the page script', () => {
  const feature = built.find((x) => x.name === 'ieee-master event' && x.treatment.id === 'feature');
  assert.match(feature.out.html, /<img class="logo" src="[^"]+" alt="" data-clear="[\d.]+" data-ink="start"/);
  const portrait = built.find((x) => x.name === 'ieee-master person' && x.treatment.id === 'portrait');
  assert.doesNotMatch(portrait.out.html, /<img class="logo"[^>]*data-ink=/);
  const light = built.find((x) => x.name === 'ieee-sri-lanka-section event' && x.treatment.id === 'light');
  assert.match(light.out.html, /<ul class="chips" data-wrap-tight>/);
  for (const hook of ['img.logo[data-ink="start"]', '[data-wrap-tight]']) assert.ok(feature.out.html.includes(hook), hook);
});

test('concept needs (cut-out, photos, quote) gate a treatment until they are met', () => {
  const c = cases.find((x) => x.profile === MASTER && x.brief.template === 'event' && x.assets.logo?.length);
  const logos = [{ ...c.assets.logo[0] }];
  const profile = structuredClone(getProfile(MASTER));
  const metas = {
    cut: { id: 'test-cut', ground: 'light', note: 't', concept: true, variants: 2, needsCutout: true },
    photos: { id: 'test-photos', ground: 'light', note: 't', concept: true, variants: 2, needsPhotos: 3 },
    quote: { id: 'test-quote', ground: 'light', note: 't', concept: true, variants: 2, needsQuote: true },
  };
  profile.treatments.flyer.event.push(...Object.values(metas));
  const pick = (brief, assets, id) => availableTreatments(brief, profile, logos, assets).find((t) => t.id === id);
  const brief = { ...c.brief };

  assert.deepEqual([pick(brief, { photo: { src: 'p.png' } }, 'test-cut').ok, pick(brief, { photo: { src: 'p.png' } }, 'test-cut').reason],
    [false, 'this one needs a cut-out photo (a transparent background); add one under Your images']);
  assert.equal(pick(brief, {}, 'test-cut').ok, false);
  assert.equal(pick(brief, { photo: { src: 'p.png', cutout: true } }, 'test-cut').ok, true);

  const two = pick(brief, { photos: [{}, {}] }, 'test-photos');
  assert.deepEqual([two.ok, two.reason], [false, 'this one needs at least 3 photos']);
  assert.equal(pick(brief, { photos: [{}, {}, {}] }, 'test-photos').ok, true);

  const noQuote = pick(brief, {}, 'test-quote');
  assert.deepEqual([noQuote.ok, noQuote.reason], [false, 'this one needs a short quote from the speaker']);
  assert.equal(pick({ ...brief, quote: 'Build things.' }, {}, 'test-quote').ok, true);
});
