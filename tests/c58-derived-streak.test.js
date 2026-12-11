/**
 * tests/c58-derived-streak.test.js — C58 Half A.
 *
 * The streak the screen shows is read from the history at display time, with
 * the same day rule the reducer uses. The stored counter is only as fresh as
 * the last counted action and is copied verbatim by a restore, so it can read
 * long after a gap; the earned record (longest) is never reduced by it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { derivedStreak } from '../js/core/state/streak.js';
import { renderStatistics } from '../js/views/statistics.js';
import { sanitizeRestoredPayload } from '../js/core/state/restore.js';
import { en } from '../js/core/i18n/en.js';

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const daysFromToday = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return keyOf(d);
};
const todayKey = daysFromToday(0);
const plusDays = (key, n) => {
  const d = new Date(key + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return keyOf(d);
};

/** A state the Statistics view can render: settings + statistics, nothing else. */
function stateFor({ active = [], storedCurrent = 0, storedLongest = 0, dailyGoal = 1 } = {}) {
  const dailyHistory = {};
  for (const offset of active) {
    dailyHistory[daysFromToday(offset)] = { recitations: dailyGoal, sessions: 1, itemIds: [] };
  }
  return {
    settings: { language: 'en', dailyGoal },
    statistics: {
      dailyHistory,
      totalRecitations: active.length * dailyGoal,
      totalSessions: active.length,
      longestStreak: storedLongest,
      currentStreak: storedCurrent,
      lastActiveDate: active.length ? daysFromToday(Math.max(...active)) : null,
      favoriteCategories: {},
    },
  };
}

const escapeRe = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cardValue = (html, label) => {
  const re = new RegExp(
    '>([0-9]+)</span>\\s*<span class="stat-card__label">' + escapeRe(label) + '<'
  );
  const m = html.match(re);
  return m ? Number(m[1]) : null;
};
const currentLabel = `${en['stats.currentStreak']} (${en['stats.days']})`;

test('C58 an idle gap ends the displayed run instead of leaving the stored number up', () => {
  // Four active days, the newest three days ago: the run is over.
  const state = stateFor({ active: [-6, -5, -4, -3], storedCurrent: 4, storedLongest: 4 });
  assert.equal(derivedStreak(state.statistics, 1).currentStreak, 0);
  const html = renderStatistics(state);
  assert.equal(cardValue(html, currentLabel), 0, 'the card reads the ended run as 0');
  assert.equal(state.statistics.currentStreak, 4, 'rendering never rewrites the stored counter');
});

test('C58 a day boundary neither inflates nor breaks the run', () => {
  // Active on the three days before today: today is pending, so the run reads 3.
  const stats = stateFor({ active: [-3, -2, -1] }).statistics;
  assert.equal(derivedStreak(stats, 1, todayKey).currentStreak, 3);
  // The same history read one day later: the run did not grow, it ended.
  assert.equal(derivedStreak(stats, 1, plusDays(todayKey, 1)).currentStreak, 0);
  // And a day the run includes counts it, never more: the run cannot exceed
  // the number of active days behind it.
  assert.equal(derivedStreak(stats, 1, daysFromToday(-1)).currentStreak, 3);
});

test('C58 a restored backup shows the true run and leaves the persisted field alone', () => {
  const restored = sanitizeRestoredPayload({
    statistics: {
      dailyHistory: {
        [daysFromToday(-2)]: { recitations: 1, sessions: 1, itemIds: [] },
        [daysFromToday(-1)]: { recitations: 1, sessions: 1, itemIds: [] },
      },
      totalRecitations: 2,
      totalSessions: 2,
      currentStreak: 12,
      longestStreak: 12,
      lastActiveDate: daysFromToday(-1),
    },
  });
  const state = {
    ...stateFor(),
    ...restored,
    settings: { ...stateFor().settings, ...(restored.settings || {}) },
  };
  assert.equal(state.statistics.currentStreak, 12, 'restore keeps the field it was given');
  const html = renderStatistics(state);
  assert.equal(cardValue(html, currentLabel), 2, 'the card shows the two days the history proves');
  assert.equal(state.statistics.currentStreak, 12, 'the display did not mutate the restored field');
});

test('C58 empty history reads zero even when the stored counter says otherwise', () => {
  const state = stateFor({ active: [], storedCurrent: 7, storedLongest: 7 });
  assert.equal(derivedStreak(state.statistics, 1).currentStreak, 0);
  const html = renderStatistics(state);
  const shown = cardValue(html, currentLabel);
  // With nothing recorded the view shows its empty state instead of the cards,
  // so "no run" is either no card at all or a card reading 0 — never the stored 7.
  assert.ok(shown === null || shown === 0, `empty history shows no run, got ${shown}`);
  assert.ok(
    !new RegExp('>7</span>\\s*<span class="stat-card__label">' + escapeRe(currentLabel)).test(html),
    'the stale stored 7 is not on the screen'
  );
});

test('C58 an earned record survives a history that no longer reaches back to it', () => {
  const state = stateFor({ active: [-1, 0], storedCurrent: 30, storedLongest: 30 });
  const derived = derivedStreak(state.statistics, 1);
  assert.equal(derived.currentStreak, 2);
  assert.equal(derived.longestStreak, 30, 'the stored record is the floor, not the answer');
  const html = renderStatistics(state);
  assert.equal(cardValue(html, en['stats.longestStreak']), 30, 'the longest card keeps the record');
  assert.ok(
    html.includes(`${en['stats.longestStreak']}: 30`),
    'the details line keeps the record too'
  );
});

test('C58 the week share carries the same streak the card shows', async () => {
  const { store } = await import('../js/core/state.js');
  const { clickHandlers } = await import('../js/app/handlers/viewMenus.js');
  const state = stateFor({ active: [-5, -4, -3], storedCurrent: 3, storedLongest: 3 });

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
    const had = 'share' in globalThis.navigator;
    const previous = globalThis.navigator.share;
    globalThis.navigator.share = fn;
    return () => {
      if (had) globalThis.navigator.share = previous;
      else delete globalThis.navigator.share;
    };
  };

  const realGetState = store.getState.bind(store);
  let shared = null;
  const restoreNavigator = installShare(async (payload) => {
    shared = payload;
  });
  try {
    store.getState = () => state;
    await clickHandlers['statistics-share-week']();
  } finally {
    restoreNavigator();
    store.getState = realGetState;
  }

  assert.ok(shared && typeof shared.text === 'string', 'the week share produced text');
  const sharedStreak = Number(
    (shared.text.match(new RegExp(en['stats.currentStreak'] + ': (\\d+)')) || [])[1]
  );
  const card = cardValue(renderStatistics(state), currentLabel);
  assert.equal(card, 0, 'the card reads the ended run');
  assert.equal(
    sharedStreak,
    card,
    `the share says ${sharedStreak}, the card says ${card}:\n${shared.text}`
  );
});
