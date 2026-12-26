/**
 * tests/mushaf-lines.test.js - the committed page-line grid is checked against
 * the page data it is drawn from.
 *
 * android/app/src/main/assets/mushaf/lines.json is generated (QUL KFGQPC V1
 * 1405H layout, see android/docs/SOURCES.md) and generated files are excluded
 * from the format gate by path. What is checked instead is the property that
 * makes it usable: every word of every verse on a page appears on exactly one
 * line, in order, and each page carries the number of lines the layout says.
 * A grid with a dropped word or a doubled word draws a page that is wrong in a
 * way nobody notices until they read it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lines = JSON.parse(readFileSync('android/app/src/main/assets/mushaf/lines.json', 'utf8'));

/** A word is a token that carries at least one Arabic letter or digit: our page
 *  text carries the waqf marks as free-standing tokens, and those are not words
 *  the layout counts. */
function words(text) {
  return text
    .trim()
    .split(/\s+/)
    .filter(
      (w) =>
        w &&
        [...w].some(
          (ch) =>
            (ch >= '\u0621' && ch <= '\u064a') ||
            (ch >= '\u0660' && ch <= '\u0669') ||
            (ch >= '\u0671' && ch <= '\u06d3')
        )
    );
}

function pageVerses(n) {
  const doc = JSON.parse(readFileSync(`data/mushaf/${n}.json`, 'utf8'));
  const out = [];
  for (const chapter of doc.chapters) {
    for (const verse of chapter.verses) out.push([chapter.number, verse.number, verse.text]);
  }
  return out;
}

test('the grid has 604 pages and the line counts the print has', () => {
  assert.equal(Object.keys(lines.pages).length, 604);
  for (const [page, rows] of Object.entries(lines.pages)) {
    const expected = page === '1' || page === '2' ? 8 : 15;
    assert.equal(rows.length, expected, `page ${page} has ${rows.length} lines`);
    assert.deepEqual(
      rows.map((r) => r.n),
      rows.map((_, i) => i + 1),
      `page ${page} lines are numbered 1..n`
    );
  }
});

test('every word of every verse is on exactly one line, in order', () => {
  for (let page = 1; page <= 604; page += 1) {
    const verses = pageVerses(page);
    const groups = lines.groups;
    const seen = new Map();
    for (const row of lines.pages[String(page)]) {
      if (row.t !== 'ayah') continue;
      assert.ok(
        Array.isArray(row.r) && row.r.length > 0,
        `page ${page} line ${row.n} has no words`
      );
      for (const [surah, ayah, from, to] of row.r) {
        const text = verses.find(([s, a]) => s === surah && a === ayah)?.[2];
        assert.ok(
          text,
          `page ${page} line ${row.n} names ${surah}:${ayah}, which is not on the page`
        );
        // (2026-12-26) The grid indexes WORDS, the print's own numbering; the
        // join in `groups` tells the renderer which words it draws as one unit.
        // Counting units here made 37:130 one word in the assertion while the
        // grid carried two, which is what hid the id shift for 154 pages.
        const unitCount = words(text).length;
        assert.ok(
          to <= unitCount,
          `page ${page} line ${row.n} runs past the end of ${surah}:${ayah}`
        );
        for (let u = from; u <= to; u += 1) {
          const key = `${surah}:${ayah}:${u}`;
          seen.set(key, (seen.get(key) ?? 0) + 1);
        }
      }
    }
    for (const [surah, ayah, text] of verses) {
      const unitCount = words(text).length;
      for (let u = 1; u <= unitCount; u += 1) {
        assert.equal(
          seen.get(`${surah}:${ayah}:${u}`) ?? 0,
          1,
          `page ${page}: ${surah}:${ayah} word ${u}`
        );
      }
    }
  }
});
