import test from 'node:test';
import assert from 'node:assert/strict';
import { briefFromFragment, briefToFragment, placeholderSlots, validateBriefShape } from '../engine/brief.js';
import { getProfile } from '../engine/profiles/index.js';
import {
  MAX_FLYER_SPEAKERS,
  checkBrief,
  sortSpeakersByProtocol,
  speakerOrderRank,
  speakersOutOfProtocol,
} from '../engine/rules.js';
import { buildPiece } from '../engine/pieces/index.js';
import { starterBrief } from '../studio/starters.js';

const stripTags = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const BODY = (html) => html.replace(/<script>[\s\S]*?<\/script>/g, '');

test('flyer briefs round trip with ordered speakers and optional image slots', () => {
  const brief = starterBrief('panel-sample');
  brief.qr = 'upload: registration QR';
  brief.background = 'upload: auditorium backdrop';
  brief.backgroundStyle = 'atmosphere';
  brief.speakers[1].photo = 'upload: Jamie portrait';
  brief.speakers[1].photoOnGradient = true;
  assert.deepEqual(briefFromFragment(briefToFragment(brief)).brief, brief);
  assert.deepEqual(placeholderSlots(brief), [
    { slot: 'qr', label: 'registration QR' },
    { slot: 'background', label: 'auditorium backdrop' },
    { slot: 'speakers[1]', label: 'Jamie portrait' },
  ]);
  assert.equal(validateBriefShape({ ...brief, qr: 42 }).ok, false);
  assert.equal(validateBriefShape({ ...brief, background: 42 }).ok, false);
  assert.equal(validateBriefShape({ ...brief, backgroundStyle: 'glass' }).ok, false);
  assert.equal(validateBriefShape({ ...brief, title: ['bad'] }).ok, false);
  assert.equal(validateBriefShape({ ...brief, speakers: [{ name: 'Jamie', photo: 42 }] }).ok, false);
  assert.equal(validateBriefShape({ ...brief, speakers: [{ name: 'Jamie', photoOnGradient: 'yes' }] }).ok, false);
});

test('both profiles render up to six ordered speakers and refuse a seventh', () => {
  for (const id of ['ieee-master', 'ieee-sri-lanka-section']) {
    const profile = getProfile(id);
    const brief = { ...starterBrief('panel-sample'), profile: id };
    brief.speakers = Array.from({ length: MAX_FLYER_SPEAKERS }, (_, i) => ({ name: 'Speaker ' + (i + 1) }));
    assert.deepEqual(checkBrief(brief, profile).refusals, []);
    // Concepts draw no speaker lineup (and are not offered for one): the classic treatments.
    for (const treatment of profile.treatments.flyer.event.filter((t) => !t.concept)) {
      for (const size of ['story', 'post']) {
        const { html } = buildPiece({ brief, profile, treatment: treatment.id, size });
        assert.equal((html.match(/<li class="panel-speaker">/g) ?? []).length, 6);
        assert.match(stripTags(html), /Speaker 1[\s\S]*Speaker 6/);
      }
    }
    brief.speakers.push({ name: 'Speaker 7' });
    assert.match(checkBrief(brief, profile).refusals.join('; '), /at most 6/);
  }
});

test('speaker rosters adapt layout for 1 to 6 speakers, promote a lead on 3 or 5, and fall back to monograms', () => {
  const section = getProfile('ieee-sri-lanka-section');
  const master = getProfile('ieee-master');

  // 3 speakers with a Moderator at index 0 promotes the lead card
  const leadBrief = {
    ...starterBrief('panel-sample'),
    profile: 'ieee-sri-lanka-section',
    speakers: [
      { name: 'Prof. Nimal Silva', role: 'Moderator', affiliation: 'IEEE Sri Lanka Section' },
      { name: 'Dr. Kavindi Perera', role: 'Panelist', affiliation: 'University of Moratuwa', photoOnGradient: true },
      { name: 'Roshan Dias', role: 'Panelist', affiliation: 'SLASSCOM' },
    ],
  };
  const assets = {
    speakers: [
      { src: 'blob:lead', width: 600, height: 800, cutout: true },
      { src: 'blob:framed', width: 800, height: 800, cutout: false, focal: { x: 0.5, y: 0.25 } },
      null,
    ],
  };
  const built = buildPiece({ brief: leadBrief, profile: section, treatment: 'navy', size: 'post', assets });
  assert.match(built.html, /roster-3 roster-lead has-faces/);
  assert.match(built.html, /sp-stage sp-excom/);
  assert.match(built.html, /sp-stage sp-framed/);
  assert.match(built.html, /sp-stage sp-monogram[^>]*><span>RD<\/span>/);
  assert.match(built.html, /<span class="first">Prof\. Nimal<\/span> <span class="last">Silva<\/span>/);

  // 5 speakers without a lead role keeps a balanced non-lead 5-speaker grid
  const fiveBrief = {
    ...starterBrief('panel-sample'),
    profile: 'ieee-master',
    speakers: Array.from({ length: 5 }, (_, i) => ({ name: `Panelist ${i + 1}`, role: 'Speaker' })),
  };
  const masterBuilt = buildPiece({
    brief: fiveBrief,
    profile: master,
    treatment: 'feature',
    size: 'story',
    assets: { speakers: [{ src: 'blob:m1', width: 800, height: 800, cutout: false }] },
  });
  const masterMain = masterBuilt.html.slice(masterBuilt.html.indexOf('<main'));
  assert.match(masterMain, /roster-5 has-faces panel-dense/);
  assert.doesNotMatch(masterMain, /roster-lead/);
  assert.match(masterMain, /sp-stage sp-photo/);
  assert.doesNotMatch(masterMain, /sp-excom/);
});

test('panel flyers and background visuals stay PDF-safe across both profiles and modes', () => {
  const bgAsset = {
    src: 'blob:raw-scene',
    width: 1600,
    height: 1066,
    focal: { x: 0.4, y: 0.3 },
    tones: {
      sectionNavy: 'blob:tone-sl-navy',
      sectionLight: 'blob:tone-sl-light',
      masterDark: 'blob:tone-m-dark',
      masterBlue: 'blob:tone-m-blue',
      masterLight: 'blob:tone-m-light',
    },
  };
  for (const id of ['ieee-master', 'ieee-sri-lanka-section']) {
    const profile = getProfile(id);
    for (const backgroundStyle of ['auto', 'atmosphere', 'banner']) {
      const brief = {
        ...starterBrief('panel-sample'),
        profile: id,
        backgroundStyle,
      };
      // Concepts draw no speaker lineup (and are not offered for one): the classic treatments.
    for (const treatment of profile.treatments.flyer.event.filter((t) => !t.concept)) {
        for (const size of ['post', 'story']) {
          const { html } = buildPiece({
            brief,
            profile,
            treatment: treatment.id,
            size,
            assets: {
              background: bgAsset,
              speakers: brief.speakers.map((_, i) => ({ src: `blob:sp-${i}`, width: 600, height: 600, cutout: true })),
            },
          });
          const body = BODY(html);
          assert.doesNotMatch(body, /rgba\(|hsla\(|opacity\s*:|filter\s*:|backdrop-filter|mask-image|mix-blend-mode|text-shadow|transparent/i);
          if (backgroundStyle === 'banner') {
            assert.match(body, /<figure class="[^"]*banner/);
            assert.match(body, /blob:raw-scene/);
          } else if (backgroundStyle === 'atmosphere') {
            assert.match(body, /class="deco bg-backdrop\b/);
            assert.match(body, /blob:tone-/);
          } else {
            assert.match(body, /has-bg bg-mode-(atmosphere|banner)/);
          }
          if (id === 'ieee-master') {
            assert.doesNotMatch(body, /#0F6092|#0A4A75|#011F32|#2EA3F2/i);
          }
        }
      }
    }
  }
});

test('background images render cleanly on event, award, poster, linkedin and slide templates', () => {
  const bg = {
    src: 'blob:venue-photo',
    width: 1600,
    height: 1000,
    tones: {
      sectionNavy: 'blob:t-sn',
      sectionLight: 'blob:t-sl',
      masterDark: 'blob:t-md',
      masterBlue: 'blob:t-mb',
      masterLight: 'blob:t-ml',
    },
  };
  const cases = [
    { piece: 'flyer', template: 'event', profile: 'ieee-sri-lanka-section', treatment: 'navy', size: 'post', title: 'Summit', date: '10 May 2026', venue: 'Colombo' },
    { piece: 'flyer', template: 'event', profile: 'ieee-sri-lanka-section', treatment: 'light', size: 'post', title: 'Summit', date: '10 May 2026', venue: 'Colombo' },
    { piece: 'flyer', template: 'award', profile: 'ieee-master', treatment: 'hero', size: 'post', award: 'Best Branch Award', recipient: 'University of Moratuwa', year: '2026' },
    { piece: 'poster', template: 'event', profile: 'ieee-sri-lanka-section', treatment: 'light', size: 'a4', title: 'Forum', date: '12 May 2026', venue: 'Colombo' },
    { piece: 'linkedin', template: 'event', profile: 'ieee-master', treatment: 'feature', size: 'card', title: 'Workshop', date: '15 May 2026', venue: 'Kandy' },
    { piece: 'linkedin', template: 'announcement', profile: 'ieee-sri-lanka-section', treatment: 'light', size: 'card', headline: 'Calls open', body: 'Submit papers by Friday.' },
    { piece: 'slide', template: 'talk', profile: 'ieee-sri-lanka-section', treatment: 'navy', size: 'slide', title: 'Grid resilience', speakers: [{ name: 'Dr. A. Perera' }], event: 'SLSYWC', date: '12 May 2026' },
  ];
  for (const c of cases) {
    const { treatment, size, ...brief } = c;
    const profile = getProfile(brief.profile);
    const { html } = buildPiece({ brief, profile, treatment, size, assets: { background: bg } });
    assert.match(html, /has-bg/);
    assert.doesNotMatch(BODY(html), /rgba\(|opacity\s*:|filter\s*:|mask-image|transparent/i);
  }
});

test('speaker protocol order ranks chairs and moderators first, then professors, then doctors', () => {
  const unordered = [
    { name: 'Roshan Dias', role: 'Panelist' },
    { name: 'Dr. Kavindi Perera', role: 'Panelist' },
    { name: 'Prof. Nimal Silva', role: 'Panelist' },
    { name: 'Eng. Amila Fernando', role: 'Moderator' },
  ];
  assert.equal(speakerOrderRank(unordered[3]), 0);
  assert.equal(speakerOrderRank(unordered[2]), 1);
  assert.equal(speakerOrderRank(unordered[1]), 2);
  assert.equal(speakerOrderRank(unordered[0]), 3);
  assert.equal(speakersOutOfProtocol(unordered), true);

  const ordered = sortSpeakersByProtocol(unordered);
  assert.deepEqual(ordered.map((s) => s.name), [
    'Eng. Amila Fernando',
    'Prof. Nimal Silva',
    'Dr. Kavindi Perera',
    'Roshan Dias',
  ]);
  assert.equal(speakersOutOfProtocol(ordered), false);

  const section = getProfile('ieee-sri-lanka-section');
  const brief = { ...starterBrief('panel-sample'), profile: 'ieee-sri-lanka-section', speakers: unordered };
  const res = checkBrief(brief, section);
  assert.deepEqual(res.refusals, []);
  assert.match(res.warnings.join('; '), /Section protocol lists/i);

  const master = getProfile('ieee-master');
  const loraBrief = { ...starterBrief('flyer'), profile: 'ieee-master', font: 'lora', title: 'Tech Summit', date: '10 May 2026', venue: 'Colombo' };
  const loraRes = checkBrief(loraBrief, master);
  assert.deepEqual(loraRes.refusals, []);
  assert.match(loraRes.warnings.join('; '), /Lora/i);
});

