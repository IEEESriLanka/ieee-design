import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relative } from 'node:path';
import { loadCatalog, loadDocumentCatalog, loadDeckCatalog, documentGoldens, deckGoldens, hasGolden, GOLDENS, PIECE_SIZES } from '../scripts/catalog.mjs';
import { APPROVALS_HEADER, approvalTemplate, isApproved, parseApprovals, readApprovals } from '../scripts/approvals.mjs';
import { updateGoldens, updateDocumentGoldens, updateDeckGoldens } from '../scripts/goldens-update.mjs';
import { renderEntries } from '../scripts/render-entries.mjs';

test('the catalog lists every flyer treatment of every sample at both sizes', () => {
  const entries = loadCatalog({ piece: 'flyer' });
  assert.ok(entries.length > 0);
  assert.equal(new Set(entries.map((e) => e.key)).size, entries.length, 'keys are unique');
  assert.equal(new Set(entries.map((e) => e.golden)).size, entries.length, 'golden paths are unique');
  for (const profile of ['ieee-master', 'ieee-sri-lanka-section']) {
    for (const template of ['event', 'person', 'award', 'recap']) {
      const mine = entries.filter((e) => e.profile === profile && e.template === template);
      assert.ok(mine.length >= 2 * PIECE_SIZES.flyer.length, `${profile} ${template} has treatments at every size`);
      for (const size of PIECE_SIZES.flyer) {
        assert.ok(mine.some((e) => e.size === size), `${profile} ${template} at ${size}`);
      }
    }
  }
});

test('entry keys and golden paths follow the layout', () => {
  for (const e of loadCatalog()) {
    const suffix = e.sample !== e.template ? `-${e.sample}` : '';
    assert.equal(e.key, `${e.piece}/${e.profile}/${e.template}-${e.treatment}-${e.size}${suffix}`);
    assert.equal(relative(GOLDENS, e.golden).split('\\').join('/'), `${e.piece}/${e.profile}/${e.template}-${e.treatment}-${e.size}${suffix}.png`);
    assert.ok(e.title && e.note);
  }
});

test('the approvals file has the exact header and parses', () => {
  readApprovals(); // throws on a bad header or a malformed row
  const text = `Intro.\n\n${APPROVALS_HEADER}\n|---|---|---|---|---|---|\n| flyer | ieee-master | event | block | 2027-01-05 | Sachintha |\n`;
  const rows = parseApprovals(text);
  assert.deepEqual(rows, [{ piece: 'flyer', profile: 'ieee-master', template: 'event', treatment: 'block', approvedOn: '2027-01-05', by: 'Sachintha' }]);
  assert.equal(isApproved(rows, { piece: 'flyer', profile: 'ieee-master', template: 'event', treatment: 'block', size: 'story' }), true);
  assert.equal(isApproved(rows, { piece: 'flyer', profile: 'ieee-master', template: 'event', treatment: 'feature' }), false);
  assert.throws(() => parseApprovals('| piece | profile |\n|---|---|\n'), /header/);
  assert.throws(() => parseApprovals(`${APPROVALS_HEADER}\n|---|---|---|---|---|---|\n| flyer | x |\n`), /six/);
});

const ROW = (piece, profile, template, treatment) => `| ${piece} | ${profile} | ${template} | ${treatment} | 2027-01-05 | Sachintha |`;
const TABLE = (...rows) => `${APPROVALS_HEADER}\n|---|---|---|---|---|---|\n${rows.join('\n')}\n`;
const flyer = () => loadCatalog({ piece: 'flyer' });
const noRender = () => assert.fail('nothing is approved, so nothing may be rendered');

test('only the run of pipe lines directly under the header counts', () => {
  const real = ROW('flyer', 'ieee-master', 'event', 'block');
  const other = ROW('flyer', 'ieee-master', 'event', 'feature');
  const second = '| piece | profile | template | treatment | rejected on | by |\n|---|---|---|---|---|---|';
  assert.equal(parseApprovals(`${TABLE(real)}\nNot approved yet\n\n${second}\n${other}\n`).length, 1);
  assert.equal(parseApprovals(`${TABLE(real)}\n<!--\n${other}\n-->\n`).length, 1);
  assert.equal(parseApprovals(`${TABLE(real)}\n\n\`\`\`\n${other}\n\`\`\`\n`).length, 1);
  assert.throws(() => parseApprovals(`${APPROVALS_HEADER}\n${real}\n`), /separator/);
});

test('near-miss rows do not approve anything', () => {
  const entries = flyer();
  const near = [
    ROW('flyer', 'ieee-master', 'event', 'feat'), // prefix of a treatment id
    ROW('flyer', 'ieee-master', 'event', 'Feature'), // wrong case
    ROW('Flyer', 'ieee-master', 'event', 'feature'),
    ROW('flyer', 'ieee-master', 'event', 'fea ture'), // whitespace inside a cell
    ROW('flyer', 'ieee-master', 'events', 'feature'),
    ROW('flyer', 'ieee-master-2', 'event', 'feature'),
  ];
  const rows = parseApprovals(TABLE(...near));
  assert.equal(rows.length, near.length);
  assert.equal(entries.filter((e) => isApproved(rows, e)).length, 0);
  const second = '| piece | profile | template | treatment | rejected on | by |\n|---|---|---|---|---|---|';
  const fromSecond = parseApprovals(`${TABLE(ROW('flyer', 'ieee-master', 'event', 'nothing'))}\n\n${second}\n${ROW('flyer', 'ieee-master', 'event', 'feature')}\n`);
  assert.equal(entries.filter((e) => isApproved(fromSecond, e)).length, 0);
});

test('goldens:update writes nothing for unapproved entries and fails on an approved entry the studio refuses', async () => {
  const entries = flyer();
  assert.ok(entries.length > 0);
  const before = entries.filter(hasGolden).length;

  const none = await updateGoldens('flyer', () => {}, { approvals: parseApprovals(TABLE()), render: noRender });
  assert.deepEqual({ written: none.written.length, skipped: none.skipped.length, failed: none.failed.length }, { written: 0, skipped: entries.length, failed: 0 });

  const near = await updateGoldens('flyer', () => {}, { approvals: parseApprovals(TABLE(ROW('flyer', 'ieee-master', 'event', 'feat'))), render: noRender });
  assert.equal(near.written.length, 0);
  assert.equal(near.skipped.length, entries.length);

  // Approved, but the studio writes nothing: listed as failed, no golden written.
  const real = entries[0];
  const refused = await updateGoldens('flyer', () => {}, {
    approvals: parseApprovals(TABLE(ROW(real.piece, real.profile, approvalTemplate(real), real.treatment))),
    render: async () => new Map(),
  });
  assert.equal(refused.written.length, 0);
  assert.ok(refused.failed.includes(real.key));
  assert.equal(entries.filter(hasGolden).length, before, 'no golden file appeared');
});

test('the catalog lists every poster treatment of every sample, at A4, from the registry', () => {
  assert.deepEqual(PIECE_SIZES.poster, ['a4']);
  const entries = loadCatalog({ piece: 'poster' });
  for (const profile of ['ieee-master', 'ieee-sri-lanka-section']) {
    const mine = entries.filter((e) => e.profile === profile);
    assert.ok(mine.length >= 2, profile);
    for (const e of mine) assert.equal(e.key, `poster/${profile}/event-${e.treatment}-a4`);
  }
});

test('the catalog lists every certificate treatment of every template, at A4, from the registry', () => {
  assert.deepEqual(PIECE_SIZES.certificate, ['a4']);
  const entries = loadCatalog({ piece: 'certificate' });
  for (const profile of ['ieee-master', 'ieee-sri-lanka-section']) {
    for (const template of ['participation', 'appreciation', 'award']) {
      const mine = entries.filter((e) => e.profile === profile && e.template === template);
      assert.ok(mine.length >= 2, `${profile} ${template}`);
      for (const e of mine) assert.equal(e.key, `certificate/${profile}/${template}-${e.treatment}-a4`);
    }
  }
});

test('the catalog lists every LinkedIn card treatment of every template, at its one size, from the registry', () => {
  assert.deepEqual(PIECE_SIZES.linkedin, ['card']);
  const entries = loadCatalog({ piece: 'linkedin' });
  for (const profile of ['ieee-master', 'ieee-sri-lanka-section']) {
    for (const template of ['event', 'person', 'award', 'announcement']) {
      const mine = entries.filter((e) => e.profile === profile && e.template === template);
      assert.ok(mine.length >= 2, `${profile} ${template}`);
      for (const e of mine) assert.equal(e.key, `linkedin/${profile}/${template}-${e.treatment}-card`);
    }
  }
});

test('the catalog lists every slide cover treatment at its one size, the speaker-led one too (the samples have a photo)', () => {
  assert.deepEqual(PIECE_SIZES.slide, ['slide']);
  const entries = loadCatalog({ piece: 'slide' });
  assert.deepEqual(entries.map((e) => e.key), [
    'slide/ieee-master/talk-feature-slide', 'slide/ieee-master/talk-glow-slide', 'slide/ieee-master/talk-speaker-slide',
    'slide/ieee-sri-lanka-section/talk-navy-slide', 'slide/ieee-sri-lanka-section/talk-light-slide', 'slide/ieee-sri-lanka-section/talk-speaker-slide',
  ]);
});

test('rendering an entry at a size its piece does not have is refused before anything starts', async () => {
  const [poster] = loadCatalog({ piece: 'poster' });
  await assert.rejects(renderEntries([{ ...poster, size: 'story' }]), /poster\/ieee-master\/event-feature-a4: an A4 poster has no "story" size; use a4/);
  const [card] = loadCatalog({ piece: 'linkedin' });
  await assert.rejects(renderEntries([{ ...card, size: 'post' }]), /linkedin\/ieee-master\/announcement-feature-card: a LinkedIn card has no "post" size; use card/);
  const [slide] = loadCatalog({ piece: 'slide' });
  await assert.rejects(renderEntries([{ ...slide, size: 'card' }]), /slide\/ieee-master\/talk-feature-slide: a slide cover has no "card" size; use slide/);
  const [flyerEntry] = flyer();
  await assert.rejects(renderEntries([{ ...flyerEntry, size: 'a4' }]), /a flyer has no "a4" size; use post or story/);
});

test('loadDocumentCatalog lists all five built document types across both profiles and updateDocumentGoldens skips unapproved entries', async () => {
  const entries = loadDocumentCatalog();
  assert.equal(entries.length, 24, `expected 24 document entries across 5 types and 2 profiles (including A4/A5 programmes), got ${entries.length}`);
  assert.equal(new Set(entries.map((e) => e.key)).size, entries.length, 'document catalog keys are unique');
  for (const profile of ['ieee-master', 'ieee-sri-lanka-section']) {
    for (const docType of ['letter', 'guide', 'report', 'proposal']) {
      const mine = entries.filter((e) => e.profile === profile && e.document === docType);
      assert.equal(mine.length, 2, `${profile} ${docType} should have 2 A4 treatments`);
      for (const e of mine) {
        assert.equal(e.key, `document/${profile}/${docType}-${e.treatment}-a4`);
        assert.equal(e.piece, 'document');
        assert.equal(e.template, docType);
      }
    }
    const progs = entries.filter((e) => e.profile === profile && e.document === 'programme');
    assert.equal(progs.length, 4, `${profile} programme should have 4 entries (2 treatments x A4/A5)`);
    assert.deepEqual([...new Set(progs.map((e) => e.paper))].sort(), ['a4', 'a5']);
  }
  const approvals = readApprovals();
  for (const e of entries.filter((x) => isApproved(approvals, x))) {
    assert.ok(documentGoldens(e).length >= 1, `${e.key} is approved and must have page goldens`);
  }
  const none = await updateDocumentGoldens(() => {}, { approvals: parseApprovals(TABLE()), render: noRender });
  assert.deepEqual({ written: none.written.length, skipped: none.skipped.length, failed: none.failed.length }, { written: 0, skipped: entries.length, failed: 0 });
});

test('loadDeckCatalog lists all showcase slide decks across both profiles and updateDeckGoldens skips unapproved entries', async () => {
  const entries = loadDeckCatalog();
  assert.equal(entries.length, 4, `expected 4 deck entries (2 profiles x 2 treatments), got ${entries.length}`);
  assert.equal(new Set(entries.map((e) => e.key)).size, entries.length, 'deck catalog keys are unique');
  const approvals = readApprovals();
  for (const e of entries.filter((x) => isApproved(approvals, x))) {
    assert.equal(deckGoldens(e).length, 13, `${e.key} is approved and must have 13 slide goldens`);
  }
  const none = await updateDeckGoldens(() => {}, { approvals: parseApprovals(TABLE()), render: noRender });
  assert.deepEqual({ written: none.written.length, skipped: none.skipped.length, failed: none.failed.length }, { written: 0, skipped: entries.length, failed: 0 });
});

test('every catalog entry has a row in docs/approvals.md, as the goldens spec looks it up', () => {
  // goldens.spec.js fails an entry nobody approved; this catches a new listing at npm test,
  // before anyone runs the full goldens suite.
  const approvals = readApprovals();
  const missing = loadCatalog().filter((e) => !isApproved(approvals, e)).map((e) => e.key);
  assert.deepEqual(missing, [], `catalog entries with no approval row: ${missing.join(', ')}`);
});

test('the scene sample lists its classic treatments and the ten event concepts approved on it', () => {
  const scene = loadCatalog({ piece: 'flyer', profile: 'ieee-master' }).filter((e) => e.sample === 'scene');
  assert.deepEqual([...new Set(scene.map((e) => e.treatment))], [
    'feature', 'block', 'calendar', 'spotlight', 'event-pass', 'big-date-dark', 'big-date-light', 'cover-story', 'blueprint', 'route', 'floating-cards', 'photo-cover', 'split',
  ]);
  // The plain event sample still lists every event concept.
  const event = new Set(loadCatalog({ piece: 'flyer', profile: 'ieee-master' }).filter((e) => e.sample === 'event').map((e) => e.treatment));
  for (const id of ['spotlight', 'event-pass', 'big-date-dark', 'big-date-light', 'cover-story', 'blueprint', 'route', 'floating-cards', 'split']) assert.ok(event.has(id), id);
});

test('a -concepts sample lists only concept treatments, and the ordinary award sample still lists the classic ones', () => {
  const entries = loadCatalog({ piece: 'flyer', profile: 'ieee-master' }).filter((e) => e.template === 'award');
  const only = entries.filter((e) => e.sample === 'award-concepts');
  assert.ok(only.length > 0);
  assert.deepEqual([...new Set(only.map((e) => e.treatment))].sort(), ['gallery-wall', 'halo-portrait', 'medal']);
  const ordinary = new Set(entries.filter((e) => e.sample === 'award').map((e) => e.treatment));
  for (const id of ['hero', 'feature', 'roll']) assert.ok(ordinary.has(id), id);
});
