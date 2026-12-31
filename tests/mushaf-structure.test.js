/**
 * mushaf-structure.test.js — Blueprint E step 2 pins: mushafReader.js
 * stays a page-render module (no re-growth), its parts live in their own
 * view modules with no back-edges, and the facade re-exports resolve so
 * every existing importer keeps working untouched.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const src = (p) => readFileSync(`${ROOT}${p}`, 'utf8');
const importsOf = (text) => [...text.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);

test('E: mushafReader.js stays lean (no re-growth)', () => {
  const lines = src('js/views/mushafReader.js').split('\n').length;
  assert.ok(lines < 800, `mushafReader.js is ${lines} lines (was 1058)`);
});

test('E: mushafReader.js imports only layers + its extracted parts', () => {
  const allowedPrefixes = ['../core/', '../ui/', '../domain/', '../services/'];

  const allowedViews = [
    './tafsirPanel.js',
    './khatma.js',
    './mushafBookmarks.js',
    './ayahStudy.js',
    // (v5.12.0) player surfaces part (from-here math + fs file row).
    './mushafPlayer.js',
    // (v5.17.21) the jump drawer, extracted when this file crossed its
    // 800-line cap. Same rule as the others: extracted, not grown into.
    './mushafJump.js',
    // (v5.17.54, merged-plan item 7) the inline study tray: shared by the
    // mushaf translation tray and the classic reader, extracted so this
    // file stays under its cap.
    './studyTray.js',
    // (2026-12-26) the surah banner and its bismillah, extracted when the
    // bismillah fix pushed this file to its cap. Extracted, not exempted.
    './mushafSurahBanner.js',
    // (2026-12-26) one ayah's markup, extracted when the printed line grid
    // pushed this file past its cap again. Extracted, not exempted.
    './mushafAyahMarkup.js',
    // (v5.17.368) the action sheet, extracted at the cap: it is the part that
    // grows whenever the book gains a tool, and the reader draws the page.
    './mushafSheet.js',
    // (2026-12-28, 5.17.377) the print's own page: the glyph lines and their
    // fit, extracted when the page became a facsimile of the printed page
    // instead of a justified text block. Extracted, not exempted.
    './mushafGlyphPage.js',
    // (2026-12-31) the render key, extracted when the draw-count work took the
    // reader over its 800-line cap. Extracted, not exempted, and it imports
    // layers only - the key reads what the page reads.
    './mushafRenderKey.js',
    // (2026-12-31) the page article, extracted when the grid's retry markup took the reader to
    // its cap. Extracted, not exempted; it imports layers and the shared empty-state builder.
    './mushafPageArticle.js',
    // (2026-12-30) the translation tray, extracted at the cap after the strip
    // and face fixes pushed this file over it. Extracted, not exempted - and the
    // helpers it needs are imports, so the move is the component and nothing
    // else.
    './mushafTray.js',
  ];
  const offenders = importsOf(src('js/views/mushafReader.js')).filter(
    (spec) => !allowedPrefixes.some((p) => spec.startsWith(p)) && !allowedViews.includes(spec)
  );
  assert.deepEqual(offenders, [], `unexpected mushafReader imports: ${offenders.join(', ')}`);
});

test('E: extracted parts have no back-edge into mushafReader', () => {
  for (const mod of ['mushafBookmarks', 'khatma', 'ayahStudy', 'mushafJump']) {
    const offenders = importsOf(src(`js/views/${mod}.js`)).filter((s) =>
      s.includes('mushafReader')
    );
    assert.deepEqual(offenders, [], `${mod}.js imports mushafReader`);
  }
});

test('E: facade re-exports resolve to functions', async () => {
  const m = await import('../js/views/mushafReader.js');
  for (const name of [
    'buildMushafTrack',
    'buildKhatmaPlanForm',
    'buildMushafBookmarks',
    'buildMushafAyahDetail',
    'renderMushaf',
    'setFlipDirection',
    // (sweep) the play picker + page math moved to the player part —
    // the facade re-export keeps the modal handler untouched.
    'buildMushafPlayPick',
    'pageChapters',
  ]) {
    assert.equal(typeof m[name], 'function', `mushafReader.${name}`);
  }
  // (v5.2.9) the session setters are gone — state.mushafSession owns them.
  for (const gone of ['setBookmarkFolderFilter', 'setActiveTafsirTab', 'getActiveTafsirTab']) {
    assert.equal(m[gone], undefined, `mushafReader.${gone} removed`);
  }
});
