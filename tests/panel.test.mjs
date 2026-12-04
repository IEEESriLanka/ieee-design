import test from 'node:test';
import assert from 'node:assert/strict';
import { briefFromFragment, briefToFragment, placeholderSlots, validateBriefShape } from '../engine/brief.js';
import { getProfile } from '../engine/profiles/index.js';
import { MAX_FLYER_SPEAKERS, checkBrief } from '../engine/rules.js';
import { buildPiece } from '../engine/pieces/index.js';
import { starterBrief } from '../studio/starters.js';

test('flyer briefs round trip with ordered speakers and optional image slots', () => {
  const brief = starterBrief('panel-sample');
  brief.qr = 'upload: registration QR';
  brief.speakers[1].photo = 'upload: Jamie portrait';
  assert.deepEqual(briefFromFragment(briefToFragment(brief)).brief, brief);
  assert.deepEqual(placeholderSlots(brief), [
    { slot: 'qr', label: 'registration QR' },
    { slot: 'speakers[1]', label: 'Jamie portrait' },
  ]);
  assert.equal(validateBriefShape({ ...brief, qr: 42 }).ok, false);
  assert.equal(validateBriefShape({ ...brief, title: ['bad'] }).ok, false);
  assert.equal(validateBriefShape({ ...brief, speakers: [{ name: 'Jamie', photo: 42 }] }).ok, false);
});

test('both profiles render up to six ordered speakers and refuse a seventh', () => {
  for (const id of ['ieee-master', 'ieee-sri-lanka-section']) {
    const profile = getProfile(id);
    const brief = { ...starterBrief('panel-sample'), profile: id };
    brief.speakers = Array.from({ length: MAX_FLYER_SPEAKERS }, (_, i) => ({ name: 'Speaker ' + (i + 1) }));
    assert.deepEqual(checkBrief(brief, profile).refusals, []);
    for (const treatment of profile.treatments.flyer.event) {
      for (const size of ['story', 'post']) {
        const { html } = buildPiece({ brief, profile, treatment: treatment.id, size });
        assert.equal((html.match(/<li class="panel-speaker">/g) ?? []).length, 6);
        assert.match(html, /Speaker 1[\s\S]*Speaker 6/);
      }
    }
    brief.speakers.push({ name: 'Speaker 7' });
    assert.match(checkBrief(brief, profile).refusals.join('; '), /at most 6/);
  }
});
