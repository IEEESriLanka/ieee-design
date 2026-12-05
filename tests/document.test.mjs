import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DOCUMENT_TYPES, PAPER_SIZES,
  parseDocument, serializeDocument, validateDocumentShape,
  documentToFragment, documentFromFragment, documentPlaceholderSlots,
} from '../engine/document.js';

const base = { v: 1, profile: 'ieee-master', document: 'letter', title: 'Sample Letter', body: 'Hello world.' };

test('parseDocument reads YAML front matter, nested lists, maps and Sinhala/Tamil body', () => {
  const md = [
    '---',
    'profile: ieee-sri-lanka-section',
    'document: letter',
    'title: Letter of Service',
    'date: 12 March 2027',
    'recipient: The Dean, Example University',
    'subject: Letter of Service for Committee Volunteer',
    'signatures:',
    '  - name: Alex Sample',
    '    role: Chair',
    '    image: upload: chair signature',
    '  - name: Sam Example',
    '    role: Secretary',
    '---',
    '',
    'සම්මන්ත්‍රණය සඳහා ස්තූතියි. மாநாடு வரவேற்பு.',
  ].join('\n');
  const r = parseDocument(md);
  assert.equal(r.ok, true, r.errors.join('; '));
  assert.equal(r.doc.v, 1);
  assert.equal(r.doc.profile, 'ieee-sri-lanka-section');
  assert.equal(r.doc.document, 'letter');
  assert.equal(r.doc.date, '12 March 2027');
  assert.equal(r.doc.signatures.length, 2);
  assert.equal(r.doc.signatures[0].image, 'upload: chair signature');
  assert.equal(r.doc.signatures[1].name, 'Sam Example');
  assert.match(r.doc.body, /සම්මන්ත්‍රණය/);
  assert.match(r.doc.body, /மாநாடு/);
});

test('parseDocument supports nested maps, lists of strings inside objects, and quoted values with colons', () => {
  const md = [
    '---',
    'profile: ieee-master',
    'document: proposal',
    'title: "Flagship Symposium: Partnership Proposal"',
    'logos:',
    '  - src: ../assets/sample-unit-logo.png',
    '    ground: light',
    '  - src: ../assets/sample-unit-logo-white.png',
    '    ground: dark',
    'tiers:',
    '  - name: Platinum Partner',
    '    amount: "LKR 500,000"',
    '    featured: true',
    '    benefits:',
    '      - Keynote speaking slot',
    '      - Exhibition booth in main hall',
    '      - Step 1: Priority logo placement',
    'images:',
    '  venue:',
    '    src: upload: main auditorium photo',
    '    caption: Main conference auditorium',
    '    frame: card',
    '---',
    '',
    '## Executive Summary',
    '',
    'This proposal outlines partnership tiers.',
  ].join('\n');
  const r = parseDocument(md);
  assert.equal(r.ok, true, r.errors.join('; '));
  assert.equal(r.doc.title, 'Flagship Symposium: Partnership Proposal');
  assert.deepEqual(r.doc.logos[1], { src: '../assets/sample-unit-logo-white.png', ground: 'dark' });
  assert.equal(r.doc.tiers[0].featured, true);
  assert.deepEqual(r.doc.tiers[0].benefits, ['Keynote speaking slot', 'Exhibition booth in main hall', 'Step 1: Priority logo placement']);
  assert.deepEqual(r.doc.images.venue, { src: 'upload: main auditorium photo', caption: 'Main conference auditorium', frame: 'card' });
});

test('parseDocument rejects missing front matter or broken YAML with line numbers', () => {
  const missing = parseDocument('# Just markdown without front matter');
  assert.equal(missing.ok, false);
  assert.match(missing.errors[0], /front matter/i);

  const bad = parseDocument('---\nprofile: ieee-master\nnot a key value line\n---\n\nHi');
  assert.equal(bad.ok, false);
  assert.match(bad.errors[0], /line 3/i);
});

test('serializeDocument round-trips cleanly through parseDocument', () => {
  const doc = {
    v: 1,
    profile: 'ieee-sri-lanka-section',
    document: 'programme',
    paper: 'a5',
    title: 'Annual Congress: Programme',
    date: '14 November 2027',
    venue: 'Colombo',
    speakers: [
      { name: 'Prof. Nimal Sample', role: 'Keynote Speaker', photo: 'upload: keynote portrait', photoOnGradient: true },
    ],
    partners: ['upload: partner 1'],
    body: '## Morning Session\n\nWelcome address.',
  };
  const md = serializeDocument(doc);
  const parsed = parseDocument(md);
  assert.equal(parsed.ok, true, parsed.errors.join('; '));
  assert.deepEqual(parsed.doc, doc);
});

test('fragment round-trip works for short (#doc=) and long (#docz=) documents and fails softly on truncation', () => {
  const shortMd = '---\nprofile: ieee-master\ndocument: letter\ntitle: Hello සම්මන්ත්‍රණය\n---\n\nBody text.';
  const f1 = documentToFragment(shortMd);
  assert.match(f1, /^#doc=[A-Za-z0-9_-]+$/);
  const r1 = documentFromFragment(f1);
  assert.equal(r1.error, null);
  assert.equal(r1.markdown, shortMd);
  assert.equal(r1.doc.title, 'Hello සම්මන්ත්‍රණය');

  const longMd = shortMd + '\n\n' + 'Paragraph line for multi-page report pagination testing. '.repeat(180);
  const f2 = documentToFragment(longMd);
  assert.match(f2, /^#docz=[A-Za-z0-9_-]+$/);
  assert.ok(f2.length < longMd.length, 'deflate shrinks long markdown documents');
  const r2 = documentFromFragment(f2);
  assert.equal(r2.error, null);
  assert.equal(r2.markdown, longMd);

  const bad = documentFromFragment(f2.slice(0, f2.length - 9));
  assert.equal(bad.doc, null);
  assert.match(bad.error, /could not be read/);

  const badRaw = documentFromFragment('#doc=!!!');
  assert.equal(badRaw.doc, null);
  assert.match(badRaw.error, /could not be read/);
});

test('missing #doc= key is not an error, and percent-encoded padding still opens', () => {
  assert.deepEqual(documentFromFragment(''), { markdown: null, doc: null, error: null });
  assert.deepEqual(documentFromFragment('#brief=abc'), { markdown: null, doc: null, error: null });

  const md = '---\nprofile: ieee-master\ndocument: guide\ntitle: Ab\n---\n\nHi';
  const bare = documentToFragment(md).slice('#doc='.length);
  const padded = bare + '='.repeat((4 - (bare.length % 4)) % 4);
  assert.equal(documentFromFragment('#doc=' + padded.replace(/=/g, '%3D')).markdown, md);
});

test('paper size a5 is valid only for programme', () => {
  assert.equal(validateDocumentShape({ ...base, document: 'programme', paper: 'a5' }).ok, true);
  assert.equal(validateDocumentShape({ ...base, document: 'programme', paper: 'a4' }).ok, true);
  assert.equal(validateDocumentShape({ ...base, document: 'letter', paper: 'a5' }).ok, false);
  assert.equal(validateDocumentShape({ ...base, document: 'report', paper: 'a3' }).ok, false);
});

test('structural keys are checked strictly by validateDocumentShape', () => {
  assert.deepEqual(validateDocumentShape(base), { ok: true, errors: [] });
  for (const [doc, re] of [
    [{ ...base, v: 2 }, /v/],
    [{ ...base, profile: 'ieee-other' }, /profile/],
    [{ ...base, document: 'memo' }, /document/],
    [{ ...base, title: 42 }, /title/],
    [{ ...base, font: 9 }, /font/],
    [{ ...base, logos: 'bad' }, /logos/],
    [{ ...base, coverImage: { src: 12 } }, /coverImage/],
    [{ ...base, signatures: 'bad' }, /signatures/],
    [{ ...base, speakers: [{ name: 5 }] }, /speakers/],
    [{ ...base, partners: [{ src: 'x', ground: 'purple' }] }, /partners/],
  ]) {
    const r = validateDocumentShape(doc);
    assert.equal(r.ok, false, JSON.stringify(doc));
    assert.ok(r.errors.some((e) => re.test(e)), `${JSON.stringify(doc)} -> ${r.errors}`);
  }
});

test('documentPlaceholderSlots discovers front matter and inline Markdown upload slots without matching fenced code', () => {
  const md = [
    '---',
    'profile: ieee-master',
    'document: guide',
    'title: Setup Guide',
    'logo: upload: unit logo',
    'coverImage: upload: hero visual',
    'images:',
    '  dashboard:',
    '    src: upload: dashboard screenshot',
    '    caption: Main dashboard',
    'partners:',
    '  - upload: partner 1',
    '---',
    '',
    'Step one:',
    '',
    '![Login screen](upload: login screenshot)',
    '',
    '```md',
    '![Ignored example](upload: should not count)',
    '```',
    '',
    '![Dashboard view](slot:dashboard)',
  ].join('\n');
  const { doc } = parseDocument(md);
  const slots = documentPlaceholderSlots(doc);
  assert.deepEqual(
    slots.map((s) => s.slot),
    ['logo', 'coverImage', 'images.dashboard', 'partners[0]', 'figures[0]'],
  );
  assert.equal(slots[2].label, 'dashboard screenshot');
  assert.equal(slots[4].label, 'login screenshot');
});

test('document.schema.json stays in step with engine/document.js', () => {
  const schema = JSON.parse(readFileSync(new URL('../engine/document.schema.json', import.meta.url), 'utf8'));
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.deepEqual(schema.properties.document.enum, DOCUMENT_TYPES);
  assert.deepEqual(schema.properties.paper.enum, PAPER_SIZES);
  assert.deepEqual(Object.keys(schema['x-documents']).sort(), [...DOCUMENT_TYPES].sort());
  for (const [type, meta] of Object.entries(schema['x-documents'])) {
    assert.ok(Array.isArray(meta.required), type);
    assert.ok(Array.isArray(meta.optional), type);
    assert.ok(Array.isArray(meta.papers) && meta.papers.length > 0, type);
    assert.ok(Array.isArray(meta.slots), type);
    for (const field of [...meta.required, ...meta.optional]) {
      assert.ok(field in schema.properties, `${type}: ${field} is missing from schema.properties`);
    }
  }
});
