import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REQUIRED } from '../engine/rules.js';
import {
  validateBriefShape, briefToFragment, briefFromFragment, placeholderSlots,
  PROFILES, PIECES, TEMPLATES,
} from '../engine/brief.js';

const base = { v: 1, profile: 'ieee-master', piece: 'flyer', template: 'event' };

test('round trip through the fragment keeps Sinhala text', () => {
  const b = { v: 1, profile: 'ieee-sri-lanka-section', piece: 'flyer', template: 'event', title: 'සම්මන්ත්‍රණය', date: '6 Nov', venue: 'Kelaniya' };
  assert.deepEqual(briefFromFragment(briefToFragment(b)).brief, b);
});

test('fragment is #brief= plus unpadded base64url, and the leading # is optional', () => {
  const f = briefToFragment({ ...base, title: '???>>>~~~' });
  assert.match(f, /^#brief=[A-Za-z0-9_-]+$/);
  assert.deepEqual(briefFromFragment(f.slice(1)).brief.title, '???>>>~~~');
  assert.equal(briefFromFragment(f + '==').error, null);
});

test('a truncated fragment returns an error, not a throw', () => {
  const f = briefToFragment(base);
  const r = briefFromFragment(f.slice(0, f.length - 7));
  assert.equal(r.brief, null);
  assert.match(r.error, /could not be read/);
});

test('bad base64, bad utf-8, bad json, non-object and wrong version all fail softly', () => {
  const enc = (bytes) => '#brief=' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const text = (s) => enc([...new TextEncoder().encode(s)]);
  for (const h of ['#brief=!!!', enc([0xff, 0xfe, 0xfd]), text('{nope'), text('[1]'), text('"x"'), text('null'), text('{"v":2}'), text('{}')]) {
    const r = briefFromFragment(h);
    assert.equal(r.brief, null, h);
    assert.match(r.error, /could not be read/, h);
  }
});

test('a link whose padding a chat app percent-encoded still opens', () => {
  const b = { ...base, title: 'ab' };
  const bare = briefToFragment(b).slice('#brief='.length);
  // Padded base64url, as some encoders write it, with each "=" turned into %3D.
  const padded = bare + '='.repeat((4 - (bare.length % 4)) % 4);
  assert.ok(padded.endsWith('='), 'the sample needs padding to exercise the case');
  assert.deepEqual(briefFromFragment('#brief=' + padded.replace(/=/g, '%3D')).brief, b);
  assert.deepEqual(briefFromFragment('#brief=' + padded).brief, b);
  assert.match(briefFromFragment('#brief=%E0%A4%A').error, /could not be read/);
});

test('a missing #brief= key is not an error', () => {
  assert.deepEqual(briefFromFragment(''), { brief: null, error: null });
  assert.deepEqual(briefFromFragment('#other=1'), { brief: null, error: null });
});

test('upload placeholders become slots', () => {
  assert.deepEqual(placeholderSlots({ photo: 'upload: speaker cut-out', partners: ['upload: partner 1'] }),
    [{ slot: 'photo', label: 'speaker cut-out' }, { slot: 'partners[0]', label: 'partner 1' }]);
});

test('placeholderSlots walks logo, logos, photo, photos, partners in order and skips paths and objects', () => {
  const slots = placeholderSlots({
    photos: ['a.png', 'upload:p1'],
    photo: { src: 'upload: x' },
    partners: ['upload: a', 'b.svg', 'upload: c'],
    logos: ['upload: l'],
    logo: 'upload: main',
  });
  assert.deepEqual(slots.map((s) => s.slot), ['logo', 'logos[0]', 'photos[1]', 'partners[0]', 'partners[2]']);
  assert.equal(slots[2].label, 'p1');
});

test('unknown profile fails the schema', () => {
  assert.equal(validateBriefShape({ v: 1, profile: 'ieee-x', piece: 'flyer', template: 'event' }).ok, false);
});

test('a minimal brief passes and unknown content keys are allowed', () => {
  assert.deepEqual(validateBriefShape(base), { ok: true, errors: [] });
  assert.equal(validateBriefShape({ ...base, title: 'T', awards: [{ award: 'A', recipient: 'R' }], extra: 1, partners: ['1', '2', '3', '4', '5', '6', '7'] }).ok, true);
});

test('structural keys are checked strictly', () => {
  const bad = [
    [{ ...base, v: 2 }, /v/],
    [{ ...base, piece: 'banner' }, /piece/],
    [{ ...base, piece: 'poster', template: 'recap' }, /template/],
    [{ ...base, piece: 'slide', template: 'event' }, /template/],
    [{ ...base, template: undefined }, /template/],
    [{ ...base, treatment: 3 }, /treatment/],
    [{ ...base, font: 3 }, /font/],
    [{ ...base, size: 'banner' }, /size/],
    [{ ...base, piece: 'poster', size: 'post' }, /size/],
    [{ ...base, logo: 5 }, /logo/],
    [{ ...base, logos: 'a' }, /logos/],
    [{ ...base, partners: [{ src: 1 }] }, /partners\[0\]/],
    [{ ...base, photo: { src: 'a', focal: { x: 2, y: 0 } } }, /photo/],
    [{ ...base, photo: { src: 'a', ground: 'grey' } }, /photo/],
    [[], /object/],
  ];
  for (const [b, re] of bad) {
    const r = validateBriefShape(b);
    assert.equal(r.ok, false, JSON.stringify(b));
    assert.ok(r.errors.some((e) => re.test(e)), `${JSON.stringify(b)} -> ${r.errors}`);
  }
  assert.equal(validateBriefShape({ ...base, size: 'story' }).ok, true);
  assert.equal(validateBriefShape({ ...base, photo: { src: 'a.png', focal: { x: 0.5, y: 1 }, ground: 'dark' }, logos: ['upload: l'] }).ok, true);
});

test('every template in the table validates for its piece', () => {
  for (const [piece, list] of Object.entries(TEMPLATES)) {
    for (const template of list) {
      assert.equal(validateBriefShape({ v: 1, profile: 'ieee-master', piece, template }).ok, true, `${piece}/${template}`);
    }
  }
});

test('brief.schema.json stays in step with the validator', () => {
  const schema = JSON.parse(readFileSync(new URL('../engine/brief.schema.json', import.meta.url), 'utf8'));
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.deepEqual(schema.properties.profile.enum, PROFILES);
  assert.deepEqual(schema.properties.piece.enum, PIECES);
  assert.deepEqual(schema.properties.size.enum, ['post', 'story']);
  assert.deepEqual(schema.required, ['v', 'profile', 'piece', 'template']);
  assert.equal(schema.additionalProperties, true);
  const byPiece = {};
  for (const branch of schema.allOf) {
    const piece = branch.if.properties.piece.const;
    byPiece[piece] = branch.then.properties.template.enum;
  }
  assert.deepEqual(byPiece, TEMPLATES);
});

test('x-templates lists each template\'s fields, in step with the rules', () => {
  const schema = JSON.parse(readFileSync(new URL('../engine/brief.schema.json', import.meta.url), 'utf8'));
  const map = schema['x-templates'];
  assert.ok(map.flyer, 'the flyer templates are declared');
  for (const [piece, templates] of Object.entries(map)) {
    assert.ok(PIECES.includes(piece), piece);
    assert.deepEqual(Object.keys(templates).sort(), [...TEMPLATES[piece]].sort(), piece);
    for (const [template, { required, optional }] of Object.entries(templates)) {
      assert.deepEqual(required, REQUIRED[piece]?.[template] ?? [], `${piece}/${template} required`);
      assert.ok(Array.isArray(optional), `${piece}/${template} optional`);
      assert.equal(new Set([...required, ...optional]).size, required.length + optional.length, `${piece}/${template} repeats a field`);
      for (const field of [...required, ...optional]) assert.ok(field in schema.properties, `${piece}/${template}: ${field} has no property`);
    }
  }
});

test('variant must be a whole number of 0 or more', () => {
  assert.equal(validateBriefShape({ ...base, variant: -1 }).ok, false);
  assert.equal(validateBriefShape({ ...base, variant: 1.5 }).ok, false);
  assert.equal(validateBriefShape({ ...base, variant: 7 }).ok, true);
});

test('a person quote is held to 160 characters by the rules, not the shape check', () => {
  const person = { ...base, template: 'person', name: 'A', role: 'B', photo: 'p.png' };
  // A long quote is copy to shorten, not a brief the studio cannot open (engine/rules.js refuses it).
  assert.equal(validateBriefShape({ ...person, quote: 'x'.repeat(161) }).ok, true);
  assert.equal(validateBriefShape({ ...person, quote: 'x'.repeat(160) }).ok, true);
  assert.equal(validateBriefShape({ ...person, quote: 161 }).ok, false, 'a quote is still text');
  const schema = JSON.parse(readFileSync(new URL('../engine/brief.schema.json', import.meta.url), 'utf8'));
  const flyer = schema.allOf.find((r) => r.if.properties.piece.const === 'flyer');
  assert.equal(flyer.then.if.properties.template.const, 'person');
  assert.equal(flyer.then.then.properties.quote.maxLength, 160);
  assert.equal(schema.properties.quote.maxLength, undefined, 'only the person flyer is capped');
});
