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
import { store } from '../js/core/state/store.js';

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

/**
 * (2026-12-31, Main, on the reviewer's NO on 9e136a56) THE WIRING IS WHAT GETS TESTED, NOT THE
 * DETECTOR. The reviewer moved the call below `if (next === prev) return;` - one line, nothing else -
 * and the suite stayed green: the guard had stopped seeing the exact case it was built for and no
 * test said a word. So this drives the store, mutates its state by hand the way an in-place reducer
 * would, and asserts that the NEXT DISPATCH reports it. With the call above the early return this
 * passes; moved below it, the report never happens and this fails.
 */
test('the guard is wired into dispatch above the no-op return, and names the action', () => {
  perfSetVerbose(true);
  resetSliceWatch();
  const reports = [];
  const realError = console.error;
  console.error = (...args) => reports.push(args.join(' '));
  try {
    // the first sight of a state records it and reports nothing
    store.dispatch({ type: 'SLICE_WATCH_SEED' });
    assert.deepEqual(reports, [], 'seeding must report nothing');

    // stand in for a reducer that mutates the slice it was handed instead of replacing it
    store.getState().settings.__sliceWatchProbe = true;
    // a no-op dispatch: the reducer returns the same state object, which is the case the guard exists
    // for and the case the early return would hide it from
    store.dispatch({ type: 'SLICE_WATCH_NOOP' });

    assert.equal(reports.length, 1, 'a dispatch after an in-place mutation must report it');
    assert.match(reports[0], /in-place mutation of settings/);
    assert.match(
      reports[0],
      /during SLICE_WATCH_NOOP/,
      'the report must name the action that carried it'
    );
  } finally {
    console.error = realError;
    delete store.getState().settings.__sliceWatchProbe;
    perfSetVerbose(false);
    resetSliceWatch();
  }
});
