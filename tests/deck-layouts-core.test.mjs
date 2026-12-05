import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDeck } from '../engine/deck.js';
import { buildDeck, hasSlideLayout } from '../engine/slides/index.js';

const FORBIDDEN_CSS = /\b(?:rgba\s*\(|opacity\s*:|filter\s*:|backdrop-filter\s*:|box-shadow\s*:|text-shadow\s*:|mix-blend-mode\s*:|mask-image\s*:|blur\s*\()/i;

const CORE_DECK = (profile) => `---
v: 1
deck: true
profile: ${profile}
title: IEEE Annual Technical Symposium 2027
subtitle: Practical engineering talks and hands-on workshops
event: Annual Symposium 2027
date: Saturday, 14 March 2027
venue: Main Auditorium, Colombo
unit: IEEE Example Unit
email: info@example.org
web: www.example.org
images:
  campus:
    src: ../assets/photo-1.png
    alt: Engineering auditorium
---

## Agenda
layout: agenda

- 09:00 | Keynote address
- 10:00 | Technical tracks
- 11:30 | Panel discussion
- 13:30 | Student project showcase

## Part 1: Technical programme
layout: section
number: "01"
subtitle: Four parallel engineering tracks covering power, robotics, signal processing and software.

## Key highlights
layout: bullets
kicker: Overview

- Over 400 delegates registered from 18 universities and industry partners.
- Hands-on lab stations for embedded systems and renewable energy.
- Open-access proceedings published after the symposium.

## Morning and afternoon tracks
layout: two-column

### Morning tracks
- Power and Energy Systems
- Robotics and Automation

### Afternoon tracks
- Communications and Networking
- Computing and AI Systems

## Auditorium and lab facilities
layout: image-text
image: slot:campus

- Main auditorium seats 600 attendees with dual 16:9 projection.
- Dedicated breakout rooms for student branch demos.

## Thank you
layout: closing
subtitle: We welcome your questions and feedback.
`;

test('all 7 core slide layouts are registered and build cleanly in both profiles and treatments', () => {
  for (const id of ['title', 'agenda', 'section', 'bullets', 'two-column', 'image-text', 'closing']) {
    assert.equal(hasSlideLayout(id), true, `layout ${id} should be registered`);
  }

  const logos = [
    { src: '../assets/sample-unit-logo.png', ground: 'light', confirmed: true },
    { src: '../assets/sample-unit-logo-reversed.png', ground: 'dark', confirmed: true },
  ];

  for (const [profileId, treatments] of [
    ['ieee-master', ['clean', 'dark']],
    ['ieee-sri-lanka-section', ['editorial', 'navy']],
  ]) {
    const parsed = parseDeck(CORE_DECK(profileId));
    assert.equal(parsed.ok, true);
    for (const treatmentId of treatments) {
      const built = buildDeck(parsed.deck, { profileId, treatmentId, logos });
      assert.deepEqual(built.refusals, [], `${profileId} ${treatmentId}: ${built.refusals.join('; ')}`);
      assert.equal(built.scenes.length, 7);
      assert.equal(built.fit.ok, true, `${profileId} ${treatmentId} two-font fit`);
      assert.match(built.html, /data-slides="7"/);
      assert.doesNotMatch(built.html, FORBIDDEN_CSS);
      // Title slide has identifier; inner slides carry footer mark + slide numbers.
      assert.ok(built.scenes[0].boxes.some((b) => b.role === 'identifier'), 'title slide carries full identifier');
      for (let i = 1; i < built.scenes.length; i++) {
        assert.ok(built.scenes[i].boxes.some((b) => b.role === 'slide-number'), `slide ${i + 1} carries slide number`);
        assert.ok(built.scenes[i].boxes.some((b) => b.role === 'footer-logo' || b.role === 'footer-unit'), `slide ${i + 1} carries footer mark`);
      }
    }
  }
});
