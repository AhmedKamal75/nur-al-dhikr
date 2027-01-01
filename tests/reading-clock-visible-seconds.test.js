/**
 * tests/reading-clock-visible-seconds.test.js - READING TODAY equals the seconds a reader spent.
 *
 * (2027-01-01, Main) Seventeen seconds of visible time on the mushaf credited one page, one day and one
 * streak - the ruling - and Statistics read "1s". The dwell gate decides WHETHER to credit, but the
 * clock was started at the moment the gate completed, so everything before it was dropped: the gate is
 * a yes/no, and the seconds it counts are the visible ones.
 *
 * Two seconds still credits nothing, because the gate never opens. Roughly seventeen reads about
 * seventeen.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { actions, store } from '../js/core/state.js';
import { VIEWS } from '../js/core/config.js';
import { todayReadingSec } from '../js/views/statistics.js';
import { READING_DWELL_MS, checkReadingDwell, unlockReadingClock } from '../js/app/readingTimer.js';

test('seventeen visible seconds read about seventeen', () => {
  store.dispatch(actions.navigate(VIEWS.QURAN));
  const before = todayReadingSec(store.getState());
  unlockReadingClock(Date.now(), 17000);
  const after = todayReadingSec(store.getState());
  assert.equal(after - before, 17, 'the stretch that opened the gate is banked with it');
});

test('two visible seconds credit nothing, because the gate never opens', () => {
  store.dispatch(actions.navigate(VIEWS.QURAN));
  const before = todayReadingSec(store.getState());
  const opened = checkReadingDwell(Date.now());
  assert.equal(opened, false, 'the gate has not run for a reader who just arrived');
  assert.equal(todayReadingSec(store.getState()), before, 'a glance banks no second');
});
