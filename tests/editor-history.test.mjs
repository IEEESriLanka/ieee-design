// The studio editor's state: a history of briefs for undo and redo, and reading and writing a
// brief by the paths the templates tag (data-edit, tests/edit-tags.test.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHistory } from '../studio/editor/history.js';
import { getPath, setPath, slotOf } from '../studio/editor/paths.js';

test('undo returns the previous brief and redo the next', () => {
  const h = createHistory({ title: 'A' });
  h.push({ title: 'B' });
  h.push({ title: 'C' });
  assert.deepEqual(h.undo(), { title: 'B' });
  assert.deepEqual(h.undo(), { title: 'A' });
  assert.equal(h.undo(), null);
  assert.deepEqual(h.redo(), { title: 'B' });
  assert.deepEqual(h.current(), { title: 'B' });
  assert.equal(h.canUndo(), true);
  assert.equal(h.canRedo(), true);
});

test('typing pushes with the same coalesce key merge into one undo step', () => {
  let now = 1000;
  const h = createHistory({ title: '' }, { now: () => now });
  h.push({ title: 'R' }, { coalesce: 'title' });
  now += 300;
  h.push({ title: 'Ro' }, { coalesce: 'title' });
  now += 300;
  h.push({ title: 'Rob' }, { coalesce: 'title' });
  assert.deepEqual(h.undo(), { title: '' });
  // A pause longer than the window starts a new step.
  h.redo();
  now += 5000;
  h.push({ title: 'Robo' }, { coalesce: 'title' });
  assert.deepEqual(h.undo(), { title: 'Rob' });
});

test('a push after undo drops the redo branch', () => {
  const h = createHistory({ n: 1 });
  h.push({ n: 2 });
  h.undo();
  h.push({ n: 3 });
  assert.equal(h.canRedo(), false);
  assert.deepEqual(h.undo(), { n: 1 });
});

test('history keeps its own copies: changing a brief after pushing it changes nothing', () => {
  const brief = { speakers: [{ name: 'A' }] };
  const h = createHistory(brief);
  brief.speakers[0].name = 'B';
  assert.equal(h.current().speakers[0].name, 'A');
  const out = h.current();
  out.speakers[0].name = 'C';
  assert.equal(h.current().speakers[0].name, 'A');
});

test('the history stops at its limit, dropping the oldest steps', () => {
  const h = createHistory({ n: 0 }, { limit: 3 });
  for (let n = 1; n <= 5; n++) h.push({ n });
  assert.deepEqual(h.undo(), { n: 4 });
  assert.deepEqual(h.undo(), { n: 3 });
  assert.deepEqual(h.undo(), { n: 2 });
  assert.equal(h.undo(), null);
});

test('getPath reads speakers[1].name and highlights[0]', () => {
  const b = { speakers: [{ name: 'A' }, { name: 'B' }], highlights: ['x', 'y'] };
  assert.equal(getPath(b, 'speakers[1].name'), 'B');
  assert.equal(getPath(b, 'highlights[0]'), 'x');
  assert.equal(getPath(b, 'title'), undefined);
  assert.equal(getPath(b, 'speakers[4].name'), undefined);
});

test('setPath writes speakers[1].name and deletes title when set to ""', () => {
  const b = { title: 'T', speakers: [{ name: 'A' }, { name: 'B' }] };
  const next = setPath(b, 'speakers[1].name', 'Beta');
  assert.equal(next.speakers[1].name, 'Beta');
  assert.equal(b.speakers[1].name, 'B', 'the original is left alone');
  const cleared = setPath(next, 'title', '');
  assert.equal('title' in cleared, false);
  assert.equal(setPath(b, 'highlights[0]', 'New').highlights[0], 'New');
});

test('setPath on a list item set to "" removes the item', () => {
  const b = { highlights: ['a', 'b', 'c'] };
  assert.deepEqual(setPath(b, 'highlights[1]', '').highlights, ['a', 'c']);
  assert.equal('highlights' in setPath({ highlights: ['a'] }, 'highlights[0]', ''), false);
});

test("slotOf('speakers[0].photo') is image and slotOf('highlights[2]') is list-item", () => {
  assert.equal(slotOf('speakers[0].photo'), 'image');
  assert.equal(slotOf('photo'), 'image');
  assert.equal(slotOf('logo'), 'image');
  assert.equal(slotOf('partners[2]'), 'image');
  assert.equal(slotOf('highlights[2]'), 'list-item');
  assert.equal(slotOf('speakers[1].name'), 'text');
  assert.equal(slotOf('title'), 'text');
});
