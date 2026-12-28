/**
 * tests/journalWeekLabel.test.js — (5.17.337) the journal's week as a reader
 * sees it.
 *
 * The ISO week key is a storage and rotation unit, and it reached the screen:
 * the prompt panel's meta and every saved reflection's date rendered
 * "2026-W52" in both languages. This file pins the replacement — the week's
 * date span in the header, a real date on each row — and pins that the key
 * itself did not move, because it is still the rotation unit, the storage key
 * and the search filter.
 *
 * TZ is pinned: a week span is the reader's own calendar week.
 */
process.env.TZ = 'UTC';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { isoWeekKey, weekRangeLabel, reflectionDateLabel } from '../js/domain/duaJournal.js';
import { initialState } from '../js/core/state/initial.js';
import { renderJournal } from '../js/views/journal.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const day = (y, m, d) => new Date(y, m - 1, d);
const DASH = '\u2013'; // the en dash journal.pageStatus already uses

function journalState(over = {}) {
  const s = initialState();
  return {
    ...s,
    settings: { ...s.settings, language: 'en' },
    activeParams: { tab: 'reflections' },
    duaJournal: [],
    reflections: [],
    ...over,
  };
}

describe('weekRangeLabel: the week as a date span', () => {
  test('a week inside one month writes the month once', () => {
    assert.equal(weekRangeLabel(day(2026, 12, 25), 'en'), `21${DASH}27 December`);
    assert.equal(weekRangeLabel(day(2026, 12, 25), 'ar'), `٢١${DASH}٢٧ ديسمبر`);
  });

  test('a week crossing a month or a year writes both ends', () => {
    // 2026-W53 runs Mon 28 Dec 2026 to Sun 3 Jan 2027.
    assert.equal(isoWeekKey(day(2027, 1, 1)), '2026-W53');
    assert.equal(weekRangeLabel(day(2027, 1, 1), 'en'), `28 December ${DASH} 3 January`);
    assert.equal(weekRangeLabel(day(2027, 1, 1), 'ar'), `٢٨ ديسمبر ${DASH} ٣ يناير`);
  });

  test('every day of a week carries that week’s span', () => {
    const monday = weekRangeLabel(day(2026, 12, 21), 'en');
    for (let i = 0; i < 7; i += 1) {
      assert.equal(weekRangeLabel(day(2026, 12, 21 + i), 'en'), monday);
    }
    // Sunday is the week's last day, Monday the next week's first.
    assert.equal(weekRangeLabel(day(2026, 12, 27), 'en'), `21${DASH}27 December`);
    assert.equal(weekRangeLabel(day(2026, 12, 28), 'en'), `28 December ${DASH} 3 January`);
  });

  test('the Arabic span carries no Latin digit and no Latin letter', () => {
    for (const d of [day(2026, 12, 25), day(2027, 1, 1), day(2026, 3, 7)]) {
      const label = weekRangeLabel(d, 'ar');
      assert.doesNotMatch(label, /[0-9]/, label);
      assert.doesNotMatch(label, /[A-Za-z]/, label);
    }
  });

  test('hostile input falls back to the current week, never throws', () => {
    const today = weekRangeLabel(new Date(), 'en');
    assert.equal(weekRangeLabel('not a date', 'en'), today);
    assert.equal(weekRangeLabel(new Date(NaN), 'en'), today);
    assert.equal(weekRangeLabel(undefined, 'en'), today);
  });
});

describe('reflectionDateLabel: the row shows a date, not a key', () => {
  test('a record with a timestamp shows its own day', () => {
    const ts = day(2026, 12, 25).getTime();
    assert.equal(reflectionDateLabel({ ts }, 'en'), 'Friday 25 December');
    assert.equal(reflectionDateLabel({ ts }, 'ar'), 'الجمعة، ٢٥ ديسمبر');
  });

  test('a record saved before ts existed falls back to its week span', () => {
    assert.equal(reflectionDateLabel({ week: '2026-W52' }, 'en'), `21${DASH}27 December`);
    assert.equal(reflectionDateLabel({ week: '2026-W52' }, 'ar'), `٢١${DASH}٢٧ ديسمبر`);
    // The fallback is the header's own function, so the two cannot diverge.
    assert.equal(
      reflectionDateLabel({ week: '2026-W52' }, 'en'),
      weekRangeLabel(day(2026, 12, 25), 'en')
    );
  });

  test('a record with neither says nothing rather than a raw key', () => {
    assert.equal(reflectionDateLabel({}, 'en'), '');
    assert.equal(reflectionDateLabel({ week: 'not-a-week' }, 'en'), '');
    assert.equal(reflectionDateLabel({ ts: 0, week: '' }, 'en'), '');
    assert.equal(reflectionDateLabel({ week: '2026-W60' }, 'en'), '');
  });

  test('the week key itself did not move', () => {
    // The key is the rotation unit, the storage key and the search filter.
    assert.equal(isoWeekKey(day(2026, 12, 25)), '2026-W52');
    assert.equal(isoWeekKey(day(2026, 12, 21)), '2026-W52');
    assert.equal(isoWeekKey(day(2027, 1, 3)), '2026-W53');
    assert.equal(isoWeekKey(day(2027, 1, 4)), '2027-W01');
  });
});

describe('the journal renders the labels, in both languages', () => {
  const ts = day(2026, 12, 25).getTime();
  const reflection = { id: 'r1', ts, week: '2026-W52', promptId: 'gratitude', text: 'Grateful' };
  const withLang = (lang, over = {}) =>
    journalState({ settings: { ...initialState().settings, language: lang }, ...over });

  /**
   * The prompt panel's header is *this* week, so it reads the wall clock. Pin the
   * clock to the record's own day: without that the header assertion says what
   * the calendar said on the day the test was written, and goes red for the
   * wrong reason the moment a week turns (it did, on 28 December 2026).
   */
  const renderAt = (t, lang, over) => {
    t.mock.timers.enable({ apis: ['Date'], now: ts });
    try {
      return renderJournal(withLang(lang, over));
    } finally {
      t.mock.reset();
    }
  };

  test('no surface prints the ISO key as text', (t) => {
    for (const lang of ['en', 'ar']) {
      const html = renderAt(t, lang, { reflections: [reflection] });
      // The key survives where it belongs — data-week on the save button and
      // datetime on the row — but it is never the text a reader reads.
      assert.doesNotMatch(html, />\s*\d{4}-W\d{2}\s*</, `${lang}: the key reached the screen`);
    }
  });

  test('the header shows the span and the row shows the day', (t) => {
    const html = renderAt(t, 'en', { reflections: [reflection] });
    assert.match(html, new RegExp(`<span class="view__meta">21${DASH}27 December</span>`));
    assert.match(html, /<time datetime="2026-W52">Friday 25 December<\/time>/);
  });

  test('the Arabic header is not forced to ltr and keeps Arabic digits', (t) => {
    const html = renderAt(t, 'ar', { reflections: [reflection] });
    assert.doesNotMatch(html, /view__meta" dir="ltr"/);
    assert.match(html, new RegExp(`<span class="view__meta">٢١${DASH}٢٧ ديسمبر</span>`));
    assert.match(html, /<time datetime="2026-W52">الجمعة، ٢٥ ديسمبر<\/time>/);
  });

  test('the <time> element keeps a machine-readable datetime', (t) => {
    // An older record with no week still gets a valid datetime from its ts.
    const legacy = { id: 'r2', ts, week: '', promptId: '', text: 'old' };
    const html = renderAt(t, 'en', { reflections: [legacy] });
    assert.match(html, /<time datetime="2026-12-25">Friday 25 December<\/time>/);
  });

  test('the view has no second copy of the week label', () => {
    // One helper, three renders: if a fourth site appears that formats a week
    // itself, this pin is where it gets noticed.
    const src = read('js/views/journal.js');
    assert.equal(src.match(/reflectionDateLabel\(e, lang\)/g).length, 2);
    assert.equal(src.match(/weekRangeLabel\(/g).length, 1);
    assert.doesNotMatch(src, />\$\{escapeHTML\(e\.week\)\}</, 'a raw key is rendered again');
  });
});
