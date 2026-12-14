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
import { PIECES, pieceSize, aPiece } from '../engine/pieces/registry.js';
import { STYLES } from '../engine/pieces/slide/styles.js';
import { stylesModule, cssPath, modulePath } from '../scripts/build-styles.mjs';
import { getProfile, contrastRatio } from '../engine/profiles/index.js';
import { validateBriefShape, TEMPLATES } from '../engine/brief.js';
import { checkBrief, REQUIRED, MAX_SPEAKERS } from '../engine/rules.js';
import { PARTNER_AREA_SHARE } from '../engine/slots.js';
import { loadSamples, sampleCases, fullSlide, ROOT } from './helpers/samples.mjs';

const SECTION = 'ieee-sri-lanka-section';
const MASTER = 'ieee-master';
const EXCOM = ['exTop', 'exMid', 'exBot', 'surname'].map((t) => getProfile(SECTION).tokens[t]);

const cases = sampleCases('/', 'slide');
const treatmentsOf = (profile) => getProfile(profile).treatments.slide.talk;
/** The treatments a case can use: the speaker-led one only with a photo and one speaker. */
const usable = (c) => treatmentsOf(c.profile).filter((t) => (!t.needsPhoto || c.assets.photo) && (!t.oneSpeaker || c.brief.speakers.length < 2));

const built = cases.flatMap((c) => usable(c).map((t) => ({
  ...c, treatment: t, out: buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets }),
})));
const label = (b) => `${b.name} ${b.treatment.id}`;
const page = (html) => html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<script>[\s\S]*?<\/script>/g, '');

// ------------------------------------------------------------------ the piece

test('the slide cover is 1920 x 1080, a PNG at its native size, with an 80 px safe area all round', () => {
  const { width, height, mm } = pieceSize('slide', 'slide');
  assert.deepEqual([width, height, mm], [1920, 1080, undefined]);
  assert.equal(width / height, 16 / 9);
  const spec = PIECES.slide;
  assert.deepEqual([spec.formats, spec.pngScale, spec.pdf, spec.medium], [['png'], 1, null, 'screen']);
  assert.deepEqual([spec.name, spec.noun, aPiece('slide')], ['Slide cover', 'slide cover', 'a slide cover']);
  // inspectPage's floor sits safeBottom - 8 above the bottom; 88 holds the copy 80 px clear,
  // and safeEdge holds the other three sides. The page script ends the copy no lower.
  assert.deepEqual(spec.check, { safeBottom: 88, safeEdge: 80 });
  assert.ok(spec.fit.safeBottom >= spec.check.safeBottom);
  // The zoom stops at 0.94: the 38 px speaker line is still about 36 px.
  assert.ok(spec.fit.zoomFloor > 0.94 && spec.fit.zoomFloor <= 0.97, String(spec.fit.zoomFloor));
});

test('buildPiece hands back the 80 px safe area to check', () => {
  assert.deepEqual(built[0].out.check, { safeBottom: 88, safeEdge: 80 });
});

// ------------------------------------------------------------------ samples and fields

test('there is a talk sample per profile, and each passes the schema and the brand rules', () => {
  const found = loadSamples('slide');
  assert.deepEqual(found.map((s) => `${s.profile}/${s.template}`), [`${MASTER}/talk`, `${SECTION}/talk`]);
  for (const s of found) {
    assert.deepEqual(validateBriefShape(s.brief).errors, [], s.file);
    const r = checkBrief(s.brief, getProfile(s.profile));
    assert.deepEqual([r.refusals, r.warnings], [[], []], s.file);
    assert.equal(s.brief.size, undefined, 'a slide brief names no size');
  }
});

test('the talk needs a title, its speakers, the event and the date', () => {
  assert.deepEqual(REQUIRED.slide.talk, ['title', 'speakers', 'eventTitle', 'date']);
  const s = loadSamples('slide')[0].brief;
  const { speakers, eventTitle, ...bare } = s;
  assert.deepEqual(checkBrief(bare, getProfile(s.profile)).refusals, [
    'speakers: the talk slide cover needs "speakers"',
    'eventTitle: the talk slide cover needs "eventTitle"',
  ]);
  assert.match(checkBrief({ ...s, speakers: [] }, getProfile(s.profile)).refusals.join(), /^speakers: the talk slide cover needs "speakers"/);
});

test('speakers: one or two, each {name, role, affiliation}, each with a name', () => {
  const s = loadSamples('slide').find((x) => x.profile === SECTION).brief;
  const p = getProfile(SECTION);
  assert.equal(MAX_SPEAKERS, 2);
  const three = { ...s, speakers: [...s.speakers, { name: 'A Sample' }, { name: 'B Sample' }] };
  assert.deepEqual(checkBrief(three, p).refusals, ['speakers: a slide cover names at most 2 speakers; put the others on a slide of their own']);
  assert.deepEqual(checkBrief({ ...s, speakers: [{ role: 'Chair' }] }, p).refusals, ['speakers[0].name: each speaker needs a name, exactly as they write it']);
  for (const [bad, re] of [['Dr. Example', /^speakers must be a list/], [['Dr. Example'], /^speakers\[0\] must be \{name\}/], [[{ name: 3 }], /^speakers\[0\]\.name must be text/]]) {
    const r = validateBriefShape({ ...s, speakers: bad });
    assert.ok(!r.ok && re.test(r.errors[0]), `${JSON.stringify(bad)}: ${r.errors}`);
  }
  // A dash in a speaker's role is copy, held to the dash rule like any other line.
  assert.match(checkBrief({ ...s, speakers: [{ name: 'A Sample', role: 'Chair \u2013 Example' }] }, p).refusals.join(), /^speakers\[0\]\.role: copy rule/);
});

test('each template declares exactly the fields its module reads, in brief.schema.json and rules.js', () => {
  const schema = JSON.parse(readFileSync(join(ROOT, 'engine/brief.schema.json'), 'utf8'));
  const slotOf = { photo: ['photo'], background: ['background'], partners: ['partners'], logo: ['logo', 'logos'] };
  // What the shared parts read, by the call that reads it.
  const helpers = {
    'partnerCard(': ['partners', 'partnersLabel'], 'Logo(': ['logo', 'logos'], 'onGradient(': ['photoOnGradient'],
    'sectionPhotoImg(': ['photo'], 'masterPhotoImg(': ['photo'], 'isCutoutPhoto(': ['photo'],
    'backgroundBackdrop(': ['background'],
  };
  const src = readFileSync(join(ROOT, 'engine/pieces/slide/talk.js'), 'utf8');
  const used = new Set([
    ...[...src.matchAll(/\bbrief\.([A-Za-z]+)/g)].map((x) => x[1]),
    ...[...src.matchAll(/\bassets\.([A-Za-z]+)/g)].flatMap((x) => slotOf[x[1]] ?? [`assets.${x[1]}`]),
    ...[...src.matchAll(/\{ (\w+) \} = ctx\.brief/g)].map((x) => x[1]),
    ...Object.entries(helpers).filter(([call]) => src.includes(call)).flatMap(([, fields]) => fields),
  ]);
  const { required, optional } = schema['x-templates'].slide.talk;
  assert.deepEqual([...required, ...optional].sort(), [...used].sort());
  assert.deepEqual(REQUIRED.slide.talk, required);
  assert.deepEqual(TEMPLATES.slide, ['talk']);
  assert.equal(schema.allOf.find((rule) => rule.if.properties.piece.const === 'slide').then.properties.speakers.maxItems, MAX_SPEAKERS);
  assert.deepEqual(schema.properties.speakers.items.required, ['name']);
});

// ------------------------------------------------------------------ building

test('every sample builds every treatment it can use at 1920 x 1080', () => {
  assert.ok(built.length >= 2 * 3 * 3, `${built.length} documents`);
  for (const b of built) {
    const { html, width, height, ground } = b.out;
    assert.deepEqual([width, height], [1920, 1080], label(b));
    assert.equal(ground, b.treatment.ground, label(b));
    assert.match(html, /<main class="piece slide /, label(b));
    assert.match(html, /--w: 1920px; --h: 1080px;/, label(b));
    assert.match(html, /<body data-ready="0" class="t-talk v-[\w-]+ s-slide /, label(b));
    assert.match(html, /document\.querySelector\('\.piece'\)/, label(b));
    assert.match(html, /: main\.clientHeight\) - 88;/, label(b));
    assert.match(html, /z > 0\.95\)/, label(b));
  }
  assert.throws(() => buildPiece({ brief: cases[0].brief, size: 'post', profile: cases[0].profile, assets: cases[0].assets }), /a slide cover has no "post" size; use slide/);
});

test('no slide uses rgba, opacity, blur, filters, masks or a blurred box-shadow', () => {
  for (const b of built) {
    const { html } = b.out;
    for (const word of ['rgba(', 'opacity', 'blur']) assert.ok(!html.toLowerCase().includes(word), `${label(b)} contains ${word}`);
    const pageCss = html.replace(/<script>[\s\S]*?<\/script>/g, '').toLowerCase();
    for (const word of ['hsla(', 'filter', 'mask', 'text-shadow', 'transparent', 'whitelogo']) {
      assert.ok(!pageCss.includes(word), `${label(b)} contains ${word}`);
    }
    for (const [, value] of html.matchAll(/box-shadow:\s*([^;}]+)/g)) {
      for (const shadow of value.split(',')) {
        const lengths = shadow.trim().split(/\s+/).filter((t) => /^-?\d*\.?\d+(px)?$/.test(t));
        assert.ok(lengths.length < 3 || parseFloat(lengths[2]) === 0, `${label(b)}: blurred box-shadow "${shadow.trim()}"`);
      }
    }
  }
});

test('every gradient in the slide CSS has a full stop list of opaque colours', () => {
  for (const [part, css] of Object.entries(STYLES)) {
    const gradients = [...css.matchAll(/(?:linear|radial)-gradient\(/g)].length;
    const plain = [...css.matchAll(/(?:linear|radial)-gradient\([^()]*\)/g)];
    assert.equal(plain.length, gradients, `${part}: every gradient is plain (no nested functions to hide a stop)`);
    for (const [g] of plain) {
      const args = g.slice(g.indexOf('(') + 1, -1).split(',').map((a) => a.trim());
      assert.ok(args.filter((a) => /#[0-9A-F]{6}/i.test(a)).length >= 2 && args.every(Boolean), `${part}: ${g}`);
    }
  }
});

// ------------------------------------------------------------------ the identifier

test('master slides never carry ExCom tokens or the Section identifier', () => {
  for (const b of built.filter((x) => x.profile === MASTER)) {
    const html = b.out.html.toUpperCase();
    for (const hex of EXCOM) assert.ok(!html.includes(hex.toUpperCase()), `${label(b)} contains ${hex}`);
    assert.ok(!html.includes('IEEE SL LOGO'), label(b));
  }
});

test('the Section identifier sits top left on the slide, horizontal: White on dark, Original on light', () => {
  for (const b of built.filter((x) => x.profile === SECTION)) {
    const want = b.treatment.ground === 'dark' ? 'IEEE%20SL%20Logo%20-%20Horizontal%20-%20White.svg' : 'IEEE%20SL%20Logo%20-%20Horizontal%20-%20Original.svg';
    assert.match(b.out.html, new RegExp(`<header class="top"><img class="logo" src="/engine/profiles/${SECTION}/identifiers/${want.replace(/[.%]/g, '\\$&')}"`), label(b));
    assert.ok(!b.out.html.includes('sample-unit-logo'), label(b));
  }
});

test('the identifier keeps its screen clear space and reads from the back of the room', () => {
  for (const b of built.filter((x) => !x.name.endsWith('no logo'))) {
    const m = b.out.html.match(/<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*style="width:([\d.]+)px;height:([\d.]+)px"/);
    assert.ok(m, label(b));
    const [clear, width, height] = m.slice(1).map(Number);
    const rule = getProfile(b.profile).logo;
    assert.equal(clear, Math.round(height * rule.clearSpace.screen.factor * 100) / 100, label(b));
    // At least a sixth of the slide's width for a wide logo, and above the screen minimum.
    assert.ok(width >= 1920 / 6 || height >= 96, `${label(b)}: ${width} x ${height}`);
    assert.ok(width >= (rule.minWidth.screen.px ?? 0), `${label(b)}: ${width} px`);
  }
});

test('master: the unit logo plus its lockup line after a dividing line, clear of the logo', () => {
  for (const b of built.filter((x) => x.profile === MASTER && x.brief.unit && !x.name.endsWith('no logo'))) {
    const m = b.out.html.match(/<header class="top"><img class="logo"[^>]*data-clear="([\d.]+)"[^>]*style="width:[\d.]+px;height:([\d.]+)px"><div class="lockup" style="margin-left:([\d.]+)px;min-height:([\d.]+)px"><span>([^<]+)<\/span><\/div>/);
    assert.ok(m, label(b));
    assert.equal(m[3], m[1], `${label(b)}: the line sits the clear space from the logo`);
    assert.equal(m[4], m[2], `${label(b)}: the line is at least as tall as the logo, its words centred on it`);
    assert.equal(m[5], b.brief.unit, label(b));
  }
  for (const id of ['m-light', 'm-dark']) assert.match(STYLES[MASTER], new RegExp(`\\.${id} \\.lockup \\{ border-left: 3px solid #`), id);
  // The header never lets the lockup and the event meet.
  assert.match(STYLES.shared, /\.top > \.event \{ padding-left: 64px; \}/);
  // Without a unit, no lockup line.
  const c = cases.find((x) => x.name === `${MASTER} talk`);
  const { unit, ...brief } = c.brief;
  assert.ok(!buildPiece({ brief, profile: MASTER, assets: c.assets }).html.includes('class="lockup"'));
  // The Section's identifier is its own lockup: a unit is a label over the event, never beside it.
  const s = fullSlide(cases.find((x) => x.name === `${SECTION} talk`));
  const html = buildPiece({ brief: s.brief, profile: SECTION, assets: s.assets }).html;
  assert.ok(!html.includes('class="lockup"'));
  assert.ok(html.includes(`<div class="event"><div class="unit-label">${s.brief.unit}</div>`));
});

test('master without a logo shows the marked placeholder, and nothing can be downloaded', () => {
  const c = cases.find((x) => x.name === 'ieee-master talk no logo');
  assert.ok(c);
  for (const t of treatmentsOf(MASTER)) {
    const { html } = buildPiece({ brief: c.brief, treatment: t.id, profile: MASTER, assets: c.assets });
    assert.ok(html.includes('Your unit logo'), t.id);
    assert.ok(!/<img class="logo"/.test(html), t.id);
  }
  for (const t of availableTreatments(c.brief, MASTER, [], c.assets)) assert.deepEqual([t.ok, t.reason], [false, 'add your unit logo to download']);
});

test('partners only when supplied, on a white card at the foot, each smaller than the identifier', () => {
  const full = cases.filter((x) => x.name === `${x.profile} talk`).flatMap((c) => [fullSlide(c), fullSlide(c, 1)]);
  for (const b of [...built, ...full.flatMap((c) => usable(c).map((t) => ({ ...c, treatment: t, out: buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets }) })))]) {
    const band = b.out.html.match(/<div class="partner-card"><footer class="partners">([\s\S]*?)<\/footer><\/div>/);
    if (!b.assets.partners?.length) {
      assert.ok(!b.out.html.includes('class="partners"'), `${label(b)}: no partners, no band`);
      continue;
    }
    assert.ok(band, label(b));
    // Always at the foot, after the speakers, on every treatment (the speaker-led one too):
    // never in the header or the photo's column, so the identifier leads.
    assert.match(b.out.html, /<\/div><\/div><div class="partner-card"><footer class="partners">[\s\S]*?<\/footer><\/div><\/section>\n<\/main>/, label(b));
    assert.doesNotMatch(b.out.html, /<div class="aside">(?:(?!<\/div><div class="(?:arch|portrait)).)*partner-card/s, label(b));
    const boxes = [...band[1].matchAll(/<img class="partner"[^>]*width:([\d.]+)px;height:([\d.]+)px/g)].map((m) => Number(m[1]) * Number(m[2]));
    assert.equal(boxes.length, b.assets.partners.length, label(b));
    const logo = b.out.html.match(/class="logo[^"]*"[^>]*style="width:([\d.]+)px;height:([\d.]+)px"/);
    const identifier = Number(logo[1]) * Number(logo[2]);
    for (const area of boxes) assert.ok(area <= PARTNER_AREA_SHARE * identifier + 1, label(b));
    // The partners together are smaller than the identifier, however many there are.
    const total = boxes.reduce((a, x) => a + x, 0);
    assert.ok(total < identifier, `${label(b)}: partners ${Math.round(total)} px2 against the identifier's ${Math.round(identifier)}`);
  }
  assert.match(STYLES.shared, /\.partners \{[^}]*background: #FFFFFF;/);
});

// ------------------------------------------------------------------ the content

test('the title is the hero, then the speaker line and the event, all escaped', () => {
  const c = cases.find((x) => x.name === `${SECTION} talk two speakers`);
  for (const profile of [SECTION, MASTER]) {
    const assets = profile === MASTER ? cases.find((x) => x.name === `${MASTER} talk`).assets : c.assets;
    const brief = { ...c.brief, profile, title: 'Signals <and> systems', speakers: [{ name: 'Dr. A <Sample>', role: 'Chair', affiliation: 'X & Y' }, { name: 'B Sample' }] };
    for (const t of treatmentsOf(profile)) {
      const html = page(buildPiece({ brief, treatment: t.id, profile, assets }).html);
      assert.match(html, /<h1 class="title" data-fit-floor="10[24]" data-fit="(380|340)"><!--headline-->Signals &lt;and&gt; systems<\/h1>/, `${profile} ${t.id}`);
      assert.match(html, /<section class="foot n-2"><div class="speakers"><div class="speaker">/, `${profile} ${t.id}`);
      assert.ok(html.includes('<div class="sp-role">Chair</div><div class="sp-aff">X &amp; Y</div></div><div class="speaker">'), `${profile} ${t.id}`);
      // A speaker with only a name has no empty role or affiliation lines.
      assert.match(html, /<div class="speaker"><div class="sp-name">(<span class="first">B<\/span> <span class="last">Sample<\/span>|B Sample)<\/div><\/div><\/div>/, `${profile} ${t.id}`);
      assert.ok(html.includes(`<div class="event-title">${c.brief.eventTitle}</div>`), `${profile} ${t.id}`);
      assert.ok(html.includes(`<span>${c.brief.date}</span>`) && html.includes(`<span>${c.brief.venue}</span>`), `${profile} ${t.id}`);
    }
  }
  // The optional lines are left out when not given.
  const s = cases.find((x) => x.name === `${SECTION} talk`);
  const { kicker, subtitle, venue, ...bare } = s.brief;
  for (const t of treatmentsOf(SECTION)) {
    const html = page(buildPiece({ brief: bare, treatment: t.id, profile: SECTION, assets: s.assets }).html);
    for (const cls of ['kicker', 'sub', 'unit-label']) assert.ok(!html.includes(`class="${cls}"`), `${t.id} ${cls}`);
    assert.equal([...html.matchAll(/class="drow"/g)].length, 1, t.id);
  }
});

test('the speaker-led treatment is offered once there is a photo, and every other treatment without one', () => {
  for (const profile of [SECTION, MASTER]) {
    const c = cases.find((x) => x.name === `${profile} talk no photo`);
    const logos = c.assets.logo ?? [];
    const list = availableTreatments(c.brief, profile, logos, c.assets);
    assert.deepEqual(list.filter((t) => !t.ok).map((t) => [t.id, t.reason]), [['speaker', 'this one needs the speaker\'s photo; add it under Your images']], profile);
    const withPhoto = cases.find((x) => x.name === `${profile} talk`);
    assert.ok(availableTreatments(withPhoto.brief, profile, logos, withPhoto.assets).every((t) => t.ok), profile);
    assert.deepEqual(treatmentsOf(profile).filter((t) => t.needsPhoto).map((t) => t.id), ['speaker'], profile);
  }
  // No other piece has a photo-led treatment, so their availability is unchanged, but for the
  // master flyer event's photo cover, which draws the event's photo (its background image), and the
  // master flyer person's quote, which draws the speaker's photo, and the master award's gallery wall, which draws the recipient's (tests/concepts.test.mjs holds them).
  for (const p of [SECTION, MASTER].map(getProfile)) {
    for (const [piece, byTemplate] of Object.entries(p.treatments)) {
      if (piece === 'slide') continue;
      for (const [template, list] of Object.entries(byTemplate)) {
        const led = list.filter((t) => t.needsPhoto).map((t) => t.id);
        const expected = p.id === MASTER && piece === 'flyer' ? { event: ['photo-cover'], person: ['quote'], award: ['gallery-wall'] }[template] ?? [] : [];
        assert.deepEqual(led, expected, `${p.id} ${piece} ${template}`);
      }
    }
  }
});

test('the Section speaker slide puts the photo on the ExCom gradient and sets each name in two tones', () => {
  for (const b of built.filter((x) => x.profile === SECTION && x.treatment.id === 'speaker')) {
    // The photo's column: the event at its top, the arch below it.
    assert.match(b.out.html, /<div class="side-col"><div class="aside"><div class="event">[\s\S]*?<\/div><\/div><\/div><div class="arch excom"><div class="photo-box( framed)?"><img class="photo( opaque)?" src="[^"]+"/, label(b));
    assert.ok(b.out.html.includes('<div class="sp-name"><span class="first">Dr. Jordan</span> <span class="last">Example</span></div>'), label(b));
    if (b.brief.photoOnGradient) assert.match(b.out.html, /<div class="photo-box framed"><img class="photo opaque"/, label(b));
  }
  assert.match(STYLES[SECTION], /\.excom \{[^}]*linear-gradient\(180deg, #0F6092/);
  // The cut-out rule holds for the speaker's photo as for any Section person piece.
  const s = loadSamples('slide').find((x) => x.profile === SECTION).brief;
  const plain = { hasAlpha: false, edgeAlpha: 1, width: 900, height: 1100 };
  // Only the speaker-led slide draws the photo, and the refusal says so.
  assert.match(checkBrief(s, getProfile(SECTION), { photo: plain }).refusals.join(), /^photo: cut-out rule, the speaker-led slide needs a cut-out .*; only that treatment uses the photo, so remove it to download the others$/);
  assert.deepEqual(checkBrief({ ...s, photoOnGradient: true }, getProfile(SECTION), { photo: plain }).refusals, []);
  assert.deepEqual(checkBrief({ ...s, profile: MASTER }, getProfile(MASTER), { photo: plain }).refusals, []);
});

test('the master speaker slide takes an ordinary photo, framed in a circle at its focal point', () => {
  const c = cases.find((x) => x.name === 'ieee-master talk ordinary photo');
  assert.ok(c);
  const { html } = buildPiece({ brief: c.brief, treatment: 'speaker', profile: MASTER, assets: { ...c.assets, photo: { ...c.assets.photo, focal: { x: 0.5, y: 0.3 } } } });
  assert.match(html, /<\/div><\/div><\/div><div class="portrait"><div class="round"><img class="photo" src="[^"]+person-photo\.png" alt="" style="object-position:50% 30%"><\/div><\/div><\/div>/);
  const cut = cases.find((x) => x.name === 'ieee-master talk');
  assert.match(buildPiece({ brief: cut.brief, treatment: 'speaker', profile: MASTER, assets: cut.assets }).html, /<div class="portrait is-cut"><div class="disc"><\/div><div class="cut"><img class="photo"/);
});

// ------------------------------------------------------------------ craft

test('it reads from the back of the room: titles 104 px and up, the speaker line 38 px, nothing under 26 px', () => {
  const zoom = PIECES.slide.fit.zoomFloor - 0.01;
  for (const [part, css] of Object.entries(STYLES)) {
    for (const [decl, px] of css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) assert.ok(Number(px) >= 26, `${part}: ${decl}`);
    for (const [, px] of css.matchAll(/\.title \{[^}]*font-size: (\d+)px/g)) assert.ok(Number(px) >= 104, `${part}: title ${px}`);
    for (const cls of ['sp-name', 'sp-role', 'sp-aff']) {
      for (const [, px] of css.matchAll(new RegExp(`\\.${cls} \\{[^}]*font-size: (\\d+)px`, 'g'))) assert.ok(Number(px) * zoom >= 35.5, `${part}: .${cls} ${px}`);
    }
  }
  // A fitted title shrinks no lower than its floor, which is still about 96 px at the zoom floor.
  for (const b of built) {
    const floor = Number(b.out.html.match(/<h1 class="title" data-fit-floor="(\d+)"/)[1]);
    assert.ok(floor * zoom >= 95.5, `${label(b)}: floor ${floor}`);
  }
});

test('the slide is padded 80 px from every edge and the copy rests 88 px above the bottom', () => {
  assert.match(STYLES.shared, /\.piece \{[^}]*--edge: 80px;[^}]*--pb: 88px;/);
  assert.match(STYLES.shared, /\.piece \{[^}]*padding: var\(--edge\) var\(--edge\) var\(--pb\);/);
});

test('each profile has a dark slide for a dim room and a light one for a bright screen, three in all', () => {
  for (const p of [SECTION, MASTER].map(getProfile)) {
    const list = p.treatments.slide.talk;
    assert.equal(list.length, 3, p.id);
    assert.deepEqual(p.pieces.slide.talk, list.map((t) => t.id));
    assert.ok(list.some((t) => t.ground === 'light') && list.some((t) => t.ground === 'dark'), p.id);
    for (const t of list) assert.ok(t.note.length > 20 && !/[\u2013\u2014]/.test(t.note), `${p.id} ${t.id}`);
  }
});

test('text and ground pairs on slides pass AA in each profile', () => {
  for (const id of [SECTION, MASTER]) {
    const p = getProfile(id);
    for (const [fg, bg] of p.textPairs) assert.ok(contrastRatio(p.tokens[fg], p.tokens[bg]) >= 4.5, `${id}: ${fg} on ${bg}`);
  }
  // The feature band's role line, and the surname on the navy ground beside the arch.
  for (const pair of [['surname', 'navy0']]) {
    assert.ok(getProfile(SECTION).textPairs.some(([fg, bg]) => fg === pair[0] && bg === pair[1]), pair.join(' on '));
  }
});

test('styles.js is slide.css as built by scripts/build-styles.mjs', () => {
  assert.equal(readFileSync(modulePath('slide'), 'utf8'), stylesModule(readFileSync(cssPath('slide'), 'utf8'), 'slide'));
  assert.deepEqual(Object.keys(STYLES).sort(), [MASTER, SECTION, 'shared'].sort());
  for (const hex of EXCOM) {
    assert.ok(!STYLES[MASTER].toUpperCase().includes(hex.toUpperCase()), hex);
    assert.ok(!STYLES.shared.toUpperCase().includes(hex.toUpperCase()), hex);
  }
});

test('the fullest brief (two speakers, long copy, a labelled partner card) still builds every treatment', () => {
  for (const c of cases.filter((x) => x.name === `${x.profile} talk`).flatMap((x) => [fullSlide(x), fullSlide(x, 1)])) {
    assert.deepEqual(checkBrief(c.brief, getProfile(c.profile)).refusals, [], c.name);
    const n = c.brief.speakers.length;
    // Two speakers take every treatment but the speaker-led one, which is for one.
    assert.deepEqual(usable(c).map((t) => t.id), treatmentsOf(c.profile).map((t) => t.id).filter((id) => n === 1 || id !== 'speaker'), c.name);
    for (const t of usable(c)) {
      const { html } = buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets });
      assert.equal([...html.matchAll(/<img class="partner"/g)].length, 3, `${c.name} ${t.id}`);
      assert.match(html, /<div class="partners-label">With thanks to<\/div>/, `${c.name} ${t.id}`);
      assert.match(html, new RegExp(`<section class="foot n-${n}">`), `${c.name} ${t.id}`);
    }
  }
});

// ------------------------------------------------------------------ polish before review

test('on the feature and light slides the event stands on the foot band, right of one speaker, and the header holds the identifier', () => {
  for (const b of built.filter((x) => ['feature', 'light'].includes(x.treatment.id) && x.brief.speakers.length === 1 && !x.assets.partners?.length)) {
    const html = page(b.out.html);
    assert.match(html, /<\/div><\/div><div class="event">[\s\S]*?<\/section>\n<\/main>/, label(b));
    assert.doesNotMatch(html, /<header class="top">[^\n]*class="event"/, label(b));
  }
  for (const b of built.filter((x) => ['navy', 'glow'].includes(x.treatment.id) || x.brief.speakers.length > 1 || x.assets.partners?.length)) assert.match(page(b.out.html), /<header class="top">[^\n]*<div class="event">/, label(b));
  assert.match(STYLES[MASTER], /\.m-feature \.foot \{ align-self: stretch;/);
});
