/**
 * tests/c60-rolling-labels.test.js — C60.
 *
 * The Statistics week panel and the shared week are rolling seven-day windows,
 * and the details card is a rolling thirty; the heatmap and the month panel are
 * the calendar. Two conventions in one view are fine as long as each number
 * says which window it belongs to. Nothing here changes a number: the tests
 * assert the labels AND the windows, so neither a relabelled calendar week nor
 * a stale label can pass.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  weekWindow,
  totalInLastDays,
  activeDaysInLastDays,
  readingInLastDays,
  monthWindow,
  monthTotal,
} from '../js/domain/statistics.js';
import { renderStatistics } from '../js/views/statistics.js';
import { derivedStreak } from '../js/core/state/streak.js';
import { clickHandlers } from '../js/app/handlers/viewMenus.js';
import { store } from '../js/core/state.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** A state the Statistics view can render, with a fixed history. */
function stateFor(history, lang = 'en') {
  return {
    settings: { language: lang, dailyGoal: 1 },
    statistics: {
      dailyHistory: history,
      totalRecitations: Object.values(history).reduce((a, d) => a + (d.recitations || 0), 0),
      totalSessions: 0,
      longestStreak: 0,
      currentStreak: 0,
      lastActiveDate: null,
      favoriteCategories: {},
    },
  };
}

/** The one week panel in the rendered view. */
function weekPanel(html) {
  const at = html.indexOf('bar-chart bar-chart--lg');
  assert.ok(at > 0, 'the week panel is rendered');
  return html.slice(
    html.lastIndexOf('<section class="panel">', at),
    html.indexOf('</section>', at)
  );
}

async function shareText(state) {
  const realGetState = store.getState.bind(store);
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
  let shared = null;
  const restore = installShare(async (payload) => {
    shared = payload;
  });
  try {
    store.getState = () => state;
    await clickHandlers['statistics-share-week']();
  } finally {
    restore();
    store.getState = realGetState;
  }
  assert.ok(shared && typeof shared.text === 'string', 'the week share produced text');
  return shared.text;
}

/** The view renders its full panels only when there is something to show. */
const SOME = () => ({ [keyOf(new Date())]: { recitations: 3, sessions: 1, itemIds: [] } });

describe('the panel names its window', () => {
  test('header and side line say the rolling seven days, in both languages', () => {
    const state = stateFor(SOME());
    for (const [lang, dict] of [
      ['en', en],
      ['ar', ar],
    ]) {
      const panel = weekPanel(
        renderStatistics({ ...state, settings: { ...state.settings, language: lang } })
      );
      assert.ok(
        panel.includes(dict['stats.week']),
        `${lang}: the header carries the rolling label`
      );
      // (v5.17.303) the total is a quantity, so Arabic writes it in
      // Arabic-Indic digits; English keeps the Latin ones.
      const total = lang === 'ar' ? '\u0663' : '3';
      assert.ok(
        panel.includes(`${dict['stats.weekTotal']}: ${total}`),
        `${lang}: the side line labels its number with the rolling window`
      );
      assert.ok(
        !panel.includes(lang === 'en' ? 'This week' : 'هذا الأسبوع'),
        `${lang}: the old calendar-flavoured wording is gone from the week panel`
      );
    }
  });

  test('the heatmap keeps the calendar wording and its own total', () => {
    const html = renderStatistics(stateFor(SOME()));
    const at = html.indexOf(en['stats.heatmap']);
    assert.ok(at > 0, 'the heatmap panel is still there');
    const panel = html.slice(
      html.lastIndexOf('<section class="panel">', at),
      html.indexOf('</section>', at)
    );
    assert.ok(panel.includes(en['stats.monthTotalLabel']), 'with its calendar total label');
    assert.equal(
      panel.includes(en['stats.last30Days']),
      false,
      'the calendar panel never borrows the rolling label'
    );
    assert.equal(
      panel.includes(en['stats.week']),
      false,
      'and never the rolling week label either'
    );
  });
});

describe('the details card names thirty rolling days', () => {
  test('its label is the rolling window, next to the calendar heatmap', () => {
    const html = renderStatistics(stateFor(SOME()));
    const card = html.slice(
      html.indexOf(en['stats.last30Days']) - 200,
      html.indexOf(en['stats.last30Days']) + 60
    );
    assert.ok(card.includes('stat-card__label'), 'the rolling label sits on a card label');
    assert.ok(!html.includes('This Month'), 'the old calendar label is gone from the card');
  });

  test('a month boundary: the card counts the previous month, the heatmap does not', () => {
    // Read on the 2nd: the 30-day window reaches back into the previous month.
    const now = new Date('2026-03-02T09:00:00');
    const lastOfPrevMonth = '2026-02-28';
    const stats = {
      dailyHistory: {
        [lastOfPrevMonth]: { recitations: 5, sessions: 1, itemIds: [] },
        '2026-03-01': { recitations: 3, sessions: 1, itemIds: [] },
        '2026-03-02': { recitations: 2, sessions: 1, itemIds: [] },
      },
    };
    assert.equal(totalInLastDays(stats, 30, now), 10, 'the rolling thirty includes 28 February');
    const grid = monthWindow(stats, now).filter(Boolean);
    assert.equal(
      grid.some((c) => c.key === lastOfPrevMonth),
      false,
      'the calendar grid for March has no February cell'
    );
    assert.equal(monthTotal(stats, now), 5, 'the calendar month counts only 1 and 2 March');
    // And the labels the view renders for those two numbers:
    const html = renderStatistics(stateFor(stats.dailyHistory));
    assert.ok(html.includes(en['stats.last30Days']), 'the rolling card says thirty days');
    assert.ok(html.includes(en['stats.monthTotalLabel']), 'the heatmap keeps its calendar total');
  });
});

describe('the shared week names its window', () => {
  test('title, recitations and reading are rolling; the streak stays current', async () => {
    const history = { [keyOf(new Date())]: { recitations: 4, sessions: 1, itemIds: [] } };
    const state = stateFor(history);
    const text = await shareText(state);
    assert.ok(text.startsWith(en['stats.shareTitleWeek7']), `the title names seven days:\n${text}`);
    assert.ok(
      text.includes(`${en['stats.shareRecitations7']}: 4`),
      `the recitations line names its window:\n${text}`
    );
    assert.ok(
      !text.includes(en['stats.totalRecitations']),
      'the all-time label is not used for a seven-day number'
    );
    assert.ok(
      text.includes(`${en['stats.shareReading7']}: `),
      `the reading line names the window and the scripture:\n${text}`
    );
    assert.ok(
      text.includes(`${en['stats.currentStreak']}: `),
      `the streak line still reads as the current run:\n${text}`
    );
    assert.ok(!text.includes('seven-day streak'), 'and it is not called a seven-day streak');
  });

  test('Arabic: the settled title, and every new label present', async () => {
    const history = { [keyOf(new Date())]: { recitations: 4, sessions: 1, itemIds: [] } };
    const text = await shareText(stateFor(history, 'ar'));
    assert.ok(
      text.startsWith('ذكري في آخر سبعة أيام'),
      `the Arabic title is the settled wording:\n${text}`
    );
    assert.ok(text.includes(`${ar['stats.shareRecitations7']}: 4`), text);
    assert.ok(text.includes(`${ar['stats.shareReading7']}: `), text);
    assert.ok(text.includes(`${ar['stats.currentStreak']}: `), text);
    assert.ok(!text.includes('هذا الأسبوع'), 'no calendar-week wording in the rolling share');
  });

  test('no number moves: the shared figures are the computed ones', async () => {
    const history = {
      [keyOf(new Date())]: { recitations: 7, sessions: 1, itemIds: [], readingSec: 600 },
      [keyOf(new Date(Date.now() - 86400000))]: { recitations: 5, sessions: 1, itemIds: [] },
      [keyOf(new Date(Date.now() - 20 * 86400000))]: { recitations: 99, sessions: 1, itemIds: [] },
    };
    const state = stateFor(history);
    const text = await shareText(state);
    const stats = state.statistics;
    const recitations = totalInLastDays(stats, 7);
    const active = activeDaysInLastDays(stats, 7);
    const minutes = Math.round(readingInLastDays(stats, 7) / 60);
    const streak = derivedStreak(stats, 1).currentStreak;
    assert.equal(recitations, 12, 'the seven-day total excludes the 20-day-old recitations');
    assert.ok(text.includes(`: ${recitations}\n`), `recitations ${recitations}:\n${text}`);
    assert.ok(text.includes(`: ${active}/7`), `active days ${active}:\n${text}`);
    assert.ok(text.includes(`: ${minutes} min`), `reading ${minutes}:\n${text}`);
    assert.ok(text.includes(`: ${streak}`), `streak ${streak}:\n${text}`);
  });
});

describe('fixed-date boundaries: the window itself, not the label alone', () => {
  const stats = { dailyHistory: {} };

  test('just after midnight on the 1st, the window is the seven days ending that day', () => {
    const now = new Date('2026-03-01T00:10:00');
    const keys = weekWindow(stats, 7, now).map((d) => d.key);
    assert.deepEqual(keys, [
      '2026-02-23',
      '2026-02-24',
      '2026-02-25',
      '2026-02-26',
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
    ]);
    assert.equal(keys.length, 7);
    assert.equal(keys[keys.length - 1], '2026-03-01', 'today is the last cell');
  });

  test('on a Sunday the window still ends today and spans the previous six days', () => {
    const now = new Date('2026-03-01T12:00:00');
    assert.equal(now.getDay(), 0, 'the fixture date really is a Sunday');
    const keys = weekWindow(stats, 7, now).map((d) => d.key);
    assert.equal(keys[keys.length - 1], '2026-03-01');
    assert.equal(keys[0], '2026-02-23');
    assert.equal(keys.length, 7, 'a calendar week would have stopped on Saturday');
    // The same window is what the panel labels, so the two assertions meet:
    const html = renderStatistics(stateFor(SOME()));
    assert.ok(weekPanel(html).includes(en['stats.week']));
  });

  test('a Sunday read late in the day does not shift the window by a day', () => {
    const late = weekWindow(stats, 7, new Date('2026-03-01T23:59:00')).map((d) => d.key);
    const early = weekWindow(stats, 7, new Date('2026-03-01T00:01:00')).map((d) => d.key);
    assert.deepEqual(late, early, 'the window is a calendar-day question, not an hour one');
  });
});
