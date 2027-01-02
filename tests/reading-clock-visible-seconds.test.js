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
import {
  READING_DWELL_MS,
  checkReadingDwell,
  flushReading,
  syncReadingTimer,
  unlockReadingClock,
} from '../js/app/readingTimer.js';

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

/**
 * (2027-01-02, the reviewer) THE TEST ABOVE PROVES THE FUNCTION, NOT THE PATH THE APP TAKES TO IT.
 * It called unlockReadingClock(Date.now(), 17000) directly, which the app never does: the reader's
 * path is checkReadingDwell -> unlockReadingClock(gateAt(now), visibleMs). The reviewer removed the
 * second argument from THAT call - reverting the gate path to the bug this branch exists to fix -
 * and every reading test still passed. So this one drives the gate itself: arrive on the reader,
 * wait past the dwell, and assert the seconds banked are the visible stretch. That is the line a
 * future refactor deletes, so that is the line the test holds.
 */
test('the gate path banks the visible stretch, not the seconds after it opened', () => {
  flushReading(4_000_000);
  const t0 = 5_000_000;
  syncReadingTimer(store.getState(), { type: 'NAVIGATE', view: VIEWS.QURAN }, t0);
  const before = todayReadingSec(store.getState());
  const opened = checkReadingDwell(t0 + 17000);
  assert.equal(opened, true, 'seventeen visible seconds open the gate');
  assert.equal(
    todayReadingSec(store.getState()) - before,
    17,
    'checkReadingDwell must pass the visible stretch to the clock, not start it at the gate'
  );
});
