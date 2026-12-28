/**
 * tests/mushaf-glyphs.test.js — the glyph stream is the print's, line for line.
 *
 * The build aligns the published word records to our units by TEXT, because the
 * records are segmented by quran.com and we are not (they split 22:57 into eight
 * words where the grid has seven units). This test holds the two consequences
 * that would otherwise drift silently: every line carries at least one glyph,
 * and page 339's lines carry exactly the glyph counts the print's page has.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUSHAF = join(ROOT, 'data', 'mushaf');

const raw = readFileSync(join(MUSHAF, 'glyphs.json'), 'utf8');
const glyphs = JSON.parse(raw);

test('the gzipped copy, when present, is the same bytes as the json', (t) => {
  // The .gz files are build output (gitignored, written by compress-data.mjs),
  // so a fresh checkout has none. Assert it only where it exists.
  let gz;
  try {
    gz = readFileSync(join(MUSHAF, 'glyphs.json.gz'));
  } catch {
    t.skip('no .gz in this checkout');
    return;
  }
  assert.equal(gunzipSync(gz).toString('utf8'), raw);
});

test('every page carries the grid\'s rows and every ayah row carries glyphs', () => {
  assert.equal(Object.keys(glyphs.pages).length, 604);
  // The opening pages carry a surah name and a basmala row in place of ayah
  // rows, so the row count is the grid's, not a constant fifteen.
  const grid = JSON.parse(readFileSync(join(MUSHAF, 'lines.json'), 'utf8'));
  const empty = [];
  for (const [p, page] of Object.entries(glyphs.pages)) {
    assert.equal(page.rows.length, grid.pages[p].length, `page ${p} rows differ from the grid`);
    for (const row of page.rows)
      assert.equal(row.n, grid.pages[p][row.n - 1].n, `page ${p} row ${row.n} is out of order`);
    for (const row of page.rows)
      if (row.t === 'ayah' && (!row.g || row.g.length === 0)) empty.push(`${p}:${row.n}`);
  }
  assert.deepEqual(empty, [], 'ayah rows with no glyphs');
});

test('page 339 carries the print glyph counts', () => {
  const counts = glyphs.pages['339'].rows.map((r) => r.g.length);
  assert.deepEqual(counts, [7, 7, 6, 9, 9, 6, 9, 10, 9, 8, 10, 10, 10, 10, 9]);
});
