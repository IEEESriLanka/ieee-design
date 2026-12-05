import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SLIDE_LAYOUTS, parseDeck, validateDeckShape } from '../engine/deck.js';
import { buildDeck, hasSlideLayout } from '../engine/slides/index.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FORBIDDEN_CSS = /\b(?:rgba\s*\(|opacity\s*:|filter\s*:|backdrop-filter\s*:|box-shadow\s*:|text-shadow\s*:|mix-blend-mode\s*:|mask-image\s*:|blur\s*\()/i;

test('all 13 Spec 7.9 slide layouts are registered and showcase samples build cleanly across both profiles and treatments', () => {
  for (const id of SLIDE_LAYOUTS) {
    assert.equal(hasSlideLayout(id), true, `layout ${id} must be registered`);
  }

  const logos = [
    { src: '../assets/sample-unit-logo.png', ground: 'light', confirmed: true },
    { src: '../assets/sample-unit-logo-reversed.png', ground: 'dark', confirmed: true },
  ];

  for (const [profileId, treatments] of [
    ['ieee-master', ['clean', 'dark']],
    ['ieee-sri-lanka-section', ['editorial', 'navy']],
  ]) {
    const md = readFileSync(join(ROOT, `samples/${profileId}/deck-showcase.md`), 'utf8');
    const parsed = parseDeck(md);
    assert.equal(parsed.ok, true, `${profileId} sample parses: ${parsed.errors.join('; ')}`);
    assert.equal(validateDeckShape(parsed.deck).ok, true);

    const layoutsUsed = parsed.deck.slides.map((s) => s.layout);
    for (const id of SLIDE_LAYOUTS) {
      assert.ok(layoutsUsed.includes(id), `${profileId} showcase must include layout "${id}"`);
    }
    assert.equal(parsed.deck.slides.length, 13);

    for (const treatmentId of treatments) {
      const built = buildDeck(parsed.deck, { profileId, treatmentId, logos });
      assert.deepEqual(built.refusals, [], `${profileId} ${treatmentId}: ${built.refusals.join('; ')}`);
      assert.equal(built.fit.ok, true, `${profileId} ${treatmentId} two-font fit failed: ${built.fit.problems.join('; ')}`);
      assert.equal(built.scenes.length, 13);
      assert.doesNotMatch(built.html, FORBIDDEN_CSS);

      // Partner boxes stay strictly smaller in area than the title slide identifier.
      const titleId = built.scenes[0].boxes.find((b) => b.role === 'identifier');
      const idArea = titleId.w * titleId.h;
      const partnerSlide = built.scenes.find((s) => s.layout === 'partners');
      const partnerBoxes = partnerSlide.boxes.filter((b) => b.role?.startsWith('partner-'));
      assert.equal(partnerBoxes.length, 3);
      for (const pb of partnerBoxes) {
        assert.ok(pb.w * pb.h < idArea, `partner box area ${pb.w * pb.h} must be smaller than identifier ${idArea}`);
      }

      // Section people portraits sit on the ExCom blue gradient.
      if (profileId === 'ieee-sri-lanka-section') {
        const peopleSlide = built.scenes.find((s) => s.layout === 'people');
        assert.ok(peopleSlide.boxes.some((b) => b.kind === 'rect' && b.gradient?.includes('#0F6092')), 'Section people use ExCom gradient');
      }
    }
  }
});
