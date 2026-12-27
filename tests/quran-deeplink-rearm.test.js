/**
 * tests/quran-deeplink-rearm.test.js — (v5.17.374, reviewer) the deep-link fix
 * has a test, because a fix with no test lasts until the next refactor.
 *
 * A deep link into a long surah lands in two steps: the surah renders, then the
 * reader window is computed from ?ay= and the list re-renders as a slice. The
 * landing watch stops when the verse is on screen, so the scroll it made was
 * against the full list and the re-render then moved the verse - measured at
 * 146.13px off centre on one run, and 1.89 to 2.34px on four viewports when the
 * slice was already in place. The window applying now re-arms the landing.
 *
 * Delete the rearmFocusAyah call in syncReaderWindow and this fails.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncReaderWindow } from '../js/app/stateSub.js';
import { rt } from '../js/app/rt.js';
import { VIEWS } from '../js/core/config.js';

test('applying the reader window re-arms the deep-link landing', () => {
  const state = {
    activeView: VIEWS.QURAN,
    activeParams: { id: '2', ay: '255' },
    quran: { surahs: { 2: { ayahs: Array.from({ length: 286 }, (_, i) => ({ n: i + 1 })) } } },
    readerWindow: { surah: null, from: 1, to: 30, ayParam: null },
    recitingAyahKey: null,
  };
  rt.ayahSettledKey = null;
  rt.pendingAyahScroll = null;

  const changed = syncReaderWindow(state);
  assert.equal(changed, true, 'the window was computed for a surah that has ?ay=');
  assert.ok(rt.pendingAyahScroll, 'the landing was re-armed for the list that is actually there');
  assert.equal(rt.pendingAyahScroll.ay, '255');
  assert.equal(rt.pendingAyahScroll.queryKey, '2:255');

  // The re-arm schedules the reveal on the next frame. There is no document in
  // this process, so clear the intent before the deferred call runs: the
  // assertion above is the test, and the reveal itself is the browser's.
  rt.pendingAyahScroll = null;
});
