import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { initialState } from '../js/core/state/initial.js';
import { isoWeekKey, weekRangeLabel, reflectionDateLabel } from '../js/domain/duaJournal.js';
import { renderJournal } from '../js/views/journal.js';

describe('Journal dates separate reader labels from ISO keys', () => {
  test('the weekly span is localized without exposing the ISO week key', () => {
    const date = new Date(2026, 11, 25, 12);
    assert.equal(isoWeekKey(date), '2026-W52');
    assert.equal(weekRangeLabel(date, 'en'), '21–27 December');

    const arabic = weekRangeLabel(date, 'ar');
    assert.match(arabic, /[٠-٩]/);
    assert.doesNotMatch(arabic, /[A-Za-z0-9]|W/);
    assert.ok(arabic.includes('ديسمبر'));
  });

  test('saved reflection dates use the active locale', () => {
    const timestamp = new Date(2026, 11, 25, 12).getTime();
    const english = reflectionDateLabel({ ts: timestamp, week: '2026-W52' }, 'en');
    const arabic = reflectionDateLabel({ ts: timestamp, week: '2026-W52' }, 'ar');

    assert.match(english, /Friday/);
    assert.match(english, /25/);
    assert.match(arabic, /الجمعة/);
    assert.match(arabic, /٢٥/);
    assert.doesNotMatch(arabic, /[A-Za-z0-9]|W/);
  });

  test('older reflections without timestamps use the readable week span', () => {
    const arabic = reflectionDateLabel({ week: '2026-W52' }, 'ar');
    assert.match(arabic, /ديسمبر/);
    assert.match(arabic, /[٠-٩]/);
    assert.doesNotMatch(arabic, /[A-Za-z0-9]|W/);
    assert.equal(reflectionDateLabel({ week: 'not-a-week' }, 'ar'), '');
  });

  test('the rendered Arabic Journal keeps ISO keys in machine fields only', () => {
    const state = initialState();
    const week = isoWeekKey(new Date());
    state.settings.language = 'ar';
    state.activeParams = { tab: 'reflections' };
    state.reflections = [
      {
        id: 'reflection-1',
        ts: new Date(2026, 11, 25, 12).getTime(),
        week,
        promptId: 'gratitude',
        text: 'الحمد لله',
      },
    ];

    const html = renderJournal(state);
    assert.ok(html.includes('datetime="' + week + '"'));
    assert.ok(html.includes('data-week="' + week + '"'));
    const visible = html.replace(/\b(?:datetime|data-week)="[^"]*"/g, '');
    assert.doesNotMatch(visible, /\d{4}-W\d{2}/);
    const timeLabels = [...html.matchAll(/<time datetime="[^"]+">([^<]+)<\/time>/g)].map(
      (match) => match[1]
    );
    assert.equal(timeLabels.length, 2);
    assert.ok(timeLabels.every((label) => !/[A-Za-z0-9]|W/.test(label)));
  });
});
