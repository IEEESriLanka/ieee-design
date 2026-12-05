import test from 'node:test';
import assert from 'node:assert/strict';
import { getProfile } from '../engine/profiles/index.js';
import { checkDocument, DOCUMENT_REQUIRED } from '../engine/documents/rules.js';

const M = getProfile('ieee-master');
const S = getProfile('ieee-sri-lanka-section');

const letter = {
  v: 1,
  profile: 'ieee-sri-lanka-section',
  document: 'letter',
  title: 'Letter of Service',
  date: '12 March 2027',
  recipient: 'The Dean, Example University',
  subject: 'Letter of Service for Committee Volunteer',
  body: 'This letter confirms volunteer service during 2026.',
};

test('clean documents pass checkDocument in both profiles', () => {
  assert.deepEqual(checkDocument(letter, S), { refusals: [], warnings: [] });
  assert.deepEqual(checkDocument({ ...letter, profile: M.id }, M), { refusals: [], warnings: [] });
});

test('em and en dashes refuse in front matter and Markdown body, but not in fenced code or URLs', () => {
  const inTitle = checkDocument({ ...letter, subject: 'Service \u2014 2026' }, S);
  assert.equal(inTitle.refusals.length, 1);
  assert.match(inTitle.refusals[0], /subject/);

  const inBody = checkDocument({ ...letter, body: 'Dates: 12\u201314 May 2027.' }, S);
  assert.equal(inBody.refusals.length, 1);
  assert.match(inBody.refusals[0], /body/);

  const inCode = checkDocument({ ...letter, body: 'Clean prose.\n\n```txt\nA \u2014 B\n```' }, S);
  assert.equal(inCode.refusals.length, 0);
});

test('required fields per document type refuse by name', () => {
  const missingLetter = checkDocument({ v: 1, profile: M.id, document: 'letter', title: 'L', body: 'Hi' }, M);
  assert.ok(missingLetter.refusals.some((r) => /date/.test(r)));
  assert.ok(missingLetter.refusals.some((r) => /recipient/.test(r)));
  assert.ok(missingLetter.refusals.some((r) => /subject/.test(r)));

  const missingProg = checkDocument({ v: 1, profile: M.id, document: 'programme', title: 'P', body: '' }, M);
  assert.ok(missingProg.refusals.some((r) => /date/.test(r)));
  assert.ok(missingProg.refusals.some((r) => /venue/.test(r)));
  assert.deepEqual(Object.keys(DOCUMENT_REQUIRED).sort(), ['guide', 'letter', 'programme', 'proposal', 'report']);
});

test('font rules: Outfit and Poppins refuse in master, Lora warns in print documents', () => {
  const outfitMaster = checkDocument({ ...letter, profile: M.id, font: 'outfit' }, M);
  assert.equal(outfitMaster.refusals.length, 1);
  assert.match(outfitMaster.refusals[0], /font/);

  const outfitSection = checkDocument({ ...letter, font: 'outfit' }, S);
  assert.equal(outfitSection.refusals.length, 0);

  const loraMaster = checkDocument({ ...letter, profile: M.id, font: 'lora' }, M);
  assert.equal(loraMaster.refusals.length, 0);
  assert.equal(loraMaster.warnings.length, 1);
  assert.match(loraMaster.warnings[0], /Lora/i);
});

test('award documents follow the profile prize rule: Section refuses, master warns', () => {
  const awardDoc = { ...letter, award: true, body: 'Winners receive LKR 50,000 cash and a trophy.' };
  const s = checkDocument(awardDoc, S);
  assert.equal(s.refusals.length, 1);
  assert.match(s.refusals[0], /prize|award/i);

  const m = checkDocument({ ...awardDoc, profile: M.id }, M);
  assert.equal(m.refusals.length, 0);
  assert.equal(m.warnings.length, 1);
});

test('signature cap (3) and partner cap (6) are enforced', () => {
  const tooManySigs = checkDocument({
    ...letter,
    signatures: [1, 2, 3, 4].map((n) => ({ name: `Person ${n}`, role: 'Role' })),
  }, S);
  assert.ok(tooManySigs.refusals.some((r) => /signatures takes at most 3/.test(r)));

  const tooManyPartners = checkDocument({
    v: 1, profile: M.id, document: 'proposal', title: 'P',
    partners: [1, 2, 3, 4, 5, 6, 7].map((n) => `p${n}.png`),
    body: 'Text',
  }, M);
  assert.ok(tooManyPartners.refusals.some((r) => /partners takes at most 6/.test(r)));
});

test('programme speakers: Section enforces cut-out portraits unless photoOnGradient, and warns on protocol order', () => {
  const prog = {
    v: 1,
    profile: S.id,
    document: 'programme',
    title: 'Annual Congress',
    date: '14 November 2027',
    venue: 'Colombo',
    speakers: [
      { name: 'Dr. Alex Sample', role: 'Panelist', photo: 'a.jpg' },
      { name: 'Prof. Sam Example', role: 'Chair', photo: 'b.png' },
    ],
    body: 'Welcome.',
  };
  const r = checkDocument(prog, S, {
    'speakers[0]': { hasAlpha: false, edgeAlpha: 1 },
    'speakers[1]': { hasAlpha: true, edgeAlpha: 0 },
  });
  assert.equal(r.refusals.length, 1);
  assert.match(r.refusals[0], /speakers\[0\]/);
  assert.ok(r.warnings.some((w) => /protocol/i.test(w)));

  const okOnGrad = checkDocument({
    ...prog,
    speakers: [
      { name: 'Prof. Sam Example', role: 'Chair', photo: 'b.png' },
      { name: 'Dr. Alex Sample', role: 'Panelist', photo: 'a.jpg', photoOnGradient: true },
    ],
  }, S, {
    'speakers[0]': { hasAlpha: true, edgeAlpha: 0 },
    'speakers[1]': { hasAlpha: false, edgeAlpha: 1 },
  });
  assert.deepEqual(okOnGrad, { refusals: [], warnings: [] });
});
