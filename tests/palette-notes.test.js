/**
 * (v5.17.218, C34) the reader's own ayah + hadith notes in the command
 * palette's own-writing group: a query matches note text, a malformed key
 * never renders, jump hrefs are exact, the 4-row cap holds, text is
 * escaped with dir="auto", and the group label is bilingual.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPaletteGroups, paletteGroupsHTML } from '../js/views/palette.js';
import { myNotesRows, hadithNoteRows } from '../js/views/myNotes.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

const state = {
  settings: { language: 'en' },
  ayahNotes: {
    '2:255': 'Throne verse and my patience',
    '9999:1': 'patience bad',
    'x:1': 'patience bad',
    '1:1': '   ',
  },
  hadithNotes: {
    'bukhari:1': 'Intentions and patience',
    '../evil:2': 'patience bad',
    'muslim:abc': 'patience bad',
  },
};
const journalFrom = (q) => [
  ...myNotesRows(state).map(([key, s, a, text]) => ({
    text,
    sub: key,
    kind: 'ayah',
    s,
    a,
    query: q,
  })),
  ...hadithNoteRows(state).map((r) => ({
    text: r.text,
    sub: `#${r.n}`,
    kind: 'hadith',
    bookId: r.bookId,
    n: r.n,
    query: q,
  })),
];
const run = (query, journal, lang = 'en') =>
  buildPaletteGroups({
    query,
    lang,
    journal,
    libraryHits: [],
    surahs: [],
    ayahIndex: null,
    reciters: [],
    books: [],
    history: [],
  });

test('a query matches note text and rows jump to the target', () => {
  const g = run('patience', journalFrom('patience')).groups.find((x) => x.key === 'journal');
  assert.equal(g.rows.length, 2);
  const ayah = g.rows.find((r) => r.data.view === 'quran');
  const hadith = g.rows.find((r) => r.data.view === 'hadith');
  assert.match(ayah.href, /#\/quran\/2\?ay=255$/);
  assert.deepEqual(ayah.data, { view: 'quran', id: '2', ay: '255' });
  assert.match(hadith.href, /#\/hadith\/bukhari\?n=1$/);
  assert.deepEqual(hadith.data, { view: 'hadith', id: 'bukhari', n: '1' });
  assert.equal(
    run('zzz', journalFrom('zzz')).groups.find((x) => x.key === 'journal'),
    undefined
  );
});

test('malformed keys and blank notes never render', () => {
  assert.deepEqual(
    myNotesRows(state).map((r) => r[0]),
    ['2:255']
  );
  assert.deepEqual(
    hadithNoteRows(state).map((r) => r.key),
    ['bukhari:1']
  );
});

test('the 4-row cap holds with notes included', () => {
  const many = Array.from({ length: 9 }, (_, i) => ({
    text: `patience ${i}`,
    sub: '',
    kind: 'ayah',
    s: 2,
    a: i + 1,
    query: 'patience',
  }));
  const g = run('patience', many).groups.find((x) => x.key === 'journal');
  assert.equal(g.rows.length, 4);
  assert.equal(g.total, 9);
});

test('note text is escaped and rendered dir="auto"', () => {
  const j = [
    {
      text: 'patience <img src=x onerror=1>',
      sub: 'r',
      kind: 'ayah',
      s: 1,
      a: 1,
      query: 'patience',
    },
  ];
  const { groups, terms } = run('patience', j);
  const html = paletteGroupsHTML(groups, terms, 'en', 0);
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('dir="auto"'));
});

test('group label is renamed in both languages', () => {
  assert.equal(en['palette.journal'], 'Journal & notes');
  assert.ok(ar['palette.journal'].includes('الملاحظات'));
  const g = run('patience', journalFrom('patience'), 'ar').groups.find((x) => x.key === 'journal');
  assert.equal(g.title, ar['palette.journal']);
});
