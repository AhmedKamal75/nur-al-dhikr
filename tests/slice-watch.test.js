/**
 * slice-watch.test.js — the check that keeps the render key's identity cache honest.
 *
 * (2026-12-31, Main) mushafRenderKey caches each slice's hash by object identity, which is sound only
 * while every reducer replaces the slice it changes. Nothing enforced that, so this watches the
 * watched slices and reports one that kept its identity while its contents changed. The test proves
 * it bites by mutating a slice in place, and proves it is not noise by replacing one immutably and
 * getting nothing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { checkSlices, resetSliceWatch } from '../js/core/state/sliceWatch.js';
import { perfSetVerbose } from '../js/core/perf.js';

const state = () => ({
  settings: { language: 'ar' },
  player: { playing: false },
  ui: { playerMin: false },
  quran: { meta: { surahs: [] } },
  mushaf: { lines: null },
  mushafFullscreen: false,
  loadErrors: {},
  surahPlayback: { active: false },
  studyTray: null,
  hifzSession: null,
  ayahBookmarks: [],
});

test('a slice mutated in place is reported, and an immutable replacement is not', () => {
  perfSetVerbose(true);
  try {
    resetSliceWatch();
    const s = state();
    assert.deepEqual(checkSlices(s), [], 'the first sight of a state reports nothing');

    // in place: same object, different contents - the identity cache cannot see this
    s.settings.language = 'en';
    assert.deepEqual(checkSlices(s), ['settings'], 'an in-place mutation must be reported');

    // immutable: a new object with new contents - the normal, correct shape
    const replaced = { ...s, player: { ...s.player, playing: true } };
    assert.deepEqual(checkSlices(replaced), [], 'a replaced slice is the correct shape');
  } finally {
    perfSetVerbose(false);
    resetSliceWatch();
  }
});

test('the check costs nothing when the timing log is off', () => {
  perfSetVerbose(false);
  resetSliceWatch();
  const s = state();
  checkSlices(s);
  s.ui.playerMin = true;
  assert.deepEqual(checkSlices(s), [], 'a production dispatch must not pay for this');
  resetSliceWatch();
});
