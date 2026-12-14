// The flyer concepts in the engine: the concept runtime (engine/pieces/flyer/concepts/runtime.js),
// the concept registry and every ported concept, built through buildPiece as the studio builds
// them. Every test loops over the concept treatments the master profile lists, so each concept
// a later task ports is held to the same rules: the engine's logo slot, partner band and edit
// tags; print safety and AA type in all ten palettes; every variation; both sizes. The strict
// guards are shared with the unported comps (tests/helpers/print-safety.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildPiece, availableTreatments } from '../engine/pieces/index.js';
import { getProfile } from '../engine/profiles/index.js';
import { ACCENT_IDS, MASTER_ACCENTS, applyMasterPaletteCss } from '../engine/profiles/ieee-master/accents.js';
import { variantFor } from '../engine/variant.js';
import { PARTNER_BAND, fit } from '../engine/parts.js';
import { CONCEPTS, conceptById, conceptForTreatment } from '../engine/pieces/flyer/concepts/index.js';
import { BASE_CSS, conceptCopy, conceptCtx, conceptStyles } from '../engine/pieces/flyer/concepts/runtime.js';
import { contrast, darkGlow, inkOn, parseDate as conceptDate, softInk, sparkInk, themeHex, whiteStops } from '../engine/pieces/flyer/concepts/parts.js';
import { CONCEPT_IDS, loadCopy } from '../scripts/comp-sheet.mjs';
import { eventLayout, personLayout, personSparks as spotlightSparks } from '../engine/pieces/flyer/concepts/spotlight.js';
import { stubSpec } from '../engine/pieces/flyer/concepts/event-pass.js';
import { coverFigure, coverLayout } from '../engine/pieces/flyer/concepts/cover-story.js';
import { routeInk, routeLayout, routeStops } from '../engine/pieces/flyer/concepts/route.js';
import { cardInks, cardsLayout } from '../engine/pieces/flyer/concepts/floating-cards.js';
import { bandInks, coverGeometry } from '../engine/pieces/flyer/concepts/photo-cover.js';
import { PERSON_FRACS, personSparks as splitSparks, personSplit, splitLayout, splitSpec } from '../engine/pieces/flyer/concepts/split.js';
import { haloInks, haloLayout, haloSparks } from '../engine/pieces/flyer/concepts/halo-portrait.js';
import { cutoutOf } from '../scripts/catalog.mjs';
import { quoteInks, quoteLayout } from '../engine/pieces/flyer/concepts/quote.js';
import { awardOf, heroLines } from '../engine/pieces/flyer/concepts/awards.js';
import { galleryInks, galleryLayout } from '../engine/pieces/flyer/concepts/gallery-wall.js';
import { bandFits, medalInks, medalLayout } from '../engine/pieces/flyer/concepts/medal.js';
import { wallInks, wallLayout } from '../engine/pieces/flyer/concepts/photo-wall.js';
import { sheetFrames, sheetInks, sheetLayout, stripSpec } from '../engine/pieces/flyer/concepts/contact-sheet.js';
import { loadCatalog } from '../scripts/catalog.mjs';
import { validateBriefShape } from '../engine/brief.js';
import { checkBrief } from '../engine/rules.js';
import { findDashes } from '../scripts/dash-guard.mjs';
import { sampleCases, fullFlyer, fullPerson, fullAward, fullRecap, ROOT } from './helpers/samples.mjs';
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

/** The person concept treatments, in the kept order, after the classic three: id, ground and the edit paths each draws. */
const PERSON_CONCEPTS = [
  ['spotlight', 'dark'],
  ['cover-story', 'light'],
  ['split', 'dark'],
  ['halo-portrait', 'dark'],
  ['quote', 'light'],
];
const PERSON_PATHS = {
  spotlight: ['name', 'role', 'topic', 'eventTitle', 'date', 'time', 'venue', 'photo', 'kicker'],
  'cover-story': ['name', 'role', 'topic', 'eventTitle', 'date', 'venue', 'photo', 'kicker'],
  split: ['name', 'role', 'topic', 'eventTitle', 'date', 'time', 'venue', 'photo', 'kicker'],
  'halo-portrait': ['name', 'role', 'topic', 'eventTitle', 'date', 'time', 'venue', 'photo', 'kicker'],
  quote: ['quote', 'name', 'role', 'affiliation', 'eventTitle', 'date', 'time', 'venue', 'photo'],
};

/** The award and recap concept treatments, in the kept order after the classic three: id and ground. */
const AWARD_CONCEPTS = [['halo-portrait', 'dark'], ['gallery-wall', 'light'], ['medal', 'dark']];
const RECAP_CONCEPTS = [['photo-cover', 'dark'], ['photo-wall', 'dark'], ['contact-sheet', 'light']];
/** The brief paths every award concept tags (the award name and its recipient), and every recap concept (title, thanks, date). */
const AWARD_PATHS = ['awards[0].award', 'awards[0].recipient'];
const RECAP_PATHS = ['title', 'thanks', 'date'];

test('the master event lists its concept treatments in the kept order, after the three classic ones', () => {
  const list = getProfile(MASTER).treatments.flyer.event;
  assert.deepEqual(list.slice(0, 3).map((t) => t.id), ['feature', 'block', 'calendar']);
  assert.deepEqual(list.slice(3).map((t) => [t.id, t.ground]), EVENT_CONCEPTS);
  for (const row of list.slice(3)) {
    // Big date is led by the date, so its rows need one, as the classic calendar does.
    // Photo cover draws the event's own photo, so its row needs one.
    const dated = row.id.startsWith('big-date-');
    const photo = row.id === 'photo-cover';
    assert.deepEqual(row, { id: row.id, ground: row.ground, ...(dated ? { needsDate: true } : {}), ...(photo ? { needsPhoto: true } : {}), concept: true, variants: 4, ...(row.omits ? { omits: row.omits } : {}), idea: row.idea, note: row.note }, row.id);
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

// ------------------------------------------------------------------ the date as typed

test('the concept date parts: a day and a month only when one day number sits with a month name', () => {
  const none = (text) => ({ ...conceptDate(text), day: '', month: '', monthShort: '' });
  assert.deepEqual(conceptDate('Saturday, 13 March 2027'), { weekday: 'Saturday', day: '13', month: 'March', monthShort: 'Mar', year: '2027' });
  assert.deepEqual(conceptDate('March 13, 2027'), { weekday: '', day: '13', month: 'March', monthShort: 'Mar', year: '2027' });
  assert.deepEqual(conceptDate('Sat 13th of Mar'), { weekday: 'Saturday', day: '13', month: 'March', monthShort: 'Mar', year: '' });
  assert.deepEqual(conceptDate('19 February 2027'), { weekday: '', day: '19', month: 'February', monthShort: 'Feb', year: '2027' });
  // A numeric or ISO date has no month name; a range has two days. Each keeps its year and
  // weekday, and the concepts fall back to the date as written.
  for (const text of ['2027-03-13', '13/03/2027', '13-14 March 2027', '13 - 14 March', 'Saturday 13 and Sunday 14 March', 'Next Saturday', '']) {
    const d = conceptDate(text);
    assert.deepEqual([d.day, d.month, d.monthShort], ['', '', ''], text);
    assert.deepEqual(d, none(text), text);
  }
  assert.equal(conceptDate('2027-03-13').year, '2027');
  assert.equal(conceptDate('Saturday 13 and Sunday 14 March').weekday, 'Saturday');
});

/** The text of every element tagged with the brief's date, tags stripped and spaces collapsed. */
function dateText(main) {
  const parts = [...main.matchAll(/<(\w+)\b[^>]*data-edit="date"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2]);
  return parts.join(' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;| /g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}

test('every offered concept shows a numeric, ISO or two-day date as typed, or its exact day and month', () => {
  // The day and month each date stands for, where it is one day.
  const DATES = { '2027-03-13': ['13', 'March'], '13/03/2027': ['13', 'March'], '13-14 March 2027': null, '13 - 14 March': null };
  const names = ['event', 'scene', 'person', 'person ordinary photo', 'recap'].map((n) => `${MASTER} ${n}`);
  let checked = 0;
  for (const c of cases.filter((x) => names.includes(x.name))) {
    for (const [date, exact] of Object.entries(DATES)) {
      const brief = { ...c.brief, date };
      for (const t of availableTreatments(brief, MASTER, c.assets.logo, c.assets).filter((x) => x.ok)) {
        const row = getProfile(MASTER).treatments.flyer[c.brief.template].find((r) => r.id === t.id);
        if (!row.concept) continue;
        for (const size of SIZES) {
          // A concept that shows no date for the sample's own date is not judged here.
          if (!dateText(mainOf(build(c, t.id, size).html))) continue;
          for (let v = 0; v < 4; v += 1) {
            const shown = dateText(mainOf(build(c, t.id, size, { date, variant: v }).html));
            const where = `${t.id} ${c.name} ${JSON.stringify(date)} v${v} ${size}: ${JSON.stringify(shown)}`;
            const whole = shown.includes(date);
            const parts = exact && new RegExp(`\\b${exact[0]}\\b`).test(shown) && shown.includes(exact[1]);
            assert.ok(whole || parts, `${where} shows neither the date as typed nor its day and month`);
            checked += 1;
          }
        }
      }
    }
  }
  assert.ok(checked > 400, `checked ${checked} builds`);
});

test('big date is not offered for an event over more than one day, and says why', () => {
  const files = eventCase.assets.logo;
  for (const id of ['big-date-dark', 'big-date-light']) {
    for (const date of ['13-14 March 2027', '13 - 14 March', '13th to 14th March']) {
      const t = availableTreatments({ ...eventCase.brief, date }, MASTER, files).find((x) => x.id === id);
      assert.deepEqual([t.ok, t.reason], [false, 'This look is led by one day. For an event over more than one day, pick another look.'], `${id} ${date}`);
    }
    // Numeric dates have no month name, and the engine reads no day and month in the last, so
    // the engine's own date check refuses them first.
    for (const date of ['2027-03-13', '13/03/2027', 'Saturday 13 and Sunday 14 March']) {
      const t = availableTreatments({ ...eventCase.brief, date }, MASTER, files).find((x) => x.id === id);
      assert.deepEqual([t.ok, t.reason], [false, 'this one needs a date with a day and a month, such as 13 March'], `${id} ${date}`);
    }
    assert.equal(availableTreatments({ ...eventCase.brief, date: 'March 13, 2027' }, MASTER, files).find((x) => x.id === id).ok, true, id);
  }
  // The classic calendar keeps the engine's own rule.
  assert.equal(availableTreatments({ ...eventCase.brief, date: '13-14 March 2027' }, MASTER, files).find((x) => x.id === 'calendar').ok, true);
});

test('big date with no day: the glow falls back to a ring centred on the page, under the logo\'s clear space', () => {
  for (const id of ['big-date-dark', 'big-date-light']) {
    for (const c of [eventCase, noPartners, fullest]) {
      for (let v = 0; v < 4; v += 1) {
        for (const size of SIZES) {
          const H = size === 'story' ? 1920 : 1350;
          const where = `${id} ${c.name} v${v} ${size}`;
          const brief = { ...c.brief, variant: v };
          delete brief.date;
          const main = mainOf(buildPiece({ brief, treatment: id, size, profile: MASTER, assets: c.assets }).html);
          assert.doesNotMatch(main, /id="bd-day"/, `${where}: no numerals without a day`);
          const [, cx, cy, rx, ry] = /<ellipse fill="url\(#bd-glow\)" cx="(-?\d+)" cy="(-?\d+)" rx="(\d+)" ry="(\d+)"\/>/.exec(main).map(Number);
          assert.equal(cx, 540, `${where}: the ring is centred`);
          assert.ok(cx - rx >= 0 && cx + rx <= 1080 && cy - ry >= 0 && cy + ry <= H, `${where}: the glow ${JSON.stringify({ cx, cy, rx, ry })} stays on the page`);
          const [, top] = /<header class="top[^"]*" style="padding-top: (\d+)px">/.exec(main).map(Number);
          const [, clear, h] = /<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*height:([\d.]+)px/.exec(main).map(Number);
          assert.ok(cy >= top + h + clear, `${where}: the ring's centre ${cy} is under the clear space's foot ${top + h + clear}`);
        }
      }
    }
  }
});

test('a concept row names the brief fields it leaves out, and it draws every other one', () => {
  // The fields a template's classic treatments draw that some concepts do not.
  const CANDIDATES = { event: ['highlights'], person: ['affiliation', 'topicLabel'], award: [], recap: [] };
  const FULL = { event: fullFlyer, person: fullPerson, award: fullAward, recap: fullRecap };
  let builds = 0;
  for (const { template, meta } of conceptRows) {
    const drawn = new Set();
    for (const c of casesOf(template)) {
      for (const k of [c, FULL[template](c)]) {
        const set = { highlights: ['Hands-on labs', 'Mentor tables'], affiliation: 'Example University', topicLabel: 'Speaking on' };
        for (const size of SIZES) {
          for (let v = 0; v < 4; v += 1) {
            const html = buildPiece({ brief: { ...k.brief, ...set, variant: v }, treatment: meta.id, size, profile: MASTER, assets: k.assets }).html;
            for (const f of CANDIDATES[template]) if (new RegExp(`data-edit="${f}(?:\\[\\d+\\])?"`).test(html)) drawn.add(f);
            builds += 1;
          }
        }
      }
    }
    const expected = CANDIDATES[template].filter((f) => !drawn.has(f));
    assert.deepEqual(meta.omits ?? [], expected, `${template} ${meta.id} leaves out ${JSON.stringify(expected)}`);
  }
  assert.ok(builds > 500, `checked ${builds} builds`);
});

test('a concept row\'s idea is its note, written once in the source', () => {
  for (const { template, meta } of conceptRows) assert.equal(meta.idea, meta.note, `${template} ${meta.id}`);
  const src = readFileSync(join(ROOT, 'engine/profiles/ieee-master/treatments.js'), 'utf8');
  assert.doesNotMatch(src, /\bidea: '/, 'no row writes its idea out beside its note');
  for (const { meta } of conceptRows) assert.equal(src.split(meta.note.replace(/'/g, "\\'")).length - 1, 1, `${meta.id}: the note is written once`);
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
      } else if (template === 'person') {
        for (const path of PERSON_PATHS[meta.id]) assert.ok(out.html.includes(` data-edit="${path}"`), `${where}: ${path} is tagged`);
      } else if (template === 'award') {
        for (const path of AWARD_PATHS) assert.ok(out.html.includes(` data-edit="${path}"`), `${where}: ${path} is tagged`);
      } else if (template === 'recap') {
        for (const path of RECAP_PATHS) assert.ok(out.html.includes(` data-edit="${path}"`), `${where}: ${path} is tagged`);
      }
      // The hero is the title, the speaker's name, (Quote) the speaker's words, or (an award) the award name, each a fit box.
      const [hero, heroPath] = template === 'award' ? ['h1', 'awards\\[0\\]\\.award'] : template !== 'person' ? ['h1', 'title'] : meta.id === 'quote' ? ['blockquote', 'quote'] : ['h1', 'name'];
      assert.match(out.html, new RegExp(`<${hero} class="[^"]*"( style="[^"]*")? data-fit="\\d+" data-edit="${heroPath}">`), `${where}: the ${heroPath} is a fit box`);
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
    const list = [...casesOf(template), ...(template === 'event' ? [fullest, { name: 'bare', brief: bare, assets: { logo: eventCase.assets.logo } }] : template === 'person' ? [fullPersonCase] : [])];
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
      for (const c of [casesOf(template)[0], ...(template === 'event' ? [fullest] : template === 'person' ? [fullPersonCase] : [])]) {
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

// ------------------------------------------------------------------ person concepts

const personCase = casesOf('person').find((c) => c.name === `${MASTER} person`);
const ordinaryCase = casesOf('person').find((c) => c.name.endsWith('ordinary photo'));
const fullPersonCase = fullPerson(personCase);
const personBuild = (c, id, size, extra = {}) => build(c, id, size, extra);

test('the master person lists its concept treatments in the kept order, after the three classic ones, with their needs', () => {
  const list = getProfile(MASTER).treatments.flyer.person;
  assert.deepEqual(list.slice(0, 3).map((t) => t.id), ['portrait', 'stage', 'card']);
  assert.deepEqual(list.slice(3).map((t) => [t.id, t.ground]), PERSON_CONCEPTS);
  const needs = { 'halo-portrait': { needsCutout: true }, quote: { needsPhoto: true, needsQuote: true } };
  for (const row of list.slice(3)) {
    assert.deepEqual(row, { id: row.id, ground: row.ground, ...(needs[row.id] ?? {}), concept: true, variants: 4, ...(row.omits ? { omits: row.omits } : {}), idea: row.idea, note: row.note }, row.id);
    assert.ok(row.note.trim() && row.idea.trim(), `${row.id}: a note and an idea`);
  }
  // Each module draws person, and the halo's and the quote's needs are in their modules.
  for (const [id] of PERSON_CONCEPTS) assert.ok(CONCEPTS[id].templates.includes('person'), id);
  assert.deepEqual(CONCEPTS['halo-portrait'].needs.person, { needsCutout: true });
  assert.deepEqual(CONCEPTS.quote.needs.person, { needsPhoto: true, needsQuote: true });
});

test('halo portrait needs a cut-out and the quote needs a photo and a quote; the other person concepts need nothing more', () => {
  const files = personCase.assets.logo;
  const pick = (brief, assets, id) => availableTreatments(brief, MASTER, files, assets).find((t) => t.id === id);
  // A cut-out photo: every concept is open.
  for (const [id] of PERSON_CONCEPTS) assert.equal(pick(personCase.brief, personCase.assets, id).ok, true, id);
  // An ordinary photo: not the halo, with the cut-out reason; the rest stay open.
  const halo = pick(ordinaryCase.brief, ordinaryCase.assets, 'halo-portrait');
  assert.deepEqual([halo.ok, halo.reason], [false, 'this one needs a cut-out photo (a transparent background); add one under Your images']);
  for (const id of ['spotlight', 'cover-story', 'split', 'quote']) assert.equal(pick(ordinaryCase.brief, ordinaryCase.assets, id).ok, true, id);
  // No quote: not the quote.
  const { quote: _q, ...noQuoteBrief } = personCase.brief;
  const quote = pick(noQuoteBrief, personCase.assets, 'quote');
  assert.deepEqual([quote.ok, quote.reason], [false, 'this one needs a short quote from the speaker']);
  assert.equal(pick({ ...noQuoteBrief, quote: '   ' }, personCase.assets, 'quote').ok, false, 'a blank quote is no quote');
  // No photo: not the quote (and not the halo, which also needs the cut-out).
  const { photo: _p, ...noPhoto } = personCase.assets;
  assert.deepEqual([pick(personCase.brief, noPhoto, 'quote').ok, pick(personCase.brief, noPhoto, 'quote').reason], [false, 'this one needs the speaker\'s photo; add it under Your images']);
  assert.equal(pick(personCase.brief, noPhoto, 'halo-portrait').ok, false);
  // Still building without them: no throw, no stray text.
  for (const [id] of PERSON_CONCEPTS) {
    for (const size of SIZES) {
      assert.doesNotThrow(() => buildPiece({ brief: noQuoteBrief, treatment: id, size, profile: MASTER, assets: noPhoto }), `${id} ${size} without photo or quote`);
    }
  }
});

test('the 160 character quote limit is the person flyer\'s alone, in the schema and in the rules', () => {
  const schema = JSON.parse(readFileSync(join(ROOT, 'engine/brief.schema.json'), 'utf8'));
  assert.equal(schema.properties.quote.maxLength, undefined, 'the property is not capped for every template');
  assert.ok(schema['x-templates'].flyer.person.optional.includes('quote'), 'quote is a person field');
  for (const piece of Object.keys(schema['x-templates'])) {
    for (const [template, t] of Object.entries(schema['x-templates'][piece])) {
      if (!(piece === 'flyer' && template === 'person')) assert.ok(![...t.required, ...t.optional].includes('quote'), `${piece} ${template} takes no quote`);
    }
  }
  const flyer = schema.allOf.find((r) => r.if.properties.piece.const === 'flyer');
  assert.equal(flyer.then.if.properties.template.const, 'person', 'the cap is a person rule inside the flyer rule');
  assert.equal(flyer.then.then.properties.quote.maxLength, 160);
  const long = 'x'.repeat(161);
  const quoteRefusals = (brief) => checkBrief(brief, getProfile(MASTER)).refusals.filter((r) => r.startsWith('quote:'));
  // A long quote still opens (the shape check passes), and the rules refuse it until shortened.
  assert.equal(validateBriefShape({ ...personCase.brief, quote: long }).ok, true, 'a person quote of 161 characters opens');
  assert.equal(quoteRefusals({ ...personCase.brief, quote: long }).length, 1, 'a person quote of 161 characters is refused');
  assert.deepEqual(quoteRefusals({ ...personCase.brief, quote: long.slice(1) }), [], 'a person quote of 160 characters');
  assert.equal(validateBriefShape({ ...eventCase.brief, quote: long }).ok, true, 'no cap on another template');
  assert.deepEqual(quoteRefusals({ ...eventCase.brief, quote: long }), [], 'no cap on another template');
});

test('the classic person treatments build byte for byte as before the person concepts', () => {
  for (const t of ['portrait', 'stage', 'card']) {
    for (const size of SIZES) {
      const before = readFileSync(join(ROOT, `tests/fixtures/concepts/${t}-person-${size}.html`), 'utf8');
      assert.equal(build(personCase, t, size).html, before, `${t} person ${size}`);
      // They never read the quote.
      assert.equal(build(personCase, t, size, { quote: 'Something else entirely, said by someone else.' }).html, before, `${t} person ${size} ignores the quote`);
    }
  }
});

test('a person concept adds its css after the profile css and c-<id> on the body', () => {
  for (const [id, ground] of PERSON_CONCEPTS) {
    const concept = conceptForTreatment(id);
    const out = personBuild(personCase, id, 'post').html;
    const css = applyMasterPaletteCss(conceptStyles(concept), personCase.brief.palette);
    const at = out.indexOf(css);
    assert.ok(at > 0 && out.indexOf('</style>') > at, `${id}: the concept css is in the document style`);
    assert.ok(out.includes(`<main class="flyer concept c-${concept.id} g-${ground}">`), id);
    assert.ok(out.includes(`<body data-ready="0" class="t-person v-${id} s-post f-open-sans c-${concept.id}">`), id);
  }
  // The classic person document carries no concept css.
  for (const t of ['portrait', 'stage', 'card']) assert.ok(!build(personCase, t, 'post').html.includes(BASE_CSS), t);
});

test('the partner band draws under every person concept at both sizes, last, and not without partners', () => {
  for (const [id] of PERSON_CONCEPTS) {
    for (const size of SIZES) {
      const html = personBuild(fullPersonCase, id, size).html;
      assert.ok(html.includes('<footer class="partners">'), `${id} ${size}`);
      assert.equal((html.match(/<img class="partner"/g) ?? []).length, 3, `${id} ${size}`);
      assert.match(mainOf(html), /<\/footer>\s*<\/main>$/, `${id} ${size}: the band comes last`);
      assert.ok(html.includes('<div class="partners-label" data-edit="partnersLabel">With thanks to</div>'), id);
      assert.ok(!personBuild(personCase, id, size).html.includes('class="partners"'), `${id} ${size} without partners`);
    }
  }
});

test('the person concepts build the fullest person flyer and the bare one at every variation and size, clean', () => {
  const bare = { v: 1, profile: MASTER, piece: 'flyer', template: 'person', name: 'Alex Sample', role: 'Research Engineer', photo: personCase.brief.photo, logos: personCase.brief.logos };
  const bareCase = { name: 'bare person', brief: bare, assets: { logo: personCase.assets.logo, photo: personCase.assets.photo } };
  for (const [id] of PERSON_CONCEPTS) {
    for (const c of [fullPersonCase, bareCase, ordinaryCase]) {
      for (let v = 0; v < 4; v += 1) {
        for (const size of SIZES) {
          const where = `${id} ${c.name} v${v} ${size}`;
          const out = personBuild({ ...c, brief: c.brief }, id, size, { variant: v, quote: c === bareCase ? 'Build things people can trust.' : c.brief.quote });
          const main = mainOf(out.html);
          assert.doesNotMatch(main, /undefined|NaN|null|Infinity|\[object/, where);
          assert.doesNotMatch(main, /<(p|b|span|em|h1|div|section|blockquote)( class="[^"]*")?( style="[^"]*")?( data-[\w-]+="[^"]*")*>\s*<\/\1>/, `${where}: an empty element`);
          assert.deepEqual(findDashes(out.html), [], `${where}: em or en dash`);
          assert.deepEqual(printProblems(main, 'blue'), [], `${where}: print guard`);
        }
      }
    }
  }
});

test('odd person copy builds every person concept without a throw, a stray word or an empty element', () => {
  const odd = [
    {},
    { kicker: '' },
    { role: '' },
    { affiliation: '' },
    { topic: '' },
    { eventTitle: '' },
    { date: '', time: '', venue: '' },
    { date: 'TBC' },
    { time: '', venue: '' },
    { topic: '', eventTitle: '', date: '', time: '', venue: '', kicker: '' },
    { name: 'Madonna' },
    { name: 'Dr. Alexandra Placeholder-Samplewright' },
    { quote: 'Short.' },
    { quote: 'One sentence with no break at all that keeps on going for a good long while before it stops' },
    { quote: 'Twenty years on, the lesson is the same, build with people and not for them, and listen first.' },
    { quote: 'x'.repeat(160) },
    { quote: '' },
    { quote: '', topic: '' },
  ];
  for (const [id] of PERSON_CONCEPTS) {
    for (const palette of ['yp', 'teal']) {
      for (const change of odd) {
        for (const c of [personCase, ordinaryCase]) {
          const brief = { ...c.brief, palette, ...change };
          for (let v = 0; v < 4; v += 1) {
            for (const size of SIZES) {
              const where = `${id} ${palette} v${v} ${size} ${c.name} ${JSON.stringify(change)}`;
              let out;
              assert.doesNotThrow(() => { out = buildPiece({ brief: { ...brief, variant: v }, treatment: id, size, profile: MASTER, assets: c.assets }); }, where);
              const main = mainOf(out.html);
              assert.doesNotMatch(main, /undefined|NaN|null|Infinity|\[object/, where);
              assert.doesNotMatch(main, /<(p|b|span|em|h1|li|ul|div|section|blockquote)( class="[^"]*")?( style="[^"]*")?( data-[\w-]+="[^"]*")*>\s*<\/\1>/, `${where}: an empty element`);
              assert.deepEqual(printProblems(main, palette), [], `${where}: print guard`);
              assert.deepEqual(findDashes(out.html), [], `${where}: em or en dash`);
            }
          }
        }
      }
    }
  }
});

/** Every person build the colour tests read: ten palettes, every variant, both sizes, the sample and the fullest. */
function* personBuilds(id) {
  for (const palette of ACCENT_IDS) {
    for (const c of [personCase, fullPersonCase]) {
      for (let v = 0; v < 4; v += 1) {
        for (const size of SIZES) yield { palette, t: MASTER_ACCENTS[palette], v, size, html: personBuild(c, id, size, { palette, variant: v }).html, where: `${id} ${palette} ${size} v${v} ${c.name}` };
      }
    }
  }
}

/** The logo's clear space box in a flyer's markup, for a logo on the left edge or centred. */
function logoBoxOf(main, centred) {
  const [, top] = /<header class="top[^"]*" style="padding-top: ([\d.]+)px/.exec(main);
  const [, clear, w, h] = /<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*width:([\d.]+)px;height:([\d.]+)px/.exec(main).map(Number);
  const left = centred ? (1080 - w) / 2 : 72;
  return { l: left - clear, t: Number(top) - clear, r: left + w + clear, b: Number(top) + h + clear };
}
const meetsBox = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
const sparkBox = ([x, y, r]) => ({ l: x - r, t: y - r, r: x + r, b: y + r });

test('spotlight person: the halo and the pool hold white and the secondary type holds AA, in all ten palettes', () => {
  let n = 0;
  for (const { t, html, where } of personBuilds('spotlight')) {
    for (const g of ['sl-halo', 'sl-pool']) for (const [o, hex] of gradientStops(html, g, t)) { aa(hex, '#FFFFFF', `${where} ${g} stop ${o}`); n += 1; }
    const soft = varHex(html, 'sl-soft', t);
    const glow = darkGlow(t);
    for (const g of [t.deep, glow.hex, themeHex(t, glow.mid)]) aa(g, soft, `${where} secondary type`);
    aa(t.deep, '#FFFFFF', `${where} white on the deep`);
  }
  assert.ok(n > 1000, `checked ${n} stops`);
});

test('spotlight person: the figure stands on the floor line, the copy has its room, and the sparkles stay clear of the logo and the copy', () => {
  for (const height of [1350, 1920]) {
    for (const band of [0, PARTNER_BAND]) {
      const L = personLayout(height, band);
      const where = `${height} band ${band}`;
      assert.ok(L.figTop >= L.logoTop + L.logoH + 36, `${where}: the figure starts under the logo's clear space`);
      assert.equal(L.figTop + L.figH - L.floor, L.story ? 70 : 50, `${where}: the apron covers the figure's foot`);
      assert.ok(L.figW <= 1080 && L.ring.r * 2 <= 1080, `${where}: the figure and the ring fit the page`);
      assert.ok(L.textBottom - L.textTop >= (L.story ? 420 : 330), `${where}: ${L.textBottom - L.textTop} px for the copy`);
      for (const theme of Object.values(MASTER_ACCENTS)) {
        for (const side of ['left', 'right']) {
          const logo = logoBoxOf(mainOf(build(personCase, 'spotlight', L.story ? 'story' : 'post').html), true);
          for (const [x0, y, r, cls] of spotlightSparks(L, theme)) {
            const x = side === 'left' ? x0 : 1080 - x0;
            const where2 = `${where} ${side} spark at ${x},${y}`;
            assert.ok(sparkBox([x, y, r]).l >= 0 && sparkBox([x, y, r]).r <= 1080 && sparkBox([x, y, r]).t >= 0 && sparkBox([x, y, r]).b <= L.floor, `${where2}: on the page, above the floor`);
            assert.ok(!meetsBox(sparkBox([x, y, r]), logo), `${where2}: outside the logo's clear space`);
            assert.ok(cls.startsWith('sl-spark'), cls);
          }
        }
      }
    }
  }
});

test('cover story person: the masthead, the name tones and the burst hold AA in all ten palettes, and the cut-out stands clear of the burst and the masthead', () => {
  for (const { t, html, where } of personBuilds('cover-story')) {
    const tone = varHex(html, 'cs-tone', t);
    for (const g of ['#FFFFFF', ...t.glowLight]) aa(g, tone, `${where} masthead and name tone`);
    aa('#FFFFFF', varHex(html, 'cs-lead', t), `${where} name lead`);
    aa('#FFFFFF', varHex(html, 'cs-label', t), `${where} labels and role`);
    aa(varHex(html, 'cs-fill', t), varHex(html, 'cs-ink', t), `${where} the burst's type`);
  }
  for (const word of ['GUEST SPEAKER', 'YOUNG PROFESSIONALS', 'IEEE']) {
    for (const height of [1350, 1920]) {
      for (const band of [0, PARTNER_BAND]) {
        for (let v = 0; v < 4; v += 1) {
          const L = coverLayout(height, band, v, word);
          const f = coverFigure(L);
          const where = `${word} ${height} band ${band} v${v}`;
          const dist = Math.hypot(f.head.cx - L.sticker.cx, f.head.cy - L.sticker.cy);
          assert.ok(dist >= L.sticker.r + f.head.r + 12, `${where}: the head (${Math.round(f.head.cx)},${Math.round(f.head.cy)} r ${Math.round(f.head.r)}) clears the burst`);
          assert.ok(f.head.cy - f.head.r >= L.photo.y + 12, `${where}: the head is under the photo's top`);
          assert.ok(f.head.cy + f.head.r <= L.lines.y - 8 || L.framed, `${where}: the head is above the cover lines' block`);
          assert.ok(f.head.cx - f.head.r >= L.photo.x && f.head.cx + f.head.r <= L.photo.x + L.photo.w, `${where}: the head is inside the cover`);
        }
      }
    }
  }
});

test('split person: the name, role and foot hold AA, and the figure, its head and the sparkles stay clear of the name, the logo and the foot', () => {
  for (const { t, html, where } of personBuilds('split')) {
    const spec = splitSpec(t);
    assert.equal(varHex(html, 'sp-top', t).toUpperCase(), spec.top.toUpperCase(), where);
    for (const g of [spec.top, spec.foot]) {
      aa(g, '#FFFFFF', `${where} name`);
      aa(g, varHex(html, 'sp-tone', t), `${where} surname and role`);
    }
    for (const [o, hex] of gradientStops(html, 'sp-glow', t)) {
      aa(hex, '#FFFFFF', `${where} foot type on glow stop ${o}`);
      aa(hex, varHex(html, 'sp-label', t), `${where} foot label on glow stop ${o}`);
    }
  }
  for (const height of [1350, 1920]) {
    const size = height === 1350 ? 'post' : 'story';
    for (const band of [0, PARTNER_BAND]) {
      for (let v = 0; v < 4; v += 1) {
        const logo = logoBoxOf(mainOf(build(band ? fullPersonCase : personCase, 'split', size, { variant: v }).html), false);
        for (const need of [0, 200, 400, 600]) {
          const L = splitLayout(height, band, v, need, PERSON_FRACS[size]);
          const P = personSplit(L);
          const where = `${height} band ${band} v${v} need ${need}`;
          const fig = { l: P.fx, t: P.top, r: P.fx + P.fw, b: P.edgeAt(P.cx) + 200 };
          const col = { l: P.colX, t: L.s.tTop, r: P.colX + P.colW, b: L.titleBottom };
          const foot = { l: 72, t: L.footTop, r: 1008, b: L.footBottom };
          assert.ok(P.fx >= 0 && P.fx + P.fw <= 1080, `${where}: the figure is on the page`);
          assert.equal(P.top + P.fh, Math.round(P.edgeAt(P.cx) + P.reach), `${where}: the bust reaches the edge band, never stops short of it`);
          if (need <= 400) assert.ok(P.fw >= (L.story ? 440 : 380), `${where}: the speaker is ${P.fw} px wide`);
          assert.ok(P.top >= L.s.tTop - (L.story ? 96 : 8) - 2, `${where}: the figure starts no higher than the head room allows`);
          assert.ok(!meetsBox({ ...fig, b: L.titleBottom }, col), `${where}: the figure box clears the name's column`);
          const head = { l: P.cx - 0.1875 * P.fw, r: P.cx + 0.1875 * P.fw, t: P.top + 0.325 * P.fh - 0.1875 * P.fw, b: P.top + 0.325 * P.fh + 0.1875 * P.fw };
          assert.ok(!meetsBox(head, logo), `${where}: the head clears the logo's clear space`);
          assert.ok(head.b < P.edgeAt(P.cx), `${where}: the head is above the edge`);
          for (const [x, y, r0, cls] of splitSparks(L, P)) {
            const r = r0 * (L.story ? 1.2 : 1);
            const sp = sparkBox([x, y, r]);
            assert.ok(sp.l >= 0 && sp.r <= 1080 && sp.t >= 0 && sp.b <= height - band, `${where}: the sparkle at ${x},${y} is on the page`);
            assert.ok(!meetsBox(sp, logo), `${where}: the sparkle at ${x},${y} meets the logo's clear space`);
            assert.ok(!meetsBox(sp, col), `${where}: the sparkle at ${x},${y} meets the name's column`);
            assert.ok(!meetsBox(sp, foot), `${where}: the sparkle at ${x},${y} meets the foot`);
            assert.ok(!meetsBox(sp, { l: head.l, r: head.r, t: head.t, b: head.b }), `${where}: the sparkle at ${x},${y} meets the head`);
            assert.ok(cls.startsWith('sp-spark'), cls);
          }
        }
      }
    }
  }
});

test('halo portrait: white and the soft ink hold AA on the deep and the halo in all ten palettes', () => {
  for (const { t, html, where } of personBuilds('halo-portrait')) {
    const ink = haloInks(t);
    const soft = varHex(html, 'hp-soft', t);
    assert.equal(soft.toUpperCase(), ink.soft.toUpperCase(), where);
    for (const g of [t.deep, ink.glow.hex]) aa(g, soft, `${where} role and labels`);
    aa(t.deep, '#FFFFFF', `${where} name on the deep`);
    for (const [o, hex] of gradientStops(html, 'hp-halo', t)) aa(hex, '#FFFFFF', `${where} halo stop ${o}`);
    // The accent arc and its bead show on the deep.
    assert.ok(contrast(t.second, t.deep) >= 2, `${where}: the accent arc shows on the deep`);
  }
});

test('halo portrait: the halo, the sparkles, the numeral and the arc stay on the page and clear of the logo and the copy', () => {
  const CAP = 0.714;
  for (const height of [1350, 1920]) {
    const size = height === 1350 ? 'post' : 'story';
    for (const band of [0, PARTNER_BAND]) {
      for (let v = 0; v < 4; v += 1) {
        const L = haloLayout(height, band, v);
        const where = `${height} band ${band} v${v}`;
        const c = band ? fullPersonCase : personCase;
        const main = mainOf(build(c, 'halo-portrait', size, { variant: v }).html);
        const logo = logoBoxOf(main, true);
        assert.ok(L.ring.cx - L.ring.r >= 24 && L.ring.cx + L.ring.r <= 1056, `${where}: the ring is inside the frame`);
        assert.ok(L.ring.cy - L.ring.r >= logo.b - 40, `${where}: the ring clears the logo's clear space`);
        assert.ok(L.head - 0.1875 * L.cut.w >= logo.b, `${where}: the head clears the logo's clear space`);
        assert.ok(L.cut.top >= logo.b, `${where}: the cut-out's box (top ${L.cut.top}) is under the logo's clear space (${logo.b})`);
        assert.ok(L.copyTop >= L.ring.cy + L.ring.r + 38, `${where}: the copy is under the dotted ring`);
        assert.ok(L.copyEnd - L.copyTop >= (L.story ? 520 : 330), `${where}: ${L.copyEnd - L.copyTop} px for the copy`);
        assert.ok(L.copyEnd <= height - (band || 56), `${where}: the copy ends above the partner band`);
        // The numeral: its cap top is under the logo's clear space and its foot above the copy.
        const top = L.year.y - CAP * L.year.size;
        assert.ok(top >= logo.b, `${where}: the numeral (top ${Math.round(top)}) is under the logo's clear space (${Math.round(logo.b)})`);
        assert.ok(L.year.y <= L.copyTop, `${where}: the numeral ends above the copy`);
        for (const side of ['left', 'right']) {
          for (const sp of haloSparks(L, side, haloInks(MASTER_ACCENTS.yp))) {
            const b = sparkBox(sp);
            assert.ok(b.l >= 24 && b.r <= 1056 && b.t >= 24 && b.b <= L.copyTop, `${where} ${side}: the sparkle at ${sp[0]},${sp[1]} is inside the frame, above the copy`);
            assert.ok(!meetsBox(b, logo), `${where} ${side}: the sparkle at ${sp[0]},${sp[1]} meets the logo's clear space`);
          }
        }
      }
    }
  }
});

test('quote: the quote, its second tone, the labels and the backdrop hold AA in all ten palettes', () => {
  for (const { t, html, where } of personBuilds('quote')) {
    const ink = quoteInks(t);
    assert.equal(varHex(html, 'qt-tone', t).toUpperCase(), ink.tone.toUpperCase(), where);
    const tone = varHex(html, 'qt-tone', t);
    const lead = varHex(html, 'qt-lead', t);
    assert.notEqual(tone.toUpperCase(), lead.toUpperCase(), `${where}: the quote has two tones`);
    for (const g of ['#FFFFFF']) for (const x of [tone, lead, t.deep]) aa(g, x, `${where} quote and name`);
    for (const g of ['#FFFFFF', t.tint10]) {
      aa(g, varHex(html, 'qt-label', t), `${where} role and labels`);
      aa(g, t.deep, `${where} facts and affiliation`);
    }
    // The monogram's white on the backdrop's bright core.
    aa(varHex(html, 'qt-core', t), '#FFFFFF', `${where} the monogram on the backdrop`);
    assert.ok(contrast(t.second, '#FFFFFF') >= 2, `${where}: the quote mark shows on white`);
  }
});

test('quote: the event stays clear of the portrait ring, and the portrait, the rings and the sparkles stay on the page, clear of the logo and the partner band', () => {
  for (const height of [1350, 1920]) {
    const size = height === 1350 ? 'post' : 'story';
    for (const band of [0, PARTNER_BAND]) {
      for (let v = 0; v < 4; v += 1) {
        const L = quoteLayout(height, band, v);
        const where = `${height} band ${band} v${v}`;
        const c = band ? fullPersonCase : personCase;
        const main = mainOf(build(c, 'quote', size, { variant: v }).html);
        const logo = logoBoxOf(main, L.behind);
        const ringBottom = L.behind ? L.pc.y + L.rings.dots : L.ring.cy + L.ring.r;
        if (!L.behind) {
          // The parked minor: the YP left layout's event label grazed the portrait ring. Its first
          // line stands 30 px under the ring's foot, in the grid the markup carries.
          assert.ok(L.eventTop >= ringBottom + 30, `${where}: the event label (${L.eventTop}) is 30 px under the ring's foot (${ringBottom})`);
          const grid = /<section class="qt-under[^"]*" style="margin-top: ([\d.]+)px; grid-template-columns: [^;]*; grid-template-rows: minmax\(([\d.]+)px, auto\) auto;/.exec(main);
          assert.ok(grid, `${where}: the under grid`);
          const [, mt, row] = grid.map(Number);
          assert.equal(L.room.bottom + mt + row, L.eventTop, `${where}: the markup's first row ends where the event starts`);
          assert.ok(L.room.bottom + mt + row >= ringBottom + 30, `${where}: the markup keeps the event clear of the ring`);
          assert.ok(L.port.x >= 24 && L.ring.cx - L.ring.r >= 24, `${where}: the ring is inside the page`);
          assert.ok(L.ring.cx + L.ring.r < 72 + L.port.s + 44 + 0.6 * L.who.width, `${where}: the name column starts right of the ring`);
        } else {
          assert.ok(L.eventTop >= L.bandY + 24, `${where}: the event is inside the tint band`);
          assert.ok(L.room.top >= L.pc.y + L.rings.dots + 18, `${where}: the quote starts under the dotted ring`);
          assert.ok(L.pc.y - L.rings.dots >= logo.b, `${where}: the portrait's rings clear the logo's clear space`);
          assert.ok(L.port.y >= logo.b, `${where}: the portrait clears the logo's clear space`);
        }
        assert.ok(L.room.bottom - L.room.top >= (L.story ? 360 : 260), `${where}: ${L.room.bottom - L.room.top} px for the quote`);
        // The event, with a label of two lines and a facts line of two rows, is about 140 px.
        assert.ok(L.eventTop + 140 <= height - band - 56, `${where}: the event (from ${L.eventTop}) ends above the bottom safe area`);
        for (const [x, y, r] of L.sparks) {
          const b = sparkBox([x, y, r]);
          assert.ok(b.l >= 0 && b.r <= 1080 && b.t >= 0 && b.b <= height - band, `${where}: the sparkle at ${Math.round(x)},${Math.round(y)} is on the page`);
          assert.ok(!meetsBox(b, logo), `${where}: the sparkle at ${Math.round(x)},${Math.round(y)} meets the logo's clear space`);
        }
      }
    }
  }
});

test('quote: the quote mark clears the portrait ring by 16 px at every variant, both sizes, with and without partners', () => {
  const gap = (box, c, r) => Math.hypot(Math.max(box.l - c.x, 0, c.x - box.r), Math.max(box.t - c.y, 0, c.y - box.b)) - r;
  for (const height of [1350, 1920]) {
    for (const band of [0, PARTNER_BAND]) {
      for (let v = 0; v < 4; v += 1) {
        const L = quoteLayout(height, band, v);
        const w = 4.25 * L.markR;
        const h = 3.55 * L.markR;
        const where = `${height} band ${band} v${v}`;
        if (L.behind) {
          const box = { l: L.mark.x, r: L.mark.x + w, t: L.mark.y, b: L.mark.y + h };
          assert.ok(gap(box, L.pc, L.rings.dots) >= 16, `${where}: mark box ${JSON.stringify(box)} meets the dotted ring`);
          assert.ok(L.markR >= 30, `${where}: the mark is ${L.markR}`);
        } else {
          const box = { l: 72, r: 72 + w, t: L.room.top, b: L.room.top + h };
          assert.ok(gap(box, { x: L.ring.cx, y: L.ring.cy }, L.ring.r) >= 16, `${where}: mark meets the ring`);
        }
        const mb = L.behind ? { l: L.mark.x, r: L.mark.x + w, t: L.mark.y, b: L.mark.y + h } : { l: 72, r: 72 + w, t: L.room.top, b: L.room.top + h };
        for (const [x, y, r] of L.sparks) {
          const d = Math.hypot(Math.max(mb.l - x, 0, x - mb.r), Math.max(mb.t - y, 0, y - mb.b)) - r;
          assert.ok(d >= 12, `${where}: the sparkle at ${Math.round(x)},${Math.round(y)} is ${d.toFixed(1)} px from the mark`);
        }
      }
    }
  }
});

test('quote lines are even: the first line is never a short stub of the lines under it', () => {
  for (const c of [personCase, fullPersonCase]) {
    for (const size of SIZES) {
      for (const v of [0, 2]) {
        const main = mainOf(personBuild(c, 'quote', size, { variant: v }).html);
        const lines = [...main.matchAll(/<span>((?:(?!<\/span>).)*)<\/span>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').length);
        const quoteAt = main.indexOf('<blockquote');
        assert.ok(quoteAt > 0);
        const mine = [...main.slice(quoteAt, main.indexOf('</blockquote>')).matchAll(/<span>((?:(?!<\/span>).)*)<\/span>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').length);
        if (mine.length > 2) assert.ok(mine[0] >= 0.6 * Math.max(...mine), `${c.name} ${size} v${v}: lines ${mine.join(',')}`);
        assert.ok(lines.length >= mine.length);
      }
    }
  }
});

test('the catalog stops on a sample whose photo is missing, and reads a real cut-out and a real photo', () => {
  const dir = join(ROOT, 'samples/ieee-master');
  assert.throws(() => cutoutOf(join(dir, 'flyer-person.json'), '../assets/no-such-photo.png'), /does not exist/);
  assert.equal(cutoutOf(join(dir, 'flyer-person.json'), '../assets/person-cutout.png'), true);
  assert.equal(cutoutOf(join(dir, 'flyer-person.json'), '../assets/person-photo.png'), false);
  assert.equal(cutoutOf(join(dir, 'flyer-person.json'), '../../package.json'), false, 'a file that is not a PNG is not a cut-out');
});

test('quote: a quote of one or two letter words keeps them with the next word, and the quote falls back to the talk', () => {
  const html = (extra) => mainOf(personBuild(personCase, 'quote', 'post', { variant: 0, ...extra }).html);
  const main = html({ quote: 'Every field robot I have built began as a line follower that kept running off the edge of the table.' });
  assert.doesNotMatch(main, /<span>[^<]*\bI<\/span>/, 'no line ends on I');
  assert.ok(main.includes('I&nbsp;have'), 'I stays with have');
  assert.ok(main.includes(' data-edit="quote"'));
  const { quote: _q, ...noQuote } = personCase.brief;
  const fallback = mainOf(buildPiece({ brief: noQuote, treatment: 'quote', size: 'post', profile: MASTER, assets: personCase.assets }).html);
  assert.ok(fallback.includes(' data-edit="topic"') && fallback.includes('student'), 'the topic stands in for a missing quote');
  // The quote is escaped.
  assert.ok(html({ quote: 'Build <b>things</b> & "break" them.' }).includes('&lt;b&gt;things&lt;/b&gt;'), 'escaped');
});

test('an ordinary photo, a cut-out and no photo each draw every person concept: the cut-out stands free, the photo is framed, the initials stand in', () => {
  const { photo: _p, ...noPhoto } = personCase.assets;
  const noPhotoBrief = { ...personCase.brief };
  delete noPhotoBrief.photo;
  for (const [id] of PERSON_CONCEPTS) {
    const cut = mainOf(personBuild(personCase, id, 'post').html);
    const plain = mainOf(personBuild(ordinaryCase, id, 'post').html);
    const none = mainOf(buildPiece({ brief: noPhotoBrief, treatment: id, size: 'post', profile: MASTER, assets: noPhoto }).html);
    assert.ok(cut.includes('person-cutout.png'), `${id}: the cut-out is drawn`);
    assert.ok(plain.includes('person-photo.png'), `${id}: the ordinary photo is drawn`);
    assert.ok(!none.includes('person-') && !none.includes('data-edit="photo"'), `${id}: with no photo none is drawn`);
    if (id !== 'cover-story' && id !== 'split') assert.ok(none.includes('>NS<') || none.includes('>AS<'), `${id}: the initials stand in for the photo`);
  }
});

// ------------------------------------------------------------------ award and recap concepts

const awardCases = casesOf('award');
const awardPhotoCase = awardCases.find((c) => c.name === `${MASTER} award single`);
const awardConceptsCase = awardCases.find((c) => c.name === `${MASTER} award-concepts`);
const awardPlain = awardCases.find((c) => c.name === `${MASTER} award`);
const awardLm = awardCases.find((c) => c.name === `${MASTER} lm`);
const fullAwardCase = fullAward(awardPhotoCase);
const recapCase = casesOf('recap')[0];
const fullRecapCase = fullRecap(recapCase);
const AWARD_IDS = AWARD_CONCEPTS.map(([id]) => id);
const RECAP_IDS = RECAP_CONCEPTS.map(([id]) => id);
const photosOf = (n) => [...recapCase.assets.photos, ...fullRecapCase.assets.photos].slice(0, n);
const withPhotos = (n) => ({ ...recapCase, assets: { ...recapCase.assets, photos: photosOf(n) } });
/** An opening tag in a flyer's markup whose data-edit is `path`, with its inline font size. */
function editFontSize(main, path) {
  const tag = [...main.matchAll(/<[a-z0-9]+\b[^>]*>/g)].map((m) => m[0]).find((t) => t.includes(` data-edit="${path}"`) && /font-size: [\d.]+px/.test(t));
  return tag ? Number(/font-size: ([\d.]+)px/.exec(tag)[1]) : null;
}

test('the master award and recap list their concept treatments after the three classic ones, with their needs', () => {
  const award = getProfile(MASTER).treatments.flyer.award;
  assert.deepEqual(award.slice(0, 3).map((t) => t.id), ['hero', 'feature', 'roll']);
  assert.deepEqual(award.slice(3).map((t) => [t.id, t.ground]), AWARD_CONCEPTS);
  const awardNeeds = { 'halo-portrait': { needsCutout: true }, 'gallery-wall': { needsPhoto: true } };
  for (const row of award.slice(3)) assert.deepEqual(row, { id: row.id, ground: row.ground, ...(awardNeeds[row.id] ?? {}), concept: true, variants: 4, ...(row.omits ? { omits: row.omits } : {}), idea: row.idea, note: row.note }, row.id);
  const recap = getProfile(MASTER).treatments.flyer.recap;
  assert.deepEqual(recap.slice(0, 3).map((t) => t.id), ['wall', 'caption', 'band']);
  assert.deepEqual(recap.slice(3).map((t) => [t.id, t.ground]), RECAP_CONCEPTS);
  const recapNeeds = { 'photo-cover': { needsPhotos: 1 }, 'photo-wall': { needsPhotos: 3 }, 'contact-sheet': { needsPhotos: 3 } };
  for (const row of recap.slice(3)) assert.deepEqual(row, { id: row.id, ground: row.ground, ...recapNeeds[row.id], concept: true, variants: 4, ...(row.omits ? { omits: row.omits } : {}), idea: row.idea, note: row.note }, row.id);
  for (const row of [...award.slice(3), ...recap.slice(3)]) {
    assert.ok(row.note.trim() && row.idea.trim() && !/speaker|prize|\bwin\b/i.test(`${row.note} ${row.idea}`), `${row.id}: a note and an idea, with no speaker or prize`);
  }
  for (const id of AWARD_IDS) assert.ok(CONCEPTS[id].templates.includes('award'), id);
  for (const id of RECAP_IDS) assert.ok(CONCEPTS[id].templates.includes('recap'), id);
  assert.deepEqual(CONCEPTS['halo-portrait'].needs.award, { needsCutout: true });
  assert.deepEqual(CONCEPTS['gallery-wall'].needs.award, { needsPhoto: true });
  assert.deepEqual(CONCEPTS.medal.needs, {});
  assert.deepEqual(CONCEPTS['photo-cover'].needs, { event: { needsPhoto: true }, recap: { needsPhotos: 1 } });
  assert.deepEqual(CONCEPTS['photo-wall'].needs.recap, { needsPhotos: 3 });
  assert.deepEqual(CONCEPTS['contact-sheet'].needs.recap, { needsPhotos: 3 });
  assert.ok(!award.slice(0, 3).some((t) => t.concept) && !recap.slice(0, 3).some((t) => t.concept));
});

test('the award concepts need the recipient\'s photo or cut-out, and the recap concepts their photos; each builds without them', () => {
  const files = awardPlain.assets.logo;
  const pick = (brief, assets, id) => availableTreatments(brief, MASTER, files, assets).find((t) => t.id === id);
  for (const id of AWARD_IDS) assert.equal(pick(awardPhotoCase.brief, awardPhotoCase.assets, id).ok, true, id);
  const none = awardPlain.assets;
  assert.equal(pick(awardPlain.brief, none, 'medal').ok, true);
  assert.deepEqual([pick(awardPlain.brief, none, 'gallery-wall').ok, pick(awardPlain.brief, none, 'gallery-wall').reason], [false, 'this one needs the recipient\'s photo; add it under Your images']);
  assert.deepEqual([pick(awardPlain.brief, none, 'halo-portrait').ok, pick(awardPlain.brief, none, 'halo-portrait').reason], [false, 'this one needs a cut-out photo (a transparent background); add one under Your images']);
  const ordinary = { ...awardPhotoCase.assets, photo: { ...awardPhotoCase.assets.photo, cutout: false } };
  assert.equal(pick(awardPhotoCase.brief, ordinary, 'gallery-wall').ok, true);
  assert.equal(pick(awardPhotoCase.brief, ordinary, 'halo-portrait').ok, false);
  const photos = (n) => ({ photos: photosOf(n) });
  const reason = 'this one needs at least 3 photos';
  for (const [n, cover, wall, sheet] of [[0, false, false, false], [1, true, false, false], [2, true, false, false], [3, true, true, true], [5, true, true, true]]) {
    assert.equal(pick(recapCase.brief, photos(n), 'photo-cover').ok, cover, `${n} photos: photo cover`);
    assert.equal(pick(recapCase.brief, photos(n), 'photo-wall').ok, wall, `${n} photos: photo wall`);
    assert.equal(pick(recapCase.brief, photos(n), 'contact-sheet').ok, sheet, `${n} photos: contact sheet`);
    if (!wall) assert.equal(pick(recapCase.brief, photos(n), 'photo-wall').reason, reason);
    if (!sheet) assert.equal(pick(recapCase.brief, photos(n), 'contact-sheet').reason, reason);
  }
  assert.equal(pick(recapCase.brief, photos(0), 'photo-cover').reason, 'this one needs at least 1 photos');
  assert.equal(pick({ ...recapCase.brief, speakers: [{ name: 'A', role: 'B' }] }, photos(5), 'photo-wall').ok, false);
  for (const id of ['gallery-wall', 'halo-portrait', 'medal']) {
    for (const size of SIZES) {
      const out = buildPiece({ brief: awardPlain.brief, treatment: id, size, profile: MASTER, assets: none });
      assert.doesNotMatch(mainOf(out.html), /undefined|NaN|\[object/, `${id} ${size} without a photo`);
    }
  }
  for (const id of RECAP_IDS) {
    for (const n of [0, 1, 2]) {
      for (const size of SIZES) {
        const out = buildPiece({ brief: recapCase.brief, treatment: id, size, profile: MASTER, assets: { ...recapCase.assets, photos: photosOf(n) } });
        assert.doesNotMatch(mainOf(out.html), /undefined|NaN|\[object/, `${id} ${size} with ${n} photos`);
      }
    }
  }
});

test('the classic award and recap treatments build byte for byte as before the award and recap concepts', () => {
  for (const [template, ids, c] of [['award', ['hero', 'feature', 'roll'], awardPlain], ['recap', ['wall', 'caption', 'band'], recapCase]]) {
    for (const t of ids) {
      for (const size of SIZES) {
        const before = readFileSync(join(ROOT, `tests/fixtures/concepts/${t}-${template}-${size}.html`), 'utf8');
        assert.equal(build(c, t, size).html, before, `${t} ${template} ${size}`);
        assert.ok(!build(c, t, size).html.includes(BASE_CSS), `${t} ${template} carries no concept css`);
      }
    }
  }
});

test('on every award concept the award name is set larger than the recipient, at every variation and size, from the sizes in the markup', () => {
  let n = 0;
  for (const id of AWARD_IDS) {
    for (const c of [awardConceptsCase, awardPhotoCase, awardPlain, fullAwardCase, awardLm]) {
      for (let v = 0; v < 4; v += 1) {
        for (const size of SIZES) {
          const main = mainOf(build(c, id, size, { variant: v }).html);
          const where = `${id} ${c.name} v${v} ${size}`;
          const hero = editFontSize(main, 'awards[0].award');
          const who = editFontSize(main, 'awards[0].recipient');
          assert.ok(hero > 0 && who > 0, `${where}: both sizes are in the markup (${hero}, ${who})`);
          assert.ok(hero > who, `${where}: the award name (${hero}px) is larger than the recipient (${who}px)`);
          assert.ok(who <= hero * 0.75 + 0.5, `${where}: the recipient (${who}px) is at most three quarters of the award name (${hero}px)`);
          n += 1;
        }
      }
    }
  }
  assert.ok(n >= 120, `checked ${n} builds`);
});

test('no award concept names a prize, a cash amount or a win, in any palette, variation or size', () => {
  const OWNED = /\bwin\b|prize|Rs\.?\s?\d|LKR|\$\d/i;
  for (const id of AWARD_IDS) {
    for (const c of [awardConceptsCase, awardPlain, fullAwardCase]) {
      for (const palette of ['blue', 'yp', 'teal']) {
        for (let v = 0; v < 4; v += 1) {
          for (const size of SIZES) {
            const html = build(c, id, size, { variant: v, palette }).html;
            assert.doesNotMatch(mainOf(html), OWNED, `${id} ${c.name} ${palette} v${v} ${size}`);
            assert.doesNotMatch(mainOf(html).replace(/<[^>]*>/g, ' '), PRIZE_WORDS, `${id} ${c.name} ${palette} v${v} ${size}: the money words`);
          }
        }
      }
    }
  }
  for (const id of AWARD_IDS) assert.doesNotMatch(conceptStyles(CONCEPTS[id]), OWNED, `${id}: css`);
});

test('the award block reads the first award as the hero, with its path, and lists the rest', () => {
  const a = awardOf(conceptCopy({ template: 'award', ...awardPlain.brief }, awardPlain.assets));
  assert.deepEqual([a.award, a.awardPath, a.recipient, a.recipientPath, a.label, a.body, a.year], ['Outstanding Volunteer', 'awards[0].award', 'Sam Example', 'awards[0].recipient', 'Unit awards 2026', 'IEEE Sample Unit', '2026']);
  assert.deepEqual(a.others.map((o) => [o.award, o.awardPath, o.recipient]), [['Best New Project', 'awards[1].award', 'The Example Project Team'], ['Mentor of the Year', 'awards[2].award', 'Dr. Riley Sample']]);
  const t = awardOf({ title: 'Unit awards 2026' });
  assert.deepEqual([t.award, t.awardPath, t.label, t.year, t.recipient], ['Unit awards 2026', 'title', '', '2026', '']);
  const h = heroLines('Outstanding Volunteer of the Year', { width: 936, height: 300, max: 100 });
  assert.ok(h.lines.length === 1 || h.lines.every((l) => l.replace(/ /g, ' ').trim().split(' ').join('').length > 3), JSON.stringify(h.lines));
});

test('award concepts draw the recipient\'s photo, the cut-out in the halo and the photo in the frame, and the initials with none', () => {
  for (const id of ['halo-portrait', 'gallery-wall']) {
    const withPhoto = mainOf(build(awardPhotoCase, id, 'post').html);
    assert.ok(withPhoto.includes('person-cutout.png') && withPhoto.includes(' data-edit="photo"'), `${id}: the photo is drawn and tagged`);
    const without = mainOf(build(awardPlain, id, 'post').html);
    assert.ok(!without.includes('person-cutout.png') && without.includes('>SE<'), `${id}: with none, the recipient's initials stand in`);
  }
  assert.ok(!mainOf(build(awardPhotoCase, 'medal', 'post').html).includes('person-cutout.png'), 'the medal draws no photo');
});

test('the award and recap concepts add their css after the profile css and c-<id> on the body, the partner band last', () => {
  for (const [id, ground] of [...AWARD_CONCEPTS, ...RECAP_CONCEPTS]) {
    const concept = conceptForTreatment(id);
    const isAward = AWARD_IDS.includes(id);
    const c = isAward ? awardPhotoCase : recapCase;
    const out = build(c, id, 'post').html;
    const css = applyMasterPaletteCss(conceptStyles(concept), c.brief.palette);
    const at = out.indexOf(css);
    assert.ok(at > 0 && out.indexOf('</style>') > at, `${id}: the concept css is in the document style`);
    assert.ok(out.includes(`<main class="flyer concept c-${concept.id} g-${ground}">`), id);
    assert.ok(out.includes(`<body data-ready="0" class="t-${isAward ? 'award' : 'recap'} v-${id} s-post f-open-sans c-${concept.id}">`), id);
    for (const size of SIZES) {
      const full = build(isAward ? fullAwardCase : fullRecapCase, id, size).html;
      assert.ok(full.includes('<footer class="partners">'), `${id} ${size}`);
      assert.equal((full.match(/<img class="partner"/g) ?? []).length, 3, `${id} ${size}`);
      assert.match(mainOf(full), /<\/footer>\s*<\/main>$/, `${id} ${size}: the band comes last`);
      const { partners: _p, ...bare } = c.assets;
      assert.ok(!build({ ...c, assets: bare }, id, size).html.includes('class="partners"'), `${id} ${size} without partners`);
    }
  }
});

test('the award and recap concepts build the fullest brief, a plain one and odd copy at every variation and size, clean', () => {
  const awardOdd = [{}, { kicker: '' }, { citation: '' }, { awardingBody: '' }, { year: '' }, { title: '' }, { awards: [{ award: 'Outstanding Volunteer', recipient: 'Sam Example' }] }, { awards: [{ award: 'Service Award' }] }, { awards: [{ recipient: 'Sam Example' }], title: 'Awards 2026' }, { awards: [{ award: 'A very long award name for the outstanding contribution to the Section over many years', recipient: 'Dr. Alexandra Placeholder-Samplewright' }] }, { awards: [{ award: 'Award', recipient: 'S' }] }];
  const recapOdd = [{}, { headline: '' }, { thanks: '' }, { date: '' }, { eventTitle: '' }, { title: 'Build' }, { date: 'TBC' }, { headline: 'Well done', eventTitle: 'Robotics Build Night' }, { thanks: 'x'.repeat(200) }, { title: 'Embedded Systems and Internet of Things Workshop for Schools in the Northern Province' }];
  for (const [ids, list, odd] of [[AWARD_IDS, [fullAwardCase, awardConceptsCase, awardPlain], awardOdd], [RECAP_IDS, [fullRecapCase, recapCase], recapOdd]]) {
    for (const id of ids) {
      for (const c of list) {
        for (const o of odd) {
          for (let v = 0; v < 4; v += 1) {
            for (const size of SIZES) {
              const where = `${id} ${c.name} ${JSON.stringify(o).slice(0, 60)} v${v} ${size}`;
              const brief = { ...c.brief, variant: v, ...o };
              for (const [k, val] of Object.entries(o)) if (val === '') delete brief[k];
              let out;
              assert.doesNotThrow(() => { out = buildPiece({ brief, treatment: id, size, profile: MASTER, assets: c.assets }); }, where);
              const main = mainOf(out.html);
              assert.doesNotMatch(main, /undefined|NaN|null|Infinity|\[object/, where);
              assert.doesNotMatch(main, /<(p|b|span|em|h1|section)( class="[^"]*")?( style="[^"]*")?( data-[\w-]+="[^"]*")*>\s*<\/\1>/, `${where}: an empty element`);
              assert.deepEqual(findDashes(out.html), [], `${where}: em or en dash`);
              assert.deepEqual(printProblems(main, 'blue'), [], `${where}: print guard`);
            }
          }
        }
      }
    }
  }
});

test('contact sheet (ct-) and cover story (cs-) keep class prefixes of their own', () => {
  const own = (id) => new Set([...`${CONCEPTS[id].css}`.matchAll(/(?:\.|--)([a-z]{2})-[\w-]+/g)].map((m) => m[1]));
  assert.ok(own('contact-sheet').has('ct') && !own('contact-sheet').has('cs'), 'contact sheet');
  assert.ok(own('cover-story').has('cs') && !own('cover-story').has('ct'), 'cover story');
});

test('contact sheet with the five master recap photos repeats no photo, and its other frames are the design frames', () => {
  assert.equal(recapCase.assets.photos.length, 5);
  for (let v = 0; v < 4; v += 1) {
    for (const size of SIZES) {
      const main = mainOf(build(recapCase, 'contact-sheet', size, { variant: v }).html);
      const srcs = [...main.matchAll(/<img class="ct-photo" src="([^"]+)"/g)].map((m) => m[1]);
      assert.equal(srcs.length, 5, `v${v} ${size}: five photo frames`);
      assert.equal(new Set(srcs).size, srcs.length, `v${v} ${size}: no photo src is repeated (${srcs.join(', ')})`);
      assert.ok(main.includes('Thank you'), `v${v} ${size}: a thank you frame follows the photos`);
    }
  }
  const ps = [{ src: 'a' }, { src: 'b' }, { src: 'c' }];
  for (const count of [2, 3, 6, 8, 12]) {
    const f = sheetFrames(ps, count);
    assert.equal(f.length, count);
    const used = f.filter((x) => x.kind === 'photo').map((x) => x.photo.src);
    assert.equal(new Set(used).size, used.length);
    assert.deepEqual(f.slice(3).map((x) => x.kind).slice(0, 2), ['thanks', 'date'].slice(0, Math.max(0, count - 3)));
  }
});

test('photo wall builds with 3, 5 and 8 photos at both sizes: every photo shown once, the tile and the photos stay on the page and never overlap', () => {
  for (const n of [3, 5, 8]) {
    for (let v = 0; v < 4; v += 1) {
      for (const size of SIZES) {
        const c = withPhotos(n);
        const assets = n === 8 ? { ...c.assets, photos: [...photosOf(6), ...photosOf(2)] } : c.assets;
        const where = `${n} photos v${v} ${size}`;
        const main = mainOf(buildPiece({ brief: { ...c.brief, variant: v }, treatment: 'photo-wall', size, profile: MASTER, assets }).html);
        const boxes = [...main.matchAll(/<img class="pw-photo" src="[^"]+" alt="" style="left: (\d+)px; top: (\d+)px; width: (\d+)px; height: (\d+)px/g)].map((m) => ({ x: +m[1], y: +m[2], w: +m[3], h: +m[4] }));
        assert.equal(boxes.length, n, `${where}: ${n} photos drawn`);
        const H = size === 'post' ? 1350 : 1920;
        for (const b of boxes) assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1080 && b.y + b.h <= H && b.w > 60 && b.h > 60, `${where}: photo ${JSON.stringify(b)} is on the page`);
        const L = wallLayout(n, (v % 2 === 0 ? 2 : 3) + (size === 'story' ? 1 : 0), v < 2, H, H);
        for (const f of L.frames) {
          for (const g of [...L.frames.filter((o) => o !== f), { ...L.tile, photo: -1 }]) {
            const hit = f.x < g.x + g.w && g.x < f.x + f.w && f.y < g.y + g.h && g.y < f.y + f.h;
            assert.ok(!hit, `${where}: frame ${f.photo} overlaps ${g.photo === -1 ? 'the tile' : `frame ${g.photo}`}`);
          }
        }
        assert.ok(L.tile.x >= 0 && L.tile.x + L.tile.w <= 1080 && L.tile.y >= 0 && L.tile.y + L.tile.h <= H, `${where}: the tile is on the page`);
      }
    }
  }
  assert.equal(wallLayout(11, 3, true).frames.length, 8);
  assert.equal(wallLayout(0, 3, true).frames.length, 0);
});

test('photo wall rows span the full width and share a height, on the post and the story, with and without a partner band', () => {
  for (const H of [1350, 1920]) {
    for (const band of [0, PARTNER_BAND]) {
      for (const n of [3, 4, 5, 6, 8]) {
        for (const rows of H === 1350 ? [2, 3] : [3, 4]) {
          for (const first of [true, false]) {
            const L = wallLayout(n, rows, first, H - band, H);
            const where = `${n} photos ${rows} rows tile ${first ? 'first' : 'last'} ${H} band ${band}`;
            const byRow = new Map();
            for (const f of [...L.frames, { ...L.tile, photo: 'tile' }]) byRow.set(f.y, [...(byRow.get(f.y) ?? []), f]);
            for (const [y, row] of byRow) {
              const sorted = [...row].sort((a, b) => a.x - b.x);
              assert.equal(sorted[0].x, 0, `${where} row ${y}: starts at the left edge`);
              assert.equal(sorted.at(-1).x + sorted.at(-1).w, 1080, `${where} row ${y}: reaches the right edge`);
              assert.equal(new Set(row.map((b) => b.h)).size, 1, `${where} row ${y}: one height`);
            }
            const bottom = Math.max(...[...L.frames, L.tile].map((b) => b.y + b.h));
            assert.equal(bottom, H - band, `${where}: the wall reaches the partner band or the foot`);
          }
        }
      }
    }
  }
});

test('photo wall: the tile copy and the logo stand in the tile, under the logo, above the partner band', () => {
  for (const c of [recapCase, fullRecapCase]) {
    for (let v = 0; v < 4; v += 1) {
      for (const size of SIZES) {
        const H = size === 'post' ? 1350 : 1920;
        const main = mainOf(build(c, 'photo-wall', size, { variant: v }).html);
        const where = `${c.name} v${v} ${size}`;
        const [, top, left] = /<header class="top start pw-top" style="padding: (\d+)px 0 0 (-?\d+)px/.exec(main).map(Number);
        assert.ok(left >= 0, `${where}: the logo is not left of the page margin`);
        const [, mt, ml, w, h] = /<section class="pw-copy pw-(?:stack|split)" style="margin-top: (\d+)px; margin-left: (-?\d+)px; width: (\d+)px; height: (\d+)px/.exec(main).map(Number);
        const logoH = Number(/<img class="logo"[^>]*height:([\d.]+)px/.exec(main)[1]);
        const copyTop = top + logoH + mt;
        assert.ok(mt >= 20, `${where}: the copy starts under the logo`);
        assert.ok(ml + 72 >= 56 && ml + 72 + w <= 1080 - 56, `${where}: the copy is inside the tile's margins`);
        assert.ok(copyTop + h <= H - (c === fullRecapCase ? PARTNER_BAND + 48 : 48), `${where}: the copy ends above the foot (${copyTop + h})`);
        assert.ok(h >= 120, `${where}: ${h} px for the copy`);
      }
    }
  }
});

test('contact sheet: the strips stand below the title and above the thanks, and the layout holds for every variation, size and partner band', () => {
  for (const H of [1350, 1920]) {
    for (const band of [0, PARTNER_BAND]) {
      for (let v = 0; v < 4; v += 1) {
        for (const photos of [3, 5, 8]) {
          for (const thanksLines of [0, 2, 3]) {
            const L = sheetLayout({ height: H, band, variant: v, photos, date: true, thanksLines });
            const where = `${H} band ${band} v${v} ${photos} photos ${thanksLines} thanks lines`;
            const strips = L.rows * L.spec.h + (L.rows - 1) * L.spec.between;
            assert.equal(L.stripsTop + strips, L.stripsBottom, where);
            assert.ok(L.headBottom - L.headTop >= (H > 1350 ? 380 : 190), `${where}: ${L.headBottom - L.headTop} px for the title`);
            assert.ok(L.stripsBottom <= (thanksLines ? L.thanksTop - 30 : L.copyEnd), `${where}: the strips end above the thanks`);
            assert.ok(L.copyEnd <= H - (band ? band + 56 : 72), `${where}: the copy ends above the foot`);
            assert.ok(L.spec.x0 >= 20 && L.spec.x0 + L.cols * L.spec.fw + (L.cols - 1) * L.spec.gap <= 1060, `${where}: the frames sit inside the film`);
            assert.ok(L.spec.margin >= 36, `${where}: the film margin holds the sprocket holes`);
          }
        }
      }
    }
  }
  assert.deepEqual([stripSpec(3).fw, stripSpec(3).fh, stripSpec(4).fw, stripSpec(4).fh], [304, 203, 224, 149]);
});

test('gallery wall: the frame, the plate and the rail leave the award name its room, on both sizes, with and without a partner band', () => {
  for (const height of [1350, 1920]) {
    for (const band of [0, PARTNER_BAND]) {
      for (let v = 0; v < 4; v += 1) {
        for (const name of ['', 'Sam Example', 'Dr. Alexandra Placeholder-Samplewright']) {
          const L = galleryLayout({ height, band, variant: v, name, byLine: name ? 'IEEE Sample Unit, 2026' : '' });
          const where = `${height} band ${band} v${v} "${name}"`;
          const need = height > 1350 ? 560 : 330;
          assert.ok(L.frame.x >= 72 - 1 && L.frame.x + L.frame.w <= 1080 - 72 + 1, `${where}: the frame is inside the margins`);
          assert.ok(L.copyEnd - L.copyTop >= need * 0.85, `${where}: ${L.copyEnd - L.copyTop} px for the award name`);
          assert.ok(L.rail >= L.frame.y + L.frame.h + 40, `${where}: the rail is below the frame`);
          if (name) {
            assert.ok(L.plate.x >= 71 && L.plate.x + L.plate.w <= 1080 - 71, `${where}: the plate is inside the margins`);
            assert.ok(L.plate.bottom + 8 <= L.rail, `${where}: the plate is above the rail`);
            if (L.beside) assert.ok(L.plate.x >= L.frame.x + L.frame.w + 40 && L.plate.w >= 240, `${where}: the label stands beside the frame, ${L.plate.w} px wide`);
          }
          assert.ok(L.copyEnd <= height - (band ? band + 56 : 72), `${where}: the copy ends above the foot`);
        }
      }
    }
  }
});

test('gallery wall: the frame hangs under the logo\'s clear space and the kicker, and the nail clears them', () => {
  for (const c of [awardPhotoCase, fullAwardCase]) {
    for (let v = 0; v < 4; v += 1) {
      for (const size of SIZES) {
        const main = mainOf(build(c, 'gallery-wall', size, { variant: v }).html);
        const logo = logoBoxOf(main, v < 2);
        const nail = Number(/<circle class="gw-nail" cx="[\d.]+" cy="([\d.]+)"/.exec(main)[1]);
        assert.ok(nail - 11 >= logo.b, `${c.name} v${v} ${size}: the nail (${nail}) is under the logo's clear space (${Math.round(logo.b)})`);
        const kick = /<p class="label gw-kick"[^>]*margin-top: (\d+)px; height: (\d+)px/.exec(main);
        if (kick) {
          const logoBottom = (size === 'post' ? 72 : 120) + Number(/<img class="logo"[^>]*height:([\d.]+)px/.exec(main)[1]);
          assert.ok(nail - 11 >= logoBottom + Number(kick[1]) + Number(kick[2]) + 6, `${c.name} v${v} ${size}: the nail clears the kicker`);
        }
      }
    }
  }
});

test('medal: the detail, the copy and the logo stand apart, on both sizes, with and without a partner band', () => {
  for (const height of [1350, 1920]) {
    for (const band of [0, PARTNER_BAND]) {
      for (let v = 0; v < 4; v += 1) {
        const d = medalLayout(v, height, band);
        const where = `${height} band ${band} v${v}`;
        assert.ok(d.copy.bottom <= height - (band ? band + 56 : 72), `${where}: the copy ends above the foot`);
        assert.ok(d.copy.bottom - d.copy.top >= (height > 1350 ? 560 : 330), `${where}: ${d.copy.bottom - d.copy.top} px for the copy`);
        assert.ok(d.cx - d.R >= 0 && d.cx + d.R <= 1080 + 0.5, `${where}: the medal is on the page`);
        const low = d.kind === 'medal' ? d.cy + d.R : d.cy + d.R * 1.5;
        if (!d.beside) assert.ok(low + 30 <= d.copy.top, `${where}: the copy starts under the medal and its ribbon`);
        else assert.ok(d.copy.x + d.copy.w <= d.cx - d.R - 30, `${where}: the copy column ends before the medal`);
        if (d.kind === 'medal' && !d.beside) assert.ok(d.ribbon.y0 - 14 >= (height > 1350 ? 240 : 190) + 24, `${where}: the ribbon's pin is under the logo and the kicker`);
      }
    }
  }
});

test('medal: the glow, the ribbon and the sparkles hold AA type, in all ten palettes', () => {
  for (const [palette, t] of Object.entries(MASTER_ACCENTS)) {
    const ink = medalInks(t);
    for (const g of ink.stops) {
      aa(g, '#FFFFFF', `${palette}: white on ${g}`);
      aa(g, ink.soft, `${palette}: the soft ink on ${g}`);
    }
    for (const g of ['#FFFFFF', t.tint20]) aa(g, ink.face, `${palette}: the year on the face ${g}`);
    for (const c of [awardPhotoCase, fullAwardCase]) {
      const html = build(c, 'medal', 'post', { palette }).html;
      for (const [o, hex] of gradientStops(html, 'md-glow', t)) {
        aa(hex, '#FFFFFF', `${palette} glow stop ${o}`);
        aa(hex, ink.soft, `${palette} glow stop ${o} soft`);
      }
    }
  }
});

test('medal: the awarding body stands on the enamel band when it fits at 10 px and in the copy when it does not, never clipped', () => {
  assert.equal(bandFits(146, 'IEEE Sample Unit'), true);
  assert.equal(bandFits(146 * 0.68, 'IEEE Sample Unit'), true);
  assert.equal(bandFits(146 * 0.68, 'IEEE Robotics and Automation Society'), false);
  assert.equal(bandFits(146, ''), false);
  for (const v of [0, 1, 2, 3]) {
    for (const size of SIZES) {
      const short = mainOf(build(awardPhotoCase, 'medal', size, { variant: v }).html);
      assert.ok(short.includes('IEEE SAMPLE UNIT') && !short.includes('class="aw-body"'), `v${v} ${size}: a short body is on the band, not in the copy`);
      const long = mainOf(build(awardPhotoCase, 'medal', size, { variant: v, awardingBody: 'IEEE Robotics and Automation Society Sri Lanka Chapter' }).html);
      assert.ok(!long.includes('IEEE ROBOTICS') && long.includes('IEEE Robotics and Automation Society Sri Lanka Chapter'), `v${v} ${size}: a long body is in the copy, not clipped on the band`);
      assert.ok(long.includes(' data-edit="awardingBody"'), `v${v} ${size}: and tagged`);
    }
  }
});

test('gallery wall and contact sheet: the hero tones and the labels hold AA on the wall, the table and the plate, in all ten palettes', () => {
  for (const [palette, t] of Object.entries(MASTER_ACCENTS)) {
    const g = galleryInks(t);
    aa('#FFFFFF', g.tone, `${palette}: the hero's second tone on the lower wall`);
    for (const ground of ['#FFFFFF', t.tint10]) aa(ground, g.label, `${palette}: the label on ${ground}`);
    aa('#FFFFFF', t.deep, `${palette}: the plate's name`);
    const s = sheetInks(t);
    for (const ground of s.grounds) {
      aa(ground, s.tone, `${palette}: the sheet tone on ${ground}`);
      aa(ground, s.label, `${palette}: the sheet label on ${ground}`);
    }
    aa(t.deep, s.edge, `${palette}: the edge print on the film`);
  }
});

test('photo wall: white and the soft ink hold AA on every shade of the tile\'s light, and its rings behind the thanks, in all ten palettes', () => {
  for (const [palette, t] of Object.entries(MASTER_ACCENTS)) {
    const ink = wallInks(t);
    for (const g of ink.stops) {
      aa(g, '#FFFFFF', `${palette}: white on ${g}`);
      aa(g, ink.soft, `${palette}: soft on ${g}`);
    }
    const html = build(recapCase, 'photo-wall', 'post', { palette, variant: 0 }).html;
    for (const [o, hex] of gradientStops(html, 'pw-light', t)) aa(hex, '#FFFFFF', `${palette} light stop ${o}`);
    const ring = /--pw-contour: var\(--t-([\w-]+)\)/.exec(html)[1];
    aa(themeHex(t, ring), '#FFFFFF', `${palette}: white on the rings (${ring})`);
  }
});

test('the catalog lists the award and recap concepts, and only the concept treatments for the concepts-only award sample', () => {
  const entries = loadCatalog({ piece: 'flyer', profile: MASTER });
  const keys = new Set(entries.map((e) => e.key.replace('flyer/ieee-master/', '')));
  for (const size of SIZES) {
    for (const id of ['halo-portrait', 'gallery-wall', 'medal']) assert.ok(keys.has(`award-${id}-${size}-award-concepts`), `award ${id} ${size}`);
    for (const id of ['photo-cover', 'photo-wall', 'contact-sheet']) assert.ok(keys.has(`recap-${id}-${size}`), `recap ${id} ${size}`);
    for (const id of ['hero', 'feature', 'roll']) assert.ok(!keys.has(`award-${id}-${size}-award-concepts`), `award ${id} ${size}`);
    for (const id of ['hero', 'feature', 'roll']) assert.ok(keys.has(`award-${id}-${size}`) && keys.has(`award-${id}-${size}-lm`), `award ${id} ${size}`);
    for (const id of ['wall', 'caption', 'band']) assert.ok(keys.has(`recap-${id}-${size}`), `recap ${id} ${size}`);
  }
});

test('photo cover on a recap: the first photo is the cover, the band holds the title, the thanks and the credits, no QR and no text on the photo', () => {
  for (let v = 0; v < 4; v += 1) {
    for (const size of SIZES) {
      const main = mainOf(build(recapCase, 'photo-cover', size, { variant: v }).html);
      assert.ok(main.includes('photo-1.png') && !main.includes('photo-2.png'), `v${v} ${size}: only the first photo is the cover`);
      for (const path of ['title', 'thanks', 'date']) assert.ok(main.includes(` data-edit="${path}"`), `v${v} ${size}: ${path}`);
      assert.ok(!main.includes('class="pc-qr"'), 'no QR on a recap');
      assert.ok(!main.includes('data-edit="description"') && !main.includes('data-edit="background"'), 'no event paths on a recap');
    }
  }
  const set = mainOf(build({ ...recapCase, brief: { ...recapCase.brief, headline: 'Well done', eventTitle: 'Build Night' } }, 'photo-cover', 'post').html);
  assert.ok(set.includes('data-edit="headline">Well done<') && set.includes('data-edit="eventTitle"'), 'headline and event name');
  assert.ok(!mainOf(build(recapCase, 'photo-cover', 'post').html).includes('pc-kicker"'), 'no kicker without a headline');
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

// The checks that came over from the retired comp tests: the shared helpers
// in parts.js, the concept order, the comp sheet's sample copy and the "not shipped" guard.

test('the concepts are in the spec order, and the comp sheet lists them from the engine', () => {
  assert.deepEqual(CONCEPT_IDS, ['spotlight', 'event-pass', 'big-date', 'cover-story', 'blueprint', 'route', 'floating-cards', 'photo-cover', 'split', 'halo-portrait', 'quote', 'gallery-wall', 'medal', 'photo-wall', 'contact-sheet']);
  assert.deepEqual(CONCEPT_IDS, Object.keys(CONCEPTS));
});

test('fit takes the box\'s own style, so no concept edits its markup as a string', () => {
  assert.equal(fit(120, 'hero t', 'X', 'h1', undefined, 'title', 'font-size: 96px'), '<h1 class="hero t" style="font-size: 96px" data-fit="120" data-edit="title">X</h1>');
  assert.equal(fit(120, 'hero t', 'X', 'h1', 60, 'title'), '<h1 class="hero t" data-fit-floor="60" data-fit="120" data-edit="title">X</h1>', 'no style, no attribute');
  for (const f of readdirSync(join(ROOT, 'engine/pieces/flyer/concepts')).filter((n) => n.endsWith('.js'))) {
    const src = readFileSync(join(ROOT, 'engine/pieces/flyer/concepts', f), 'utf8');
    assert.doesNotMatch(src, /fit\([^\n]*\)\.replace\(/, `${f} edits fit()'s markup as a string`);
  }
});

test('inkOn picks the first ink that holds on every ground, else the best one', () => {
  assert.equal(inkOn(['#FFFFFF'], ['#D6D7D7', '#000000']), '#000000');
  assert.equal(inkOn(['#FFFFFF', '#F1F2F2'], ['#75787B', '#000000']), '#000000');
  assert.equal(inkOn(['#000000'], ['#333333', '#D6D7D7']), '#D6D7D7');
  assert.equal(inkOn(['#FFFFFF'], ['#F1F2F2', '#D6D7D7']), '#D6D7D7', 'none holds: the best one');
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
  const pick = Object.fromEntries(['yp', 'wie', 'sight', 'lm', 'teal'].map((id) => [id, sparkInk(MASTER_ACCENTS[id])]));
  assert.deepEqual(pick, { yp: 'third', wie: 'second', sight: 'third', lm: 'white', teal: 'white' });
  const wie = MASTER_ACCENTS.wie;
  assert.ok(contrast(wie.second, wie.deep) >= 3, `WIE second on the deep: ${contrast(wie.second, wie.deep).toFixed(2)}`);
});

test('the accents of the halo portrait, quote and gallery wall show on their grounds in every palette', () => {
  for (const id of ACCENT_IDS) {
    const t = MASTER_ACCENTS[id];
    assert.ok(contrast(t.second, t.deep) >= 2, `${id} halo arc on the deep: ${contrast(t.second, t.deep).toFixed(2)}`);
    assert.ok(contrast(t.second, '#FFFFFF') >= 2, `${id} quote mark and plate rule on white: ${contrast(t.second, '#FFFFFF').toFixed(2)}`);
    if (haloInks(t).spark === 'third') assert.ok(contrast(t.third, t.deep) >= 2.2, `${id} halo sparkle`);
    if (haloInks(t).spark === 'second') assert.ok(contrast(t.second, t.deep) >= 3, `${id} halo sparkle in the second`);
  }
});

test('the comp sheet copy covers every theme and template, names no prizes, and uses only sample assets', () => {
  const copy = loadCopy();
  for (const theme of ['yp', 'wie', 'sight', 'lm', 'teal']) {
    assert.ok(copy[theme], `copy for ${theme}`);
    for (const t of ['event', 'person', 'award', 'recap']) assert.ok(copy[theme][t], `copy for ${theme} ${t}`);
    assert.doesNotMatch(JSON.stringify(copy[theme].award), PRIZE_WORDS, `${theme} award copy`);
  }
  assert.deepEqual(findDashes(JSON.stringify(copy)), []);
  for (const [, path] of JSON.stringify(copy).matchAll(/"([^"]+\.(?:png|jpe?g|svg|webp))"/gi)) {
    assert.match(path, /^samples\/assets\/[\w.-]+$/, path);
  }
});

test('nothing the site, the studio or the engine ships imports from comps/', () => {
  const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : walk(rel);
    return /\.(?:m?js|css|html|json)$/.test(e.name) ? [rel] : [];
  });
  for (const dir of ['engine', 'studio', 'site']) {
    if (!existsSync(join(ROOT, dir))) continue;
    for (const f of walk(dir)) assert.doesNotMatch(readFileSync(join(ROOT, f), 'utf8'), /(?:from|import\s*\(?)\s*['"][^'"]*\bcomps\//, `${f} imports from comps/`);
  }
  for (const f of ['site/build.mjs', 'vite.config.js']) {
    assert.doesNotMatch(readFileSync(join(ROOT, f), 'utf8'), /comps/, `${f} mentions comps`);
  }
});
