import test from 'node:test';
import assert from 'node:assert/strict';
import { getProfile } from '../engine/profiles/index.js';
import { checkBrief, mentionsPrize, hasDash, copyFields, isCutout, CUTOUT_EDGE_ALPHA_MAX } from '../engine/rules.js';

const S = getProfile('ieee-sri-lanka-section');
const M = getProfile('ieee-master');
const DASH = '\u2013';
const opaque = { photo: { width: 800, height: 800, hasAlpha: false, edgeAlpha: 1 } };
const cutout = { photo: { width: 800, height: 800, hasAlpha: true, edgeAlpha: 0 } };

test('prizes refuse in the Section, warn in master', () => {
  const b = { v: 1, piece: 'flyer', template: 'award', awards: [{ award: 'Best Paper', recipient: 'A' }], citation: 'wins LKR 50,000' };
  const s = checkBrief({ ...b, profile: S.id }, S);
  assert.equal(s.refusals.length, 1);
  assert.match(s.refusals[0], /^citation: .*prize/);
  const m = checkBrief({ ...b, profile: M.id }, M);
  assert.equal(m.refusals.length, 0);
  assert.equal(m.warnings.length, 1);
});

test('prize rule reaches award templates of other pieces', () => {
  const b = { v: 1, profile: S.id, piece: 'certificate', template: 'award', recipient: 'A', award: 'Best Paper', citation: 'with a trophy' };
  assert.deepEqual(checkBrief(b, S).refusals.map((r) => r.split(':')[0]), ['citation']);
});

test('the certificate scope of the prize rule leaves other pieces as they were', () => {
  const event = { v: 1, profile: S.id, piece: 'flyer', template: 'event', title: 'Certificate course', date: '1 May', venue: 'Hall' };
  assert.deepEqual(checkBrief(event, S).warnings, ['title: mentions "Certificate"; if this is about an award, leave the award instrument out']);
  const award = { v: 1, profile: S.id, piece: 'flyer', template: 'award', awards: [{ award: 'Best Paper', recipient: 'A' }], awardingBody: 'Prize Committee' };
  assert.match(checkBrief(award, S).refusals[0], /^awardingBody: prize rule/);
  const cert = { v: 1, profile: S.id, piece: 'certificate', template: 'award', recipient: 'A', award: 'Best Paper', issuer: 'Prize Committee' };
  assert.deepEqual([checkBrief(cert, S).refusals.length, checkBrief(cert, S).warnings.length], [0, 1]);
});

test('dashes refuse in any copy field, in both profiles', () => {
  for (const p of [S, M]) {
    const b = { v: 1, profile: p.id, piece: 'flyer', template: 'event', title: `A ${DASH} B`, date: '1 May', venue: 'Hall' };
    const r = checkBrief(b, p).refusals;
    assert.equal(r.length, 1);
    assert.match(r[0], /^title: /);
  }
});

test('file names and paths are not held to copy rules', () => {
  const b = { v: 1, profile: M.id, piece: 'flyer', template: 'event', title: 'T', date: 'D', venue: 'V', photo: `a${DASH}b.jpg` };
  assert.deepEqual(checkBrief(b, M).refusals, []);
});

test('Section person needs a cut-out unless photoOnGradient', () => {
  const b = { v: 1, profile: S.id, piece: 'flyer', template: 'person', name: 'A B', role: 'Chair', photo: 'p.jpg' };
  const r = checkBrief(b, S, opaque).refusals;
  assert.equal(r.length, 1);
  assert.match(r[0], /^photo: /);
  assert.equal(checkBrief({ ...b, photoOnGradient: true }, S, opaque).refusals.length, 0);
  assert.equal(checkBrief({ ...b, profile: M.id }, M, opaque).refusals.length, 0);
  assert.equal(checkBrief(b, S, cutout).refusals.length, 0);
  // alpha present but the edges are opaque: not a cut-out
  assert.equal(checkBrief(b, S, { photo: { hasAlpha: true, edgeAlpha: 0.9 } }).refusals.length, 1);
});

test('no ImageInfo yet, or a placeholder photo, is not a refusal', () => {
  const b = { v: 1, profile: S.id, piece: 'flyer', template: 'person', name: 'A B', role: 'Chair', photo: 'p.jpg' };
  assert.equal(checkBrief(b, S).refusals.length, 0);
  assert.equal(checkBrief({ ...b, photo: 'upload: headshot' }, S, opaque).refusals.length, 0);
});

test('seven partners refuse', () => {
  const partners = Array.from({ length: 7 }, (_, i) => `p${i}.png`);
  const b = { v: 1, profile: M.id, piece: 'flyer', template: 'event', title: 'T', date: 'D', venue: 'V', partners };
  assert.deepEqual(checkBrief(b, M).refusals, ['partners takes at most 6 logos']);
  assert.deepEqual(checkBrief({ ...b, partners: partners.slice(0, 6) }, M).refusals, []);
});

test('a person quote over 160 characters refuses by name, and the brief still opens', () => {
  for (const p of [S, M]) {
    const b = { v: 1, profile: p.id, piece: 'flyer', template: 'person', name: 'A B', role: 'Chair', photo: 'p.png', photoOnGradient: true, quote: 'x'.repeat(161) };
    const r = checkBrief(b, p).refusals;
    assert.deepEqual(r, ['quote: a quote takes at most 160 characters (this one has 161); keep the line the speaker is known for']);
    assert.ok(!r.some((x) => x.startsWith('brief:')), 'not a shape error: the saved link opens');
    assert.deepEqual(checkBrief({ ...b, quote: 'x'.repeat(160) }, p).refusals, []);
  }
});

test('a font outside the profile refuses, naming the profile', () => {
  const b = { v: 1, profile: M.id, piece: 'flyer', template: 'event', title: 'T', date: 'D', venue: 'V', font: 'outfit' };
  const r = checkBrief(b, M).refusals;
  assert.equal(r.length, 1);
  assert.match(r[0], /^font: .*ieee-master/);
  assert.equal(checkBrief({ ...b, profile: S.id, font: 'outfit' }, S).refusals.length, 0);
});

test('required flyer fields refuse by name', () => {
  const r = checkBrief({ v: 1, profile: M.id, piece: 'flyer', template: 'event', title: 'T' }, M).refusals;
  assert.deepEqual(r, ['date: the event flyer needs "date"', 'venue: the event flyer needs "venue"']);
});

test('schema errors become refusals; profile mismatch refuses', () => {
  const r = checkBrief({ v: 2, profile: M.id, piece: 'flyer', template: 'event' }, M).refusals;
  assert.ok(r.length >= 1 && r.every((x) => x.startsWith('brief: ')));
  const mm = checkBrief({ v: 1, profile: S.id, piece: 'flyer', template: 'event', title: 'T', date: 'D', venue: 'V' }, M).refusals;
  assert.match(mm[0], /^profile: /);
});

test('ported helpers', () => {
  assert.equal(mentionsPrize('a cash prize'), true);
  assert.equal(mentionsPrize('Best Paper'), false);
  assert.equal(hasDash(`a${DASH}b`), true);
  assert.deepEqual(copyFields({ title: 'x', photo: 'y', awards: [{ award: 'z' }] }).map(([p]) => p), ['title', 'awards[0].award']);
});

test('prize word and dash in nested fields refuse', () => {
  const base = { v: 1, profile: S.id, piece: 'flyer', template: 'award' };
  const prize = checkBrief({ ...base, awards: [{ award: 'Cash Award', recipient: 'A' }] }, S).refusals;
  assert.equal(prize.length, 1);
  assert.match(prize[0], /^awards\[0\]\.award: /);
  const dash = checkBrief({ ...base, awards: [{ award: 'Best Paper', recipient: `A ${DASH} B` }] }, S).refusals;
  assert.equal(dash.length, 1);
  assert.match(dash[0], /^awards\[0\]\.recipient: /);
});

test('Sinhala and Tamil copy passes the dash and prize checks', () => {
  const si = '\u0DC1\u0DCA\u200D\u0DBB\u0DD3 \u0DBD\u0D82\u0D9A\u0DCF';
  const ta = '\u0B87\u0BB2\u0B99\u0BCD\u0B95\u0BC8';
  const b = { v: 1, profile: S.id, piece: 'flyer', template: 'event', title: si, date: ta, venue: 'Hall' };
  assert.deepEqual(checkBrief(b, S), { refusals: [], warnings: [] });
});

test('null images is safe; alpha without edgeAlpha fails closed', () => {
  const b = { v: 1, profile: S.id, piece: 'flyer', template: 'person', name: 'A B', role: 'Chair', photo: 'p.jpg' };
  assert.equal(checkBrief(b, S, null).refusals.length, 0);
  assert.equal(checkBrief(b, S, { photo: { hasAlpha: true } }).refusals.length, 1);
});

test('isCutout: alpha and a see-through border, failing closed', () => {
  assert.equal(isCutout({ hasAlpha: true, edgeAlpha: 0 }), true);
  assert.equal(isCutout({ hasAlpha: true, edgeAlpha: CUTOUT_EDGE_ALPHA_MAX }), true);
  assert.equal(isCutout({ hasAlpha: true, edgeAlpha: CUTOUT_EDGE_ALPHA_MAX + 0.01 }), false);
  assert.equal(isCutout({ hasAlpha: false, edgeAlpha: 0 }), false);
  assert.equal(isCutout({ hasAlpha: true }), false);
  assert.equal(isCutout(null), false);
  assert.equal(isCutout(undefined), false);
});
