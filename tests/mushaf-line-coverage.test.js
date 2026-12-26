/**
 * tests/mushaf-line-coverage.test.js — every token of every verse reaches the
 * page, exactly once.
 *
 * The grid (data/mushaf/lines.json) names, per printed line, which words of
 * which ayahs sit on it, and the reader slices each verse's text by raw token
 * from those names. Two things can go wrong between the two, and both are
 * silent on screen:
 *
 *   - a range that does not resolve (null) removes a whole slice, so an ayah's
 *     words simply are not on the page. 37:130 did that: the grid numbers four
 *     words and the reader's unit model had three, so the verse rendered as
 *     nothing on page 451;
 *   - a slice that begins and ends on its words leaves the standalone waqf,
 *     pause and hizb marks that fall between two slices owned by neither, so
 *     the page drops a mark the text carries. 708 marks were missing that way
 *     across the 604 pages, at line breaks and before a verse's first word.
 *
 * mushaf-lines.test.js checks the grid against the page data (words, order,
 * line counts). This checks the other half: the conversion the reader actually
 * runs, over the whole corpus, counting tokens rather than trusting that the
 * ranges look right.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { unitRangeToTokens, unitCount, rawTokens } from '../js/domain/mushafLineRanges.js';

const grid = JSON.parse(readFileSync('data/mushaf/lines.json', 'utf8')).pages;
const PAGES = Object.keys(grid).sort((a, b) => Number(a) - Number(b));

/** "s:a" -> { text, page } for every verse in the corpus, read from the pages. */
function corpus() {
  const verses = new Map();
  for (const p of PAGES) {
    const doc = JSON.parse(readFileSync(`data/mushaf/${p}.json`, 'utf8'));
    for (const ch of doc.chapters) {
      for (const v of ch.verses) {
        const key = `${Number(ch.number)}:${Number(v.number)}`;
        if (!verses.has(key)) verses.set(key, { text: v.text, page: p });
      }
    }
  }
  return verses;
}

test('every grid range resolves, and every token of every verse is rendered once', () => {
  const verses = corpus();
  assert.equal(verses.size, 6236, 'the corpus is 6,236 verses');

  const unresolved = [];
  const covered = new Map(); // "s:a" -> Int32Array of per-token counts
  const seen = new Set();

  for (const p of PAGES) {
    for (const row of grid[p]) {
      for (const [s, a, from, to] of row.r || []) {
        const key = `${Number(s)}:${Number(a)}`;
        const verse = verses.get(key);
        assert.ok(verse, `page ${p} line ${row.n} names ${key}, which the corpus does not have`);
        seen.add(key);
        const n = rawTokens(verse.text).length;
        if (!covered.has(key)) covered.set(key, new Int32Array(n));
        const counts = covered.get(key);
        const bounds = unitRangeToTokens(verse.text, from, to);
        if (!bounds) {
          unresolved.push(
            `page ${p} line ${row.n} ${key} units ${from}-${to} of ${unitCount(verse.text)}`
          );
          continue;
        }
        for (let i = bounds.from; i <= bounds.to; i += 1) counts[i] += 1;
      }
    }
  }

  const dropped = [];
  const doubled = [];
  for (const [key, counts] of covered) {
    const raw = rawTokens(verses.get(key).text);
    counts.forEach((c, i) => {
      if (c === 0) dropped.push(`${key} token ${i} ${JSON.stringify(raw[i])}`);
      if (c > 1) doubled.push(`${key} token ${i} ${JSON.stringify(raw[i])} x${c}`);
    });
  }
  const unplaced = [...verses.keys()].filter((k) => !seen.has(k));

  assert.deepEqual(
    unresolved,
    [],
    `${unresolved.length} grid range(s) do not resolve — those words are on no page:\n${unresolved.slice(0, 10).join('\n')}`
  );
  assert.deepEqual(
    dropped,
    [],
    `${dropped.length} token(s) never reach a page:\n${dropped.slice(0, 10).join('\n')}`
  );
  assert.deepEqual(
    doubled,
    [],
    `${doubled.length} token(s) render more than once:\n${doubled.slice(0, 10).join('\n')}`
  );
  assert.deepEqual(unplaced, [], `${unplaced.length} verse(s) are on no grid line`);
});

test('the split verse that used to vanish renders, and its mark at the break does too', () => {
  // 37:130 is the verse the grid counts four words in; the reader used to see
  // three units, fail to resolve the range, and draw nothing.
  const text = 'سَلَـٰمٌ عَلَىٰٓ إِلْ يَاسِينَ';
  assert.equal(unitCount(text), 4, 'the grid numbers four words here');
  assert.deepEqual(unitRangeToTokens(text, 1, 4), { from: 0, to: 3, first: true, last: true });
});

test('a mark between two slices belongs to the slice that ends before it', () => {
  // 2:255 carries ۚ after حِفْظُهُمَا; the line break falls right after it, and
  // the mark used to be rendered by neither slice.
  const verse = corpus().get('2:255');
  const raw = rawTokens(verse.text);
  const markAt = raw.indexOf('ۚ');
  assert.ok(markAt > 0, 'the verse carries the mark in its text');
  const counts = new Int32Array(raw.length);
  for (const row of grid[verse.page]) {
    for (const [s, a, from, to] of row.r || []) {
      if (`${Number(s)}:${Number(a)}` !== '2:255') continue;
      const b = unitRangeToTokens(verse.text, from, to);
      for (let i = b.from; i <= b.to; i += 1) counts[i] += 1;
    }
  }
  assert.equal(counts[markAt], 1, 'the mark is on the page exactly once');
  assert.ok(
    counts.every((c) => c === 1),
    `every token of 2:255 is rendered once; got ${[...counts].join('')}`
  );
});
