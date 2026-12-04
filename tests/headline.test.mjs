import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEADLINE_MARK, LONE_WORD_MAX, graphemes, letterCount, shortWord } from '../engine/headline-mark.js';
import * as parts from '../engine/pieces/flyer/parts.js';

const NB = ' ';
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('one helper counts a word for the binding and the check, in graphemes', () => {
  // parts.js re-exports the shared module's own functions, and checks.js and index.js import it
  // directly, never the flyer's parts.
  assert.equal(parts.shortWord, shortWord);
  assert.equal(parts.HEADLINE_MARK, HEADLINE_MARK);
  assert.equal(LONE_WORD_MAX, 6);
  for (const file of ['../engine/checks.js', '../engine/pieces/index.js']) {
    assert.match(read(file), /from '\.{1,2}\/(\.\.\/)?headline-mark\.js'/, file);
    assert.doesNotMatch(read(file), /import \{[^}]*HEADLINE_MARK[^}]*\} from '\.\/flyer\/parts\.js'/, file);
  }
  assert.doesNotMatch(read('../engine/checks.js'), /pieces\/flyer\/parts/);
});

test('Sinhala and Tamil words are counted as a reader counts them', () => {
  // A letter with its vowel sign or virama is one grapheme.
  assert.deepEqual(graphemes('விழா'), ['வி', 'ழா']);
  assert.equal(graphemes('කොළඹ').length, 3);
  assert.equal(graphemes('ශ්‍රී').length, 2);
  for (const [word, n] of [['විශ්වවිද්‍යාලය', 8], ['பல்கலைக்கழகம்', 9], ['උළෙල', 3], ['நிகழ்ச்சி', 5], ['2026,', 4], ['&', 0]]) {
    assert.equal(letterCount(word), n, word);
  }
  assert.equal(shortWord('விழா'), true);
  assert.equal(shortWord('උළෙල'), true);
  assert.equal(shortWord('විශ්වවිද්‍යාලය'), false);
  assert.equal(shortWord('பல்கலைக்கழகம்'), false);
  assert.equal(shortWord('2026'), true);
  assert.equal(shortWord('Volunteer'), false);
  assert.equal(shortWord('&'), false);
});

test('the binding counts in graphemes too, and never splits a cluster', () => {
  // A word of one or two graphemes is bound to the next, however many code points it has.
  assert.ok(parts.bindHeadline('ශ්‍රී ලංකා අංශයේ වාර්ෂික රැස්වීම').startsWith(`ශ්‍රී${NB}ලංකා`));
  // A short last word is bound to the word before it.
  assert.equal(parts.bindHeadline('பல்கலைக்கழக நிகழ்ச்சி விழா'), `பல்கலைக்கழக நிகழ்ச்சி${NB}விழா`);
  // Only spaces change.
  for (const s of ['ශ්‍රී ලංකා අංශයේ වාර්ෂික රැස්වීම', 'பல்கலைக்கழக நிகழ்ச்சி விழா', 'Unit awards 2026']) {
    assert.equal(parts.bindHeadline(s).replaceAll(NB, ' '), s);
  }
});

test('no shared part writes a no-break space as an invisible character', () => {
  for (const file of ['../engine/pieces/flyer/parts.js', '../engine/headline-mark.js', '../engine/checks.js', './linkedin.test.mjs']) {
    assert.ok(!read(file).includes(' '), file);
  }
  assert.equal(parts.wholeDate('Friday, 19 February 2027'), `Friday, 19${NB}February${NB}2027`);
});
