/**
 * tests/c61-notes-search.test.js — C61.
 *
 * My notes can be searched, and the search is transient by construction: it
 * lives in `ui`, which is neither a persisted key nor a URL param, so a query
 * over private notes cannot reach history, storage, a backup or a share. Two
 * empty states stay apart: no notes written is a different fact from none
 * matching.
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { renderMyNotes, noteMatches, myNotesRows, hadithNoteRows } from '../js/views/myNotes.js';
import { actions, store } from '../js/core/state.js';
import { clickHandlers } from '../js/app/handlers/journal.js';
import { persistedSnapshot } from '../js/core/state/restore.js';
import { VIEWS } from '../js/core/config.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

/** A state with both note kinds and a query, independent of the real store. */
function stateWith({ query = '', lang = 'en', ayahNotes = {}, hadithNotes = {} } = {}) {
  return {
    settings: { language: lang },
    ui: { notesQuery: query },
    ayahNotes,
    hadithNotes,
    quran: {
      meta: { surahs: [{ number: 2, nameTransliteration: 'Al-Baqarah', nameAr: 'البقرة' }] },
    },
    hadith: {
      index: { books: [{ id: 'bukhari', name: { en: 'Sahih al-Bukhari', ar: 'صحيح البخاري' } }] },
    },
  };
}

const NOTES = {
  ayahNotes: {
    '2:255': 'Reflection on mercy and the Throne verse',
    '2:286': 'A note about patience',
  },
  hadithNotes: {
    'bukhari:1': 'Intentions matter — actions are judged by them',
    'bukhari:2': 'A note about mercy in the hadith',
  },
};

const rowsShown = (html) => (html.match(/class="my-notes__row"/g) || []).length;

describe('the filter narrows both note kinds', () => {
  test('an ayah-note match leaves that row and drops the others', () => {
    const html = renderMyNotes(stateWith({ query: 'throne', ...NOTES }));
    assert.equal(rowsShown(html), 1);
    assert.ok(html.includes('data-note-key="2:255"'));
  });

  test('a hadith-note match leaves that row', () => {
    const html = renderMyNotes(stateWith({ query: 'judged', ...NOTES }));
    assert.equal(rowsShown(html), 1);
    assert.ok(html.includes('data-note-kind="hadith"'));
    assert.ok(html.includes('data-note-key="bukhari:1"'));
  });

  test('a reference line matches too, for both kinds', () => {
    assert.equal(rowsShown(renderMyNotes(stateWith({ query: '2:286', ...NOTES }))), 1);
    assert.equal(rowsShown(renderMyNotes(stateWith({ query: 'bukhari', ...NOTES }))), 2);
  });

  test('an empty query shows everything, exactly as before', () => {
    const html = renderMyNotes(stateWith({ query: '', ...NOTES }));
    assert.equal(rowsShown(html), 4);
    assert.equal(html.includes(en['notes.noMatchTitle']), false);
    assert.ok(html.includes(en['notes.count'].replace('{n}', '4 notes')), 'the plain count line');
  });
});

describe('the two empty states stay apart', () => {
  test('a no-match query shows the no-match state, not the never-written one', () => {
    const html = renderMyNotes(stateWith({ query: 'zzzz', ...NOTES }));
    assert.equal(rowsShown(html), 0);
    assert.ok(html.includes(en['notes.noMatchTitle']), 'the search-specific state');
    assert.equal(html.includes(en['notes.emptyTitle']), false, 'and never "No notes yet"');
    assert.ok(html.includes('data-action="notes-search-clear"'), 'with a way to clear');
  });

  test('a reader with no notes sees the never-written state, query or not', () => {
    for (const query of ['', 'anything']) {
      const html = renderMyNotes(stateWith({ query }));
      assert.ok(html.includes(en['notes.emptyTitle']), `query "${query}": the never-written state`);
      assert.equal(html.includes(en['notes.noMatchTitle']), false);
      assert.equal(html.includes('data-bind="notes-search"'), false, 'nothing to search');
      assert.equal(html.includes('view__meta'), false, 'and no count line at all');
    }
  });

  test('the count line appears only while filtering a non-empty collection', () => {
    const plain = renderMyNotes(stateWith({ query: '', ...NOTES }));
    assert.ok(plain.includes('4 notes'), 'the collection count when not filtering');
    const filtered = renderMyNotes(stateWith({ query: 'mercy', ...NOTES }));
    assert.ok(filtered.includes('2 notes'), 'the filtered count while filtering');
    const none = renderMyNotes(stateWith({ query: 'zzzz', ...NOTES }));
    assert.ok(
      none.includes(en['count.note.zero']),
      'a filtered-to-nothing count is honest, not hidden'
    );
  });
});

describe('the app matcher, not a third rule', () => {
  test('a query without diacritics matches a note written with them', () => {
    const html = renderMyNotes(
      stateWith({ query: 'الرحمن', ayahNotes: { '1:1': 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ' } })
    );
    assert.equal(rowsShown(html), 1);
  });

  test('ta-marbuta and alef variants match their other spellings', () => {
    assert.equal(noteMatches('رحمة من الله', 'رحمه'), true);
    assert.equal(noteMatches('إبراهيم الخليل', 'ابراهيم'), true);
    assert.equal(noteMatches('صلاة الفجر', 'صلاه'), true);
  });

  test('a spaced query matches an apostrophe-folded word, like the palette', () => {
    assert.equal(noteMatches("The Qur'an says", 'quran'), true);
    assert.equal(noteMatches("The Qur'an says", 'qur an'), true);
    assert.equal(noteMatches('nothing here', 'quran'), false);
  });
});

describe('nothing leaks, and leaving clears it', () => {
  beforeEach(() => {
    store.dispatch(actions.setNotesQuery(''));
    store.dispatch(actions.navigate(VIEWS.MY_NOTES, {}));
  });

  test('typing puts the query in transient ui only: no URL param, no saved key', () => {
    const before = persistedSnapshot(store.getState());
    store.dispatch(actions.setNotesQuery('private words'));
    const state = store.getState();
    assert.equal(state.ui.notesQuery, 'private words');
    assert.equal('q' in (state.activeParams || {}), false, 'no q in the view params');
    const after = persistedSnapshot(state);
    assert.deepEqual(Object.keys(after), Object.keys(before), 'no new persisted key');
    assert.equal(JSON.stringify(after).includes('private words'), false, 'the text is not saved');
  });

  test('leaving My notes clears the filter; returning starts unfiltered', () => {
    store.dispatch(actions.setNotesQuery('mercy'));
    assert.equal(store.getState().ui.notesQuery, 'mercy');
    store.dispatch(actions.navigate(VIEWS.HOME, {}));
    assert.equal(store.getState().ui.notesQuery || '', '', 'the query did not survive the exit');
    store.dispatch(actions.navigate(VIEWS.MY_NOTES, {}));
    assert.equal(store.getState().ui.notesQuery || '', '');
  });

  test('the clear control empties the query', () => {
    // The handler refocuses the field on the next frame; the unit runner has no
    // rAF, so it is stubbed for the call and removed again.
    const had = 'requestAnimationFrame' in globalThis;
    const previous = globalThis.requestAnimationFrame;
    const hadDoc = 'document' in globalThis;
    globalThis.requestAnimationFrame = (fn) => {
      fn();
      return 1;
    };
    globalThis.document = { getElementById: () => null };
    try {
      store.dispatch(actions.setNotesQuery('mercy'));
      clickHandlers['notes-search-clear']();
      assert.equal(store.getState().ui.notesQuery, '');
    } finally {
      if (had) globalThis.requestAnimationFrame = previous;
      else delete globalThis.requestAnimationFrame;
      if (!hadDoc) delete globalThis.document;
    }
  });

  test('clearing restores the full list', () => {
    const filtered = renderMyNotes(stateWith({ query: 'mercy', ...NOTES }));
    assert.ok(rowsShown(filtered) < 4);
    const cleared = renderMyNotes(stateWith({ query: '', ...NOTES }));
    assert.equal(rowsShown(cleared), 4);
  });
});

describe('Arabic and the read-only fault keep their own states', () => {
  test('the Arabic search field and no-match state use Arabic strings', () => {
    const html = renderMyNotes(stateWith({ query: 'zzzz', lang: 'ar', ...NOTES }));
    assert.ok(html.includes(ar['notes.searchPh']));
    assert.ok(html.includes(ar['notes.noMatchTitle']));
    assert.equal(html.includes(en['notes.noMatchTitle']), false);
  });

  test('a future-payload fault still shows its own state, with no search field', () => {
    const html = renderMyNotes(stateWith({ query: 'mercy', ...NOTES }), {
      storageFault: { cause: 'future' },
    });
    assert.ok(html.includes(en['notes.futureTitle']));
    assert.equal(html.includes('data-bind="notes-search"'), false);
    assert.equal(rowsShown(html), 0);
  });

  test('the row builders are untouched by the filter', () => {
    const state = stateWith(NOTES);
    assert.equal(myNotesRows(state).length, 2);
    assert.equal(hadithNoteRows(state).length, 2);
  });
});
