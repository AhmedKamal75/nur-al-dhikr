/**
 * tests/mushaf-line-coverage.test.js — every word of every ayah reaches a line,
 * exactly once, counted the way the page counts it.
 *
 * WHY THIS EXISTS (2026-12-28). A check run against the verse corpus
 * (data/quran) instead of the page corpus (data/mushaf/{page}.json) reported
 * six verses whose ranges looked one unit long, and it was believed for five
 * minutes before the corpus was checked. The grid is built from the page
 * documents — the bytes the mushaf page actually draws (see
 * js/domain/mushafText.js: 42 of 6,236 ayahs are byte-identical across the two
 * corpora, 6,194 differ) — so this test counts from the page documents too.
 * Counting from the verse corpus would report those six forever and teach
 * everyone to ignore the file.
 *
 * WHAT IT ASSERTS, over all 6,236 ayahs:
 *   - the union of an ayah's ranges is exactly 1 to its last unit: no gap, no
 *     unit past the end, no unit claimed by two lines;
 *   - the last unit equals the ayah's unit count in the page corpus, except for
 *     the ayahs the grid records in `groups`, where the print sets one word that
 *     our text writes as two tokens (37:130 «إِلْ يَاسِينَ») and the grid numbers
 *     the two pieces the renderer slices.
 *
 * A range that runs past the verse is not a small error: unitRangeToTokens
 * returns null for it, so the line renders nothing and the words on it are gone
 * from the page with no error anywhere.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUSHAF = join(ROOT, 'data', 'mushaf');

/** Tokens that are not words: standalone waqf and pause marks. Mirrors the
 *  builder, so this counts what the grid numbers. */
function isWord(tok) {
  for (const ch of tok) if (ch >= '\u0621' && ch <= '\u064a') return true;
  return false;
}

const JOINED = new Set(['إِلْ\u0000يَاسِينَ']);

function unitCount(text) {
  const raw = String(text || '')
    .split(/\s+/)
    .filter(isWord);
  let n = 0;
  for (let i = 0; i < raw.length; i++) {
    if (i + 1 < raw.length && JOINED.has(raw[i] + '\u0000' + raw[i + 1])) i++;
    n++;
  }
  return n;
}

const grid = JSON.parse(readFileSync(join(MUSHAF, 'lines.json'), 'utf8'));

// The page corpus, one text per ayah (an ayah appears on more than one page
// document; the text is the same, so the first wins).
const pageText = new Map();
for (let p = 1; p <= 604; p++) {
  const doc = JSON.parse(readFileSync(join(MUSHAF, `${p}.json`), 'utf8'));
  for (const ch of doc.chapters)
    for (const v of ch.verses) {
      const key = `${ch.number}:${v.number}`;
      if (!pageText.has(key)) pageText.set(key, v.text);
    }
}

// Every unit the grid claims, per ayah.
const claimed = new Map();
for (const rows of Object.values(grid.pages))
  for (const row of rows)
    for (const [c, v, from, to] of row.r || []) {
      const key = `${c}:${v}`;
      if (!claimed.has(key)) claimed.set(key, new Map());
      const units = claimed.get(key);
      for (let u = from; u <= to; u++) {
        if (!units.has(u)) units.set(u, []);
        units.get(u).push(`${row.n}@${row.c === 1 ? 'centred' : 'line'}`);
      }
    }

test('the page corpus carries all 6,236 ayahs', () => {
  assert.equal(pageText.size, 6236);
});

test('every ayah on a page has every unit on exactly one line', () => {
  const gaps = [];
  const overruns = [];
  const doubled = [];
  for (const [key, units] of claimed) {
    const text = pageText.get(key);
    assert.ok(text !== undefined, `${key} is on a line but on no page document`);
    const count = unitCount(text);
    const documented = grid.groups[key] !== undefined;
    const last = Math.max(...units.keys());
    if (!documented && last !== count)
      overruns.push(`${key}: last unit ${last}, page corpus has ${count}`);
    for (let u = 1; u <= last; u++) if (!units.has(u)) gaps.push(`${key}: unit ${u} is on no line`);
    for (const [u, where] of units)
      if (where.length > 1) doubled.push(`${key}: unit ${u} on ${where.join(', ')}`);
  }
  assert.deepEqual(gaps.slice(0, 10), [], 'units that reached no line');
  assert.deepEqual(overruns.slice(0, 10), [], 'ranges that run past their ayah');
  assert.deepEqual(doubled.slice(0, 10), [], 'units claimed twice');
  assert.equal(gaps.length + overruns.length + doubled.length, 0);
});

test('37:130 is the only ayah whose grid count differs from the page corpus', () => {
  const differing = [...claimed.keys()].filter(
    (key) => Math.max(...claimed.get(key).keys()) !== unitCount(pageText.get(key))
  );
  assert.deepEqual(differing, ['37:130']);
});
