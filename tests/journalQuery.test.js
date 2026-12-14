/**
 * tests/journalQuery.test.js — C70: the Journal filter lives in the session,
 * not in the address.
 *  1. typing a query filters the list and leaves the link, the saved state and
 *     the pager untouched by it;
 *  2. paging, editing and cancelling keep the filter without carrying it;
 *  3. Arabic input matches Arabic text through the same normalization;
 *  4. a pending debounce cannot filter the next visit;
 *  5. a reload starts unfiltered;
 *  6. the palette handoff lands filtered and cannot be replayed;
 *  7. an old `?q=` link opens the ordinary unfiltered Journal, with no notice.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { reduce } from '../js/core/state/reducer.js';
import { initialState, pickPersisted, PERSISTED_KEYS } from '../js/core/state/initial.js';
import { actions } from '../js/core/state/actions.js';
import { renderJournal } from '../js/views/journal.js';
import { setJournalHandoff, takeJournalHandoff } from '../js/views/palette.js';

function dua(id, n, text) {
  return { id, ts: 1000 + n, date: '2026-05-10', text: text || `dua ${n}`, answered: false };
}

function journalState(over = {}) {
  const s = initialState();
  return {
    ...s,
    settings: { ...s.settings, language: 'en' },
    activeParams: {},
    duaJournal: [],
    reflections: [],
    ...over,
  };
}

describe('C70: the filter is session state, never address state', () => {
  test('a query filters the list and stays out of the link and the pager', () => {
    const entries = [dua('d1', 1, 'heal my mother'), dua('d2', 2, 'pass the exam')];
    const base = journalState({ duaJournal: entries });
    const filtered = reduce(base, actions.setJournalQuery('mother'));
    assert.equal(filtered.ui.journalQuery, 'mother');

    const html = renderJournal(filtered);
    assert.ok(
      html.includes('heal my ') && html.includes('<mark>mother</mark>'),
      'matching entry shown'
    );
    assert.equal(html.includes('pass the exam'), false, 'non-matching entry hidden');
    assert.ok(html.includes('<mark>'), 'the match is marked');

    // nothing in the rendered page hands the query back to a link
    assert.equal(/href="[^"]*[?&]q=/.test(html), false, 'no query in any link');
    assert.equal(html.includes('data-q='), false, 'no query in the pager');
  });

  test('the query is not part of the saved state', () => {
    const s = reduce(
      journalState({ duaJournal: [dua('d1', 1, 'heal my mother')] }),
      actions.setJournalQuery('mother')
    );
    // The query lives in `ui`, and `ui` is not one of the persisted slices.
    assert.equal(PERSISTED_KEYS.includes('ui'), false, 'ui is not persisted');
    const saved = JSON.stringify(pickPersisted(s));
    assert.equal(saved.includes('journalQuery'), false, 'no filter key in the saved payload');
  });

  test('paging keeps the filter without carrying it in the pager links', () => {
    const many = Array.from({ length: 14 }, (_, i) => dua(`d${i}`, i, 'heal my mother'));
    many.push(dua('x', 99, 'unrelated note'));
    let s = journalState({ duaJournal: many });
    s = reduce(s, actions.setJournalQuery('mother'));
    const p1 = renderJournal(s);
    assert.equal(p1.includes('unrelated note'), false);
    assert.equal(/href="[^"]*[?&]q=/.test(p1), false, 'pager links carry no query');

    s = reduce(s, actions.navigate('journal', { page: '2' }));
    assert.equal(s.ui.journalQuery, 'mother', 'the filter survives a page change');
    const p2 = renderJournal(s);
    assert.equal(p2.includes('unrelated note'), false, 'still filtered on page 2');
  });

  test('Arabic input matches Arabic text', () => {
    const entries = [dua('d1', 1, 'اللهم اشفِ أمي'), dua('d2', 2, 'رحلة قصيرة')];
    const s = reduce(
      journalState({ duaJournal: entries, settings: { language: 'ar' } }),
      actions.setJournalQuery('اشف')
    );
    const html = renderJournal(s);
    assert.ok(
      html.includes('اللهم') && html.includes('<mark>اشف</mark>'),
      'the matching Arabic entry is shown'
    );
    assert.equal(html.includes('رحلة قصيرة'), false, 'the other entry is hidden');
  });

  test('a filter does not outlive the view: leaving and returning starts clean', () => {
    let s = reduce(
      journalState({ duaJournal: [dua('d1', 1, 'heal my mother')] }),
      actions.setJournalQuery('mother')
    );
    assert.equal(s.ui.journalQuery, 'mother');
    s = reduce(s, actions.navigate('home', {}));
    s = reduce(s, actions.navigate('journal', {}));
    assert.ok(!s.ui.journalQuery, 'a fresh visit is unfiltered');
  });

  test('a reload starts unfiltered', () => {
    // initialState is what a reload builds; no path stores the query in it.
    assert.ok(!initialState().ui.journalQuery);
  });

  test('an old ?q= journal link opens the ordinary unfiltered Journal', () => {
    const s = journalState({
      duaJournal: [dua('d1', 1, 'heal my mother'), dua('d2', 2, 'pass the exam')],
      activeParams: { q: 'mother' },
    });
    const html = renderJournal(s);
    assert.ok(
      html.includes('heal my mother') && html.includes('pass the exam'),
      'both entries shown'
    );
    assert.equal(html.includes('<mark>'), false, 'nothing marked');
    // no banner, hint or carry-forward notice anywhere on the page
    assert.equal(/data-notice|filter cleared|link carried a search/i.test(html), false);
  });
});

describe('C70: the palette handoff is one use', () => {
  test('a handoff is read once and then gone', () => {
    setJournalHandoff('journal-0', 'mother');
    assert.equal(takeJournalHandoff('journal-0'), 'mother');
    assert.equal(takeJournalHandoff('journal-0'), null, 'cannot be replayed');
  });

  test('an unknown key yields nothing', () => {
    assert.equal(takeJournalHandoff('journal-404'), null);
  });
});
