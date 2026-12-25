/**
 * tests/quran-mushaf-segmentation.test.js — the reader text and the page text
 * must agree on where one word ends and the next begins.
 *
 * WHY THIS EXISTS
 * The app holds the Qur'an twice, for two different jobs:
 *   - data/quran/<surah>.json is the READER text (js/core/config/quran.js
 *     QURAN_SURAH_URL, js/app/quranData.js), which the reader view, search and
 *     share cards draw from;
 *   - data/mushaf/<page>.json is the PAGE text, whose words the line grid
 *     (android/app/src/main/assets/mushaf/lines.json) indexes by word range and
 *     the mushaf page renders.
 * Nothing forced the two to agree. They did not: a reader who opens a verse in
 * the reader and then on its page saw the same words with different word
 * boundaries, because the reader text had joined (and in one place split) words
 * the page keeps apart. Two namespaces that were never meant to disagree, on
 * the one text this app must never look careless about.
 *
 * WHAT IS COMPARED, AND WHY NOTHING ELSE
 * The trees legitimately differ in marks and in hamza / alef-maqsura spelling:
 * the page font needs QPC's marks, the reader uses its own. Comparing strings
 * would fail on 6194 of 6236 verses for reasons that are not defects. WORD
 * SEGMENTATION is the property both trees must share, so marks are stripped and
 * only the number of words per verse is compared. A joined or split word moves
 * that number; a change of marks does not.
 *
 * THE PINNED LIST
 * KNOWN_DISAGREEMENTS below is the exact set of verses whose word counts
 * currently differ, each with [reader, page]. It is a debt register, not a
 * tolerance: the test asserts the observed set equals it exactly, so a SEVENTH
 * verse appearing fails the test and names the verse. When the corpus is
 * corrected the list empties and the test asserts zero, which is the state it
 * should stay in.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;

// Marks that carry no word boundary: harakat, tanween, shadda, sukun, superscript
// alef, waqf signs, tatweel. Stripping them leaves the words themselves.
const MARKS = /[\u064B-\u0652\u0670\u06D6-\u06ED\u0640\u0653-\u0655\u06DF-\u06E8]/g;

// An Arabic letter. A token with none of these is not a word: the page text
// sets the rub el hizb (U+06DE) and pause signs such as U+06DA in their own
// space-separated tokens, and the reader glues the rub el hizb to the first
// word. Counting those tokens as words made 41:47 look like a four-word
// disagreement when the trees differ by one; counting letter-bearing tokens
// agrees with the per-word grammar data on all 6236 verses, which is the
// independent check this metric is held to.
const LETTER = /[\u0621-\u063A\u0641-\u064A\u0671-\u06D3\u06FA-\u06FF]/;

function words(text) {
  return String(text)
    .replace(MARKS, '')
    .split(/\s+/)
    .filter((token) => LETTER.test(token));
}

function readJson(rel) {
  return JSON.parse(readFileSync(ROOT + rel, 'utf8'));
}

/** The reader tree, keyed 'surah:ayah'. */
function readerVerses() {
  const out = new Map();
  for (let surah = 1; surah <= 114; surah += 1) {
    const doc = readJson(`data/quran/${surah}.json`);
    for (const ayah of doc.ayahs) out.set(`${surah}:${ayah.number}`, ayah.text);
  }
  return out;
}

/**
 * The page tree, keyed 'surah:ayah'. A verse can straddle a page break, so the
 * pieces are collected in page order and joined with a space; a boundary that
 * only exists because of the page break is not a word boundary.
 */
function pageVerses() {
  const pieces = new Map();
  for (let page = 1; page <= 604; page += 1) {
    const doc = readJson(`data/mushaf/${page}.json`);
    for (const chapter of doc.chapters) {
      for (const verse of chapter.verses) {
        const key = `${chapter.number}:${verse.number}`;
        if (!pieces.has(key)) pieces.set(key, []);
        pieces.get(key).push(verse.text);
      }
    }
  }
  const out = new Map();
  for (const [key, list] of pieces) out.set(key, list.join(' '));
  return out;
}

/**
 * Verses whose word counts differ between the two trees, as
 * 'surah:ayah': [readerWords, pageWords].
 *
 * The debt is six verses. Five are joins in the reader text (15:7, 27:20,
 * 36:22, 37:164, 41:47), one space each. The sixth, 2:72, is a split - but not
 * by a space: the reader text breaks the word with U+2009 THIN SPACE, which is
 * invisible in most renderings and unfindable by a search for a space. The
 * page keeps the word whole, and the per-word grammar data carries the page's
 * count on all six, so the reader is the only one of our four witnesses that
 * segments this way. Fixing them is a Qur'an-text change and waits for the
 * owner's word; until then this list is the register of what is open.
 *
 * The separator matters as much as the count: a comparison that splits on
 * ASCII space alone cannot see 2:72 and reports five. The second test pins
 * non-ASCII whitespace separately - the count and the separator are two
 * different instruments, and this verse is invisible to one of them.
 */
const KNOWN_DISAGREEMENTS = {
  '2:72': [11, 10],
  '15:7': [7, 8],
  '27:20': [11, 12],
  '36:22': [7, 8],
  '37:164': [5, 6],
  '41:47': [27, 28],
};

describe('reader text and page text agree on word segmentation', () => {
  const reader = readerVerses();
  const page = pageVerses();

  test('both trees cover the same 6236 verses', () => {
    assert.equal(reader.size, 6236, 'reader tree verse count');
    assert.equal(page.size, 6236, 'page tree verse count');
    const missingFromPage = [...reader.keys()].filter((k) => !page.has(k));
    const missingFromReader = [...page.keys()].filter((k) => !reader.has(k));
    assert.deepEqual(missingFromPage, [], 'verses in the reader tree with no page text');
    assert.deepEqual(missingFromReader, [], 'verses in the page tree with no reader text');
  });

  test('no verse disagrees on word segmentation beyond the pinned register', () => {
    const observed = {};
    for (const [key, text] of reader) {
      const readerCount = words(text).length;
      const pageCount = words(page.get(key) ?? '').length;
      if (readerCount !== pageCount) observed[key] = [readerCount, pageCount];
    }
    assert.deepEqual(
      observed,
      KNOWN_DISAGREEMENTS,
      'word segmentation between data/quran and data/mushaf changed. ' +
        'A verse that is not in KNOWN_DISAGREEMENTS has appeared (or a pinned ' +
        'one was fixed and the register not updated). Every entry is a Quran text ' +
        'change and needs the owner, not a quiet edit.'
    );
  });
  test('no verse text carries a non-ASCII whitespace separator', () => {
    const found = {};
    const scan = (tree) => {
      for (const [key, text] of tree) {
        for (const ch of String(text)) {
          if (/\s/.test(ch) && ch !== ' ') {
            const cp = `U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
            if (!found[key]) found[key] = [];
            found[key].push(cp);
          }
        }
      }
    };
    scan(reader);
    scan(page);
    assert.deepEqual(
      found,
      { '2:72': ['U+2009'] },
      'a non-ASCII whitespace character appeared in a verse text, or a pinned one ' +
        'was fixed and the register not updated. A thin space inside a word reads ' +
        'as a word break and hides from every search for a space.'
    );
  });
});
