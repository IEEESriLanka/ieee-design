import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildPiece, availableTreatments } from '../engine/pieces/index.js';
import { PIECES, pieceSize } from '../engine/pieces/registry.js';
import { STYLES } from '../engine/pieces/certificate/styles.js';
import { stylesModule, cssPath, modulePath } from '../scripts/build-styles.mjs';
import { getProfile, contrastRatio } from '../engine/profiles/index.js';
import { validateBriefShape, placeholderSlots, TEMPLATES } from '../engine/brief.js';
import { checkBrief, MAX_SIGNATURES, REQUIRED } from '../engine/rules.js';
import { SAFE_BOTTOM } from '../engine/checks.js';
import { sectionLayout } from '../engine/pieces/flyer/parts.js';
import { loadSamples, sampleCases, fullCertificate, ROOT } from './helpers/samples.mjs';

const SECTION = 'ieee-sri-lanka-section';
const MASTER = 'ieee-master';
const EXCOM = ['exTop', 'exMid', 'exBot', 'surname'].map((t) => getProfile(SECTION).tokens[t]);
const CERT_TEMPLATES = ['participation', 'appreciation', 'award'];

const cases = sampleCases('/', 'certificate');
const treatmentsOf = (profile, template) => getProfile(profile).treatments.certificate[template];

const built = cases.flatMap((c) => treatmentsOf(c.profile, c.brief.template).map((t) => ({
  ...c, treatment: t, out: buildPiece({ brief: c.brief, treatment: t.id, profile: c.profile, assets: c.assets }),
})));
const label = (b) => `${b.name} ${b.treatment.id}`;
const sigCount = (html) => [...html.matchAll(/<div class="sig">/g)].length;

// ------------------------------------------------------------------ the piece

test('the certificate is A4 landscape at 96 px per inch, a 2x PNG and an A4 landscape PDF', () => {
  const { width, height, mm } = pieceSize('certificate', 'a4');
  assert.deepEqual([width, height, mm], [1123, 794, [297, 210]]);
  // exportPdfA4 refuses a frame whose height, scaled to the 300 dpi raster width, is more than
  // a pixel off the raster height.
  const pxW = Math.round((297 / 25.4) * 300);
  const pxH = Math.round((210 / 25.4) * 300);
  assert.deepEqual([pxW, pxH], [3508, 2480]);
  assert.ok(Math.abs(height * (pxW / width) - pxH) <= 1);
  const spec = PIECES.certificate;
  assert.deepEqual([spec.name, spec.noun, spec.pngScale, spec.pdf, spec.medium], ['Certificate', 'certificate', 2, { orientation: 'landscape' }, 'print']);
  assert.deepEqual(spec.formats, ['pdf', 'png']);
  assert.equal(spec.fit.root, '.piece');
  assert.equal(spec.fit.safeBottom - (SAFE_BOTTOM - 8), 12, 'copy ends 12 px clear of what inspectPage checks');
});

// ------------------------------------------------------------------ samples

test('there is one certificate sample per template and profile, and each passes the schema and the brand rules', () => {
  const found = loadSamples('certificate');
  assert.deepEqual(found.map((s) => `${s.profile}/${s.template}`), [
    `${MASTER}/appreciation`, `${MASTER}/award`, `${MASTER}/participation`,
    `${SECTION}/appreciation`, `${SECTION}/award`, `${SECTION}/participation`,
  ]);
  for (const s of found) {
    assert.deepEqual(validateBriefShape(s.brief).errors, [], s.file);
    assert.deepEqual(checkBrief(s.brief, getProfile(s.profile)), { refusals: [], warnings: [] }, s.file);
    assert.equal(s.brief.size, undefined, 'a certificate brief names no size');
    assert.ok(s.brief.signatures.length >= 1 && s.brief.signatures.length <= MAX_SIGNATURES, s.file);
  }
  // Between them the samples draw one, two and three signatures in each profile.
  for (const profile of [MASTER, SECTION]) {
    assert.deepEqual(found.filter((s) => s.profile === profile).map((s) => s.brief.signatures.length).sort(), [1, 2, 3], profile);
  }
});

// ------------------------------------------------------------------ building

test('every sample builds every treatment at 1123 x 794', () => {
  assert.ok(built.length >= 6 * 2, `${built.length} documents`);
  for (const b of built) {
    const { html, width, height, ground } = b.out;
    assert.deepEqual([width, height], [1123, 794], label(b));
    assert.equal(ground, b.treatment.ground, label(b));
    assert.match(html, /^<!doctype html>/, label(b));
    assert.match(html, /<main class="piece certificate /, label(b));
    assert.match(html, /--w: 1123px; --h: 794px;/, label(b));
    assert.match(html, new RegExp(`<body data-ready="0" class="t-${b.brief.template} v-[\\w-]+ s-a4 `), label(b));
    assert.match(html, /document\.querySelector\('\.piece'\)/, label(b));
  }
  assert.throws(() => buildPiece({ brief: cases[0].brief, size: 'post', profile: cases[0].profile, assets: cases[0].assets }), /no "post" size; use a4/);
});

test('no certificate uses rgba, opacity, blur, filters, masks, blend modes or a blurred box-shadow', () => {
  for (const b of built) {
    const { html } = b.out;
    for (const word of ['rgba(', 'opacity', 'blur']) assert.ok(!html.toLowerCase().includes(word), `${label(b)} contains ${word}`);
    const page = html.replace(/<script>[\s\S]*?<\/script>/g, '').toLowerCase();
    for (const word of ['hsla(', 'filter', 'mask', 'text-shadow', 'transparent', 'blend-mode', 'whitelogo']) {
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

test('every gradient in the certificate CSS has a full stop list and ends on an opaque colour', () => {
  for (const [part, css] of Object.entries(STYLES)) {
    for (const [g] of css.matchAll(/(?:linear|radial)-gradient\([^()]*\)/g)) {
      const args = g.slice(g.indexOf('(') + 1, -1).split(',').map((a) => a.trim());
      assert.ok(args.filter((a) => /#[0-9A-F]{6}/i.test(a)).length >= 2 && args.every(Boolean), `${part}: ${g}`);
    }
  }
});

test('master certificates never carry ExCom tokens or the Section identifier', () => {
  for (const b of built.filter((x) => x.profile === MASTER)) {
    const html = b.out.html.toUpperCase();
    for (const hex of EXCOM) assert.ok(!html.includes(hex.toUpperCase()), `${label(b)} contains ${hex}`);
    assert.ok(!html.includes('IEEE SL LOGO'), label(b));
  }
});

test('Section certificates carry the horizontal identifier from the pack at the top: White on dark, Original on light', () => {
  for (const b of built.filter((x) => x.profile === SECTION)) {
    const want = b.treatment.ground === 'dark' ? 'IEEE%20SL%20Logo%20-%20Horizontal%20-%20White.svg' : 'IEEE%20SL%20Logo%20-%20Horizontal%20-%20Original.svg';
    assert.match(b.out.html, new RegExp(`<header class="top"><img class="logo" src="/engine/profiles/${SECTION}/identifiers/${want.replace(/[.%]/g, '\\$&')}"`), label(b));
  }
});

test('the Section identifier is horizontal wherever it fits at its minimum width, stacked only where it does not', () => {
  const p = getProfile(SECTION);
  // 22.225 mm in print is 84 px wide and 12.6 px high horizontal; 100 px on screen is 15 px high.
  assert.equal(sectionLayout(p, 'print', { width: 260, height: 56 }), 'horizontal');
  assert.equal(sectionLayout(p, 'print', { width: 84, height: 13 }), 'horizontal');
  assert.equal(sectionLayout(p, 'print', { width: 80, height: 200 }), 'stacked', 'too narrow');
  assert.equal(sectionLayout(p, 'print', { width: 300, height: 12 }), 'stacked', 'too short');
  assert.equal(sectionLayout(p, 'screen', { width: 99 }), 'stacked');
  assert.equal(sectionLayout(p, 'screen', { width: 280, height: 90 }), 'horizontal');
  // Every Section flyer, poster and certificate slot takes the horizontal file.
  for (const piece of ['flyer', 'poster', 'certificate']) {
    for (const c of sampleCases('/', piece).filter((x) => x.profile === SECTION)) {
      for (const t of getProfile(SECTION).treatments[piece][c.brief.template]) {
        for (const size of piece === 'flyer' ? ['post', 'story'] : [undefined]) {
          const { html } = buildPiece({ brief: c.brief, treatment: t.id, size, profile: SECTION, assets: c.assets });
          const files = [...html.matchAll(/IEEE%20SL%20Logo%20-%20(\w+)%20-/g)].map((m) => m[1]);
          assert.ok(files.length && files.every((f) => f === 'Horizontal'), `${piece} ${c.name} ${t.id} ${size ?? ''}: ${files}`);
        }
      }
    }
  }
});

test('the logo keeps the print clear space and is at least the print minimum width', () => {
  for (const b of built.filter((x) => x.assets.logo?.length || x.profile === SECTION)) {
    const m = b.out.html.match(/<img class="logo"[^>]*data-clear="([\d.]+)"[^>]*style="width:([\d.]+)px;height:([\d.]+)px"/);
    assert.ok(m, label(b));
    const [clear, width, height] = m.slice(1).map(Number);
    const rule = getProfile(b.profile).logo;
    assert.equal(clear, Math.round(height * rule.clearSpace.print.factor * 100) / 100, label(b));
    assert.ok(width >= (rule.minWidth.print.mm / 25.4) * 96, `${label(b)}: ${width} px is under the print minimum`);
  }
});

test('a square unit logo printed under the 31.75 mm minimum is a warning, never a refusal', () => {
  const c = cases.find((x) => x.name === 'ieee-master participation');
  const square = [{ src: '/tests/fixtures/logo-square.png', ground: 'light', confirmed: true, width: 240, height: 240 }, { src: '/tests/fixtures/logo-square.png', ground: 'dark', confirmed: true, width: 240, height: 240 }];
  const warned = (treatment, logo) => buildPiece({ brief: c.brief, treatment, profile: MASTER, assets: { ...c.assets, logo } }).warnings;
  // The sheet's slot is 44 px high, the band's 40: a square badge prints about 11.6 and 10.6 mm wide.
  assert.deepEqual(warned('sheet', square), ['logo: print minimum rule, in the sheet treatment your logo prints 11.6 mm wide, under the 31.75 mm the brand asks for in print; a horizontal logo, wider than it is tall, prints larger in this slot']);
  assert.match(warned('band', square)[0], /^logo: print minimum rule, in the band treatment your logo prints 10\.6 mm wide/);
  // The SAMPLE UNIT logo is wide enough in both; the Section's identifier and the placeholder are never warned.
  for (const t of ['sheet', 'band']) assert.deepEqual(warned(t, c.assets.logo), [], t);
  for (const t of treatmentsOf(SECTION, 'participation')) {
    const s = cases.find((x) => x.name === 'ieee-sri-lanka-section participation');
    assert.deepEqual(buildPiece({ brief: s.brief, treatment: t.id, profile: SECTION, assets: s.assets }).warnings, [], t.id);
  }
  assert.deepEqual(warned('sheet', []), []);
  // The flyer is a screen piece: the print minimum does not apply.
  const flyer = sampleCases('/', 'flyer').find((x) => x.name === 'ieee-master event');
  assert.deepEqual(buildPiece({ brief: flyer.brief, profile: MASTER, assets: { ...flyer.assets, logo: square } }).warnings, []);
});

test('master without a logo shows the marked placeholder, and nothing can be downloaded', () => {
  const c = cases.find((x) => x.name === 'ieee-master participation no logo');
  assert.ok(c);
  for (const t of treatmentsOf(MASTER, 'participation')) {
    const { html } = buildPiece({ brief: c.brief, treatment: t.id, profile: MASTER, assets: c.assets });
    assert.ok(html.includes('Your unit logo'), t.id);
    assert.ok(!/<img class="logo"/.test(html), t.id);
  }
  for (const t of availableTreatments(c.brief, MASTER, [])) assert.deepEqual([t.ok, t.reason], [false, 'add your unit logo to download']);
});

// ------------------------------------------------------------------ the words

test('participation and appreciation carry their title; the award certificate is titled by the award name', () => {
  for (const b of built) {
    const { html } = b.out;
    const t = b.brief.template;
    if (t === 'award') {
      assert.match(html, /<span class="award-name"[ >]/, label(b));
      assert.ok(!/certificate of/i.test(html.replace(/<title>[\s\S]*?<\/title>/, '')), `${label(b)} names a certificate`);
    } else {
      assert.match(html, new RegExp(`<span class="h-main">Certificate</span><span class="h-sub">of ${t === 'participation' ? 'Participation' : 'Appreciation'}</span>`), label(b));
    }
    assert.match(html, /<p class="lead">Presented to<\/p>/, label(b));
    assert.ok(html.includes(`>${b.brief.recipient}</div>`), `${label(b)}: recipient`);
  }
});

test('the recipient name is the largest type on every certificate; on the award certificate the award name is next', () => {
  const sizeOf = (css, cls) => [...css.matchAll(new RegExp(`\\.${cls}\\b[^{,]*\\{[^}]*font-size:\\s*(\\d+(?:\\.\\d+)?)px`, 'g'))].map((m) => Number(m[1]));
  for (const id of [SECTION, MASTER]) {
    const css = STYLES.shared + STYLES[id];
    const names = sizeOf(css, 'name');
    assert.ok(names.length, `${id}: the name has a size`);
    const all = [...css.matchAll(/([^{}]+)\{[^}]*font-size:\s*(\d+(?:\.\d+)?)px/g)].map((m) => ({ sel: m[1].trim(), px: Number(m[2]) }));
    const others = all.filter((d) => !/\.name\b/.test(d.sel));
    assert.ok(Math.min(...names) > Math.max(...others.map((d) => d.px)), `${id}: ${others.filter((d) => d.px >= Math.min(...names)).map((d) => d.sel).join(', ')}`);
    const award = sizeOf(css, 'award-name');
    assert.ok(award.length, `${id}: the award name has a size`);
    assert.ok(Math.min(...award) >= Math.max(...others.filter((d) => !/award-name/.test(d.sel)).map((d) => d.px)), `${id}: the award name is the second hero`);
  }
});

test('optional words appear only when given, and every one is escaped', () => {
  const c = cases.find((x) => x.profile === SECTION && x.brief.template === 'participation');
  const brief = { ...c.brief, recipient: 'A <b>&</b> "B"', citation: 'For <i>x</i>', eventTitle: 'E & F', certificateId: 'ID <1>', issuer: 'Unit & Co', lead: 'Awarded to' };
  const { html } = buildPiece({ brief, profile: c.profile, assets: c.assets });
  for (const s of ['A &lt;b&gt;&amp;&lt;/b&gt; &quot;B&quot;', 'For &lt;i&gt;x&lt;/i&gt;', 'E &amp; F', 'ID &lt;1&gt;', 'Unit &amp; Co']) assert.ok(html.includes(s), s);
  assert.match(html, /<p class="lead">Awarded to<\/p>/);
  const bare = { v: 1, profile: SECTION, piece: 'certificate', template: 'participation', recipient: 'Jordan Example' };
  const out = buildPiece({ brief: bare, profile: SECTION }).html;
  for (const cls of ['citation', 'event', 'when', 'issuer', 'cert-id', 'sig-row']) assert.ok(!out.includes(`class="${cls}`), `${cls} without its field`);
  assert.deepEqual(checkBrief(bare, getProfile(SECTION)).refusals, []);
});

test('the certificate id is small and sits in the foot of the page', () => {
  for (const b of built.filter((x) => x.brief.certificateId)) {
    assert.match(b.out.html, /<div class="foot">[\s\S]*<span class="cert-id">/, label(b));
  }
  const px = Object.values(STYLES).flatMap((css) => [...css.matchAll(/\.cert-id\b[^{]*\{[^}]*font-size:\s*(\d+)px/g)].map((m) => Number(m[1])));
  assert.ok(px.length && px.every((p) => p <= 15), `id sizes ${px}`);
});

// ------------------------------------------------------------------ signatures

test('signatures: up to three, evenly spaced, each a line with the name and role under it', () => {
  for (const b of built) {
    const n = b.brief.signatures?.length ?? 0;
    assert.equal(sigCount(b.out.html), n, label(b));
    if (n) assert.match(b.out.html, new RegExp(`<div class="sig-row n${n}">`), label(b));
    for (const s of b.brief.signatures ?? []) {
      assert.ok(b.out.html.includes(`>${s.name}</div>`), `${label(b)}: ${s.name}`);
      assert.ok(b.out.html.includes(`>${s.role}</div>`), `${label(b)}: ${s.role}`);
    }
  }
  assert.match(STYLES.shared, /\.sig-row \{[^}]*justify-content: space-evenly;/);
});

test('a scanned signature is placed as it is: an img kept to its aspect, never recoloured or filtered', () => {
  const withImages = built.filter((b) => b.assets.signatures?.some(Boolean));
  assert.ok(withImages.length);
  for (const b of withImages) {
    const imgs = [...b.out.html.matchAll(/<img class="sig-img"([^>]*)>/g)].map((m) => m[1]);
    assert.equal(imgs.length, b.assets.signatures.filter(Boolean).length, label(b));
    for (const attrs of imgs) assert.ok(!/style=/.test(attrs), `${label(b)}: the signature carries no inline style`);
  }
  assert.match(STYLES.shared, /\.sig-img \{[^}]*object-fit: contain;/);
  for (const css of Object.values(STYLES)) assert.doesNotMatch(css, /\.sig-img[^{]*\{[^}]*(filter|blend|opacity)/);
});

test('signatures take at most three: a fourth refuses and is never drawn; each needs a name and a role', () => {
  const s = loadSamples('certificate').find((x) => x.profile === SECTION && x.template === 'participation');
  const profile = getProfile(SECTION);
  const four = { ...s.brief, signatures: [1, 2, 3, 4].map((i) => ({ name: `Signer ${i}`, role: 'Role' })) };
  assert.equal(MAX_SIGNATURES, 3);
  assert.deepEqual(checkBrief(four, profile).refusals, ['signatures: signatures takes at most 3; keep the signers the certificate needs']);
  assert.equal(sigCount(buildPiece({ brief: four, profile: SECTION }).html), 3);
  assert.deepEqual(checkBrief({ ...four, signatures: four.signatures.slice(0, 3) }, profile).refusals, []);
  assert.deepEqual(checkBrief({ ...s.brief, signatures: [{ role: 'Chair' }, { name: 'Riley Sample' }] }, profile).refusals, [
    'signatures[0].name: each signature needs the signer\'s name',
    'signatures[1].role: each signature needs the signer\'s role, such as Branch Chair',
  ]);
  assert.match(checkBrief({ ...s.brief, signatures: 'the chair' }, profile).refusals[0], /^brief: signatures must be a list/);
  assert.match(checkBrief({ ...s.brief, signatures: [{ name: 'A', role: `B \u2013 C` }] }, profile).refusals[0], /^signatures\[0\]\.role: copy rule/);
  // A signature's image is a file, not copy.
  assert.deepEqual(checkBrief({ ...s.brief, signatures: [{ name: 'A', role: 'B', image: 'scan\u2013final.png' }] }, profile).refusals, []);
});

test('the brief shape takes signatures as {name, role, image?}, with the image a path, a placeholder or {src}', () => {
  const base = { v: 1, profile: MASTER, piece: 'certificate', template: 'participation', recipient: 'R' };
  assert.equal(validateBriefShape({ ...base, signatures: [{ name: 'A', role: 'B', image: 'a.png' }, { name: 'C', role: 'D', image: { src: 'c.png' } }, { name: 'E', role: 'F', image: 'upload: chair' }] }).ok, true);
  for (const [bad, re] of [
    [{ signatures: 'x' }, /^signatures must be a list/],
    [{ signatures: ['x'] }, /^signatures\[0\] must be/],
    [{ signatures: [{ name: 'A', role: 'B', image: 5 }] }, /^signatures\[0\]\.image must be/],
    [{ signatures: [{ name: 'A', role: 'B', image: { src: 'a', focal: { x: 3, y: 0 } } }] }, /^signatures\[0\]\.image\.focal/],
  ]) {
    const r = validateBriefShape({ ...base, ...bad });
    assert.equal(r.ok, false, JSON.stringify(bad));
    assert.ok(r.errors.some((e) => re.test(e)), `${JSON.stringify(bad)}: ${r.errors}`);
  }
});

test('a signature placeholder becomes an upload slot named signatures[i], labelled from the placeholder', () => {
  const slots = placeholderSlots({
    partners: ['upload: p'],
    signatures: [{ name: 'A', role: 'B', image: 'upload: signature of the chair' }, { name: 'C', role: 'D', image: 'c.png' }, { name: 'E', role: 'F', image: { src: 'upload: treasurer' } }, { name: 'G', role: 'H' }],
  });
  assert.deepEqual(slots, [
    { slot: 'partners[0]', label: 'p' },
    { slot: 'signatures[0]', label: 'signature of the chair' },
  ]);
});

// ------------------------------------------------------------------ the award rule

test('award certificates name no prize: the Section refuses, the master profile warns', () => {
  for (const id of [SECTION, MASTER]) {
    const s = loadSamples('certificate').find((x) => x.profile === id && x.template === 'award');
    const profile = getProfile(id);
    for (const [field, value] of [['citation', 'With a trophy and a cash prize'], ['award', 'Best Paper Plaque']]) {
      const r = checkBrief({ ...s.brief, [field]: value }, profile);
      const where = id === SECTION ? r.refusals : r.warnings;
      assert.equal(where.length, 1, `${id} ${field}: ${JSON.stringify(r)}`);
      assert.match(where[0], new RegExp(`^${field}: prize rule`), id);
      if (id === MASTER) assert.deepEqual(r.refusals, [], `${id} ${field} only warns`);
    }
  }
});

test('on an award certificate, "certificate" in the award\'s own words is refused (Section) or warned (master), with why', () => {
  for (const id of [SECTION, MASTER]) {
    const s = loadSamples('certificate').find((x) => x.profile === id && x.template === 'award');
    const r = checkBrief({ ...s.brief, citation: 'This certificate is for leading the outreach programme.' }, getProfile(id));
    const msg = 'citation: prize rule, the award is not the certificate ("certificate"): the page is the certificate; name what it recognises';
    assert.deepEqual(id === SECTION ? r.refusals : r.warnings, [msg], id);
    if (id === MASTER) assert.deepEqual(r.refusals, []);
  }
});

test('the prize rule reads only the award\'s own words: signer roles, the issuer and the event only warn', () => {
  for (const id of [SECTION, MASTER]) {
    const s = loadSamples('certificate').find((x) => x.profile === id && x.template === 'award');
    const brief = { ...s.brief, eventTitle: 'Scholarship Night', issuer: 'Prize Committee', signatures: [{ name: 'Riley Sample', role: 'Scholarships Chair' }] };
    const r = checkBrief(brief, getProfile(id));
    assert.deepEqual(r.refusals, [], id);
    assert.deepEqual(r.warnings.map((w) => w.split(':')[0]).sort(), ['eventTitle', 'issuer', 'signatures[0].role'], id);
    for (const w of r.warnings) assert.match(w, /: mentions "/);
  }
});

test('participation and appreciation certificates may say "certificate" without a warning; other prize words still warn', () => {
  for (const template of ['participation', 'appreciation']) {
    const s = loadSamples('certificate').find((x) => x.profile === SECTION && x.template === template);
    const profile = getProfile(SECTION);
    assert.deepEqual(checkBrief({ ...s.brief, citation: 'This certificate is presented for taking part in every session.' }, profile), { refusals: [], warnings: [] }, template);
    const r = checkBrief({ ...s.brief, citation: 'Certificates and a cash prize for every team.' }, profile);
    assert.deepEqual([r.refusals, r.warnings], [[], ['citation: mentions "cash"; if this is about an award, leave the award instrument out']], template);
  }
});

test('the award template needs the award name and the recipient; the others the recipient', () => {
  assert.deepEqual(REQUIRED.certificate, { participation: ['recipient'], appreciation: ['recipient'], award: ['recipient', 'award'] });
  const r = checkBrief({ v: 1, profile: SECTION, piece: 'certificate', template: 'award' }, getProfile(SECTION)).refusals;
  assert.deepEqual(r, ['recipient: the award certificate needs "recipient"', 'award: the award certificate needs "award"']);
});

// ------------------------------------------------------------------ print craft

test('type reads at arm\'s length: nothing set under 14 px, body copy at 17 px and up', () => {
  for (const [part, css] of Object.entries(STYLES)) {
    for (const [decl, px] of css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) assert.ok(Number(px) >= 14, `${part}: ${decl}`);
  }
  for (const cls of ['citation', 'when', 'lead']) {
    const sizes = Object.values(STYLES).flatMap((css) => [...css.matchAll(new RegExp(`\\.${cls}\\b[^{]*\\{[^}]*font-size:\\s*(\\d+)px`, 'g'))].map((m) => Number(m[1])));
    assert.ok(sizes.length, cls);
    for (const s of sizes) assert.ok(s >= 17, `.${cls} at ${s}px`);
  }
  assert.ok(17 * (PIECES.certificate.fit.zoomFloor - 0.03) >= 14.6, 'body copy stays about 11 pt zoomed to its floor');
});

test('copy keeps a 12 mm safe area: the page pads its copy at least 46 px from the sides', () => {
  const pads = Object.values(STYLES).flatMap((css) => [...css.matchAll(/--side: (\d+)px/g)].map((m) => Number(m[1])));
  assert.ok(pads.length);
  for (const p of pads) assert.ok(p >= (12 / 25.4) * 96, `side padding ${p}`);
});

test('text and ground pairs pass AA in each profile', () => {
  for (const id of [SECTION, MASTER]) {
    const p = getProfile(id);
    for (const [fg, bg] of p.textPairs) assert.ok(contrastRatio(p.tokens[fg], p.tokens[bg]) >= 4.5, `${id}: ${fg} on ${bg}`);
  }
});

// ------------------------------------------------------------------ in step

test('every certificate template has 2 or 3 treatments per profile, each with a builder and a note, light and dark', () => {
  for (const p of [SECTION, MASTER].map(getProfile)) {
    assert.deepEqual(Object.keys(p.treatments.certificate).sort(), [...TEMPLATES.certificate].sort(), p.id);
    for (const template of CERT_TEMPLATES) {
      const list = p.treatments.certificate[template];
      assert.ok(list.length >= 2 && list.length <= 3, `${p.id} ${template}`);
      assert.deepEqual(p.pieces.certificate[template], list.map((t) => t.id));
      assert.ok(list.some((t) => t.ground === 'light') && list.some((t) => t.ground === 'dark'), `${p.id} ${template}`);
      const c = cases.find((x) => x.profile === p.id && x.brief.template === template);
      for (const t of list) {
        assert.ok(t.note.length > 20 && !/[\u2013\u2014]/.test(t.note), `${p.id} ${t.id}`);
        assert.doesNotThrow(() => buildPiece({ brief: c.brief, treatment: t.id, profile: p }), `${p.id} ${template} ${t.id}`);
      }
    }
  }
});

test('each certificate template declares exactly the fields its modules read, in brief.schema.json', () => {
  const schema = JSON.parse(readFileSync(join(ROOT, 'engine/brief.schema.json'), 'utf8'));
  const read = (src) => [
    ...[...src.matchAll(/\bbrief\.([A-Za-z]+)/g)].map((x) => x[1]),
    ...[...src.matchAll(/\bassets\.([A-Za-z]+)/g)].flatMap((x) => ({ logo: ['logo', 'logos'], signatures: ['signatures'] })[x[1]] ?? [`assets.${x[1]}`]),
  ];
  const shared = read(readFileSync(join(ROOT, 'engine/pieces/certificate/layout.js'), 'utf8'));
  for (const template of CERT_TEMPLATES) {
    const own = read(readFileSync(join(ROOT, `engine/pieces/certificate/${template}.js`), 'utf8'));
    // The logo slot (flyer parts) reads the logos.
    const used = new Set([...shared, ...own, 'logo', 'logos']);
    const { required, optional } = schema['x-templates'].certificate[template];
    assert.deepEqual([...required, ...optional].sort(), [...used].sort(), template);
  }
  assert.equal(schema.properties.signatures.maxItems, MAX_SIGNATURES);
  assert.deepEqual(schema.properties.signatures.items.required, ['name', 'role']);
});

test('styles.js is certificate.css as built by scripts/build-styles.mjs', () => {
  assert.equal(readFileSync(modulePath('certificate'), 'utf8'), stylesModule(readFileSync(cssPath('certificate'), 'utf8'), 'certificate'));
  assert.deepEqual(Object.keys(STYLES).sort(), [MASTER, SECTION, 'shared'].sort());
  for (const hex of EXCOM) {
    assert.ok(!STYLES[MASTER].toUpperCase().includes(hex.toUpperCase()), hex);
    assert.ok(!STYLES.shared.toUpperCase().includes(hex.toUpperCase()), hex);
  }
});

test('the fullest brief (three signatures, every field, long words) still builds every treatment', () => {
  for (const c of cases.filter((x) => !x.name.includes('no logo'))) {
    for (const t of treatmentsOf(c.profile, c.brief.template)) {
      const { html } = buildPiece({ brief: fullCertificate(c.brief), treatment: t.id, profile: c.profile, assets: c.assets });
      assert.equal(sigCount(html), 3, `${c.name} ${t.id}`);
    }
  }
});

// ------------------------------------------------------------------ polish before review

test('every sample signer has a scanned signature, so no sample shows a signed line beside an empty one', () => {
  for (const sample of loadSamples('certificate')) {
    for (const sig of sample.brief.signatures) assert.ok(typeof sig.image === 'string' && sig.image.endsWith('.png'), `${sample.file}: ${sig.name}`);
  }
});

test('a signature is capped inside its slot, and the Section navy band keeps it clear of the gold rule', () => {
  assert.match(STYLES.shared, /\.sig-ink \{[^}]*height: 52px; padding-top: 6px;/);
  assert.match(STYLES[SECTION], /\.s-navy \.strip \{[^}]*padding: 16px [^}]*border-top: 4px solid #D4A84B;/);
});

test('the master band sets the room left above the title, so the date sits with the signatures', () => {
  assert.match(STYLES[MASTER], /\.m-band \.body::before \{ content: ""; flex: 1 1 0; \}/);
  assert.doesNotMatch(STYLES[MASTER], /\.m-band \.body::after/);
});
