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
import { STYLES } from '../engine/pieces/linkedin/styles.js';
import { cutWarning, omitsNote } from '../studio/cut-warning.js';
import { treatmentStatus } from '../studio/ui/problems.js';
import { stylesModule, cssPath, modulePath } from '../scripts/build-styles.mjs';
import { getProfile, contrastRatio } from '../engine/profiles/index.js';
import { validateBriefShape, TEMPLATES } from '../engine/brief.js';
import { checkBrief, REQUIRED } from '../engine/rules.js';
import { PARTNER_AREA_SHARE } from '../engine/slots.js';
import { loadSamples, sampleCases, fullLinkedin, ROOT } from './helpers/samples.mjs';

const SECTION = 'ieee-sri-lanka-section';
const MASTER = 'ieee-master';
const EXCOM = ['exTop', 'exMid', 'exBot', 'surname'].map((t) => getProfile(SECTION).tokens[t]);

const cases = sampleCases('/', 'linkedin');
const treatmentsOf = (profile, template) => getProfile(profile).treatments.linkedin[template];

const built = cases.flatMap((c) => treatmentsOf(c.profile, c.brief.template).map((t) => ({
  ...c, treatment: t, out: buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets }),
})));
const label = (b) => `${b.name} ${b.treatment.id}`;

// ------------------------------------------------------------------ the piece

test('the LinkedIn card is 1200 x 627, a PNG at its native size, with a 60 px safe area all round', () => {
  const { width, height, mm } = pieceSize('linkedin', 'card');
  assert.deepEqual([width, height, mm], [1200, 627, undefined]);
  const spec = PIECES.linkedin;
  assert.deepEqual([spec.formats, spec.pngScale, spec.pdf, spec.medium], [['png'], 1, null, 'screen']);
  assert.deepEqual([spec.name, spec.noun], ['LinkedIn card', 'LinkedIn card']);
  // inspectPage's floor sits safeBottom - 8 above the bottom; 68 holds the copy 60 px clear,
  // and safeEdge holds the other three sides. The page script ends the copy no lower.
  assert.deepEqual(spec.check, { safeBottom: 68, safeEdge: 60 });
  assert.ok(spec.fit.safeBottom >= spec.check.safeBottom);
  // The other pieces keep inspectPage's defaults.
  for (const id of ['flyer', 'poster', 'certificate']) assert.equal(PIECES[id].check, undefined, id);
});

test('buildPiece hands back the safe area to check, and nothing for the other pieces', () => {
  assert.deepEqual(built[0].out.check, { safeBottom: 68, safeEdge: 60 });
  const flyer = sampleCases('/', 'flyer')[0];
  assert.deepEqual(buildPiece({ brief: flyer.brief, profile: flyer.profile, assets: flyer.assets }).check, {});
});

// ------------------------------------------------------------------ samples

test('there is a sample per template per profile, and each passes the schema and the brand rules', () => {
  const found = loadSamples('linkedin');
  const want = [MASTER, SECTION].flatMap((p) => [...TEMPLATES.linkedin].sort().map((t) => `${p}/${t}`));
  assert.deepEqual(found.map((s) => `${s.profile}/${s.template}`), want);
  for (const s of found) {
    assert.deepEqual(validateBriefShape(s.brief).errors, [], s.file);
    const r = checkBrief(s.brief, getProfile(s.profile));
    assert.deepEqual([r.refusals, r.warnings], [[], []], s.file);
    assert.equal(s.brief.size, undefined, 'a LinkedIn brief names no size');
    assert.equal(s.brief.qr, undefined, 'a card in a feed takes no QR code');
  }
});

// ------------------------------------------------------------------ building

test('every sample builds every treatment at 1200 x 627', () => {
  assert.ok(built.length >= 2 * 4 * 2, `${built.length} documents`);
  for (const b of built) {
    const { html, width, height, ground } = b.out;
    assert.deepEqual([width, height], [1200, 627], label(b));
    assert.equal(ground, b.treatment.ground, label(b));
    assert.match(html, /<main class="piece linkedin /, label(b));
    assert.match(html, /--w: 1200px; --h: 627px;/, label(b));
    assert.match(html, /<body data-ready="0" class="t-\w+ v-[\w-]+ s-card /, label(b));
    assert.match(html, /document\.querySelector\('\.piece'\)/, label(b));
    assert.match(html, /: main\.clientHeight\) - 68;/, label(b));
  }
  assert.throws(() => buildPiece({ brief: cases[0].brief, size: 'post', profile: cases[0].profile, assets: cases[0].assets }), /no "post" size; use card/);
});

test('no card uses rgba, opacity, blur, filters, masks or a blurred box-shadow', () => {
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

test('every gradient in the card CSS has a full stop list of opaque colours', () => {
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

test('master cards never carry ExCom tokens or the Section identifier', () => {
  for (const b of built.filter((x) => x.profile === MASTER)) {
    const html = b.out.html.toUpperCase();
    for (const hex of EXCOM) assert.ok(!html.includes(hex.toUpperCase()), `${label(b)} contains ${hex}`);
    assert.ok(!html.includes('IEEE SL LOGO'), label(b));
  }
});

test('Section cards set the horizontal identifier from the pack top left: White on dark, Original on light', () => {
  for (const b of built.filter((x) => x.profile === SECTION)) {
    const want = b.treatment.ground === 'dark' ? 'IEEE%20SL%20Logo%20-%20Horizontal%20-%20White.svg' : 'IEEE%20SL%20Logo%20-%20Horizontal%20-%20Original.svg';
    assert.match(b.out.html, new RegExp(`<header class="top"><img class="logo" src="/engine/profiles/${SECTION}/identifiers/${want.replace(/[.%]/g, '\\$&')}"`), label(b));
    assert.ok(!b.out.html.includes('sample-unit-logo'), label(b));
  }
});

test('the logo keeps the screen clear space and reads at half size in a feed', () => {
  for (const b of built.filter((x) => !x.name.endsWith('no logo'))) {
    const m = b.out.html.match(/<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*style="width:([\d.]+)px;height:([\d.]+)px"/);
    assert.ok(m, label(b));
    const [clear, width, height] = m.slice(1).map(Number);
    const rule = getProfile(b.profile).logo;
    assert.equal(clear, Math.round(height * rule.clearSpace.screen.factor * 100) / 100, label(b));
    // A feed shows the card about 550 px wide: the logo is still at least 150 px wide there,
    // and at full size it is above the profile's screen minimum (the Section's 100 px).
    assert.ok(width * (550 / 1200) >= 150, `${label(b)}: ${width} px is ${Math.round(width * (550 / 1200))} px in a feed`);
    assert.ok(width >= (rule.minWidth.screen.px ?? 0), `${label(b)}: ${width} px`);
  }
});

test('master without a logo shows the marked placeholder, and nothing can be downloaded', () => {
  const c = cases.find((x) => x.name === 'ieee-master event no logo');
  assert.ok(c);
  for (const t of treatmentsOf(MASTER, 'event')) {
    const { html } = buildPiece({ brief: c.brief, treatment: t.id, profile: MASTER, assets: c.assets });
    assert.ok(html.includes('Your unit logo'), t.id);
    assert.ok(!/<img class="logo"/.test(html), t.id);
  }
  for (const t of availableTreatments(c.brief, MASTER, [])) assert.deepEqual([t.ok, t.reason], [false, 'add your unit logo to download']);
});

test('partners only when supplied, on a white card inside the copy, each smaller than the identifier', () => {
  for (const b of built) {
    const band = b.out.html.match(/<div class="partner-card"><footer class="partners">([\s\S]*?)<\/footer><\/div>/);
    if (!b.assets.partners?.length) {
      assert.ok(!b.out.html.includes('class="partners"'), `${label(b)}: no partners, no band`);
      continue;
    }
    assert.ok(band, label(b));
    const boxes = [...band[1].matchAll(/<img class="partner"[^>]*width:([\d.]+)px;height:([\d.]+)px/g)].map((m) => Number(m[1]) * Number(m[2]));
    assert.equal(boxes.length, b.assets.partners.length, label(b));
    const logo = b.out.html.match(/class="logo[^"]*"[^>]*style="width:([\d.]+)px;height:([\d.]+)px"/);
    for (const area of boxes) assert.ok(area <= PARTNER_AREA_SHARE * Number(logo[1]) * Number(logo[2]) + 1, label(b));
  }
  assert.match(STYLES.shared, /\.partners \{[^}]*background: #FFFFFF;/);
});

test('the partner row is no wider than its logos, so no gap opens after the label', () => {
  for (const c of cases.filter((x) => x.name === `${x.profile} ${x.brief.template}`).map(fullLinkedin)) {
    for (const t of treatmentsOf(c.profile, c.brief.template)) {
      const { html } = buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets });
      const row = Number(html.match(/<div class="partners-row" style="width:([\d.]+)px/)[1]);
      const imgs = [...html.matchAll(/<img class="partner"[^>]*style="left:([\d.]+)px;top:[\d.]+px;width:([\d.]+)px/g)].map((m) => [Number(m[1]), Number(m[2])]);
      const last = imgs[imgs.length - 1];
      assert.ok(imgs[0][0] <= 1 && row - (last[0] + last[1]) <= 1, `${c.name} ${t.id}: row ${row}, logos ${JSON.stringify(imgs)}`);
    }
  }
});

test('a web address breaks only before a slash, never at a hyphen', () => {
  const c = fullLinkedin(cases.find((x) => x.name === `${SECTION} event`));
  const { html } = buildPiece({ brief: c.brief, treatment: 'navy', profile: SECTION, assets: c.assets });
  assert.ok(html.includes('<span><span class="seg">example.org</span><span class="seg">/iot-workshop-2027</span></span>'));
  assert.match(STYLES.shared, /\.link \.seg \{ display: inline-block; white-space: nowrap; \}/);
  assert.doesNotMatch(Object.values(STYLES).join(''), /overflow-wrap: anywhere/);
});

// ------------------------------------------------------------------ templates

test('Section person cards put the photo on the ExCom gradient and set the name in two tones', () => {
  for (const b of built.filter((x) => x.profile === SECTION && x.brief.template === 'person')) {
    assert.match(b.out.html, /<div class="side [\w ]*excom">/, label(b));
    // Both halves: the first part, then the surname in its own span.
    assert.ok(b.out.html.includes('<div class="name" data-fit-floor="40" data-fit="124"><span class="first">Dr. Jordan</span> <span class="last">Example</span></div>'), label(b));
    if (b.brief.photoOnGradient) assert.match(b.out.html, /<div class="photo-box framed"><img class="photo opaque"/, label(b));
  }
  // The ExCom gradient is the Section's own: in the Section part only.
  assert.match(STYLES[SECTION], /\.excom \{[^}]*linear-gradient\(180deg, #0F6092/);
});

test('a person card carries one supporting line: the event when the brief names one, else the affiliation', () => {
  for (const profile of [SECTION, MASTER]) {
    const c = cases.find((x) => x.name === `${profile} person`);
    assert.ok(c.brief.affiliation && c.brief.eventTitle, 'the sample has both');
    const noEvent = { ...c.brief, eventTitle: undefined, date: undefined, time: undefined, venue: undefined };
    for (const t of treatmentsOf(profile, 'person')) {
      const both = buildPiece({ brief: c.brief, treatment: t.id, profile, assets: c.assets }).html;
      assert.ok(both.includes('<div class="event-line" data-cut="1" data-cut-field="event">') && !both.includes('<div class="aff">'), `${profile} ${t.id}: the event wins`);
      const aff = buildPiece({ brief: noEvent, treatment: t.id, profile, assets: c.assets }).html;
      assert.ok(aff.includes(`<div class="aff">${c.brief.affiliation}</div>`) && !aff.includes('class="event-line"'), `${profile} ${t.id}: else the affiliation`);
      const venueOnly = buildPiece({ brief: { ...noEvent, venue: 'Example Hall' }, treatment: t.id, profile, assets: c.assets }).html;
      assert.ok(venueOnly.includes('<div class="event-line" data-cut="1" data-cut-field="event">') && !venueOnly.includes('<div class="aff">'), `${profile} ${t.id}: a venue alone is an event`);
    }
  }
});

test('master person cards take an ordinary photo, framed in a circle or a rounded panel, at its focal point', () => {
  const c = cases.find((x) => x.name === 'ieee-master person ordinary photo');
  assert.ok(c);
  for (const t of treatmentsOf(MASTER, 'person')) {
    const { html } = buildPiece({ brief: c.brief, treatment: t.id, profile: MASTER, assets: { ...c.assets, photo: { ...c.assets.photo, focal: { x: 0.5, y: 0.3 } } } });
    assert.match(html, /<div class="(round|side stage framed)">?.*<img class="photo" src="[^"]+person-photo\.png" alt="" style="object-position:50% 30%">/s, t.id);
  }
});

test('the award name is the hero, the recipient second, and no card names a prize', () => {
  for (const id of [SECTION, MASTER]) {
    const css = STYLES.shared + STYLES[id];
    const px = (cls) => Math.max(...[...css.matchAll(new RegExp(`\\.${cls} \\{[^}]*font-size: (\\d+)px`, 'g'))].map((m) => Number(m[1])));
    const award = px('award-name');
    assert.ok(award > px('recipient-name'), `${id}: award ${award}`);
    for (const cls of ['recipient-name', 'lead', 'by', 'kicker']) assert.ok(award > px(cls) || px(cls) === -Infinity, `${id} ${cls}`);
  }
  for (const b of built.filter((x) => x.brief.template === 'award')) {
    assert.ok(b.out.html.includes('class="award-name"'), label(b));
    assert.ok(!/prize|trophy|plaque|cash/i.test(b.out.html.replace(/<style>[\s\S]*?<\/style>/, '')), label(b));
  }
  const s = loadSamples('linkedin').find((x) => x.profile === SECTION && x.template === 'award').brief;
  const prize = { ...s, award: 'Volunteer of the Year and a cash prize' };
  assert.match(checkBrief(prize, getProfile(SECTION)).refusals.join(), /^award: prize rule/);
  const m = loadSamples('linkedin').find((x) => x.profile === MASTER && x.template === 'award').brief;
  const r = checkBrief({ ...m, award: 'Mentor of the Year trophy' }, getProfile(MASTER));
  assert.deepEqual(r.refusals, []);
  assert.match(r.warnings.join(), /^award: prize rule/);
});

test('an announcement is a headline, one line of body and an optional call to action', () => {
  const c = cases.find((x) => x.profile === SECTION && x.brief.template === 'announcement');
  for (const profile of [SECTION, MASTER]) {
    for (const t of treatmentsOf(profile, 'announcement')) {
      const brief = { ...c.brief, profile, title: 'Chapter <news> formed', description: undefined, cta: undefined, link: undefined, kicker: undefined };
      const { html } = buildPiece({ brief, treatment: t.id, profile, assets: profile === MASTER ? cases.find((x) => x.profile === MASTER).assets : {} });
      assert.ok(html.includes('<h1 class="title" data-fit-floor="48" data-fit="170"><!--headline-->Chapter &lt;news&gt;\u00A0formed</h1>'), `${profile} ${t.id}`);
      for (const cls of ['sub', 'cta', 'link', 'kicker', 'feature-card']) assert.ok(!html.includes(`class="${cls}"`), `${profile} ${t.id} ${cls}`);
    }
  }
  for (const b of built.filter((x) => x.brief.template === 'announcement')) {
    assert.ok(b.out.html.includes('<p class="sub"'), label(b));
    assert.ok(b.out.html.includes('<div class="cta">'), label(b));
  }
});

test('the event card has no QR code and leads with the title', () => {
  for (const b of built.filter((x) => x.brief.template === 'event')) {
    assert.ok(!b.out.html.includes('class="qr"'), label(b));
    assert.match(b.out.html, /<h1 class="title"/, label(b));
  }
});

// ------------------------------------------------------------------ craft

test('type holds up at half size: nothing set under 22 px, details and body lines at 22 px and up', () => {
  for (const [part, css] of Object.entries(STYLES)) {
    for (const [decl, px] of css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) assert.ok(Number(px) >= 22, `${part}: ${decl}`);
  }
  for (const cls of ['sub', 'drow']) {
    const sizes = Object.values(STYLES).flatMap((css) => [...css.matchAll(new RegExp(`\\.${cls}\\b[^{]*\\{[^}]*font-size:\\s*(\\d+)px`, 'g'))].map((m) => Number(m[1])));
    assert.ok(sizes.length, cls);
    for (const s of sizes) assert.ok(s >= 22, `.${cls} at ${s}px`);
  }
  // Every title is at least twice the smallest label.
  for (const [part, css] of Object.entries(STYLES)) {
    for (const [, px] of css.matchAll(/\.title \{[^}]*font-size: (\d+)px/g)) assert.ok(Number(px) >= 56, `${part}: title ${px}`);
  }
});

test('the card is padded 60 px from every edge and the copy rests 68 px above the bottom', () => {
  assert.match(STYLES.shared, /\.piece \{[^}]*--edge: 60px;[^}]*--pb: 68px;/);
  assert.match(STYLES.shared, /\.piece \{[^}]*padding: var\(--edge\) var\(--edge\) var\(--pb\);/);
});

test('text and ground pairs on cards pass AA in each profile', () => {
  for (const id of [SECTION, MASTER]) {
    const p = getProfile(id);
    for (const [fg, bg] of p.textPairs) assert.ok(contrastRatio(p.tokens[fg], p.tokens[bg]) >= 4.5, `${id}: ${fg} on ${bg}`);
  }
  assert.ok(getProfile(SECTION).textPairs.some(([fg, bg]) => fg === 'exLabel' && bg === 'exBot'));
});

// ------------------------------------------------------------------ in step

test('every card treatment has a builder and a note, and each template has a light and a dark one', () => {
  for (const p of [SECTION, MASTER].map(getProfile)) {
    for (const template of TEMPLATES.linkedin) {
      const list = p.treatments.linkedin[template];
      assert.ok(list.length >= 2 && list.length <= 3, `${p.id} ${template}`);
      assert.deepEqual(p.pieces.linkedin[template], list.map((t) => t.id));
      assert.ok(list.some((t) => t.ground === 'light') && list.some((t) => t.ground === 'dark'), `${p.id} ${template}`);
      for (const t of list) {
        assert.ok(t.note.length > 20 && !/[\u2013\u2014]/.test(t.note), `${p.id} ${t.id}`);
        const c = cases.find((x) => x.profile === p.id && x.brief.template === template);
        assert.doesNotThrow(() => buildPiece({ brief: c.brief, treatment: t.id, profile: p }), `${p.id} ${template} ${t.id}`);
      }
    }
  }
});

test('each template declares exactly the fields its module reads, in brief.schema.json and rules.js', () => {
  const schema = JSON.parse(readFileSync(join(ROOT, 'engine/brief.schema.json'), 'utf8'));
  const slotOf = { photo: ['photo'], background: ['background'], partners: ['partners'], logo: ['logo', 'logos'] };
  // What the shared helpers read (frame.js and the flyer parts), by the call that reads it.
  const helpers = {
    'kicker(': ['kicker'], 'titleHtml(': ['title', 'accent'], 'actions(': ['cta', 'link'], 'details(': ['date', 'time', 'venue'],
    'partnerCard(': ['partners', 'partnersLabel'], 'Logo(': ['logo', 'logos'], 'onGradient(': ['photoOnGradient'],
    'sectionPhotoImg(': ['photo'], 'masterPhotoImg(': ['photo'], 'isCutoutPhoto(': ['photo'],
    'backgroundMode(': ['background', 'backgroundStyle'],
  };
  const read = (src) => [
    ...[...src.matchAll(/\bbrief\.([A-Za-z]+)/g)].map((x) => x[1]),
    ...[...src.matchAll(/\bassets\.([A-Za-z]+)/g)].flatMap((x) => slotOf[x[1]] ?? [`assets.${x[1]}`]),
    ...Object.entries(helpers).filter(([call]) => src.includes(call)).flatMap(([, fields]) => fields),
  ];
  for (const template of TEMPLATES.linkedin) {
    const used = new Set(read(readFileSync(join(ROOT, `engine/pieces/linkedin/${template}.js`), 'utf8')));
    const { required, optional } = schema['x-templates'].linkedin[template];
    assert.deepEqual([...required, ...optional].sort(), [...used].sort(), template);
    assert.deepEqual(REQUIRED.linkedin[template], required, template);
  }
});

test('styles.js is linkedin.css as built by scripts/build-styles.mjs', () => {
  assert.equal(readFileSync(modulePath('linkedin'), 'utf8'), stylesModule(readFileSync(cssPath('linkedin'), 'utf8'), 'linkedin'));
  assert.deepEqual(Object.keys(STYLES).sort(), [MASTER, SECTION, 'shared'].sort());
  for (const hex of EXCOM) {
    assert.ok(!STYLES[MASTER].toUpperCase().includes(hex.toUpperCase()), hex);
    assert.ok(!STYLES.shared.toUpperCase().includes(hex.toUpperCase()), hex);
  }
});

test('the fullest brief (longest copy, a labelled partner card) still builds every treatment', () => {
  for (const c of cases.filter((x) => x.name === `${x.profile} ${x.brief.template}`).map(fullLinkedin)) {
    assert.deepEqual(checkBrief(c.brief, getProfile(c.profile)).refusals, [], c.name);
    for (const t of treatmentsOf(c.profile, c.brief.template)) {
      const { html } = buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets });
      assert.equal([...html.matchAll(/<img class="partner"/g)].length, 3, `${c.name} ${t.id}`);
      assert.match(html, /<div class="partners-label">With thanks to<\/div>/, `${c.name} ${t.id}`);
    }
  }
});

// ------------------------------------------------------------------ polish before review

test('the accent year runs on after the title, bound to its last word', () => {
  for (const b of built.filter((x) => x.brief.accent)) assert.match(b.out.html, /<\/span>&nbsp;<span class="accent">/, label(b));
  assert.doesNotMatch(STYLES.shared, /\.title > \* \{ display: block/);
});

test('the award feature card leads with "on receiving the", and the person card with a talk cuts the event title', () => {
  for (const b of built.filter((x) => x.profile === MASTER && x.brief.template === 'award' && x.treatment.id === 'feature')) {
    assert.match(b.out.html, /<div class="award-card"><div class="lead">/, label(b));
  }
  for (const b of built.filter((x) => x.brief.template === 'person' && x.brief.topic)) {
    assert.ok(!b.out.html.includes('class="event-title"'), label(b));
  }
});

test('partner logos stand 64 to 76 px high on a card', () => {
  const c = cases.find((x) => x.assets.partners?.length);
  const { html } = buildPiece({ brief: c.brief, treatment: treatmentsOf(c.profile, c.brief.template)[0].id, profile: c.profile, assets: c.assets });
  const heights = [...html.matchAll(/class="partner"[^>]*height:([\d.]+)px/g)].map((m) => Number(m[1]));
  assert.ok(heights.length && Math.max(...heights) >= 64, String(heights));
});

test('a card marks the lines it can leave out when full, and the page never zooms it, so no type is under 22 px', () => {
  assert.equal(PIECES.linkedin.fit.zoomFloor, 1);
  const allowed = new Set(['link 1', 'by 1', 'event-line 1', 'kicker 2', 'gold-kicker 2', 'gold 2', 'congrats 2', 'lead 3']);
  for (const b of built) {
    for (const [, cls, rank] of b.out.html.matchAll(/<div class="([\w-]+)[^"]*" data-cut="(\d)"/g)) assert.ok(allowed.has(`${cls} ${rank}`), `${label(b)}: ${cls} ${rank}`);
    // The link is only left out beside a call to action, and only the light band may lose its lead.
    if (/class="link" data-cut/.test(b.out.html)) assert.ok(b.out.html.includes('<div class="cta">'), label(b));
    if (/class="lead" data-cut/.test(b.out.html)) assert.equal(b.treatment.id, 'light-band', label(b));
  }
});

test('what a full card left out is said in the volunteer\'s words, each line named with what they typed', () => {
  const brief = { template: 'event', kicker: 'Workshop series', link: 'example.org/iot-workshop-2027', cta: 'Register by 6 March' };
  assert.equal(cutWarning('', brief, 'LinkedIn card'), '');
  assert.equal(cutWarning('link kicker', brief, 'LinkedIn card'),
    'To fit, the LinkedIn card left out: the link (example.org/iot-workshop-2027) and the kicker (Workshop series). Shorten the copy to keep them.');
  // An award's kicker defaults to "Congratulations"; its lead to "on receiving the".
  assert.equal(cutWarning('awardingBody kicker lead', { template: 'award', awardingBody: 'IEEE Example Region', year: '2026' }, 'LinkedIn card'),
    'To fit, the LinkedIn card left out: the awarding body and year (IEEE Example Region \u00B7 2026), the kicker (Congratulations) and the words before the award (on receiving the). Shorten the copy to keep them.');
  assert.equal(cutWarning('event', { template: 'person', date: 'Saturday, 10 April 2027', venue: 'Example Hall' }, 'LinkedIn card'),
    'To fit, the LinkedIn card left out: the date, time and venue (Saturday, 10 April 2027, Example Hall). Shorten the copy to keep it.');
  // Every line a card marks names a field the warning knows.
  const known = new Set(['link', 'kicker', 'awardingBody', 'event', 'lead']);
  known.add('eventTitle');
  for (const b of built) for (const [, fields] of b.out.html.matchAll(/data-cut-field="([^"]+)"/g)) for (const field of fields.split(' ')) assert.ok(known.has(field), `${label(b)}: ${field}`);
});

test('the event title is never dropped unseen: a cut line names it, and a card with a talk says it leaves it out', () => {
  const c = cases.find((x) => x.name === `${MASTER} person`);
  assert.ok(c.brief.topic && c.brief.eventTitle, 'the sample has a talk and an event title');
  const said = `eventTitle: this card shows the talk, so it leaves out the event title (${c.brief.eventTitle}); name the event in your post`;
  const { topic: _t, ...noTopic } = c.brief;
  for (const t of treatmentsOf(MASTER, 'person')) {
    // With a talk: the event title is not drawn, and the build says so.
    const talk = buildPiece({ brief: c.brief, treatment: t.id, profile: MASTER, assets: c.assets });
    assert.ok(!talk.html.includes('class="event-title"'), t.id);
    assert.deepEqual(talk.warnings, [said], t.id);
    // Without one: the title is drawn in the event line, which names both fields if it is cut.
    const plain = buildPiece({ brief: noTopic, treatment: t.id, profile: MASTER, assets: c.assets });
    assert.ok(plain.html.includes(`<div class="event-line" data-cut="1" data-cut-field="eventTitle event"><div class="event-title">${c.brief.eventTitle}</div>`), t.id);
    assert.deepEqual(plain.warnings, [], t.id);
  }
  assert.equal(cutWarning('eventTitle event', { template: 'person', eventTitle: 'Sample Forum 2027', date: 'Saturday, 10 April 2027', venue: 'Example Hall' }, 'LinkedIn card'),
    'To fit, the LinkedIn card left out: the event title (Sample Forum 2027) and the date, time and venue (Saturday, 10 April 2027, Example Hall). Shorten the copy to keep them.');
});

test('a volunteer\'s < and & reach the warning as typed and the card escaped', () => {
  const w = cutWarning('kicker link', { template: 'event', kicker: 'R&D <Lab> series', link: 'example.org/a?x=1&y=2', cta: 'Join' }, 'LinkedIn card');
  assert.equal(w, 'To fit, the LinkedIn card left out: the kicker (R&D <Lab> series) and the link (example.org/a?x=1&y=2). Shorten the copy to keep them.');
  const html = treatmentStatus({ reasons: [], problems: [], warnings: [w], downloadable: true }, 0);
  assert.ok(html.includes('the kicker (R&amp;D &lt;Lab&gt; series) and the link (example.org/a?x=1&amp;y=2)'), html);
  assert.ok(!html.includes('<Lab>'), html);
});

test('the cut warning names the other awards and the title an award concept leaves out', async () => {
  const { buildPiece: build } = await import('../engine/pieces/index.js');
  const { sampleCases } = await import('./helpers/samples.mjs');
  const c = sampleCases().find((x) => x.name === 'ieee-master award');
  assert.equal(c.brief.awards.length, 3);
  // The halo's wide variant at post marks both lines as lines it can leave out.
  const html = build({ brief: { ...c.brief, variant: 2 }, treatment: 'halo-portrait', size: 'post', profile: 'ieee-master', assets: c.assets }).html;
  assert.match(html, /data-cut-field="awards"/);
  assert.match(html, /data-cut-field="title"/);
  assert.equal(cutWarning('title awards', c.brief, 'flyer'),
    'To fit, the flyer left out: the title line (Unit awards 2026) and the other awards (Best New Project, The Example Project Team; Mentor of the Year, Dr. Riley Sample). Shorten the copy to keep them.');
});

test('a concept card says which of the volunteer\'s fields the look leaves out, only when the brief sets them', () => {
  assert.equal(omitsNote(['affiliation', 'topicLabel'], { affiliation: 'Example University', topicLabel: 'Speaking on' }),
    'This look leaves out: the affiliation and the topic label.');
  assert.equal(omitsNote(['affiliation', 'topicLabel'], { affiliation: 'Example University' }), 'This look leaves out: the affiliation.');
  assert.equal(omitsNote(['highlights'], { highlights: ['Labs', 'Talks'] }), 'This look leaves out: the highlights.');
  for (const brief of [{}, { affiliation: '  ' }, { highlights: [] }, { highlights: ['', ' '] }]) {
    assert.equal(omitsNote(['affiliation', 'highlights', 'topicLabel'], brief), '', JSON.stringify(brief));
  }
  assert.equal(omitsNote(undefined, { affiliation: 'X' }), '', 'a look that leaves nothing out says nothing');
});

test('the cut warning skips a blank first award row, as the award concepts do when they pick the hero', () => {
  const brief = { template: 'award', awards: [{ award: ' ', recipient: '' }, { award: 'Hero Award', recipient: 'Ana' }, null, { award: 'Second Award', recipient: 'Ben' }] };
  assert.equal(cutWarning('awards', brief, 'flyer'),
    'To fit, the flyer left out: the other awards (Second Award, Ben). Shorten the copy to keep it.');
});
