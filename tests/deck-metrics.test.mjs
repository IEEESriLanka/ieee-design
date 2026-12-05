import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBoxBothFonts, checkScenesTwoFontFit, measureRunWidth, wrapLines } from '../engine/slides/metrics.js';
import { renderDeckHtml } from '../engine/slides/html.js';
import { getProfile } from '../engine/profiles/index.js';

const FORBIDDEN_CSS = /\b(?:rgba\s*\(|opacity\s*:|filter\s*:|backdrop-filter\s*:|box-shadow\s*:|text-shadow\s*:|mix-blend-mode\s*:|mask-image\s*:|blur\s*\()/i;

test('checkBoxBothFonts measures both Open Sans and Calibri and catches overflow', () => {
  const openW = measureRunWidth('IEEE Sri Lanka Section', 48, 'Open Sans', 700);
  const calW = measureRunWidth('IEEE Sri Lanka Section', 48, 'Calibri', 700);
  assert.ok(openW > calW, 'Open Sans is slightly wider than Calibri at the same size');

  const okBox = checkBoxBothFonts({ kind: 'text', text: 'Annual Technical Congress 2027', x: 80, y: 80, w: 1200, h: 120, fontSize: 56, fontWeight: 700, lineHeight: 1.15 });
  assert.equal(okBox.ok, true);
  assert.ok(okBox.fonts['Open Sans'].lines >= 1);
  assert.ok(okBox.fonts.Calibri.lines >= 1);

  const overflowBox = checkBoxBothFonts({
    kind: 'text',
    role: 'title',
    text: 'This is a deliberately far too long slide headline that keeps going on and on until it overflows a small fixed box in both Open Sans and Calibri fonts',
    x: 80,
    y: 80,
    w: 500,
    h: 90,
    fontSize: 48,
    fontWeight: 700,
    lineHeight: 1.15,
  });
  assert.equal(overflowBox.ok, false);
  assert.ok(overflowBox.worstOverflowPx > 0);
  assert.ok(wrapLines('Short line', 400, 24, 'Calibri').length === 1);
});

test('checkScenesTwoFontFit reports overflowing bullet boxes with slide number and layout', () => {
  const res = checkScenesTwoFontFit([{
    index: 2,
    layout: 'bullets',
    boxes: [{
      kind: 'bullets',
      role: 'bullets',
      x: 80,
      y: 220,
      w: 600,
      h: 120,
      fontSize: 32,
      lineHeight: 1.35,
      items: ['Point one with enough words to wrap onto multiple lines', 'Point two also long enough to push well past the 120 pixel height box', 'Point three definitely overflows'],
    }],
  }]);
  assert.equal(res.ok, false);
  assert.match(res.problems[0], /Slide 3 \(bullets\)/);
  assert.match(res.problems[0], /Open Sans/);
});

test('renderDeckHtml emits strict opaque 16:9 print CSS with zero inline scripts', () => {
  const html = renderDeckHtml([{
    index: 0,
    layout: 'title',
    backgroundColor: '#000A27',
    boxes: [
      { kind: 'rect', x: 80, y: 80, w: 400, h: 12, fill: '#D4A84B' },
      { kind: 'text', x: 80, y: 140, w: 1200, h: 160, text: 'IEEE Sri Lanka Section', fontSize: 72, fontWeight: 700, color: '#FFFFFF', fontFamily: 'heading' },
    ],
  }], { profile: getProfile('ieee-sri-lanka-section'), title: 'Test Deck' });

  assert.match(html, /@page\s*\{\s*size:\s*338\.67mm 190\.5mm;\s*margin:\s*0;\s*\}/);
  assert.doesNotMatch(html, /<script\b/i, 'deck HTML needs zero inline scripts');
  const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
  assert.doesNotMatch(styles, FORBIDDEN_CSS);
  assert.doesNotMatch(html, /style="[^"]*(?:rgba\(|opacity:|filter:|box-shadow:|text-shadow:)/i);
});
