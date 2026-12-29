/**
 * tests/mushaf-glance-credit.test.js — a glance is not a day, a streak or a
 * second of reading.
 *
 * (2026-12-29) The reviewer's protocol, made into an assertion, in its own file
 * so the store starts where a fresh profile starts: open a page, leave after two
 * seconds, then read the four surfaces it read — pages, active days, streak, and
 * the CSV the export button writes through buildStatsCSV.
 *
 * On the previous head the page half was clean and the other three were not: the
 * page credit was gated by the dwell and the reading clock was not, so a glance
 * still made a day, an active day, a streak of one, and a CSV data row reading
 * "0 pages, 2 seconds" while Statistics said "Nothing to summarize yet".
 *
 * Main's bar for the next head: pages 0, active days 0, streak 0, no data row,
 * nothing on the Statistics screen.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { actions, store } from '../js/core/state.js';
import { VIEWS } from '../js/core/config.js';
import { dateKey } from '../js/core/utils.js';
import { computeStreak } from '../js/core/state/streak.js';
import { activeDays, buildStatsCSV } from '../js/domain/statistics.js';
import { flushReading, syncReadingTimer } from '../js/app/readingTimer.js';
import { rt } from '../js/app/rt.js';
import { flushMushafDwell, noteMushafPagesShown } from '../js/app/mushafDwell.js';

const todayKey = () => dateKey(new Date());
const read = (page) => store.getState().mushafPagesRead[String(page)] === true;

/* ------------------------------------------------------------------------- */
/* (2026-12-29) THE REVIEWER'S PROTOCOL, AS AN ASSERTION.                     */
/*                                                                           */
/* It opened a page at 390x844, left after two seconds, reloaded, and read    */
/* four surfaces: pages, active days, streak, and the CSV the export button   */
/* writes through buildStatsCSV. On the previous head the page half was clean */
/* and the other three were not - active days 1, current streak 1, longest 1, */
/* and a data row reading 0 pages and 2 seconds. The page credit was gated    */
/* and the reading clock was not, so a glance still made a day.               */
/*                                                                           */
/* The bar: pages 0, active days 0, streak 0, no data row, nothing to show.   */
/* ------------------------------------------------------------------------- */
test('a two-second glance leaves the day, the streak and the seconds untouched', () => {
  rt.readingSince = null;
  store.dispatch(actions.navigate(VIEWS.MUSHAF));
  // Arriving in the reader is not reading: this no longer starts the clock.
  syncReadingTimer(store.getState(), { type: 'NAVIGATE', view: VIEWS.MUSHAF });
  assert.equal(rt.readingSince, null, 'the clock waits for the credit, not the door');
  noteMushafPagesShown([21], 0);
  flushMushafDwell(2000);
  assert.equal(flushReading(2000), 0, 'a glance banks no second');

  const stats = store.getState().statistics;
  assert.equal(read(21), false, 'pages 0');
  assert.deepEqual(stats.dailyHistory, {}, 'no day exists at all');
  assert.equal(activeDays(stats), 0, 'active days 0');
  const streak = computeStreak(stats, todayKey());
  assert.equal(streak.currentStreak, 0, 'current streak 0');
  assert.equal(streak.longestStreak, 0, 'longest streak 0');
  assert.equal(buildStatsCSV(stats).split('\n').length, 1, 'the CSV has a header and no data row');
});

test('the classic Quran reader gets the same rule: a glance there banks nothing either', () => {
  // (2026-12-29) Main's extension: one rule, both readers. The classic reader
  // has no page to dwell on, so its dwell is fifteen visible seconds on the
  // screen - and until then it banks no second and makes no day.
  rt.readingSince = null;
  store.dispatch(actions.navigate(VIEWS.QURAN));
  const t0 = Date.now();
  syncReadingTimer(store.getState(), { type: 'NAVIGATE', view: VIEWS.QURAN });
  assert.equal(flushReading(t0 + 2000), 0, 'two seconds in the reader is a glance');
  const stats = store.getState().statistics;
  assert.deepEqual(stats.dailyHistory, {}, 'no day exists');
  assert.equal(activeDays(stats), 0, 'active days 0');
  assert.equal(computeStreak(stats, todayKey()).currentStreak, 0, 'streak 0');
  assert.equal(buildStatsCSV(stats).split('\n').length, 1, 'header only');
});

test('the credit is the one event: it starts the clock, and only then do seconds bank', () => {
  rt.readingSince = null;
  store.dispatch(actions.navigate(VIEWS.MUSHAF));
  syncReadingTimer(store.getState(), { type: 'NAVIGATE', view: VIEWS.MUSHAF });
  noteMushafPagesShown([22], 0);
  flushMushafDwell(15000); // the dwell, reached
  assert.equal(read(22), true, 'the page is credited');
  assert.ok(rt.readingSince != null, 'and the same event started the reading clock');
  // Thirty seconds of reading after the credit: thirty seconds banked, not
  // forty-five - the fifteen before the credit are not a page he had read yet.
  const banked = flushReading(Date.now() + 30000);
  assert.ok(banked >= 29 && banked <= 31, `banked ${banked}s`);
  const stats = store.getState().statistics;
  assert.equal(stats.dailyHistory[todayKey()].readingSec >= 29, true, 'the day exists now');
  assert.equal(computeStreak(stats, todayKey()).currentStreak, 1, 'and so does the streak');
});

test('re-entering an already-read page still unlocks the clock after the dwell', () => {
  rt.readingSince = null;
  store.dispatch(actions.navigate(VIEWS.MUSHAF));
  syncReadingTimer(store.getState(), { type: 'NAVIGATE', view: VIEWS.MUSHAF });
  noteMushafPagesShown([22], 0); // already credited in the test above
  assert.equal(rt.readingSince, null, 'no credit has happened yet in this session');
  flushMushafDwell(15000);
  assert.ok(rt.readingSince != null, 'dwelling on a page he read before is still reading');
  rt.readingSince = null;
});
