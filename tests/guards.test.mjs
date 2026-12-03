import test from 'node:test';
import assert from 'node:assert/strict';
import { findDashes } from '../scripts/dash-guard.mjs';
import { findSecrets } from '../scripts/secret-guard.mjs';

test('findDashes reports em and en dashes with positions', () => {
  assert.deepEqual(findDashes('ok\nA \u2014 B'), [{ line: 2, column: 3 }]);
  assert.deepEqual(findDashes('12 to 14 May'), []);
  assert.equal(findDashes('a\u2013b').length, 1);
});

test('findSecrets flags tokens and phone numbers, not placeholders', () => {
  assert.equal(findSecrets('KEY="ghp_' + 'a'.repeat(36) + '"', 'x.js').length, 1);
  assert.equal(findSecrets('call +94 77 123 ' + '4567', 'x.md').length, 1);
  assert.equal(findSecrets('KEY="YOUR_KEY_HERE"', 'x.js').length, 0);
});

test('findSecrets ignores digit runs inside hashes and base64', () => {
  assert.equal(findSecrets('sha512-abc1234567890123def', 'x.md').length, 0);
  assert.equal(findSecrets('data:image/png;base64,AAAA1234567890123BBBB', 'x.md').length, 0);
});

test('findSecrets flags literal credential assignments but not placeholders', () => {
  assert.equal(findSecrets('const API_' + 'SECRET = "s3cr3t-value-123";', 'x.js').length, 1);
  assert.equal(findSecrets('const API_SECRET = "replace-with-yours";', 'x.js').length, 0);
});

test('findSecrets skips the phone check for SVG path data but still scans SVG for tokens', () => {
  const path = '<path d="M 10 20 30 ' + '40 50 60 ' + '70 80 90 ' + '100"/>';
  assert.equal(findSecrets(path, 'logo.svg').length, 0);
  assert.equal(findSecrets(path, 'x.md').length, 1);
  assert.equal(findSecrets('<!-- ghp_' + 'a'.repeat(36) + ' -->', 'logo.svg').length, 1);
});

test('findSecrets skips phone check for package-lock.json', () => {
  assert.equal(findSecrets('"size": 12345' + '67890123', 'package-lock.json').length, 0);
});
