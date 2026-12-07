import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SLIDE_LAYOUTS,
  deckFromFragment,
  deckPlaceholderSlots,
  deckToFragment,
  isDeckMarkdown,
  parseDeck,
  serializeDeck,
  validateDeckShape,
} from '../engine/deck.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SCHEMA = JSON.parse(readFileSync(join(ROOT, 'engine/deck.schema.json'), 'utf8'));

const SAMPLE_DECK = `---
v: 1
deck: true
profile: ieee-sri-lanka-section
title: IEEE Sri Lanka Section Annual Review 2027
subtitle: Empowering engineering talent across the island
event: Annual General Meeting 2027
date: Saturday, 14 March 2027
venue: Trace Expert City, Colombo 10
unit: IEEE Sri Lanka Section
partners:
  - upload: partner logo 1
images:
  auditorium:
    src: upload: keynote auditorium photo
    alt: Keynote auditorium
---

## Agenda
layout: agenda

- 09:00 | Opening remarks
- 09:30 | 2026 achievements
- 10:15 | Roadmap 2027

notes:
Keep this intro under one minute.

## Section impact
layout: section
number: "01"
subtitle: Growth across branches and chapters.

## Highlights
layout: bullets
kicker: Year in review

- 4,200 active IEEE members across Sri Lanka.
- 180 technical workshops delivered.

## Two tracks
layout: two-column

### Technical activities
- Robotics and power symposiums
- Standards workshops

### Student community
- 24 active student branches
- Annual Congress leadership

## Venue spotlight
layout: image-text
image: slot:auditorium

- Main auditorium seats 600 delegates.
- Live streaming across regional hubs.

## By the numbers
layout: stats

- 4,200+ | Active members | All IEEE grades
- 24 | Student branches | Nationwide
- 180 | Events | Delivered in 2026

## Leadership message
layout: quote
attribution: Dr. Sam Sample
role: Section Chair 2027

> Engineering service grows strongest when every branch shares tools and mentorship.

## Thank you
layout: closing
email: info@ieee.lk
web: www.ieee.lk
`;

test('deck.schema.json stays in step with SLIDE_LAYOUTS and x-layouts', () => {
  assert.deepEqual(SCHEMA.properties.slides.items.properties.layout.enum, SLIDE_LAYOUTS);
  assert.deepEqual(Object.keys(SCHEMA['x-layouts']), SLIDE_LAYOUTS);
  assert.equal(SLIDE_LAYOUTS.length, 13);
});

test('parseDeck extracts front matter, synthesises cover title slide, parses layouts and speaker notes', () => {
  assert.equal(isDeckMarkdown(SAMPLE_DECK), true);
  assert.equal(isDeckMarkdown('---\nv: 1\nprofile: ieee-master\ndocument: letter\ntitle: Hi\n---\nBody'), false);
  const parsed = parseDeck(SAMPLE_DECK);
  assert.equal(parsed.ok, true, parsed.errors.join('; '));
  const { deck } = parsed;
  assert.equal(validateDeckShape(deck).ok, true);
  // Cover slide (synthesised) + 8 ## slides = 9 slides.
  assert.equal(deck.slides.length, 9);
  assert.equal(deck.slides[0].layout, 'title');
  assert.equal(deck.slides[0].title, 'IEEE Sri Lanka Section Annual Review 2027');
  assert.equal(deck.slides[1].layout, 'agenda');
  assert.equal(deck.slides[1].items.length, 3);
  assert.equal(deck.slides[1].notes, 'Keep this intro under one minute.');
  assert.equal(deck.slides[2].layout, 'section');
  assert.equal(deck.slides[2].number, '01');
  assert.equal(deck.slides[4].layout, 'two-column');
  assert.equal(deck.slides[4].columns.length, 2);
  assert.equal(deck.slides[5].layout, 'image-text');
  assert.equal(deck.slides[6].layout, 'stats');
  assert.equal(deck.slides[6].stats[0].value, '4,200+');
  assert.equal(deck.slides[7].layout, 'quote');
  assert.match(deck.slides[7].quote, /Engineering service/);
  assert.equal(deck.slides[8].layout, 'closing');
  assert.equal(deck.slides[8].email, 'info@ieee.lk');
});

test('fragment round trip supports both #deck= and compressed #deckz= and preserves Sinhala Unicode', () => {
  const short = `---\nv: 1\ndeck: true\nprofile: ieee-sri-lanka-section\ntitle: ආයුබෝවන් IEEE\n---\n\n## Agenda\n- ආරම්භය\n`;
  const frag = deckToFragment(short);
  assert.ok(frag.startsWith('#deck='));
  const back = deckFromFragment(frag);
  assert.equal(back.error, null);
  assert.equal(back.deck.title, 'ආයුබෝවන් IEEE');

  // Long deck (> 4000 base64url chars) uses #deckz= deflate compression.
  const longSlides = Array.from({ length: 30 }, (_, i) => `## Slide ${i + 1}\n- Detail point A for engineering slide ${i + 1} with extended descriptive text.\n- Detail point B covering technical sessions and branch workshops.`).join('\n\n');
  const longMd = `---\nv: 1\ndeck: true\nprofile: ieee-master\ntitle: Long Technical Deck\n---\n\n${longSlides}\n`;
  const zFrag = deckToFragment(longMd);
  assert.ok(zFrag.startsWith('#deckz='), 'long deck compresses with #deckz=');
  const zBack = deckFromFragment(zFrag);
  assert.equal(zBack.error, null);
  assert.equal(zBack.deck.slides.length, 31);

  // Corrupt fragments fail softly.
  assert.equal(deckFromFragment('#deck=%%%bad').deck, null);
  assert.ok(deckFromFragment('#deck=%%%bad').error);
  assert.equal(deckFromFragment('#deckz=not-deflate').deck, null);
  assert.equal(deckFromFragment('#brief=abc').error, null);
});

test('deckPlaceholderSlots discovers front matter and slide upload placeholders cleanly', () => {
  const parsed = parseDeck(SAMPLE_DECK);
  const slots = deckPlaceholderSlots(parsed.deck);
  assert.deepEqual(slots.map((s) => s.slot), ['images.auditorium', 'partners[0]']);
  assert.equal(slots[0].label, 'keynote auditorium photo');
  assert.equal(slots[1].label, 'partner logo 1');

  const roundTrip = parseDeck(serializeDeck(parsed.deck));
  assert.equal(roundTrip.ok, true);
  assert.equal(roundTrip.deck.slides.length, parsed.deck.slides.length);
});
