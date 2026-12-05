import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { parseDeck } from '../engine/deck.js';
import { buildDeck } from '../engine/slides/index.js';
import { buildPptx } from '../engine/slides/pptx.js';
import { readPptx } from '../engine/slides/pptx-reader.js';
import { getProfile } from '../engine/profiles/index.js';
import { EMU_PER_UNIT, LAYOUT_IDS, LAYOUT_SPECS } from '../engine/slides/registry.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Loads PNG assets referenced in a sample deck into the media Map expected by buildPptx(). */
function loadSampleMedia(scenes, sampleDir) {
  const media = new Map();
  for (const scene of scenes) {
    for (const box of scene.boxes) {
      if (box.kind !== 'image' || !box.src || box.isPlaceholder) continue;
      if (media.has(box.src)) continue;
      if (box.src.endsWith('.png')) {
        const abs = resolve(sampleDir, box.src);
        const buf = readFileSync(abs);
        const parsed = PNG.sync.read(buf);
        media.set(box.src, { bytes: new Uint8Array(buf), ext: 'png', width: parsed.width, height: parsed.height });
      }
    }
  }
  return media;
}

test('buildPptx writes valid 16:9 OOXML for all 13 layouts in both profiles and readPptx verifies every box, Calibri font, image and speaker note', () => {
  const logos = [
    { src: '../assets/sample-unit-logo.png', ground: 'light', confirmed: true },
    { src: '../assets/sample-unit-logo-reversed.png', ground: 'dark', confirmed: true },
  ];

  for (const [profileId, treatmentId] of [
    ['ieee-master', 'clean'],
    ['ieee-sri-lanka-section', 'editorial'],
  ]) {
    const sampleDir = join(ROOT, `samples/${profileId}`);
    const md = readFileSync(join(sampleDir, 'deck-showcase.md'), 'utf8');
    const parsed = parseDeck(md);
    const built = buildDeck(parsed.deck, { profileId, treatmentId, logos });
    assert.deepEqual(built.refusals, []);

    const media = loadSampleMedia(built.scenes, sampleDir);
    const pptxBytes = buildPptx(built.scenes, {
      profile: getProfile(profileId),
      title: parsed.deck.title,
      media,
    });
    assert.ok(pptxBytes instanceof Uint8Array && pptxBytes.length > 5000);

    const inspected = readPptx(pptxBytes);
    // Exact 16:9 Widescreen OOXML dimensions (13.333 in x 7.5 in)
    assert.deepEqual(inspected.slideSize, { cx: 12192000, cy: 6858000 });
    // All 13 named slide layouts exist in slideMaster1
    for (const id of LAYOUT_IDS) {
      assert.ok(inspected.layouts.includes(LAYOUT_SPECS[id].masterName), `missing slide layout ${LAYOUT_SPECS[id].masterName}`);
    }
    assert.equal(inspected.slides.length, 13);

    // Verify every slide matches its SlideScene boxes, layout name, Calibri font, coordinates, and notes
    built.scenes.forEach((scene, idx) => {
      const s = inspected.slides[idx];
      assert.equal(s.layoutName, LAYOUT_SPECS[scene.layout].masterName, `slide ${idx + 1} layout name`);
      if (scene.notes) {
        assert.equal(s.notes, scene.notes, `slide ${idx + 1} speaker notes`);
      }

      const expectedTextBoxes = scene.boxes.filter((b) => b.kind === 'text' || b.kind === 'bullets');
      for (const eb of expectedTextBoxes) {
        const expectedText = eb.kind === 'bullets' ? eb.items.join('\n') : (eb.uppercase ? eb.text.toUpperCase() : eb.text);
        const found = s.textBoxes.find((tb) => tb.name === (eb.role || tb.name) && tb.text === expectedText);
        assert.ok(found, `${profileId} slide ${idx + 1} missing text box "${eb.role}" ("${expectedText.slice(0, 40)}")`);
        assert.deepEqual(found.fonts, ['Calibri'], `PPTX text box must use Calibri (got ${found.fonts})`);
        assert.equal(found.bounds.x, Math.round(eb.x * EMU_PER_UNIT));
        assert.equal(found.bounds.y, Math.round(eb.y * EMU_PER_UNIT));
        assert.equal(found.bounds.cx, Math.round(eb.w * EMU_PER_UNIT));
        assert.equal(found.bounds.cy, Math.round(eb.h * EMU_PER_UNIT));
      }

      // Every resolved PNG image box is embedded as a real <p:pic> with non-zero media bytes
      const expectedPngs = scene.boxes.filter((b) => b.kind === 'image' && b.src && !b.isPlaceholder && media.has(b.src));
      assert.equal(s.images.length, expectedPngs.length, `${profileId} slide ${idx + 1} embedded image count`);
      for (const img of s.images) {
        assert.ok(img.bytes > 100, `embedded image ${img.mediaPath} has bytes`);
      }
    });
  }
});
