import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getProfile } from '../engine/profiles/index.js';
import { parseDeck } from '../engine/deck.js';
import { checkDeck } from '../engine/slides/rules.js';
import { availableDeckTreatments } from '../engine/slides/index.js';
import { DECK_LAYOUT_SLOTS, DECK_MAX_PARTNERS, DECK_MAX_PEOPLE, layoutTakesSlot } from '../studio/deck-facts.js';
import { MAX_SLIDE_PARTNERS, MAX_SLIDE_PEOPLE } from '../engine/slides/registry.js';

const baseMd = `---
v: 1
deck: true
profile: ieee-sri-lanka-section
title: IEEE Sri Lanka Section Summit 2027
---

## Agenda
layout: agenda
- 09:00 | Welcome
`;

test('both profiles export two slide treatments (one light/editorial, one dark)', () => {
  for (const id of ['ieee-master', 'ieee-sri-lanka-section']) {
    const p = getProfile(id);
    assert.equal(p.slides.length, 2, `${id} should have 2 slide treatments`);
    assert.ok(p.slides.some((t) => t.ground === 'light'));
    assert.ok(p.slides.some((t) => t.ground === 'dark'));
  }
  const avail = availableDeckTreatments(parseDeck(baseMd).deck, 'ieee-sri-lanka-section');
  assert.equal(avail.length, 2);
  assert.ok(avail.every((t) => t.ok));
});

test('checkDeck refuses em and en dashes anywhere in deck copy', () => {
  const section = getProfile('ieee-sri-lanka-section');
  const bad = parseDeck(baseMd.replace('Welcome', 'Welcome \u2014 all delegates')).deck;
  const r = checkDeck(bad, section);
  assert.ok(r.refusals.some((m) => /dash/i.test(m)), r.refusals.join('\n'));
});

test('checkDeck enforces award prize wording (refuse in Section, warn in Master)', () => {
  const awardMd = (profile) => `---
v: 1
deck: true
profile: ${profile}
title: Annual Awards 2027
award: true
---

## Best Student Branch
- Winner receives a cash prize of LKR 50,000.
`;
  const sec = checkDeck(parseDeck(awardMd('ieee-sri-lanka-section')).deck, getProfile('ieee-sri-lanka-section'));
  assert.ok(sec.refusals.some((m) => /prize|cash/i.test(m)), sec.refusals.join('\n'));

  const mas = checkDeck(parseDeck(awardMd('ieee-master')).deck, getProfile('ieee-master'));
  assert.equal(mas.refusals.length, 0);
  assert.ok(mas.warnings.some((m) => /prize|cash/i.test(m)), mas.warnings.join('\n'));
});

test('checkDeck enforces partner cap (6), people cap (6), and Section speaker cut-out + protocol rules', () => {
  const section = getProfile('ieee-sri-lanka-section');
  const deck = parseDeck(baseMd).deck;
  deck.partners = Array.from({ length: 7 }, (_, i) => `upload: p${i}`);
  assert.ok(checkDeck(deck, section).refusals.some((m) => /partners takes at most 6/i.test(m)));

  const peopleMd = `---
v: 1
deck: true
profile: ieee-sri-lanka-section
title: Speakers
---

## Speakers
layout: people
- Dr. Sam Sample | Panelist | University A
- Prof. Alex Sample | Keynote | University B
- Jamie Sample | Section Chair | IEEE SL
`;
  const parsed = parseDeck(peopleMd).deck;
  const r = checkDeck(parsed, section, { 'slides[1].people[0]': { alpha: false, edgeAlpha: false } });
  assert.ok(r.warnings.some((m) => /protocol/i.test(m)), r.warnings.join('\n'));
  assert.ok(r.refusals.some((m) => /cut-out/i.test(m)), r.refusals.join('\n'));
});

test('deck-facts stays in step with deck.schema.json and registry limits', () => {
  assert.equal(DECK_MAX_PARTNERS, MAX_SLIDE_PARTNERS);
  assert.equal(DECK_MAX_PEOPLE, MAX_SLIDE_PEOPLE);
  assert.equal(layoutTakesSlot('partners', 'partners'), true);
  assert.equal(layoutTakesSlot('closing', 'qr'), true);
  assert.equal(layoutTakesSlot('bullets', 'qr'), false);
  assert.equal(Object.keys(DECK_LAYOUT_SLOTS).length, 13);
});
