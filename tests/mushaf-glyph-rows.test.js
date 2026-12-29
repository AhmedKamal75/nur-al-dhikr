/**
 * tests/mushaf-glyph-rows.test.js — the page's rows and the gap arithmetic.
 *
 * The renderer draws the print's glyphs; its only arithmetic is the gap that
 * makes a line meet the measure. That arithmetic is here rather than in a view
 * so it can be asserted: a line short of the measure opens, a line past it
 * closes, and a line needing more than a pixel per gap is reported rather than
 * quietly clamped.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MEASURE_PX,
  GLYPH_SIZE_PX,
  fontUrlFor,
  fontFamilyFor,
  rowsForPage,
  gapForLine,
  isCentred,
} from '../js/domain/mushafGlyphRows.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const glyphs = JSON.parse(readFileSync(join(ROOT, 'data', 'mushaf', 'glyphs.json'), 'utf8'));

test('the measure and the size are the print numbers', () => {
  assert.equal(MEASURE_PX, 344);
  assert.equal(GLYPH_SIZE_PX, 20.6);
});

test('a page font URL is the CDN, unpadded, and never a local asset', () => {
  assert.equal(
    fontUrlFor(339),
    'https://static.qurancdn.com/fonts/quran/hafs/v2/woff2/p339.woff2'
  );
  assert.equal(fontUrlFor(1), 'https://static.qurancdn.com/fonts/quran/hafs/v2/woff2/p1.woff2');
  assert.equal(fontUrlFor(604).endsWith('/p604.woff2'), true);
  assert.throws(() => fontUrlFor(0), RangeError);
  assert.throws(() => fontUrlFor(605), RangeError);
  assert.equal(fontFamilyFor(339), 'qcf-v2-p339');
});

test('page 339 comes back as fifteen ayah rows of the print', () => {
  const rows = rowsForPage(glyphs, 339);
  assert.equal(rows.length, 15);
  assert.deepEqual(
    rows.map((r) => r.glyphs.length),
    [7, 7, 6, 9, 9, 6, 9, 10, 9, 8, 10, 10, 10, 10, 9]
  );
  assert.equal(rows[0].glyphs[0].surah, 22);
  assert.equal(rows[0].glyphs[0].ayah, 56);
  assert.equal(rows[0].glyphs[0].fromUnit, 1);
});

test('a page that opens a surah keeps its name and basmala rows', () => {
  const rows = rowsForPage(glyphs, 2);
  assert.deepEqual(rows[0], { n: 1, t: 'surah', s: 2 });
  assert.deepEqual(rows[1], { n: 2, t: 'basmala' });
  assert.equal(isCentred(rows[0]), false);
});

test('the gap opens a short line and closes a long one', () => {
  // 9px short over 9 gaps is one pixel a gap: still inside the bound.
  const short = gapForLine(335, 9);
  assert.equal(short.overBound, false);
  assert.ok(Math.abs(short.gap - 1) < 1e-9);
  const long = gapForLine(346, 9);
  assert.ok(long.gap < 0);
  assert.equal(long.overBound, false);
});

test('a line that needs more than a pixel a gap says so', () => {
  assert.equal(gapForLine(280, 9).overBound, true);
  assert.equal(gapForLine(370, 9).overBound, true);
});

test('a single-glyph row has no gaps and no division by zero', () => {
  assert.deepEqual(gapForLine(120, 0), { gap: 0, overBound: false, ink: 120 });
});

test('the renderer reports a gap in word spaces, not in fit-engine pixels', async () => {
  const { gapBoundPx } = await import('../js/domain/mushafGlyphRows.js');
  // 0.30em at the book's size: page 339 needs 1.5-4px, which is ordinary word
  // spacing and must not be reported as a fault on every line.
  assert.ok(Math.abs(gapBoundPx() - GLYPH_SIZE_PX * 0.3) < 1e-9);
  assert.ok(gapForLine(326, 9).overBound === true); // 2px against the 1px bound
  assert.ok(gapForLine(326, 9, MEASURE_PX, gapBoundPx()).overBound === false);
});

test('a wider sheet scales the column, the type and the pitch together', async () => {
  const { metricsFor, COLUMN_FRACTION } = await import('../js/domain/mushafGlyphRows.js');
  assert.equal(COLUMN_FRACTION, 0.94);
  const at390 = metricsFor(390);
  assert.ok(Math.abs(at390.measure - 366.6) < 1e-9);
  assert.ok(Math.abs(at390.size - 21.956) < 0.01);
  assert.ok(Math.abs(at390.pitch - 52.33) < 0.05);
  // The proportion the still was measured at holds: column / pitch stays 6.97.
  assert.ok(Math.abs(at390.measure / at390.pitch - MEASURE_PX / 49.1) < 1e-9);
  // At the measure they were measured on, the numbers are the print's.
  const at344 = metricsFor(MEASURE_PX / COLUMN_FRACTION);
  assert.ok(Math.abs(at344.measure - MEASURE_PX) < 1e-6);
  assert.ok(Math.abs(at344.size - GLYPH_SIZE_PX) < 1e-6);
});

test('the frame is two rules and four marked corners, and it is drawn in code', async () => {
  const { glyphFrameHTML } = await import('../js/views/mushafGlyphPage.js');
  const html = glyphFrameHTML();
  // Two rules: the outer and the inner, which carries the modifier.
  assert.equal((html.match(/<div class="mushaf-glyph-frame/g) || []).length, 2);
  assert.ok(html.includes('mushaf-glyph-frame--inner'));
  for (const corner of ['tl', 'tr', 'bl', 'br'])
    assert.ok(html.includes(`mushaf-glyph-corner--${corner}`), corner);
});
