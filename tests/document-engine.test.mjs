import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOCUMENT_CSS_PATH, DOCUMENT_MODULE_PATH, stylesModule } from '../scripts/build-styles.mjs';
import { STYLES } from '../engine/documents/styles.js';
import { DOCUMENT_IDS, documentPaper } from '../engine/documents/registry.js';
import { compileDocumentMarkdown } from '../engine/documents/markdown.js';
import { availableDocumentTreatments, buildDocument } from '../engine/documents/index.js';
import { getProfile } from '../engine/profiles/index.js';

const FORBIDDEN_CSS = [
  ['rgba(', /\brgba\s*\(/i],
  ['opacity', /\bopacity\s*:/i],
  ['blur', /\bblur\s*\(/i],
  ['filter', /\b(?:backdrop-)?filter\s*:/i],
  ['mask', /\b(?:mask|mask-image|-webkit-mask)\s*:/i],
  ['mix-blend-mode', /\bmix-blend-mode\s*:/i],
  ['text-shadow', /\btext-shadow\s*:/i],
  ['box-shadow', /\bbox-shadow\s*:/i],
  ['transparent', /\btransparent\b/i],
];

test('engine/documents/styles.js is documents.css as built by scripts/build-styles.mjs', () => {
  const expected = stylesModule(readFileSync(DOCUMENT_CSS_PATH, 'utf8'), 'documents');
  const actual = readFileSync(DOCUMENT_MODULE_PATH, 'utf8');
  assert.equal(actual, expected, 'run npm run styles to update engine/documents/styles.js');
});

test('no document CSS uses rgba, opacity, blur, filter, mask, blend modes, shadows or transparent', () => {
  for (const [bucket, css] of Object.entries(STYLES)) {
    for (const [label, re] of FORBIDDEN_CSS) {
      assert.doesNotMatch(css, re, `${bucket} CSS must not use ${label}`);
    }
  }
});

test('master document CSS never carries Section ExCom tokens', () => {
  for (const token of ['#0F6092', '#0A4A75', '#011F32', '#05223E', '#D4A84B']) {
    assert.equal(STYLES['ieee-master'].toUpperCase().includes(token), false, `ieee-master CSS must not carry ${token}`);
  }
});

test('every profile declares two treatments (one light, one dark) for every document type', () => {
  for (const id of ['ieee-master', 'ieee-sri-lanka-section']) {
    const p = getProfile(id);
    for (const type of DOCUMENT_IDS) {
      const list = p.documents[type];
      assert.equal(list.length, 2, `${id} ${type}`);
      const grounds = list.map((t) => t.ground).sort();
      assert.deepEqual(grounds, ['dark', 'light'], `${id} ${type} has one light and one dark treatment`);
    }
  }
});

test('availableDocumentTreatments blocks dark master covers until a dark-ground logo is uploaded', () => {
  const lightOnly = [{ src: 'a.png', ground: 'light', confirmed: true }];
  const master = availableDocumentTreatments({ document: 'letter' }, 'ieee-master', lightOnly);
  assert.equal(master.find((t) => t.ground === 'light').ok, true);
  assert.equal(master.find((t) => t.ground === 'dark').ok, false);
  assert.match(master.find((t) => t.ground === 'dark').reason, /reversed logo/);

  const section = availableDocumentTreatments({ document: 'letter' }, 'ieee-sri-lanka-section', []);
  assert.equal(section.every((t) => t.ok), true);
});

test('documentPaper allows A5 only for programme', () => {
  assert.deepEqual(documentPaper('programme', 'a5').mm, [148, 210]);
  assert.deepEqual(documentPaper('letter').mm, [210, 297]);
  assert.throws(() => documentPaper('letter', 'a5'), /no "a5" paper size/);
});

test('compileDocumentMarkdown renders callouts, step cards, framed figures, tables and escapes raw HTML', () => {
  const md = [
    '## Getting Started',
    '',
    '> [!TIP]',
    '> Keep headlines concise.',
    '',
    '> [!WARNING]',
    '> Verify your unit logo before printing.',
    '',
    ':::steps',
    '1. **Open the portal.** Sign in with your IEEE account.',
    '2. **Submit the form.** Wait for approval.',
    ':::',
    '',
    '![Portal view](slot:login)',
    '',
    '<script>alert(1)</script>',
    '',
    '| Item | Status |',
    '|---|---|',
    '| Cover | Ready |',
  ].join('\n');

  const { html, headings } = compileDocumentMarkdown(md, {
    doc: { images: { login: { src: 'upload: login', caption: 'Sign in screen', frame: 'laptop' } } },
    assets: { images: { login: { src: 'blob:login-img' } } },
  });

  assert.deepEqual(headings, [{ id: 'getting-started', text: 'Getting Started', index: 1 }]);
  assert.match(html, /class="doc-callout callout-tip"/);
  assert.match(html, /class="doc-callout callout-warning"/);
  assert.match(html, /<ol class="doc-steps">/);
  assert.match(html, /class="frame-laptop"/);
  assert.match(html, /src="blob:login-img"/);
  assert.match(html, /<thead><tr><th>Item<\/th><th>Status<\/th><\/tr><\/thead>/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test('buildDocument embeds only profile-allowed webfonts pointed at engine/fonts/', () => {
  const doc = { profile: 'ieee-master', document: 'letter', title: 'Test', date: '1 May 2027', recipient: 'A', subject: 'B', body: 'Hello.' };
  const master = buildDocument({ doc, treatment: 'clean', profile: 'ieee-master', base: 'https://design.ieee.lk/' }).html;
  assert.match(master, /url\("https:\/\/design\.ieee\.lk\/engine\/fonts\/open-sans\//);
  assert.doesNotMatch(master, /engine\/fonts\/outfit\//, 'master never embeds Section Outfit');

  const section = buildDocument({ doc: { ...doc, profile: 'ieee-sri-lanka-section' }, treatment: 'classic', profile: 'ieee-sri-lanka-section', base: 'https://design.ieee.lk/' }).html;
  assert.match(section, /url\("https:\/\/design\.ieee\.lk\/engine\/fonts\/outfit\//);
  assert.match(section, /url\("https:\/\/design\.ieee\.lk\/engine\/fonts\/open-sans\//);
});
