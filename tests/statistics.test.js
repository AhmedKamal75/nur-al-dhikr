/**
 * tests/statistics.test.js — derived-stats helpers added in v2.7.0
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { averagePerDay, activeDays, monthTotal, totalInLastDays } from '../js/domain/statistics.js';

function key(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Build a stats object whose dailyHistory has `count` recitations N days back. */
function statsWith({ daysAgo = {}, zeroDays = [] } = {}) {
  const dailyHistory = {};
  const today = new Date();
  for (const [offset, count] of Object.entries(daysAgo)) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - Number(offset));
    dailyHistory[key(d)] = { recitations: count, sessions: 1, itemIds: [] };
  }
  for (const offset of zeroDays) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    dailyHistory[key(d)] = { recitations: 0, sessions: 0, itemIds: [] }; // present but idle
  }
  return {
    dailyHistory,
    totalRecitations: 0,
    totalSessions: 0,
    longestStreak: 0,
    currentStreak: 0,
    lastActiveDate: null,
    favoriteCategories: {},
  };
}

test('activeDays counts only days with recitations > 0', () => {
  const s = statsWith({ daysAgo: { 0: 5, 1: 10, 3: 7 }, zeroDays: [2, 4] });
  assert.equal(activeDays(s), 3); // idle-but-present days don't count
});

test('activeDays on empty history is 0', () => {
  assert.equal(activeDays({ dailyHistory: {} }), 0);
  assert.equal(activeDays({}), 0);
});

test('averagePerDay divides by the full window, not active days', () => {
  const s = statsWith({ daysAgo: { 0: 100 } }); // one busy day, 29 empty days
  assert.equal(averagePerDay(s, 30), 3.3); // 100/30 = 3.33 → 3.3
});

test('averagePerDay rounds to one decimal', () => {
  const s = statsWith({ daysAgo: { 0: 1, 1: 1, 2: 1 } }); // 3/7 = 0.4285…
  assert.equal(averagePerDay(s, 7), 0.4);
});

test('averagePerDay with no data is 0', () => {
  assert.equal(averagePerDay(statsWith({}), 30), 0);
});

test('monthTotal sums only days in the ref month', () => {
  const now = new Date();
  // (v4.6.0) Use explicit same-month keys: a fixed "-5 days" offset crosses
  // the month boundary whenever today's date is ≤ 5, which made this test
  // fail on the 1st–5th of every month (a flake, not a regression).
  const sameMonthDay = (dayOfMonth) =>
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`;
  const thisMonth = { dailyHistory: {}, totalRecitations: 0, totalSessions: 0 };
  thisMonth.dailyHistory[sameMonthDay(now.getDate())] = {
    recitations: 10,
    sessions: 1,
    itemIds: [],
  };
  // (v5.17.54) On the 1st, "yesterday" doesn't exist in-month and on the 2nd
  // max(2, date-1) collides with today — pick a guaranteed-distinct same-month day.
  const otherDay = now.getDate() > 1 ? now.getDate() - 1 : 2;
  thisMonth.dailyHistory[sameMonthDay(otherDay)] = {
    recitations: 20,
    sessions: 1,
    itemIds: [],
  };
  assert.equal(monthTotal(thisMonth, now), 30);

  // Previous-month data must not leak into the current month's total.
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 15);
  const prevKey = key(prevMonthDate);
  const mixed = { dailyHistory: {}, totalRecitations: 0, totalSessions: 0 };
  mixed.dailyHistory[sameMonthDay(now.getDate())] = { recitations: 10, sessions: 1, itemIds: [] };
  mixed.dailyHistory[prevKey] = { recitations: 999, sessions: 1, itemIds: [] };
  assert.equal(monthTotal(mixed, now), 10);
  assert.equal(monthTotal(mixed, prevMonthDate), 999);
});

test('totalInLastDays rolling window includes today, excludes older', () => {
  const s = statsWith({ daysAgo: { 0: 1, 6: 1, 7: 1, 8: 1 } });
  assert.equal(totalInLastDays(s, 7), 2); // days 0 and 6, not 7/8
});

test('weekly share helpers: reading/active windows + summary text', async () => {
  const { readingInLastDays, activeDaysInLastDays, buildWeekSummary } =
    await import('../js/domain/statistics.js');
  const { dateKey, addDays } = await import('../js/core/utils.js');
  const key = (ago) => dateKey(addDays(new Date(), -ago));
  const stats = {
    dailyHistory: {
      [key(0)]: { recitations: 10, readingSec: 600 },
      [key(3)]: { recitations: 0, readingSec: 300 },
      [key(9)]: { recitations: 99, readingSec: 9999 },
    },
  };
  assert.equal(readingInLastDays(stats, 7), 900, 'window excludes day 9');
  assert.equal(activeDaysInLastDays(stats, 7), 2, 'zero-recitation day counts via reading');
  const text = buildWeekSummary({ recitations: 10, activeDays: 2, readingMin: 15, streak: 3 }, {});
  assert.ok(text.includes('10') && text.includes('2/7') && text.includes('15 min'));
  assert.ok(text.includes('3'));
  const hostile = buildWeekSummary({ recitations: 'x', activeDays: -2 }, {});
  assert.ok(hostile.includes('0'), 'garbage coerces to zero');
});

/**
 * The week summary and the today card must each label their OWN period.
 *
 * v5.17.260 shipped `statistics-share-week` building a seven-day total
 * (`readingInLastDays(stats, 7) / 60`) and labelling it `stats.readingToday`,
 * so a shared summary read "Reading today: 15 min" when 15 was the week. One
 * key, two periods, and the surface that leaves the app got the wrong one.
 *
 * These assertions pin label to PERIOD rather than to a string: the fixture
 * puts a different number on today (10 min) and on the week (15 min), so a
 * swap fails whichever way it happens, and the labels-are-distinct assertions
 * make a text-only check that passed with both labels identical impossible.
 *
 * The state is supplied by stubbing store.getState rather than by dispatching
 * a restore: RESTORE_STATE's sanitizer keeps only recitations/sessions/itemIds
 * per day and drops readingSec, so a restored payload cannot carry reading
 * time at all.
 */
test('the week share says week and the today card says today, with the right number each', async () => {
  const { clickHandlers } = await import('../js/app/handlers/viewMenus.js');
  const { store } = await import('../js/core/state.js');
  const { en } = await import('../js/core/i18n/en.js');
  const { ar } = await import('../js/core/i18n/ar.js');
  const { readingInLastDays } = await import('../js/domain/statistics.js');
  const { renderStatistics, todayReadingSec, formatReadingMinutes } =
    await import('../js/views/statistics.js');

  assert.notEqual(
    en['stats.shareReading7'],
    en['stats.readingToday'],
    'en week/today labels differ'
  );
  assert.notEqual(
    ar['stats.shareReading7'],
    ar['stats.readingToday'],
    'ar week/today labels differ'
  );

  const day = (ago) => {
    const d = new Date();
    d.setDate(d.getDate() - ago);
    return key(d);
  };
  const stateFor = (language) => ({
    settings: { language },
    statistics: {
      dailyHistory: {
        [day(0)]: { recitations: 3, sessions: 1, itemIds: [], readingSec: 600 },
        [day(3)]: { recitations: 0, sessions: 1, itemIds: [], readingSec: 300 },
        [day(9)]: { recitations: 99, sessions: 1, itemIds: [], readingSec: 9999 },
      },
      totalRecitations: 102,
      totalSessions: 3,
      longestStreak: 2,
      currentStreak: 2,
      lastActiveDate: day(0),
      favoriteCategories: {},
    },
  });

  // Node 20 has no global navigator and Node 22+ has a getter-only one, so the
  // stub is installed on the instance when there is one and defined outright
  // when there is not. Either way it is removed in the finally below.
  const installShare = (fn) => {
    if (!globalThis.navigator) {
      Object.defineProperty(globalThis, 'navigator', {
        value: { share: fn },
        configurable: true,
        writable: true,
      });
      return () => {
        delete globalThis.navigator;
      };
    }
    const hadShare = 'share' in globalThis.navigator;
    const previous = globalThis.navigator.share;
    globalThis.navigator.share = fn;
    return () => {
      if (hadShare) globalThis.navigator.share = previous;
      else delete globalThis.navigator.share;
    };
  };

  const realGetState = store.getState.bind(store);
  try {
    for (const language of ['en', 'ar']) {
      const state = stateFor(language);
      const dict = language === 'en' ? en : ar;
      store.getState = () => state;

      const weekMin = Math.round(readingInLastDays(state.statistics, 7) / 60);
      const todayMin = Math.floor(todayReadingSec(state) / 60);
      assert.equal(weekMin, 15, `${language}: the week total is 15 min (900s, day 9 excluded)`);
      assert.equal(todayMin, 10, `${language}: today is 10 min (600s)`);

      let shared = null;
      const restoreNavigator = installShare(async (payload) => {
        shared = payload;
      });
      try {
        await clickHandlers['statistics-share-week']();
      } finally {
        restoreNavigator();
      }
      assert.ok(
        shared && typeof shared.text === 'string',
        `${language}: the week share produced text`
      );
      assert.ok(
        shared.text.includes(`${dict['stats.shareReading7']}: ${weekMin} min`),
        `${language}: the share labels the seven-day total as the week - got:\n${shared.text}`
      );
      assert.ok(
        !shared.text.includes(dict['stats.readingToday']),
        `${language}: the share never calls a week "today" - got:\n${shared.text}`
      );

      const html = renderStatistics(state);
      const value = formatReadingMinutes(todayReadingSec(state));
      assert.ok(
        new RegExp(
          '>' +
            value +
            '</span>\\s*<span class="stat-card__label">' +
            dict['stats.readingToday'] +
            '<'
        ).test(html),
        `${language}: the statistics card pairs ${value} with the today label`
      );
      assert.ok(
        !html.includes(dict['stats.shareReading7']),
        `${language}: the today card does not use the week label`
      );
    }
  } finally {
    store.getState = realGetState;
  }
});
