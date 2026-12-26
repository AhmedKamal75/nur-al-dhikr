/**
 * tests/mushafDivision.test.js — the page-and-line division is the print's, and
 * it covers the book exactly once.
 *
 * The division (data/mushaf/division.json) comes from the KFGQPC V2 1421H
 * layout; data/mushaf/pagination.json is derived from it. These gates keep the
 * two honest: the shape is the print's shape, the word ids are contiguous with
 * no gap and no overlap, and every ayah of the Qur'an appears exactly once -
 * once in the pagination and once across the 604 page files.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, '..', 'data', 'mushaf');
const division = JSON.parse(readFileSync(join(DATA, 'division.json'), 'utf8'));
const pagination = JSON.parse(readFileSync(join(DATA, 'pagination.json'), 'utf8'));

const pages = Object.keys(division.pages)
  .map(Number)
  .sort((a, b) => a - b);

test('mushaf division: the print\u2019s 604 pages, fifteen lines, three line types', () => {
  assert.equal(pages.length, 604, '604 pages');
  assert.equal(pages[0], 1);
  assert.equal(pages[603], 604);
  const counts = {};
  for (const p of pages) {
    const lines = division.pages[p];
    lines.forEach((l, i) => assert.equal(l.line, i + 1, `page ${p} line numbering is contiguous`));
    for (const l of lines) counts[l.type] = (counts[l.type] || 0) + 1;
  }
  // pages 1 and 2 are the special opening pages; every other page is fifteen rows
  const rows = pages.map((p) => division.pages[p].length);
  assert.equal(rows.filter((n) => n === 15).length, 602, '602 pages of fifteen rows');
  assert.deepEqual(
    rows.filter((n) => n !== 15),
    [8, 8],
    'pages 1 and 2 are eight rows'
  );
  assert.deepEqual(Object.keys(counts).sort(), ['ayah', 'basmallah', 'surah_name']);
  assert.equal(counts.surah_name, 114, 'one heading per surah');
  assert.equal(
    counts.basmallah,
    112,
    'every surah but al-Fatihah (its basmala is verse 1) and at-Tawbah'
  );
});

test('mushaf division: the word ids are contiguous, no gap and no overlap', () => {
  let expected = 1;
  for (const p of pages) {
    for (const l of division.pages[p]) {
      if (l.type !== 'ayah') continue;
      assert.equal(l.first, expected, `page ${p} line ${l.line} starts where the last line ended`);
      assert.ok(l.last >= l.first);
      expected = l.last + 1;
    }
  }
  assert.equal(expected - 1, 83668, 'the layout\u2019s last word id');
});

test('mushaf pagination: every ayah exactly once, every page used', () => {
  const pageOf = pagination.pageOf;
  const keys = Object.keys(pageOf);
  assert.equal(keys.length, 6236, 'all 6,236 ayahs');
  const byPage = {};
  for (const [k, p] of Object.entries(pageOf)) {
    assert.ok(p >= 1 && p <= 604, `${k} is on a real page`);
    byPage[p] = (byPage[p] || 0) + 1;
  }
  assert.equal(Object.keys(byPage).length, 604, 'no page is empty');
});

test('mushaf pagination: the page files hold the same book, once', () => {
  const files = readdirSync(DATA).filter((f) => /^\d+\.json$/.test(f));
  assert.equal(files.length, 604);
  const seen = new Map();
  for (const f of files) {
    const d = JSON.parse(readFileSync(join(DATA, f), 'utf8'));
    for (const ch of d.chapters) {
      for (const v of ch.verses) {
        const key = `${ch.number}:${v.number}`;
        assert.ok(!seen.has(key), `${key} appears on two pages (${seen.get(key)} and ${d.page})`);
        seen.set(key, d.page);
        assert.ok(v.text.trim().length > 0, `${key} has text`);
      }
    }
  }
  assert.equal(seen.size, 6236, 'the page files hold every ayah exactly once');
});
