import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relative } from 'node:path';
import { loadCatalog, GOLDENS, PIECE_SIZES } from '../scripts/catalog.mjs';
import { APPROVALS_HEADER, isApproved, parseApprovals, readApprovals } from '../scripts/approvals.mjs';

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
    assert.equal(e.key, `${e.piece}/${e.profile}/${e.template}-${e.treatment}-${e.size}`);
    assert.equal(relative(GOLDENS, e.golden).split('\\').join('/'), `${e.piece}/${e.profile}/${e.template}-${e.treatment}-${e.size}.png`);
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
