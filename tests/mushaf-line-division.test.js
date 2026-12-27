/**
 * tests/mushaf-line-division.test.js — the committed grid is what the build
 * produces from the print's own division, and the two numberings stay apart.
 *
 * The grid has two numbers in it and they are not the same number:
 *
 *   - the layout's word IDS count PRINTED words;
 *   - a range in the grid names WRITTEN word tokens.
 *
 * 37:130 «إِلْ يَاسِينَ» is one printed word written as two pieces, so the id
 * sequence carries it once while the grid numbers it 3 and 4. Two builds each
 * collapsed the pair into one numbering and broke the other half: one kept the
 * boundaries and dropped «يَاسِينَ» from the page, the next restored the word
 * by lengthening the sequence by one and moved every boundary from page 451
 * onward a word early (154 pages, 2,069 lines). Neither build could see it,
 * because nothing compared the file on disk to a fresh build.
 *
 * This test is that comparison. It fails if the data drifts from the builder,
 * if the builder drifts from the print's ids, or if the pair is numbered as one
 * thing again.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildGrid, OUT, ANDROID_OUT } from '../scripts/build-mushaf-lines.mjs';

const build = buildGrid();

test('the committed grid is a fresh build of the print division', () => {
  assert.equal(
    readFileSync(OUT, 'utf8'),
    build.body,
    'data/mushaf/lines.json is not what scripts/build-mushaf-lines.mjs produces'
  );
  assert.equal(
    readFileSync(ANDROID_OUT, 'utf8'),
    build.body,
    'the android copy is not what scripts/build-mushaf-lines.mjs produces'
  );
});

test('the id sequence is one id per printed word', () => {
  // The layout's ids run 1..lastId, so a sequence of a different length means
  // every boundary after the first disagreement is read against the wrong word.
  assert.equal(build.seqLength, build.lastId);
  assert.equal(build.lastId, 83668);
});

test('37:130 is one printed word and two written tokens', () => {
  assert.deepEqual(build.grid.groups['37:130'], [
    [1, 1],
    [2, 2],
    [3, 4],
  ]);
  // Page 451 line 2: 37:129 to its end, all four tokens of 37:130, and the
  // first word of 37:131. The printed page ends that line at «إِنَّا», which it
  // can only do if «إِلْ يَاسِينَ» counts once in the layout.
  const row = build.grid.pages['451'].find((r) => r.n === 2);
  assert.deepEqual(row.r, [
    [37, 129, 1, 4],
    [37, 130, 1, 4],
    [37, 131, 1, 1],
  ]);
});

test('the two lines checked against the printed page carry the print words', () => {
  // Page 538 line 1 of the Madinah print ends «ثُمَّ ٱسْتَوَىٰ»: ten words of
  // 57:4. Page 550 line 1 ends «وَٱلْيَوْمَ ٱلـَٔاخِرَ»: twelve words of 60:6.
  assert.deepEqual(build.grid.pages['538'].find((r) => r.n === 1).r, [[57, 4, 1, 10]]);
  assert.deepEqual(build.grid.pages['550'].find((r) => r.n === 1).r, [[60, 6, 1, 12]]);
});
