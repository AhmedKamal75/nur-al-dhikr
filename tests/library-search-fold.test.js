/**
 * tests/library-search-fold.test.js - (C106)
 *
 * The library index was built with the plain normalizer over Uthmani-marked
 * text, so marks outside the diacritic block survived into the index and the
 * reader's bare word was not a substring of what the index held: «الرحمن»
 * missed 14 items that visibly contain it, and «بسم» missed 14 more.
 *
 * C106c is the part that makes this a card rather than a one-line fix: the
 * Qur'an corpus and the library corpus need OPPOSITE treatment of U+0670, and
 * unifying the two normalizers looks like tidying and passes every test a
 * tidy-minded person would think to run. The first two tests here are the ones
 * that fail when someone unifies them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  normalizeSearch,
  normalizeLibrarySearch,
  stripLibraryAnnotations,
  stripQuranAnnotations,
} from '../js/core/utils.js';

const root = path.resolve(import.meta.dirname, '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

const MARKS = /[\u0610-\u061A\u064B-\u0652\u0653-\u0655\u0670\u0674\u06D6-\u06ED\u06DD]/g;
const bare = (s) => String(s).replace(MARKS, '');

test('C106c: the library deletes U+0670 and the Quran substitutes it', () => {
  // The library writes the alef as the small-high mark: هذا, إله, على.
  const libraryRow = 'هٰذَا';
  assert.equal(normalizeLibrarySearch(libraryRow), 'هذا', 'the library fold must keep this word');
  assert.equal(
    normalizeSearch(stripQuranAnnotations(libraryRow)),
    'هاذا',
    'the Quran fold substitutes, which is wrong for the library - this assertion is the card'
  );

  // And the Quran's own case, where substitution is the correct half.
  const quranRow = 'عَٰلَمِينَ';
  assert.equal(normalizeSearch(stripQuranAnnotations(quranRow)), 'عالمين');
  assert.equal(
    normalizeLibrarySearch(quranRow),
    'علمين',
    'the library fold deletes, which is wrong for the Quran - the other half of the same card'
  );
});

test('C106c: both folds still strip the annotation marks the plain normalizer leaves', () => {
  const uthmani = 'بِسۡمِ ٱللَّهِ';
  assert.ok(normalizeSearch(uthmani).includes('\u06E1'), 'the plain fold leaves the Uthmani sukun');
  assert.ok(!normalizeLibrarySearch(uthmani).includes('\u06E1'), 'the library fold strips it');
  assert.equal(normalizeLibrarySearch(uthmani), normalizeSearch(stripLibraryAnnotations(uthmani)));
});

/** Every Arabic item in the eight library corpora. */
function libraryItems() {
  const out = [];
  for (const file of fs.readdirSync(path.join(root, 'data'))) {
    if (!file.endsWith('.json') || file.endsWith('.gz')) continue;
    let doc;
    try {
      doc = readJson(`data/${file}`);
    } catch {
      continue;
    }
    const cats = doc?.categories;
    if (!Array.isArray(cats)) continue;
    for (const cat of cats) {
      for (const item of cat.items || []) {
        if (item?.arabic) out.push({ file, id: item.id, arabic: item.arabic });
      }
    }
  }
  return out;
}

test('every library item is findable by a bare word from its own text', () => {
  const items = libraryItems();
  assert.ok(items.length > 500, `expected the library corpora, found ${items.length} items`);

  const misses = [];
  for (const item of items) {
    const words = bare(item.arabic)
      .split(/[^\p{L}\p{M}]+/u)
      .filter((w) => w.length >= 3);
    if (!words.length) continue;
    const hay = normalizeLibrarySearch(item.arabic);
    // The property is "some bare word from this item finds this item": a row
    // whose own vocabulary cannot reach it is a row the reader cannot find.
    if (!words.some((w) => hay.includes(normalizeLibrarySearch(w)))) {
      misses.push(`${item.file} ${item.id}: ${words[0]}`);
    }
  }
  assert.deepEqual(
    misses.slice(0, 10),
    [],
    `${misses.length} library items are unfindable by their own words`
  );
});

test('every hadith is findable by a bare word from its own text', () => {
  const dir = path.join(root, 'data/hadith');
  let checked = 0;
  const misses = [];
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.json') || file.endsWith('.gz')) continue;
    const doc = readJson(`data/hadith/${file}`);
    const rows = doc?.hadiths || doc?.items || (Array.isArray(doc) ? doc : []);
    for (const row of rows) {
      const arabic = row?.ar || row?.arabic || row?.text_ar || row?.textAr;
      if (!arabic) continue;
      checked += 1;
      const words = bare(arabic)
        .split(/[^\p{L}\p{M}]+/u)
        .filter((w) => w.length >= 4);
      if (!words.length) continue;
      const hay = normalizeLibrarySearch(arabic);
      if (!words.some((w) => hay.includes(normalizeLibrarySearch(w)))) {
        misses.push(`${file} ${row.n ?? row.id ?? row.number ?? '?'}`);
      }
    }
  }
  assert.ok(checked > 1000, `expected the hadith corpus, found ${checked} rows`);
  assert.deepEqual(
    misses.slice(0, 10),
    [],
    `${misses.length} hadith rows are unfindable by their own words`
  );
});

test('the index and the query both use the library fold, end to end', async () => {
  // The property above proves the fold is right; this proves the search module
  // uses it. Without this, reverting search.js to normalizeSearch leaves the
  // suite green while the reader's searches miss again.
  const { buildIndex, search } = await import('../js/domain/search.js');
  const uthmani = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
  buildIndex({
    probe: {
      item: { id: 'probe', arabic: uthmani, title: { en: 'Probe', ar: 'اختبار' } },
      category: null,
      document: null,
    },
  });
  assert.equal(search('الرحيم').length, 1, 'the reader typed a bare word and the index missed it');
  assert.equal(search('بسم').length, 1, 'the Uthmani sukun still blocks a bare word');
});
