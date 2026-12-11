// The flyer concepts in the engine: the concept runtime (engine/pieces/flyer/concepts/runtime.js),
// the concept registry and every ported concept, built through buildPiece as the studio builds
// them. Every test loops over the concept treatments the master profile lists, so each concept
// a later task ports is held to the same rules: the engine's logo slot, partner band and edit
// tags; print safety and AA type in all ten palettes; every variation; both sizes. The strict
// guards are shared with the unported comps (tests/helpers/print-safety.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildPiece, availableTreatments } from '../engine/pieces/index.js';
import { getProfile } from '../engine/profiles/index.js';
import { ACCENT_IDS, MASTER_ACCENTS, applyMasterPaletteCss } from '../engine/profiles/ieee-master/accents.js';
import { variantFor } from '../engine/variant.js';
import { PARTNER_BAND } from '../engine/parts.js';
import { CONCEPTS, conceptById, conceptForTreatment } from '../engine/pieces/flyer/concepts/index.js';
import { BASE_CSS, conceptCopy, conceptCtx, conceptStyles } from '../engine/pieces/flyer/concepts/runtime.js';
import { contrast, darkGlow, themeHex } from '../engine/pieces/flyer/concepts/parts.js';
import { eventLayout } from '../engine/pieces/flyer/concepts/spotlight.js';
import { stubSpec } from '../engine/pieces/flyer/concepts/event-pass.js';
import { coverLayout } from '../engine/pieces/flyer/concepts/cover-story.js';
import { routeInk, routeLayout, routeStops } from '../engine/pieces/flyer/concepts/route.js';
import { cardInks, cardsLayout } from '../engine/pieces/flyer/concepts/floating-cards.js';
import { bandInks, coverGeometry } from '../engine/pieces/flyer/concepts/photo-cover.js';
import { splitLayout, splitSpec } from '../engine/pieces/flyer/concepts/split.js';
import { findDashes } from '../scripts/dash-guard.mjs';
import { sampleCases, fullFlyer, ROOT } from './helpers/samples.mjs';
import { BANNED_SNIPPETS, CLEAN_SNIPPET, PRIZE_WORDS, guardRegions, printProblems } from './helpers/print-safety.mjs';

const MASTER = 'ieee-master';
const SIZES = ['post', 'story'];
const TEMPLATES = ['event', 'person', 'award', 'recap'];
const cases = sampleCases();
const eventCase = cases.find((c) => c.name === `${MASTER} event`);
const fullest = fullFlyer(eventCase);
const { partners: _partners, ...bareAssets } = eventCase.assets;
const noPartners = { ...eventCase, name: `${MASTER} event no partners`, assets: bareAssets };

/** Every concept treatment row of the master flyer, with its template. */
const conceptRows = Object.entries(getProfile(MASTER).treatments.flyer)
  .flatMap(([template, list]) => list.filter((t) => t.concept).map((t) => ({ template, meta: t })));
/** Master sample cases of a template: the samples and their derived cases. */
const casesOf = (template) => cases.filter((c) => c.profile === MASTER && c.brief.template === template);
const build = (c, treatment, size, extra = {}) => buildPiece({ brief: { ...c.brief, ...extra }, treatment, size, profile: MASTER, assets: c.assets });
/** The flyer's own markup: the <main> element, without the document's CSS and script. */
const mainOf = (html) => /<main class="flyer[\s\S]*<\/main>/.exec(html)[0];
const aa = (a, b, where) => assert.ok(contrast(a, b) >= 4.5, `${where}: ${b} on ${a} is ${contrast(a, b).toFixed(2)}`);

// ------------------------------------------------------------------ registry and rows

/** The event concept treatments, in the kept list's order, with their grounds; big date on both. */
const EVENT_CONCEPTS = [
  ['spotlight', 'dark'],
  ['event-pass', 'light'],
  ['big-date-dark', 'dark'],
  ['big-date-light', 'light'],
  ['cover-story', 'light'],
  ['blueprint', 'dark'],
  ['route', 'light'],
  ['floating-cards', 'light'],
  ['photo-cover', 'dark'],
  ['split', 'dark'],
];

test('the master event lists its concept treatments in the kept order, after the three classic ones', () => {
  const list = getProfile(MASTER).treatments.flyer.event;
  assert.deepEqual(list.slice(0, 3).map((t) => t.id), ['feature', 'block', 'calendar']);
  assert.deepEqual(list.slice(3).map((t) => [t.id, t.ground]), EVENT_CONCEPTS);
  for (const row of list.slice(3)) {
    // Big date is led by the date, so its rows need one, as the classic calendar does.
    // Photo cover draws the event's own photo, so its row needs one.
    const dated = row.id.startsWith('big-date-');
    const photo = row.id === 'photo-cover';
    assert.deepEqual(row, { id: row.id, ground: row.ground, ...(dated ? { needsDate: true } : {}), ...(photo ? { needsPhoto: true } : {}), concept: true, variants: 4, idea: row.idea, note: row.note }, row.id);
    assert.ok(row.note.trim() && !/speaker/i.test(row.note), `${row.id}: the event note describes the event render, not a speaker`);
  }
});

test('big date needs a date with a day and a month, and still builds without one', () => {
  const files = eventCase.assets.logo;
  for (const id of ['big-date-dark', 'big-date-light']) {
    const t = availableTreatments({ ...eventCase.brief, date: 'Next Saturday' }, MASTER, files).find((x) => x.id === id);
    assert.deepEqual([t.ok, t.reason], [false, 'this one needs a date with a day and a month, such as 13 March'], id);
    assert.equal(availableTreatments(eventCase.brief, MASTER, files).find((x) => x.id === id).ok, true, id);
    for (const date of [undefined, '', 'TBC', 'Next Saturday', '13 March', 'March 13, 2027']) {
      for (let v = 0; v < 4; v += 1) {
        for (const size of SIZES) {
          const brief = { ...eventCase.brief, variant: v };
          if (date === undefined) delete brief.date;
          else brief.date = date;
          const where = `${id} ${JSON.stringify(date)} v${v} ${size}`;
          let main;
          assert.doesNotThrow(() => { main = mainOf(build({ ...eventCase, brief }, id, size).html); }, where);
          assert.doesNotMatch(main, /undefined|NaN|null|Infinity/, where);
          assert.doesNotMatch(main, /<(p|b|span|text)( class="[^"]*")?( style="[^"]*")?( data-[\w-]+="[^"]*")*>\s*<\/\1>/, `${where}: an empty line`);
        }
      }
    }
  }
});

test('every concept module has every field, and every concept row matches its module', () => {
  const FIELDS = ['id', 'name', 'idea', 'templates', 'grounds', 'needs', 'variants', 'css', 'render'];
  for (const [id, c] of Object.entries(CONCEPTS)) {
    for (const f of FIELDS) assert.ok(Object.hasOwn(c, f), `${id} lacks ${f}`);
    assert.equal(c.id, id);
    assert.equal(conceptById(id), c);
    assert.match(c.id, /^[a-z][a-z0-9-]*$/);
    for (const f of ['name', 'idea', 'css']) assert.ok(typeof c[f] === 'string' && c[f].trim(), `${id}.${f}`);
    assert.ok(c.templates.length && c.templates.every((t) => TEMPLATES.includes(t)), `${id}.templates`);
    assert.ok(c.grounds.length && c.grounds.every((g) => ['dark', 'light'].includes(g)), `${id}.grounds`);
    assert.ok(Number.isInteger(c.variants) && c.variants >= 2, `${id}.variants`);
    assert.equal(typeof c.needs, 'object', `${id}.needs`);
    assert.equal(typeof c.render, 'function');
  }
  assert.ok(conceptRows.length >= 1);
  for (const { template, meta } of conceptRows) {
    const c = conceptForTreatment(meta.id);
    assert.ok(c, `${meta.id} has a concept module`);
    assert.ok(c.templates.includes(template), `${meta.id} draws ${template}`);
    assert.ok(c.grounds.includes(meta.ground), `${meta.id} on ${meta.ground}`);
    // One id per ground: the concept id, or <id>-<ground> for a concept on both grounds.
    assert.equal(meta.id, c.grounds.length > 1 ? `${c.id}-${meta.ground}` : c.id);
    assert.equal(meta.variants, c.variants, meta.id);
    assert.ok(meta.idea?.trim() && meta.note?.trim(), `${meta.id} has an idea and a note`);
    if (template !== 'person') assert.ok(!/speaker/i.test(`${meta.note} ${meta.idea}`), `${meta.id} on ${template} mentions no speaker`);
    for (const [need, value] of Object.entries(c.needs[template] ?? {})) assert.equal(meta[need], value, `${meta.id} ${need}`);
  }
});

test('conceptForTreatment takes the concept id, and a ground suffix only for a concept on both grounds', () => {
  assert.equal(conceptForTreatment('spotlight'), CONCEPTS.spotlight);
  assert.equal(conceptForTreatment('spotlight-dark'), null, 'a one-ground concept has one id');
  assert.equal(conceptForTreatment('big-date-dark'), CONCEPTS['big-date']);
  assert.equal(conceptForTreatment('big-date-light'), CONCEPTS['big-date']);
  assert.equal(conceptForTreatment('big-date'), null, 'a concept on both grounds has a treatment id per ground, not its own');
  assert.equal(conceptForTreatment('blueprint-light'), null);
  assert.equal(conceptForTreatment('feature'), null);
  assert.equal(conceptForTreatment('feature-dark'), null);
  assert.equal(conceptById('nope'), null);
});

// ------------------------------------------------------------------ building

test('every concept treatment builds at post and story with the concept markup, the engine logo and edit tags', () => {
  for (const { template, meta } of conceptRows) {
    const c = casesOf(template)[0];
    const concept = conceptForTreatment(meta.id);
    for (const size of SIZES) {
      const where = `${meta.id} ${size}`;
      const out = build(c, meta.id, size);
      assert.equal(out.ground, meta.ground, where);
      assert.equal(out.height, size === 'post' ? 1350 : 1920, where);
      assert.ok(out.html.includes(`<main class="flyer concept c-${concept.id} g-${meta.ground}">`), where);
      assert.match(out.html, /<img class="logo"[^>]* data-edit="logo" data-clear="\d+(\.\d+)?"/, `${where}: the engine logo slot`);
      const file = meta.ground === 'dark' ? 'sample-unit-logo-reversed.png' : 'sample-unit-logo.png';
      assert.ok(out.html.includes(`samples/assets/${file}`), `${where}: the ${meta.ground} ground's logo`);
      if (template === 'event') {
        for (const path of ['title', 'description', 'date', 'time', 'venue', 'cta', 'link', 'qr', 'kicker']) {
          assert.ok(out.html.includes(` data-edit="${path}"`), `${where}: ${path} is tagged`);
        }
      }
      assert.match(out.html, /<h1 class="[^"]*" data-fit="\d+" data-edit="title">/, `${where}: the title is a fit box`);
      assert.doesNotMatch(mainOf(out.html), /undefined|NaN|null|\[object/, where);
    }
  }
});

test('the partner band draws when partners are supplied, and not otherwise', () => {
  for (const { meta } of conceptRows.filter((r) => r.template === 'event')) {
    for (const size of SIZES) {
      for (const c of [eventCase, fullest]) {
        const html = build(c, meta.id, size).html;
        assert.ok(html.includes('<footer class="partners">'), `${meta.id} ${c.name} ${size}`);
        assert.equal((html.match(/<img class="partner"/g) ?? []).length, c.assets.partners.length, `${meta.id} ${c.name} ${size}`);
        // The band is the flyer's last child, drawn over everything else.
        assert.match(mainOf(html), /<\/footer>\s*<\/main>$/, `${meta.id} ${c.name} ${size}: the band comes last`);
      }
      assert.ok(build(fullest, meta.id, size).html.includes('<div class="partners-label" data-edit="partnersLabel">With thanks to</div>'), meta.id);
      assert.ok(!build(noPartners, meta.id, size).html.includes('class="partners"'), `${meta.id} ${size}`);
    }
  }
});

test('a concept treatment adds its css after the profile css and c-<id> on the body; the classic ones do not', () => {
  for (const { meta } of conceptRows.filter((r) => r.template === 'event')) {
    const concept = conceptForTreatment(meta.id);
    const out = build(eventCase, meta.id, 'post').html;
    const css = applyMasterPaletteCss(conceptStyles(concept), eventCase.brief.palette);
    const at = out.indexOf(css);
    assert.ok(at > 0 && out.indexOf('</style>') > at, `${meta.id}: the concept css is in the document style`);
    assert.ok(out.indexOf('.m-feature') < at, `${meta.id}: after the profile css`);
    assert.ok(conceptStyles(concept).startsWith(BASE_CSS), `${meta.id}: the base comes first`);
    assert.ok(out.includes(`<body data-ready="0" class="t-event v-${meta.id} s-post f-open-sans c-${concept.id}">`), meta.id);
  }
  for (const t of ['feature', 'block', 'calendar']) {
    const html = build(eventCase, t, 'post').html;
    assert.ok(!html.includes(BASE_CSS), `${t}: no concept base`);
    assert.doesNotMatch(html, /class="[^"]*\bc-[a-z]/, t);
  }
});

test('the classic treatments build byte for byte as before the runtime', () => {
  for (const size of SIZES) {
    const before = readFileSync(join(ROOT, `tests/fixtures/concepts/feature-event-${size}.html`), 'utf8');
    assert.equal(build(eventCase, 'feature', size).html, before, `feature event ${size}`);
  }
});

test('variantFor picks each concept\'s variants as variant steps 0 to 3, and each builds its own', () => {
  for (const { template, meta } of conceptRows) {
    const c = casesOf(template)[0];
    for (const size of SIZES) {
      const seen = new Set();
      for (let v = 0; v < meta.variants; v += 1) {
        assert.equal(variantFor({ ...c.brief, variant: v }, meta), v);
        seen.add(mainOf(build(c, meta.id, size, { variant: v }).html));
      }
      assert.equal(seen.size, meta.variants, `${meta.id} ${size}: ${meta.variants} distinct variations`);
    }
    // A large saved variant wraps; no variant gives the seed.
    assert.equal(mainOf(build(c, meta.id, 'post', { variant: meta.variants * 2 + 1 }).html), mainOf(build(c, meta.id, 'post', { variant: 1 }).html), meta.id);
    const seeded = variantFor(c.brief, meta);
    assert.equal(mainOf(build(c, meta.id, 'post').html), mainOf(build(c, meta.id, 'post', { variant: seeded }).html), meta.id);
  }
  // A variant never changes a classic treatment, and never a concept's ground.
  assert.equal(build(eventCase, 'feature', 'post', { variant: 3 }).html, build(eventCase, 'feature', 'post').html);
  for (let v = 0; v < 4; v += 1) {
    assert.ok(build(eventCase, 'big-date-dark', 'post', { variant: v }).html.includes('g-dark">'), `big-date-dark v${v}`);
    assert.ok(build(eventCase, 'big-date-light', 'post', { variant: v }).html.includes('g-light">'), `big-date-light v${v}`);
  }
});

test('every concept treatment builds every master sample of its template, the fullest and a bare brief, at both sizes', () => {
  const bare = { v: 1, profile: MASTER, piece: 'flyer', template: 'event', title: 'Robotics Build Night', date: 'Friday, 19 February 2027', logos: eventCase.brief.logos };
  for (const { template, meta } of conceptRows) {
    const list = [...casesOf(template), ...(template === 'event' ? [fullest, { name: 'bare', brief: bare, assets: { logo: eventCase.assets.logo } }] : [])];
    for (const c of list) {
      for (const size of SIZES) {
        const where = `${meta.id} ${c.name} ${size}`;
        const out = build(c, meta.id, size);
        const main = mainOf(out.html);
        assert.doesNotMatch(main, /undefined|NaN|null|Infinity|\[object/, where);
        assert.doesNotMatch(main, /<(p|b|span|em|h1|div|section)( class="[^"]*")?( style="[^"]*")?( data-[\w-]+="[^"]*")*>\s*<\/\1>/, `${where}: an empty element`);
        assert.deepEqual(findDashes(out.html), [], `${where}: em or en dash`);
      }
    }
  }
  // A bare brief draws no box, rule or label for what it left out.
  for (const size of SIZES) {
    const main = mainOf(build({ brief: bare, assets: { logo: eventCase.assets.logo } }, 'spotlight', size).html);
    for (const cls of ['sl-desc', 'sl-venue', 'sl-qr', 'sl-cta', 'sl-link', 'sl-act', 'sl-kicker', 'partners']) assert.ok(!main.includes(`class="${cls}`) && !main.includes(` ${cls}"`), `${size}: no ${cls}`);
  }
});

test('an event brief with only a title and a date builds every event concept at both sizes, with no box for what it left out', () => {
  const bare = { v: 1, profile: MASTER, piece: 'flyer', template: 'event', title: 'Robotics Build Night', date: 'Friday, 19 February 2027', logos: eventCase.brief.logos };
  for (const { meta } of conceptRows.filter((r) => r.template === 'event')) {
    for (let v = 0; v < meta.variants; v += 1) {
      for (const size of SIZES) {
        const where = `${meta.id} v${v} ${size}`;
        const html = build({ brief: { ...bare, variant: v }, assets: { logo: eventCase.assets.logo } }, meta.id, size).html;
        const main = mainOf(html);
        for (const cls of ['venue', 'qr', 'link']) {
          assert.ok(!html.includes(`class="${cls}"`), `${where}: no class="${cls}" element`);
          // A concept's own venue, QR and link (sl-venue, ep-qr, bp-link) are not drawn either.
          assert.doesNotMatch(main, new RegExp(`class="[^"]*\\b[a-z]+-${cls}\\b`), `${where}: no ${cls} box`);
        }
        for (const path of ['description', 'venue', 'time', 'cta', 'link', 'qr', 'kicker', 'background']) assert.ok(!main.includes(` data-edit="${path}"`), `${where}: nothing for ${path}`);
        assert.ok(main.includes(' data-edit="title"') && main.includes(' data-edit="date"'), `${where}: the title and the date`);
        assert.doesNotMatch(main, /undefined|NaN|null|Infinity|\[object/, where);
      }
    }
  }
});

test('a brief with a speaker lineup does not offer a concept, and says why; it still builds', () => {
  const panel = cases.find((c) => c.name === `${MASTER} panel`);
  assert.ok(panel.brief.speakers.length > 1);
  const files = panel.assets.logo;
  for (const t of availableTreatments(panel.brief, MASTER, files)) {
    const row = getProfile(MASTER).treatments.flyer.event.find((x) => x.id === t.id);
    if (row.concept) assert.deepEqual([t.ok, t.reason], [false, 'this one does not show a speaker lineup; remove the speakers or pick a classic treatment'], t.id);
    else assert.equal(t.ok, true, t.id);
  }
  assert.ok(build(panel, 'spotlight', 'post').html.includes('c-spotlight'));
});

test('without a logo a concept shows the marked placeholder; with only a light logo it is unavailable', () => {
  const c = cases.find((x) => x.name === `${MASTER} event no logo`);
  for (const { meta } of conceptRows.filter((r) => r.template === 'event')) {
    const html = build(c, meta.id, 'post').html;
    assert.ok(html.includes('Your unit logo'), meta.id);
    assert.ok(!/<img class="logo"/.test(html), meta.id);
    const light = [eventCase.assets.logo.find((l) => l.ground === 'light')];
    const t = availableTreatments(eventCase.brief, MASTER, light).find((x) => x.id === meta.id);
    if (meta.ground === 'dark') assert.deepEqual([t.ok, t.reason], [false, 'add a reversed logo to use this one'], meta.id);
    const drawn = buildPiece({ brief: eventCase.brief, treatment: meta.id, profile: MASTER, assets: { ...eventCase.assets, logo: light } }).html;
    if (meta.ground === 'dark') assert.ok(drawn.includes('Your reversed logo') && !drawn.includes('sample-unit-logo.png'), meta.id);
  }
});

test('a square or tall logo keeps its aspect and its clear space', () => {
  for (const { meta } of conceptRows.filter((r) => r.template === 'event')) {
    for (const [w, h] of [[400, 400], [300, 600]]) {
      const logo = eventCase.assets.logo.map((l) => ({ ...l, width: w, height: h }));
      for (const size of SIZES) {
        const where = `${meta.id} ${w}x${h} ${size}`;
        const html = buildPiece({ brief: eventCase.brief, treatment: meta.id, size, profile: MASTER, assets: { ...eventCase.assets, logo } }).html;
        const m = /<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*style="width:([\d.]+)px;height:([\d.]+)px"/.exec(html);
        assert.ok(m, where);
        assert.ok(Math.abs(Number(m[2]) / Number(m[3]) - w / h) < 0.01, `${where}: aspect kept`);
        assert.equal(Number(m[1]), Number(m[3]) / 2, `${where}: half a logo height clear`);
      }
    }
  }
});

// ------------------------------------------------------------------ the runtime

test('conceptCopy maps the brief by the comp copy names and takes images from assets', () => {
  const assets = {
    qr: { src: 'q.png', width: 10, height: 10 },
    background: { src: 'bg.png', width: 30, height: 20, focal: { x: 0.3, y: 0.4 }, tones: { masterDark: 'x' } },
    photo: { src: 'p.png', width: 5, height: 6, cutout: true },
    photos: [{ src: 'a.png', width: 1, height: 1 }, { src: 'b.png', width: 2, height: 2, focal: { x: 0.5, y: 0.5 } }],
  };
  const event = conceptCopy({ template: 'event', ...eventCase.brief, unit: 'IEEE Sample Unit', web: 'example.org', qr: 'ignored.png', background: 'ignored.png' }, assets);
  for (const f of ['kicker', 'title', 'description', 'highlights', 'date', 'time', 'venue', 'cta', 'link']) assert.deepEqual(event[f], eventCase.brief[f], f);
  assert.equal(event.unit, 'IEEE Sample Unit');
  assert.equal(event.web, 'example.org');
  assert.deepEqual(event.qr, { src: 'q.png', width: 10, height: 10 });
  assert.deepEqual(event.photo, { src: 'bg.png', width: 30, height: 20, focal: { x: 0.3, y: 0.4 } }, 'the event photo is the background image, without its tones');
  const bare = conceptCopy({ template: 'event', title: 'T' }, {});
  assert.deepEqual(bare, { title: 'T' }, 'a field left out is absent, never an empty string');
  const person = conceptCopy({ template: 'person', name: 'N', role: 'R', quote: 'Q.', topic: 'T', eventTitle: 'E' }, assets);
  assert.deepEqual(person, { name: 'N', role: 'R', quote: 'Q.', topic: 'T', eventTitle: 'E', photo: { src: 'p.png', width: 5, height: 6, cutout: true } });
  const award = conceptCopy({ template: 'award', title: 'A 2026', awards: [{ award: 'X', recipient: 'Y' }], awardingBody: 'B', year: '2026' }, assets);
  assert.deepEqual(award, { title: 'A 2026', awards: [{ award: 'X', recipient: 'Y' }], awardingBody: 'B', year: '2026', photo: { src: 'p.png', width: 5, height: 6, cutout: true } });
  const recap = conceptCopy({ template: 'recap', title: 'R', thanks: 'T', date: 'D' }, assets);
  assert.deepEqual(recap, { title: 'R', thanks: 'T', date: 'D', photos: [{ src: 'a.png', width: 1, height: 1 }, { src: 'b.png', width: 2, height: 2, focal: { x: 0.5, y: 0.5 } }] });
});

test('conceptCtx hands a concept the copy, theme, variant, size and the engine\'s own slots', () => {
  const ctx = {
    brief: { ...eventCase.brief, palette: 'wie' }, treatment: 'spotlight', size: 'story', width: 1080, height: 1920,
    profile: getProfile(MASTER), assets: eventCase.assets, base: '/', ground: 'dark', medium: 'screen', warnings: [], variant: 2,
  };
  const c = conceptCtx(ctx);
  assert.deepEqual(Object.keys(c).sort(), ['band', 'copy', 'edit', 'fit', 'ground', 'headline', 'height', 'logo', 'partners', 'size', 'template', 'theme', 'variant', 'width'].sort());
  assert.equal(c.template, 'event');
  assert.equal(c.theme, MASTER_ACCENTS.wie);
  assert.deepEqual([c.variant, c.ground, c.width, c.height, c.size, c.band], [2, 'dark', 1080, 1920, 'story', PARTNER_BAND]);
  assert.equal(c.copy.title, eventCase.brief.title);
  const lg = c.logo({ height: 72 });
  assert.match(lg.html, /^<img class="logo" src="[^"]*sample-unit-logo-reversed\.png"/);
  assert.equal(lg.box.height, 72);
  assert.equal(lg.clear, 36);
  assert.match(c.partners(lg.box), /^<footer class="partners">/);
  assert.equal(c.edit('venue'), ' data-edit="venue"');
  assert.equal(c.edit(''), '');
  assert.match(c.fit(100, 'x', 'Hi', 'p', undefined, 'title'), /^<p class="x" data-fit="100" data-edit="title">Hi<\/p>$/);
  assert.match(c.headline('A title'), /^<!--/);
  assert.equal(conceptCtx({ ...ctx, assets: { ...ctx.assets, partners: [] } }).band, 0);
  assert.equal(conceptCtx({ ...ctx, variant: undefined }).variant, 0, 'a missing variant is the first');
});

// ------------------------------------------------------------------ print safety and colour

test('every concept css and markup is print safe and on palette in all ten palettes, every variant and size', () => {
  let n = 0;
  for (const { template, meta } of conceptRows) {
    const css = conceptStyles(conceptForTreatment(meta.id));
    for (const palette of ACCENT_IDS) {
      assert.deepEqual(printProblems(`<style>${applyMasterPaletteCss(css, palette)}</style>`, palette), [], `${meta.id} ${palette}: css`);
      for (const c of [casesOf(template)[0], ...(template === 'event' ? [fullest] : [])]) {
        for (let v = 0; v < meta.variants; v += 1) {
          for (const size of SIZES) {
            const where = `${meta.id} ${palette} v${v} ${size} ${c.name}`;
            const html = build(c, meta.id, size, { palette, variant: v }).html;
            assert.deepEqual(printProblems(mainOf(html), palette), [], `${where}: markup`);
            for (const word of ['rgba(', 'opacity', 'blur', 'filter', 'mask', 'text-shadow', 'transparent']) {
              assert.ok(!html.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/data:image\/[^"']+/g, '').toLowerCase().includes(word), `${where}: ${word}`);
            }
            n += 1;
          }
        }
      }
    }
  }
  assert.ok(n >= 160, `checked ${n} builds`);
});

/** The stops of a gradient in a document, as [offset, hex], or null when it has none. */
function gradientStops(doc, id, theme) {
  const m = new RegExp(`<(?:radial|linear)Gradient id="${id}"[^>]*>(.*?)</(?:radial|linear)Gradient>`, 's').exec(doc);
  if (!m) return null;
  return [...m[1].matchAll(/offset="([\d.]+)" style="stop-color: (?:var\(--t-([\w-]+)\)|(#[0-9A-Fa-f]{6}))"/g)]
    .map(([, o, v, hex]) => [Number(o), hex ?? themeHex(theme, v)]);
}

test('spotlight: white and the soft ink hold AA on every light under the type, in all ten palettes', () => {
  // A beam is held for white type from half way between its lamp and its target; the type
  // stands lower than that (the stage top), which is checked too. Halo and pool hold everywhere.
  let checked = 0;
  for (const palette of ACCENT_IDS) {
    const t = MASTER_ACCENTS[palette];
    for (const c of [eventCase, noPartners]) {
      for (const size of SIZES) {
        const height = size === 'post' ? 1350 : 1920;
        const L = eventLayout(height, c.assets.partners?.length ? PARTNER_BAND : 0);
        for (let v = 0; v < 4; v += 1) {
          const html = build(c, 'spotlight', size, { palette, variant: v }).html;
          const where = `${palette} ${size} v${v} ${c.name}`;
          for (const g of ['sl-halo', 'sl-pool', 'sl-main', 'sl-core', 'sl-fill']) {
            const stops = gradientStops(html, g, t);
            if (!stops) {
              assert.ok(g === 'sl-fill' && v < 2, `${where}: ${g} drawn`);
              continue;
            }
            let held = stops;
            if (g !== 'sl-halo' && g !== 'sl-pool') {
              const [, y1, y2] = /y1="(-?[\d.]+)" x2="-?[\d.]+" y2="(-?[\d.]+)"/.exec(html.slice(html.indexOf(`id="${g}"`))).map(Number);
              const aim = g === 'sl-fill' ? L.halo.cy : L.target.y;
              const from = (0.5 * (aim - y1)) / (y2 - y1);
              assert.ok((L.stageTop - y1) / (y2 - y1) >= from, `${where}: ${g} type stands below the held half`);
              held = stops.filter(([o]) => o >= from);
            }
            for (const [o, hex] of held) {
              aa(hex, '#FFFFFF', `${where} ${g} stop ${o}`);
              checked += 1;
            }
          }
          const soft = /--sl-soft: (#[0-9A-Fa-f]{6})/.exec(html)[1];
          const glow = darkGlow(t);
          for (const g of [t.deep, glow.hex, themeHex(t, glow.mid)]) aa(g, soft, `${where} secondary type`);
          aa(t.deep, '#FFFFFF', `${where} white on the deep`);
        }
      }
    }
  }
  assert.ok(checked > 1000, `checked ${checked} stops`);
});

/** A concept's colour custom property in a document, as a hex: `--name: #hex` or `--name: var(--t-x)`. */
function varHex(doc, name, theme) {
  const m = new RegExp(`--${name}: (?:(#[0-9A-Fa-f]{6})|var\\(--t-([\\w-]+)\\))`).exec(doc);
  assert.ok(m, `--${name} is set`);
  return m[1] ?? themeHex(theme, m[2]);
}

/** Every build of an event concept treatment the colour tests read: ten palettes, every variant, both sizes, with and without partners. */
function* colourBuilds(id) {
  for (const palette of ACCENT_IDS) {
    for (const c of [eventCase, noPartners]) {
      for (let v = 0; v < 4; v += 1) {
        for (const size of SIZES) yield { palette, t: MASTER_ACCENTS[palette], v, size, html: build(c, id, size, { palette, variant: v }).html, where: `${id} ${palette} ${size} v${v} ${c.name}` };
      }
    }
  }
}

test('event pass: white and the soft ink hold AA on the lit body, the rings behind them and the stub, in all ten palettes', () => {
  let n = 0;
  for (const { t, html, where } of colourBuilds('event-pass')) {
    const soft = varHex(html, 'ep-soft', t);
    for (const [o, hex] of gradientStops(html, 'ep-body', t)) {
      aa(hex, '#FFFFFF', `${where} body stop ${o}`);
      aa(hex, soft, `${where} secondary type on body stop ${o}`);
    }
    for (const ring of ['ep-ring', 'ep-ring-2']) aa(varHex(html, ring, t), '#FFFFFF', `${where} ${ring} behind white type`);
    const spec = stubSpec(t);
    aa(spec.ground, '#FFFFFF', `${where} white on the stub`);
    aa(spec.ground, spec.label, `${where} stub labels`);
    assert.equal(varHex(html, 'ep-label', t), spec.label.toUpperCase(), where);
    for (const g of ['#FFFFFF', ...t.glowLight]) aa(g, varHex(html, 'ep-kick', t), `${where} kicker on the ground glow`);
    n += 1;
  }
  assert.equal(n, 160);
});

test('big date: white type on the dark glow and face, and the tones and echoes on the light ground, hold AA in all ten palettes', () => {
  let stops = 0;
  for (const { t, html, where } of colourBuilds('big-date-dark')) {
    for (const [o, hex] of gradientStops(html, 'bd-glow', t)) aa(hex, '#FFFFFF', `${where} glow stop ${o}`);
    // The numerals' face is lit from its top; the month stands from half way down it.
    for (const [o, hex] of gradientStops(html, 'bd-face', t).filter(([o]) => o >= 0.5)) {
      aa(hex, '#FFFFFF', `${where} face stop ${o}`);
      stops += 1;
    }
    const soft = varHex(html, 'bd-soft', t);
    for (const g of [t.deep, themeHex(t, darkGlow(t).core)]) aa(g, soft, `${where} secondary type`);
    aa(varHex(html, 'bd-echo', t), '#FFFFFF', `${where} echoes behind white type`);
  }
  for (const { t, html, where } of colourBuilds('big-date-light')) {
    const tone = varHex(html, 'bd-tone', t);
    const lead = varHex(html, 'bd-lead', t);
    for (const g of ['#FFFFFF', ...t.glowLight]) {
      aa(g, tone, `${where} title tone`);
      aa(g, lead, `${where} title lead`);
      aa(g, varHex(html, 'bd-label', t), `${where} labels`);
    }
    for (const ink of [t.deep, tone]) aa(varHex(html, 'bd-echo', t), ink, `${where} echoes behind type`);
  }
  assert.ok(stops > 300, `checked ${stops} face stops`);
});

test('big date: the numerals and their echoes stand below the logo\'s clear space, drawn from one source set off the page', () => {
  // A text box spans the font's ascent, 0.36 em above the cap height, so the clear space test
  // in the browser cannot judge the numerals by their text box; this holds their ink.
  const CAP = 0.714;
  for (const id of ['big-date-dark', 'big-date-light']) {
    for (const c of [eventCase, noPartners, fullest]) {
      for (let v = 0; v < 4; v += 1) {
        for (const size of SIZES) {
          const where = `${id} ${c.name} v${v} ${size}`;
          const main = mainOf(build(c, id, size, { variant: v }).html);
          const [, y, fs] = /<text id="bd-day" class="bd-num" x="[\d.-]+" y="(\d+)" font-size="(\d+)"/.exec(main).map(Number);
          assert.ok(y > 3000, `${where}: the source is set far below the page`);
          const copies = [...main.matchAll(/<use href="#bd-day"[^>]* transform="translate\((\d+) (-\d+)\)"\/>/g)].map((m) => Number(m[2]));
          assert.equal(copies.length, 3, `${where}: the face and two echoes`);
          const [, top] = /<header class="top[^"]*" style="padding-top: (\d+)px">/.exec(main).map(Number);
          const [, clear, h] = /<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*height:([\d.]+)px/.exec(main).map(Number);
          const ink = y + Math.min(...copies) - (CAP + 0.015) * fs - 1.25;
          assert.ok(ink >= top + h + clear, `${where}: the highest ink at ${ink} is under the clear space's foot ${top + h + clear}`);
          assert.equal((main.match(/<text /g) ?? []).length, 1, `${where}: the day is one text`);
        }
      }
    }
  }
});

test('big date: round digits clear the logo, and any day text stays on the page', () => {
  const CAP = 0.714;
  for (const id of ['big-date-dark', 'big-date-light']) {
    for (const [date, wide] of [['Friday, 8 January 2027', 0], ['Saturday, 9 January 2027', 0], ['Monday, 20 January 2027', 0], ['Saturday, 30 January 2027', 0], ['Friday, 1 January 2027', 0], ['Sunday, 31 January 2027', 0], ['Registration', 1]]) {
      for (let v = 0; v < 4; v += 1) {
        for (const size of SIZES) {
          const where = `${id} "${date}" v${v} ${size}`;
          const main = mainOf(build(eventCase, id, size, { variant: v, date }).html);
          const [, x, y, fs] = /<text id="bd-day" class="bd-num" x="(-?[\d.]+)" y="(\d+)" font-size="(\d+)"/.exec(main).map(Number);
          const copies = [...main.matchAll(/<use href="#bd-day"[^>]* transform="translate\((-?\d+) (-\d+)\)"\/>/g)].map((m) => Number(m[2]));
          const [, top] = /<header class="top[^"]*" style="padding-top: (\d+)px">/.exec(main).map(Number);
          const [, clear, h] = /<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*height:([\d.]+)px/.exec(main).map(Number);
          const ink = y + Math.min(...copies) - (CAP + 0.015) * fs - 1.25;
          assert.ok(ink >= top + h + clear, `${where}: ink at ${ink} is inside the clear space's foot ${top + h + clear}`);
          const chars = [...(wide ? date : date.split(' ')[1])];
          const width = (chars.reduce((s, ch) => s + (/\d/.test(ch) ? 0.586 : 0.72), 0) + (chars.length - 1) * -0.03) * fs;
          assert.ok(x >= 0 && x + width <= 1080, `${where}: numerals span ${x}..${x + width}`);
        }
      }
    }
  }
});

test('cover story: the masthead, the title tones and the date sticker hold AA in all ten palettes', () => {
  for (const { t, html, where } of colourBuilds('cover-story')) {
    const tone = varHex(html, 'cs-tone', t);
    for (const g of ['#FFFFFF', ...t.glowLight]) aa(g, tone, `${where} masthead and title tone`);
    aa('#FFFFFF', varHex(html, 'cs-lead', t), `${where} title lead`);
    aa('#FFFFFF', varHex(html, 'cs-label', t), `${where} labels`);
    const fill = varHex(html, 'cs-fill', t);
    aa(fill, varHex(html, 'cs-ink', t), `${where} the sticker's type`);
  }
});

test('cover story: the date burst stands clear of the masthead and its rules in every variant and size', () => {
  for (const word of ['YOUNG PROFESSIONALS', 'WORKSHOP', 'WOMEN IN ENGINEERING', 'ANNUAL FLAGSHIP SUMMIT', 'IEEE']) {
    for (const height of [1350, 1920]) {
      for (const band of [0, PARTNER_BAND]) {
        for (let v = 0; v < 4; v += 1) {
          const L = coverLayout(height, band, v, word);
          const where = `${word} ${height} band ${band} v${v}`;
          if (L.mast.across) assert.ok(L.sticker.cy - L.sticker.r >= L.mast.rulesBottom + 12, `${where}: the burst's top ${L.sticker.cy - L.sticker.r} is under the rules' foot ${L.mast.rulesBottom}`);
          else assert.ok(L.sticker.cx - L.sticker.r >= L.mast.rulesRight + 12, `${where}: the burst is right of the rotated masthead's rules`);
          assert.ok(L.sticker.cx + L.sticker.r <= 1080 - 24, `${where}: the burst stays on the page`);
        }
      }
    }
  }
});

test('blueprint: white and the soft ink hold AA on the glow and the lines behind them, in all ten palettes', () => {
  for (const { t, html, where } of colourBuilds('blueprint')) {
    for (const [o, hex] of gradientStops(html, 'bp-glow', t)) aa(hex, '#FFFFFF', `${where} glow stop ${o}`);
    const soft = varHex(html, 'bp-soft', t);
    for (const g of [t.deep, themeHex(t, darkGlow(t).core)]) aa(g, soft, `${where} secondary type`);
    aa(varHex(html, 'bp-line', t), '#FFFFFF', `${where} major grid and centre lines behind white type`);
  }
});

test('blueprint: a vertical dimension label that is too long for the title keeps its first part', () => {
  const label = (time, variant) => /<span class="bp-dim-label"[^>]*>([^<]*)<\/span>/.exec(build(eventCase, 'blueprint', 'post', { time, variant, palette: 'yp' }).html)[1];
  assert.equal(label('2.00 pm to 5.00 pm', 1), '2.00 pm', 'the vertical label drops its end time');
  assert.equal(label('2 pm', 1), '2 pm', 'a short label is kept whole');
  assert.equal(label('2.00 pm to 5.00 pm', 0), '2.00 pm to 5.00 pm', 'the flat label is whole');
  // With no time the line measures the title with no label in it.
  assert.doesNotMatch(build(eventCase, 'blueprint', 'post', { time: '', variant: 1 }).html, /class="bp-dim-label"/);
});

test('route: the stops are the highlights, padded with the venue and the time; with none, the date, the venue and the call to action', () => {
  const base = { venue: 'Hall', time: '6 pm', date: 'Friday, 19 February 2027', cta: 'Register', highlights: ['a', 'b', 'c'] };
  const at = (copy, want) => routeStops(copy, want).map((s) => [s.text, s.field]);
  assert.deepEqual(at(base, 3), [['a', 'highlights[0]'], ['b', 'highlights[1]'], ['c', 'highlights[2]']]);
  assert.deepEqual(at(base, 4), [['a', 'highlights[0]'], ['b', 'highlights[1]'], ['c', 'highlights[2]'], ['Hall', 'venue']]);
  assert.deepEqual(at({ ...base, highlights: ['a', ' ', null, 'b'] }, 4), [['a', 'highlights[0]'], ['b', 'highlights[3]'], ['Hall', 'venue'], ['6 pm', 'time']]);
  assert.deepEqual(at({ ...base, highlights: ['a', 'b', 'c', 'd', 'e'] }, 4).map(([t]) => t), ['a', 'b', 'c', 'd']);
  // A venue too long for a stop's label stays in the facts; the time pads instead.
  const long = 'Main Auditorium, Faculty of Engineering, Sample University';
  assert.deepEqual(at({ ...base, venue: long }, 4), [['a', 'highlights[0]'], ['b', 'highlights[1]'], ['c', 'highlights[2]'], ['6 pm', 'time']]);
  assert.deepEqual(at({ ...base, highlights: [], venue: long }, 3).map(([, f]) => f), ['date', 'venue', 'cta'], 'with no highlights the venue is a stop whatever its length');
  const none = [['Friday, 19 February 2027', 'date'], ['Hall', 'venue'], ['Register', 'cta']];
  assert.deepEqual(at({ ...base, highlights: undefined }, 3), none);
  assert.deepEqual(at({ ...base, highlights: [] }, 4), none, 'three stops with no highlights, whatever the variant asks');
  assert.deepEqual(at({ date: 'TBC' }, 3), [['TBC', 'date']]);
  assert.deepEqual(routeStops({}, 3), []);
});

test('route: the stops, their numbers and the sparkles stand clear of the logo, the labels and the copy, on the page, in every variant and size', () => {
  const meets = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
  const disc = (x, y, r) => ({ l: x - r, t: y - r, r: x + r, b: y + r });
  let n0 = 0;
  for (const height of [1350, 1920]) {
    for (const band of [0, PARTNER_BAND]) {
      for (let v = 0; v < 4; v += 1) {
        for (let n = 0; n <= 4; n += 1) {
          // A story's route swings further when the head needs less of its room (need 0: the most).
          const L = routeLayout(height, band, v, n, (n * 97) % 400);
          const where = `${height} band ${band} v${v} ${n} stops`;
          const page = { l: 0, t: L.zone, r: 1080, b: height - band };
          const inside = (b, what) => assert.ok(b.l >= page.l && b.r <= page.r && b.t >= page.t && b.b <= page.b, `${where}: ${what} ${JSON.stringify(b)} is off the page or in the logo's clear space (${L.zone})`);
          assert.equal(L.nodes.length, n, where);
          for (const p of L.nodes) inside(disc(p.x, p.y, L.nodeR), 'a stop');
          inside(disc(L.start[0], L.start[1], 18), 'the start');
          inside(disc(L.ring.x, L.ring.y, L.ring.r + 20), 'the ring');
          assert.ok(L.head.b <= L.map.t && L.map.b <= L.foot.t, `${where}: the head, the map and the foot stack`);
          const labels = L.labels;
          for (const [i, a] of labels.entries()) {
            assert.ok(a.l >= 72 - 0.5 && a.r <= 1008 + 0.5, `${where}: label ${i} in the column`);
            assert.ok(a.t >= L.map.t && a.b <= L.map.b, `${where}: label ${i} in the map`);
            for (const b of labels.slice(i + 1)) assert.ok(!meets(a, b), `${where}: labels meet`);
            for (const p of L.nodes) assert.ok(!meets(a, disc(p.x, p.y, L.nodeR)), `${where}: label ${i} meets a stop`);
          }
          for (const [x, y, r] of L.sparks) {
            const s = disc(x, y, r);
            assert.ok(s.l >= 0 && s.r <= 1080 && s.t >= L.zone && s.b <= height - band, `${where}: sparkle at ${x},${y} on the page`);
            for (const [i, b] of [...labels, L.head, L.date, ...(L.facts ? [L.facts] : [])].entries()) assert.ok(!meets(s, b), `${where}: the sparkle at ${x},${y} meets box ${i} ${JSON.stringify(b)}`);
          }
          n0 += 1;
        }
      }
    }
  }
  assert.equal(n0, 80);
});

test('route: the stop numbers, drawn as svg text, sit on their stops below the logo\'s clear space', () => {
  for (const c of [eventCase, noPartners, fullest]) {
    for (let v = 0; v < 4; v += 1) {
      for (const size of SIZES) {
        const where = `${c.name} v${v} ${size}`;
        const main = mainOf(build(c, 'route', size, { variant: v }).html);
        const [, top] = /<header class="top[^"]*" style="padding-top: (\d+)px">/.exec(main).map(Number);
        const [, clear, h] = /<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*height:([\d.]+)px/.exec(main).map(Number);
        const texts = [...main.matchAll(/<text class="rt-num" x="([\d.]+)" y="([\d.]+)"[^>]* font-size="(\d+)"/g)].map((m) => m.slice(1).map(Number));
        assert.ok(texts.length >= 3, `${where}: the numbered stops`);
        for (const [x, y, fs] of texts) {
          assert.ok(y - fs >= top + h + clear, `${where}: a number's top ${y - fs} is under the clear space's foot ${top + h + clear}`);
          assert.ok(x - fs >= 0 && x + fs <= 1080 && y <= (size === 'post' ? 1350 : 1920), `${where}: a number on the page`);
        }
      }
    }
  }
});

test('floating cards: the sparkles stand clear of the head, the cards and each other\'s copy, on the page, in every variant and size', () => {
  const meets = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
  for (const height of [1350, 1920]) {
    for (const band of [0, PARTNER_BAND]) {
      for (let v = 0; v < 4; v += 1) {
        const L = cardsLayout(height, band, v);
        const where = `${height} band ${band} v${v}`;
        assert.ok(L.boxes.head.b < L.boxes.column.t && L.boxes.head.b < L.boxes.feature.t, `${where}: the head is above the cluster`);
        for (const [x, y, r] of L.sparks) {
          const s = { l: x - r, t: y - r, r: x + r, b: y + r };
          assert.ok(s.l >= 0 && s.r <= 1080 && s.t >= 72 + 72 + 36 && s.b <= height - band, `${where}: the sparkle at ${x},${y} on the page`);
          for (const [name, b] of Object.entries(L.boxes)) assert.ok(!meets(s, b), `${where}: the sparkle at ${x},${y} meets the ${name}`);
        }
      }
    }
  }
});

/** The logo's clear-space box in a built concept flyer: from the header's padding and the logo's own size. */
function logoClearBox(main) {
  const [, pad] = /<header class="top[^"]*" style="padding(?:-top)?: ([^;"]+)/.exec(main);
  const px = pad.trim().split(/\s+/).map((v) => parseFloat(v));
  const [top, left] = px.length === 1 ? [px[0], 72] : [px[0], 72 + px[3]];
  const [, clear, w, h] = /<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*width:([\d.]+)px;height:([\d.]+)px/.exec(main).map(Number);
  return { l: left - clear, t: top - clear, r: left + w + clear, b: top + h + clear };
}

test('split: the sparkles, drawn as svg paths, stay on the page, outside the logo\'s clear space and clear of the title, standfirst and QR', () => {
  const meets = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
  let n = 0;
  for (const height of [1350, 1920]) {
    const size = height === 1350 ? 'post' : 'story';
    for (const band of [0, PARTNER_BAND]) {
      for (let v = 0; v < 4; v += 1) {
        const logo = logoClearBox(mainOf(build(band ? eventCase : noPartners, 'split', size, { variant: v }).html));
        // The foot's copy needs anything from nothing to most of the foot.
        for (const need of [0, 200, 400, 600, 800]) {
          const L = splitLayout(height, band, v, need);
          const where = `${height} band ${band} v${v} need ${need}`;
          const title = { l: 72, t: L.s.tTop, r: 1008, b: L.titleBottom };
          const foot = { l: 72, t: L.footTop, r: 1008, b: L.footBottom };
          assert.equal(L.sparks.length, 3, where);
          for (const [x, y, r0] of L.sparks) {
            const r = r0 * (L.story ? 1.2 : 1);
            const sp = { l: x - r, t: y - r, r: x + r, b: y + r };
            assert.ok(sp.l >= 0 && sp.r <= 1080 && sp.t >= 0 && sp.b <= height - band, `${where}: the sparkle at ${x},${y} is on the page`);
            assert.ok(!meets(sp, logo), `${where}: the sparkle at ${x},${y} meets the logo's clear space ${JSON.stringify(logo)}`);
            assert.ok(!meets(sp, title), `${where}: the sparkle at ${x},${y} meets the title ${JSON.stringify(title)}`);
            assert.ok(!meets(sp, foot), `${where}: the sparkle at ${x},${y} meets the standfirst, date, facts or QR ${JSON.stringify(foot)}`);
            n += 1;
          }
        }
      }
    }
  }
  assert.equal(n, 2 * 2 * 4 * 5 * 3);
});

test('photo cover: the sparkles, drawn as svg paths, stay on the page, outside the logo\'s clear space and clear of the band\'s copy', () => {
  const meets = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
  let n = 0;
  for (const height of [1350, 1920]) {
    const size = height === 1350 ? 'post' : 'story';
    for (const band of [0, PARTNER_BAND]) {
      for (let v = 0; v < 4; v += 1) {
        const logo = logoClearBox(mainOf(build(band ? eventCase : noPartners, 'photo-cover', size, { variant: v }).html));
        // The band's copy is as tall as its content makes it, up to what leaves the photo its minimum.
        for (const copyH of [300, 500, 700, 900]) {
          const g = coverGeometry(height, band, v, copyH);
          const where = `${height} band ${band} v${v} copy ${copyH}`;
          // The copy sits in the margins (x 72 to 1008): every word, the QR included.
          const copy = { l: 72, t: g.copyTop, r: 1008, b: g.copyTop + copyH };
          assert.equal(g.sparks.length, 2, where);
          for (const [x, y, r] of g.sparks) {
            const sp = { l: x - r, t: y - r, r: x + r, b: y + r };
            assert.ok(sp.l >= 0 && sp.r <= 1080 && sp.t >= 0 && sp.b <= height - band, `${where}: the sparkle at ${x},${y} is on the page`);
            assert.ok(sp.r <= 1008 || sp.l >= 1008 || sp.b <= g.copyTop || sp.t >= copy.b, `${where}: the sparkle at ${x},${y} straddles the right text margin`);
            assert.ok(!meets(sp, logo), `${where}: the sparkle at ${x},${y} meets the logo's clear space ${JSON.stringify(logo)}`);
            assert.ok(!meets(sp, copy), `${where}: the sparkle at ${x},${y} meets the band's copy ${JSON.stringify(copy)}`);
            n += 1;
          }
        }
      }
    }
  }
  assert.equal(n, 2 * 2 * 4 * 4 * 2);
});

test('route: the theme ink, the lead tone and the contours behind them hold AA on its light ground, in all ten palettes', () => {
  for (const { t, html, where } of colourBuilds('route')) {
    const ink = varHex(html, 'rt-ink', t);
    const lead = varHex(html, 'rt-lead', t);
    assert.equal(ink.toUpperCase(), routeInk(t).toUpperCase(), where);
    assert.notEqual(ink.toUpperCase(), lead.toUpperCase(), `${where}: two tones`);
    for (const g of ['#FFFFFF', t.glowLight[0], t.glowLight[1]]) {
      aa(g, ink, `${where} ink`);
      aa(g, lead, `${where} lead`);
      aa(g, t.deep, `${where} deep type`);
    }
    const contour = varHex(html, 'rt-contour', t);
    for (const i of [ink, lead, t.deep]) aa(contour, i, `${where} contours behind type`);
  }
});

test('floating cards: the title tones, the labels and the feature card\'s type hold AA on their grounds, in all ten palettes', () => {
  for (const { t, html, where } of colourBuilds('floating-cards')) {
    const ink = cardInks(t);
    const tone = varHex(html, 'fc-tone', t);
    const lead = varHex(html, 'fc-lead', t);
    assert.equal(tone.toUpperCase(), ink.tone.toUpperCase(), where);
    assert.notEqual(tone.toUpperCase(), lead.toUpperCase(), `${where}: two tones`);
    for (const g of [t.tint10, t.glowLight[0]]) {
      aa(g, tone, `${where} title tone`);
      aa(g, lead, `${where} title lead`);
      aa(g, t.deep, `${where} deep type`);
    }
    aa('#FFFFFF', varHex(html, 'fc-label', t), `${where} card label ink`);
    const glow = darkGlow(t);
    for (const g of [t.deep, themeHex(t, glow.core), themeHex(t, glow.mid)]) {
      aa(g, '#FFFFFF', `${where} white in the feature card`);
      aa(g, varHex(html, 'fc-dark', t), `${where} feature card labels`);
    }
    const ring = varHex(html, 'fc-ring', t);
    for (const i of [tone, lead, t.deep]) aa(ring, i, `${where} ring behind type`);
  }
});

test('photo cover: white and the title tone hold AA on every stop of the lit band, in all ten palettes', () => {
  for (const { t, html, where } of colourBuilds('photo-cover')) {
    const tone = varHex(html, 'pc-tone', t);
    assert.equal(tone.toUpperCase(), bandInks(t).tone.toUpperCase(), where);
    const glow = darkGlow(t);
    for (const g of [t.deep, themeHex(t, glow.core), themeHex(t, glow.mid)]) {
      aa(g, '#FFFFFF', `${where} white on the band`);
      aa(g, tone, `${where} tone on the band`);
    }
  }
});

test('split: the two fields differ, and the type on each holds AA, in all ten palettes', () => {
  for (const { t, html, where } of colourBuilds('split')) {
    const spec = splitSpec(t);
    assert.notEqual(spec.top, spec.foot, `${where}: two fields`);
    assert.equal(varHex(html, 'sp-top', t).toUpperCase(), spec.top.toUpperCase(), where);
    assert.equal(varHex(html, 'sp-foot', t).toUpperCase(), spec.foot.toUpperCase(), where);
    // The title stands on the top field and its halftone dots, which are the foot colour.
    for (const g of [spec.top, spec.foot]) {
      aa(g, '#FFFFFF', `${where} title`);
      aa(g, varHex(html, 'sp-tone', t), `${where} title tone`);
    }
    for (const [o, hex] of gradientStops(html, 'sp-glow', t)) {
      aa(hex, '#FFFFFF', `${where} foot type on glow stop ${o}`);
      aa(hex, varHex(html, 'sp-label', t), `${where} foot label on glow stop ${o}`);
    }
  }
});

test('photo cover needs the event\'s photo, its background image: without one it is not offered, and still builds', () => {
  const files = eventCase.assets.logo;
  const t = availableTreatments(eventCase.brief, MASTER, files, eventCase.assets).find((x) => x.id === 'photo-cover');
  assert.deepEqual([t.ok, t.reason], [false, 'this one needs the event\'s photo; add it as the background image under Your images']);
  const scene = cases.find((c) => c.name === `${MASTER} scene`);
  assert.ok(scene.assets.background?.src, 'the scene sample has a background image');
  assert.equal(availableTreatments(scene.brief, MASTER, scene.assets.logo, scene.assets).find((x) => x.id === 'photo-cover').ok, true);
  // Other treatments do not read the event photo.
  assert.deepEqual(availableTreatments(eventCase.brief, MASTER, files, eventCase.assets).filter((x) => !x.ok).map((x) => x.id), ['photo-cover']);
  for (let v = 0; v < 4; v += 1) {
    for (const size of SIZES) {
      const main = mainOf(build(scene, 'photo-cover', size, { variant: v }).html);
      assert.ok(main.includes(` data-edit="background"`) && main.includes(scene.assets.background.src), `scene v${v} ${size}: the photo`);
      const art = mainOf(build(eventCase, 'photo-cover', size, { variant: v }).html);
      assert.ok(!art.includes(' data-edit="background"') && art.includes('pc-art'), `event v${v} ${size}: the theme's art in place of the photo`);
    }
  }
});

test('route, floating cards, photo cover and split render odd copy without a throw, a stray word or an empty element', () => {
  const odd = [
    {},
    { date: undefined },
    { date: '' },
    { date: 'TBC' },
    { highlights: [] },
    { highlights: ['Only one'] },
    { highlights: ['One', 'Two'] },
    { highlights: ['One', 'Two', 'Three', 'Four', 'Five'] },
    { cta: '', link: '', time: '', venue: '' },
    { cta: '', link: '', time: '', venue: '', highlights: [] },
    { description: '' },
    { description: '', highlights: [] },
    { kicker: '' },
  ];
  const { qr: _qr, ...noQr } = eventCase.assets;
  for (const id of ['route', 'floating-cards', 'photo-cover', 'split']) {
    for (const palette of ['yp', 'teal']) {
      for (const change of odd) {
        for (const assets of [eventCase.assets, noQr]) {
          const brief = { ...eventCase.brief, palette, ...change };
          for (const [k, v] of Object.entries(change)) if (v === undefined) delete brief[k];
          for (let v = 0; v < 4; v += 1) {
            for (const size of SIZES) {
              const where = `${id} ${palette} v${v} ${size} ${JSON.stringify(change)}${assets === noQr ? ' no qr' : ''}`;
              let out;
              assert.doesNotThrow(() => { out = buildPiece({ brief: { ...brief, variant: v }, treatment: id, size, profile: MASTER, assets }); }, where);
              const main = mainOf(out.html);
              assert.doesNotMatch(main, /undefined|NaN|null|Infinity|\[object/, where);
              assert.doesNotMatch(main, /<(p|b|span|em|h1|li|ul|div|section)( class="[^"]*")?( style="[^"]*")?( data-[\w-]+="[^"]*")*>\s*<\/\1>/, `${where}: an empty element`);
              assert.deepEqual(printProblems(main, palette), [], `${where}: print guard`);
              assert.deepEqual(findDashes(out.html), [], `${where}: em or en dash`);
            }
          }
        }
      }
    }
  }
});

// ------------------------------------------------------------------ the guards themselves

test('the strict guard passes a clean snippet and strips copy, comments and font urls', () => {
  assert.deepEqual(printProblems(CLEAN_SNIPPET, 'wie'), []);
  assert.deepEqual(guardRegions('<p>filter mask</p><!-- blend --><style>/* mask */ a{}</style>'), '<p></p><style> a{}</style>');
});

test('the strict guard catches each banned form', () => {
  for (const [name, snippet] of Object.entries(BANNED_SNIPPETS)) {
    assert.ok(printProblems(snippet, 'wie').length > 0, `not caught: ${name}`);
  }
  assert.ok(Object.keys(BANNED_SNIPPETS).length >= 34);
});

test('the award money regex matches Rs forms but not words that contain rs', () => {
  for (const hit of ['Rs50,000', 'Rs. 5000', 'RS 100', 'rs50', 'LKR 100', '$5']) assert.match(hit, PRIZE_WORDS, hit);
  for (const miss of ['members', 'years', 'Offers', 'Our partners']) assert.doesNotMatch(miss, PRIZE_WORDS, miss);
});
