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

test('the master event lists spotlight as a dark concept treatment, after the three classic ones', () => {
  const ids = getProfile(MASTER).treatments.flyer.event.map((t) => t.id);
  assert.deepEqual(ids.slice(0, 3), ['feature', 'block', 'calendar']);
  const row = getProfile(MASTER).treatments.flyer.event.find((t) => t.id === 'spotlight');
  assert.deepEqual(row, { id: 'spotlight', ground: 'dark', concept: true, variants: 4, idea: row.idea, note: row.note });
  assert.ok(row.note.trim() && !/speaker/i.test(row.note), 'event note describes the title, not a speaker');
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
  assert.equal(conceptForTreatment('feature'), null);
  assert.equal(conceptForTreatment('feature-dark'), null);
  assert.equal(conceptById('nope'), null);
});

// ------------------------------------------------------------------ building

test('spotlight builds at post and story with the concept markup, the engine logo and edit tags', () => {
  for (const size of SIZES) {
    const out = build(eventCase, 'spotlight', size);
    assert.equal(out.ground, 'dark');
    assert.equal(out.height, size === 'post' ? 1350 : 1920);
    assert.ok(out.html.includes('<main class="flyer concept c-spotlight g-dark">'), size);
    assert.match(out.html, /<img class="logo"[^>]* data-edit="logo" data-clear="\d+(\.\d+)?"/, `${size}: the engine logo slot`);
    assert.ok(out.html.includes('sample-unit-logo-reversed.png'), `${size}: the reversed logo on the dark ground`);
    for (const path of ['title', 'description', 'date', 'time', 'venue', 'cta', 'link', 'qr', 'kicker']) {
      assert.ok(out.html.includes(` data-edit="${path}"`), `${size}: ${path} is tagged`);
    }
    assert.match(out.html, /<h1 class="[^"]*sl-title[^"]*" data-fit="\d+" data-edit="title">/, `${size}: the title is a fit box`);
    assert.doesNotMatch(mainOf(out.html), /undefined|NaN|null|\[object/, size);
  }
});

test('the partner band draws when partners are supplied, and not otherwise', () => {
  for (const size of SIZES) {
    for (const c of [eventCase, fullest]) {
      const html = build(c, 'spotlight', size).html;
      assert.ok(html.includes('<footer class="partners">'), `${c.name} ${size}`);
      assert.equal((html.match(/<img class="partner"/g) ?? []).length, c.assets.partners.length, `${c.name} ${size}`);
    }
    assert.ok(build(fullest, 'spotlight', size).html.includes('<div class="partners-label" data-edit="partnersLabel">With thanks to</div>'));
    assert.ok(!build(noPartners, 'spotlight', size).html.includes('class="partners"'), size);
  }
});

test('a concept treatment adds its css after the profile css and c-<id> on the body; the classic ones do not', () => {
  const out = build(eventCase, 'spotlight', 'post').html;
  const css = applyMasterPaletteCss(conceptStyles(CONCEPTS.spotlight), eventCase.brief.palette);
  const at = out.indexOf(css);
  assert.ok(at > 0 && out.indexOf('</style>') > at, 'the concept css is in the document style');
  assert.ok(out.indexOf('.m-feature') < at, 'after the profile css');
  assert.ok(conceptStyles(CONCEPTS.spotlight).startsWith(BASE_CSS), 'the base comes first');
  assert.match(out, /<body data-ready="0" class="t-event v-spotlight s-post f-open-sans c-spotlight">/);
  for (const t of ['feature', 'block', 'calendar']) {
    const html = build(eventCase, t, 'post').html;
    assert.ok(!html.includes(BASE_CSS), `${t}: no concept base`);
    assert.doesNotMatch(html, /class="[^"]*\bc-spotlight\b/, t);
  }
});

test('the classic treatments build byte for byte as before the runtime', () => {
  for (const size of SIZES) {
    const before = readFileSync(join(ROOT, `tests/fixtures/concepts/feature-event-${size}.html`), 'utf8');
    assert.equal(build(eventCase, 'feature', size).html, before, `feature event ${size}`);
  }
});

test('variantFor picks each of spotlight\'s variants as variant steps 0 to 3, and each builds its own', () => {
  const meta = getProfile(MASTER).treatments.flyer.event.find((t) => t.id === 'spotlight');
  for (const size of SIZES) {
    const seen = new Set();
    for (let v = 0; v < 4; v += 1) {
      assert.equal(variantFor({ ...eventCase.brief, variant: v }, meta), v);
      const html = mainOf(build(eventCase, 'spotlight', size, { variant: v }).html);
      seen.add(html);
    }
    assert.equal(seen.size, 4, `${size}: four distinct variations`);
  }
  // A large saved variant wraps; no variant gives the seed.
  assert.equal(mainOf(build(eventCase, 'spotlight', 'post', { variant: 9 }).html), mainOf(build(eventCase, 'spotlight', 'post', { variant: 1 }).html));
  const seeded = variantFor(eventCase.brief, meta);
  assert.equal(mainOf(build(eventCase, 'spotlight', 'post').html), mainOf(build(eventCase, 'spotlight', 'post', { variant: seeded }).html));
  // A variant never changes a classic treatment.
  assert.equal(build(eventCase, 'feature', 'post', { variant: 3 }).html, build(eventCase, 'feature', 'post').html);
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
  for (const [w, h] of [[400, 400], [300, 600]]) {
    const logo = eventCase.assets.logo.map((l) => ({ ...l, width: w, height: h }));
    for (const size of SIZES) {
      const html = buildPiece({ brief: eventCase.brief, treatment: 'spotlight', size, profile: MASTER, assets: { ...eventCase.assets, logo } }).html;
      const m = /<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*style="width:([\d.]+)px;height:([\d.]+)px"/.exec(html);
      assert.ok(m, `${w}x${h} ${size}`);
      assert.ok(Math.abs(Number(m[2]) / Number(m[3]) - w / h) < 0.01, `${w}x${h} ${size}: aspect kept`);
      assert.equal(Number(m[1]), Number(m[3]) / 2, `${w}x${h} ${size}: half a logo height clear`);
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
