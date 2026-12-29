/**
 * tests/mushaf-glyph-furniture.test.js — the print's two non-verse rows.
 *
 * The print's page is fifteen rows and two of them are not verse: the surah band
 * and the basmala. The per-page font carries the page's verse words and its
 * medallions only, so the glyph renderer cannot draw those two from the print's
 * hand. It used to leave both slots empty and their height, which put 92.6px of
 * cream under the strip on page 542 at 360x800 with the surah's name and the
 * basmala drawn nowhere at all (Ahmed's two recordings, 29 December).
 *
 * So the reader fills them, and this file holds that in place: the slot is
 * always there with its height, the content arrives when the reader has it, and
 * the basmala row says whose basmala it is.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { glyphPageHTML, glyphRowHTML } from '../js/views/mushafGlyphPage.js';
import { rowsForPage } from '../js/domain/mushafGlyphRows.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const glyphs = JSON.parse(readFileSync(join(ROOT, 'data', 'mushaf', 'glyphs.json'), 'utf8'));

const rows = [
  { n: 1, t: 'surah', s: 58 },
  { n: 2, t: 'basmala' },
  { n: 3, t: 'ayah', glyphs: [{ glyph: '\uFC41', surah: 58, ayah: 1, fromUnit: 1, toUnit: 1 }] },
];
const BANNER =
  '<span class="mushaf-surah-banner"><span class="mushaf-surah-banner__name">المجادلة</span></span>';
const BASMALA = '<span class="mushaf-line__basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span>';

test('a surah row is a banner slot that carries what the reader gives it', () => {
  const html = glyphPageHTML(rows, { 1: BANNER });
  assert.match(html, /<div class="mushaf-line mushaf-line--banner" data-line="1">/);
  assert.ok(html.includes(BANNER), 'the band the reader built is inside the row');
});

test('a basmala row is a basmala slot, carries the surah, and holds the basmala', () => {
  const html = glyphPageHTML(rows, { 2: BASMALA });
  assert.match(
    html,
    /<div class="mushaf-line mushaf-line--basmala" data-line="2" data-surah="58">/
  );
  assert.ok(html.includes(BASMALA), 'the basmala text is inside the row');
});

test('with no furniture the slots keep their height and stay empty', () => {
  // The fallback matters as much as the fix: a row that collapses would pull
  // fifteen lines of Qur'an up the page, and that is worse than a blank row.
  const html = glyphPageHTML(rows);
  assert.ok(html.includes('<div class="mushaf-line mushaf-line--banner" data-line="1"></div>'));
  assert.ok(
    html.includes(
      '<div class="mushaf-line mushaf-line--basmala" data-line="2" data-surah="58"></div>'
    )
  );
  assert.equal(glyphRowHTML({ n: 2, t: 'basmala' }).includes('></div>'), true);
});

test('the corpus is why the reader has to supply them: no furniture row has glyphs', () => {
  let furniture = 0;
  let withGlyphs = 0;
  for (const page of Object.values(glyphs.pages)) {
    for (const row of page.rows) {
      if (row.t === 'ayah') continue;
      furniture++;
      if (row.g || row.glyph || row.glyphs) withGlyphs++;
    }
  }
  assert.ok(furniture > 0, 'the corpus has surah and basmala rows');
  assert.equal(withGlyphs, 0, 'and none of them carries glyph data for the page font to draw');
});

test('page 542 is one of the pages this is about', () => {
  const rows542 = rowsForPage(glyphs, 542);
  assert.equal(rows542[0].t, 'surah');
  assert.equal(rows542[1].t, 'basmala');
  const html = glyphPageHTML(rows542, { 1: BANNER, 2: BASMALA });
  assert.ok(html.includes(BANNER));
  assert.ok(html.includes(BASMALA));
});
