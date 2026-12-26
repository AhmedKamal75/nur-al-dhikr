/**
 * tests/pageSurfaces.test.js — every surface that draws a Mushaf page reads
 * that page, and the list of them is maintained by hand on purpose.
 *
 * WHY HAND-MAINTAINED. A grep for "state.quran" over js/views would flag the
 * banner's ayah count, which legitimately reads quran-meta, and would miss a
 * surface that reads the verse corpus through a helper. So each surface is
 * named here with the one expression that proves it draws the page, and A NEW
 * SURFACE THAT DRAWS A PAGE MUST BE ADDED TO THIS LIST BY HAND. That is a
 * weaker instrument than a clever check, and it is honest: it fails when the
 * named code stops reading the page, and it says plainly what it does not cover.
 *
 * The surfaces here are the ones the 2026-12-26 audit found leaking the verse
 * corpus onto a page: the ayah detail modal, the share card built from a page,
 * and the bismillah in the surah banner.
 */
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const src = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const PAGE_SURFACES = [
  {
    name: 'the ayah detail opened from a page',
    file: 'js/app/lazyData.js',
    draws: /ayahTextForSurface\(pageDoc, surah, ayah, verseText\)/,
    proof: 'the modal text comes from the page document when a page is known',
  },
  {
    name: 'the bismillah in the surah banner',
    file: 'js/views/mushafSurahBanner.js',
    draws: /text: MUSHAF_BISMILLAH/,
    proof: 'the banner draws the page corpus’s own bismillah',
  },
  {
    name: 'the share card opened from a page',
    file: 'js/views/ayahStudy.js',
    draws: /data-action="ayah-share"[^>]*data-text="\$\{escapeHTML\(arabicText\)\}"/,
    proof: 'the share button carries the text the modal is showing',
  },
  {
    name: 'the share card payload',
    file: 'js/app/handlers/items.js',
    draws: /arabic: shownText \|\| ayah\.text/,
    proof: 'the card prefers the surface’s text and falls back only when none is given',
  },
];

describe('a surface drawing a page reads the page', () => {
  for (const surface of PAGE_SURFACES) {
    test(`${surface.name}: ${surface.proof}`, () => {
      const text = src(surface.file);
      assert.match(
        text,
        surface.draws,
        `${surface.file} no longer draws the page — ${surface.proof}`
      );
    });
  }
});
