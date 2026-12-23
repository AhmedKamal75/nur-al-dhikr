/**
 * tests/highlight-fold.test.js - (v5.17.329, C105)
 *
 * The search matched through a folded string and the highlight marked a literal
 * one, so a row the index found could render with nothing marked in it: «بقره»
 * could not mark «البقرة» (ta marbuta folded for the search, not for the mark),
 * and a vocalized row matched an unvocalized query and showed no mark at all.
 * `highlightMatch` now folds both sides with the same rule the search uses and
 * draws the mark on the raw span it maps back to.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  highlightMatch,
  excerptAround,
  foldWithOffsets,
  normalizeSearch,
  stripQuranAnnotations,
} from '../js/core/utils.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test('a vocalized row plus an unvocalized query still produces a mark', () => {
  // «الرحمن» against «الرَّحْمَٰنِ» is the root-expansion tier, not the literal
  // one (U+0670 supplies a written alef, so the letters differ); the same row
  // without the superscript alef is a literal match and must mark.
  const row = 'الرَّحْمَنِ الرَّحِيمِ';
  const query = normalizeSearch('الرحمن');
  const html = highlightMatch(row, [query]);
  assert.ok(html.includes('<mark>'), `no mark in: ${html}`);
  assert.ok(
    html.startsWith('<mark>الرَّحْمَن'),
    `the mark does not cover the raw span: ${html.slice(0, 60)}`
  );
});

test('ta marbuta folds for the mark the way it folds for the search', () => {
  const html = highlightMatch('سورة البقرة', ['بقره']);
  // The mark covers the query span inside the word, and it is the raw text.
  assert.equal(html, 'سورة ال<mark>بقرة</mark>');
});

test('the Latin path is unchanged: case-insensitive, escaped, no folding surprises', () => {
  assert.equal(highlightMatch('Hello World', ['world']), 'Hello <mark>World</mark>');
  assert.equal(highlightMatch('a < b & c', ['b']), 'a &lt; <mark>b</mark> &amp; c');
  assert.equal(highlightMatch('Hello', ['xyz']), 'Hello');
  assert.equal(highlightMatch('ABC', ['abc']), '<mark>ABC</mark>');
});

test('overlapping terms produce one merged mark, not nested ones', () => {
  assert.equal(highlightMatch('البقرة', ['البقرة', 'بقره']), '<mark>البقرة</mark>');
});

test('foldWithOffsets maps every folded character back to a raw index', () => {
  const source = 'الرَّحْمَٰن';
  const { folded, offsets } = foldWithOffsets(source);
  assert.equal(offsets.length, folded.length);
  assert.equal(folded, normalizeSearch(stripQuranAnnotations(source)));
  for (const i of offsets) {
    assert.ok(i >= 0 && i < source.length, `offset ${i} outside the raw text`);
  }
});

test('the mark folds exactly what the Quran search folds', () => {
  // The rule the search runs on a Quranic row: stripQuranAnnotations() then
  // normalizeSearch(). A mark that folds less than that cannot land on the row
  // the search found - the Uthmani sukun (U+06E1) and the annotation ranges sit
  // outside the plain diacritic block.
  const row = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
  assert.equal(foldWithOffsets(row).folded, normalizeSearch(stripQuranAnnotations(row)));
  assert.ok(highlightMatch(row, ['الرحيم']).includes('<mark>'), 'no mark on a Uthmani row');
  // U+0670 supplements a written alef in this source; the search substitutes
  // it, so the mark must too.
  assert.equal(highlightMatch('عَٰلَمِينَ', ['عالمين']), '<mark>عَٰلَمِين</mark>َ');
});

test('excerptAround keeps the match visible instead of cutting at the head', () => {
  const text = `${'كلمة '.repeat(60)}الرحمن${' كلمة'.repeat(40)}`;
  const out = excerptAround(text, ['الرحمن'], 220);
  assert.ok(out.length <= 240, `excerpt is ${out.length} characters`);
  assert.ok(out.includes('الرحمن'), 'the excerpt cut the match out of itself');
});

test('every module that renders search terms marks them with highlightMatch', () => {
  const allowed = new Map([
    ['js/views/roots.js', 'marks a root-aware split of one word; the split is the match'],
    ['js/views/tajweedPracticeView.js', 'marks a tajweed rule span by offsets, not a search term'],
  ]);
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith('.js')) files.push(full);
    }
  };
  walk(path.join(root, 'js/views'));
  walk(path.join(root, 'js/ui'));

  const problems = [];
  for (const file of files) {
    const rel = path.relative(root, file);
    const src = readFileSync(file, 'utf8');
    const mentionsTerms = /\bterms\b/.test(src);
    const usesMark = src.includes('<mark>');
    if (!mentionsTerms && !usesMark) continue;
    if (src.includes('highlightMatch(')) continue;
    // Handing the terms to the card renderer is the other sanctioned route:
    // js/ui/card.js is the module that marks, and it calls highlightMatch().
    if (/\bhighlight\s*:\s*terms\b/.test(src)) continue;
    // A filter that folds both the query and the haystack matches through the
    // same rule and renders no mark at all - nothing to get out of step.
    if ((src.match(/normalizeSearch\(/g) || []).length >= 2) continue;
    if (allowed.has(rel)) continue;
    problems.push(`${rel}: renders or mentions search terms without highlightMatch()`);
  }
  assert.deepEqual(problems, []);
});
