// (2026-12-30) `document.fonts.check('12px "mushaf-surah-names"')` IS TRUE WHEN
// THE FAMILY IS NOT IN THE SET AT ALL. The reviewer proved it on the page with a
// family that does not exist. The surah-names face is constructed in JS
// (js/app/autoFit.js:1335) after the woff2 arrives, so before that fetch the
// family is absent, check() says ready, the strip stamps data-cartouche="1", CSS
// hides the plain name - and the reader gets a zero-padded number in the serif
// fallback where the surah name belongs, at the top of every page.
//
// So the question is asked of the set, and of the face's own status.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { surahNamesFaceLoaded } from '../js/domain/surahNamesFace.js';

test('an empty set has no surah-names face', () => {
  assert.equal(surahNamesFaceLoaded([]), false);
});

test('a family that is in the set but still loading is not ready', () => {
  assert.equal(surahNamesFaceLoaded([{ family: 'mushaf-surah-names', status: 'loading' }]), false);
});

test('the face once loaded is ready, quoted or not', () => {
  assert.equal(surahNamesFaceLoaded([{ family: '"mushaf-surah-names"', status: 'loaded' }]), true);
  assert.equal(surahNamesFaceLoaded([{ family: 'mushaf-surah-names', status: 'loaded' }]), true);
});

test('another family that is loaded does not answer for it', () => {
  assert.equal(surahNamesFaceLoaded([{ family: 'Amiri', status: 'loaded' }]), false);
});
