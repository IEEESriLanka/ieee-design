import test from 'node:test';
import assert from 'node:assert/strict';
import { fnv1a32, seedVariant, variantFor } from '../engine/variant.js';

const meta = { id: 'x', concept: true, variants: 4 };

test('fnv1a32 matches the published vectors', () => {
  assert.equal(fnv1a32(''), 0x811c9dc5);
  assert.equal(fnv1a32('a'), 0xe40c292c);
});

test('seedVariant is stable and stays in range', () => {
  const brief = { title: 'Night of Robots', template: 'event', palette: 'teal' };
  assert.equal(seedVariant(brief, 4), seedVariant({ ...brief }, 4));
  for (const v of [1, 2, 4, 7]) {
    const n = seedVariant(brief, v);
    assert.ok(Number.isInteger(n) && n >= 0 && n < v);
  }
});

test('variantFor is null for a treatment that is not a concept', () => {
  assert.equal(variantFor({ variant: 2 }, { id: 'feature' }), null);
});

test('variantFor wraps a set variant and seeds otherwise', () => {
  assert.equal(variantFor({ variant: 5 }, meta), 1);
  const brief = { title: 'T', template: 'event', palette: 'blue' };
  assert.equal(variantFor(brief, meta), seedVariant(brief, 4));
  assert.equal(variantFor({ name: 'N', template: 'person' }, meta), seedVariant({ title: 'N', template: 'person', palette: undefined }, 4));
});

test('a concept meta without variants counts as one variant', () => {
  assert.equal(variantFor({ variant: 3 }, { id: 'x', concept: true }), 0);
});
