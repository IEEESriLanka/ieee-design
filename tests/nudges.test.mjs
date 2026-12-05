// The studio editor's nudges: small adjustments the brand allows, carried in brief.nudges and
// checked like everything else. A headline one size step up or down (the page's fit script still
// holds it inside its fit box), and an accent colour from the profile's approved choices for the
// treatment's ground. With no nudges, every piece builds exactly as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPiece } from '../engine/pieces/index.js';
import { nudgeSpec } from '../engine/pieces/registry.js';
import { getProfile, contrastRatio } from '../engine/profiles/index.js';
import { accentChoices, checkNudges, checkBrief, ACCENT_GROUNDS } from '../engine/rules.js';
import { validateBriefShape } from '../engine/brief.js';
import { sampleCases } from './helpers/samples.mjs';

const event = (profile) => sampleCases('/', 'flyer').find((c) => c.profile === profile && c.brief.template === 'event' && !c.brief.speakers && !c.brief.background);
const build = (c, brief, treatment) => buildPiece({ brief, treatment, profile: c.profile, assets: c.assets }).html;

test('a brief with no nudges builds the same html as with an empty nudges object', () => {
  for (const profile of ['ieee-master', 'ieee-sri-lanka-section']) {
    const c = event(profile);
    for (const t of getProfile(profile).treatments.flyer.event) {
      assert.equal(build(c, { ...c.brief, nudges: {} }, t.id), build(c, c.brief, t.id), `${profile} ${t.id}`);
    }
  }
});

test('a size nudge on the title tells the page script its step, and only then', () => {
  const c = event('ieee-sri-lanka-section');
  const up = build(c, { ...c.brief, nudges: { size: { title: 1 } } }, 'navy');
  assert.match(up, /<body [^>]*data-nudge-size="\{&quot;title&quot;:1\}"/);
  const down = build(c, { ...c.brief, nudges: { size: { title: -1 } } }, 'navy');
  assert.match(down, /<body [^>]*data-nudge-size="\{&quot;title&quot;:-1\}"/);
  assert.doesNotMatch(build(c, c.brief, 'navy'), /<body [^>]*data-nudge-size/);
  // A path the piece does not declare is not passed to the page.
  assert.doesNotMatch(build(c, { ...c.brief, nudges: { size: { venue: 1 } } }, 'navy'), /<body [^>]*data-nudge-size/);
});

test('the page script scales a nudged fit box before it fits it', () => {
  const c = event('ieee-master');
  const html = build(c, c.brief, 'feature');
  assert.match(html, /nudgeSize/);
  assert.match(html, /1 \+ 0\.1 \* step/);
});

test('an accent nudge sets --accent-ink to an approved colour for the ground, and nothing else', () => {
  const c = event('ieee-sri-lanka-section');
  const [choice] = accentChoices(getProfile('ieee-sri-lanka-section'), 'dark').filter((a) => !a.default);
  const html = build(c, { ...c.brief, accent: '2027', nudges: { accent: choice.id } }, 'navy');
  assert.match(html, new RegExp(`--accent-ink: ${choice.color};`));
  // An accent the ground does not allow is not drawn.
  const light = accentChoices(getProfile('ieee-sri-lanka-section'), 'light').map((a) => a.id);
  const foreign = accentChoices(getProfile('ieee-sri-lanka-section'), 'dark').find((a) => !light.includes(a.id));
  if (foreign) assert.doesNotMatch(build(c, { ...c.brief, nudges: { accent: foreign.id } }, 'light'), /--accent-ink: #/);
});

test('every accent choice reads on its ground (3:1, the large text floor)', () => {
  for (const id of ['ieee-master', 'ieee-sri-lanka-section']) {
    const profile = getProfile(id);
    for (const ground of ['light', 'dark']) {
      const choices = accentChoices(profile, ground);
      assert.ok(choices.length >= 2, `${id} ${ground}: at least two choices`);
      for (const a of choices) {
        for (const g of ACCENT_GROUNDS[id][ground]) {
          assert.ok(contrastRatio(a.color, g) >= 3, `${id} ${ground} ${a.id} ${a.color} on ${g}: ${contrastRatio(a.color, g).toFixed(2)}`);
        }
      }
    }
  }
});

test('checkNudges refuses a nudge the piece does not declare, and an accent outside the choices', () => {
  const profile = getProfile('ieee-master');
  const base = { v: 1, profile: 'ieee-master', piece: 'flyer', template: 'event', title: 'T' };
  assert.deepEqual(checkNudges({ ...base, nudges: { size: { title: 1 } } }, profile), []);
  assert.match(checkNudges({ ...base, nudges: { size: { venue: 1 } } }, profile).join(' '), /venue/);
  assert.match(checkNudges({ ...base, nudges: { accent: 'neon-pink' } }, profile).join(' '), /accent/);
  assert.match(checkNudges({ ...base, piece: 'poster', template: 'event', nudges: { size: { venue: 1 } } }, profile).join(' '), /venue/);
  assert.match(checkNudges({ ...base, piece: 'poster', template: 'event', nudges: { accent: 'teal' } }, profile).join(' '), /accent/);
  // checkBrief carries them as refusals.
  assert.match(checkBrief({ ...base, nudges: { accent: 'neon-pink' } }, profile).refusals.join(' '), /accent/);
});

test('validateBriefShape accepts nudges and refuses nudges.size.title = 2', () => {
  const base = { v: 1, profile: 'ieee-master', piece: 'flyer', template: 'event', title: 'T' };
  assert.deepEqual(validateBriefShape({ ...base, nudges: { size: { title: -1 }, accent: 'ieee-blue' } }), { ok: true, errors: [] });
  const bad = validateBriefShape({ ...base, nudges: { size: { title: 2 } } });
  assert.equal(bad.ok, false);
  assert.match(bad.errors.join(' '), /nudges/);
  assert.equal(validateBriefShape({ ...base, nudges: 'big' }).ok, false);
});

test('every piece declares its nudges; accents only where the CSS routes them', () => {
  assert.ok(nudgeSpec('flyer').size.includes('title'));
  assert.equal(nudgeSpec('flyer').accent, true);
  assert.ok(nudgeSpec('linkedin').size.includes('title'));
  assert.deepEqual(nudgeSpec('poster'), { size: ['title'], accent: false });
  assert.deepEqual(nudgeSpec('certificate'), { size: ['recipient', 'award'], accent: false });
  assert.deepEqual(nudgeSpec('slide'), { size: ['title'], accent: false });
});
