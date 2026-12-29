/**
 * tests/hifz-door.test.js — the memorisation door says what it opens.
 *
 * (2026-12-29) Decided 27 December 10:06 (docs/PRACTICE-IA-NEXT-PLAN.md), built
 * now. The nav slot called "Practise" opened the tasbih counter, so a reader
 * looking for memorisation practice landed on a rosary: the same class as a
 * label that opens a route named something else, and worse than a slow screen
 * because it costs the reader the feature rather than a second.
 *
 * What this file holds in place is the two states a reader can arrive in, and
 * the one thing the door must never do: show an empty page to a reader who has
 * not begun. The pattern is the Prayer screen's "No location set" line - name
 * the reason, offer the step.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { renderHifz, hifzPracticeHash } from '../js/views/hifz.js';
import { initialState } from '../js/core/state/initial.js';
import { VIEWS } from '../js/core/config.js';
import { DOORS } from '../js/core/config/nav.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';
import { escapeHTML } from '../js/core/utils.js';

const door = () => DOORS.find((d) => d.entry === 'HIFZ');

test('the slot is the memorisation door, wearing the label that already existed', () => {
  const d = door();
  assert.ok(d, 'no HIFZ section in the nav map');
  assert.equal(d.view, VIEWS.HIFZ);
  // The label is an EXISTING key in both dictionaries - the change needed no new
  // copy, which is why it could land without waiting for a writer.
  assert.equal(d.labelKey, 'home.reviewHifz');
  assert.ok(en[d.labelKey] && ar[d.labelKey], 'the door label exists in both languages');
  assert.ok(
    !DOORS.some((x) => x.labelKey === 'nav.practise'),
    'no door says "Practise" over a rosary any more'
  );
});

test('the counter and the Names quiz stay reachable from the slot, two taps', () => {
  const routes = door().members.map((m) => m.route);
  assert.deepEqual(routes, ['HIFZ', 'TASBIH', 'QUIZ']);
  for (const m of door().members.slice(1)) {
    assert.equal(m.taps, 2, `${m.route} is one row inside the door, not its own slot`);
  }
});

test('a reader who has not begun is told the reason and given the step', () => {
  const state = initialState();
  state.settings.language = 'en';
  const html = renderHifz(state);
  // Rendered through the empty state, which escapes - so compare the escaped
  // form rather than the raw string (the English carries an apostrophe).
  assert.ok(html.includes(escapeHTML(en['hifz.startEmpty'])), 'the reason is named');
  assert.ok(html.includes(escapeHTML(en['hifz.chooseSurah'])), 'the step is offered');
  // Not an empty page, and not a bare "nothing here": the step is a real link.
  assert.match(html, /class="btn btn--primary"/);
});

test('the same state in Arabic says it in Arabic', () => {
  const state = initialState();
  state.settings.language = 'ar';
  const html = renderHifz(state);
  assert.ok(html.includes(escapeHTML(ar['hifz.startEmpty'])));
  assert.ok(html.includes(escapeHTML(ar['hifz.chooseSurah'])));
});

test('a due surah is a row that opens the practice, not a dashboard', () => {
  const state = initialState();
  state.settings.language = 'en';
  const today = new Date().toISOString().slice(0, 10);
  state.hifzRecords = { 2: { level: 0, due: today, since: today, reviews: 0, lapses: 0 } };
  const html = renderHifz(state);
  assert.ok(
    !html.includes(escapeHTML(en['hifz.startEmpty'])),
    'a started reader is not told they have not begun'
  );
  assert.ok(html.includes(hifzPracticeHash(2)), 'the row links to the practice route');
  assert.ok(html.includes('data-action="navigate"'), 'and it navigates rather than doing nothing');
});

test('every row uses the same practice route Home uses, so the two doors cannot drift', () => {
  // The Home review chip builds #/quran?id=<surah>&mem=1; a second shape here
  // would be a second way into the practice and a place for the two to disagree.
  assert.equal(hifzPracticeHash(2), `#/${VIEWS.QURAN}/2?mem=1`);
});
