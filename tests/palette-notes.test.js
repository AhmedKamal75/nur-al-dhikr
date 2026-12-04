/**
 * (v5.17.218, C34) the reader's own ayah + hadith notes in the command
 * palette's own-writing group: a query matches note text, a malformed key
 * never renders, jump hrefs are exact, the 4-row cap holds, text is
 * escaped with dir="auto", and the group label is bilingual.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPaletteGroups, paletteGroupsHTML } from '../js/views/palette.js';
import { readFileSync } from 'node:fs';
import { myNotesRows, hadithNoteRows, ownNoteEntries } from '../js/views/myNotes.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

const LONG_BOOK = 'b'.repeat(41);
const state = {
  settings: { language: 'en' },
  quran: {
    meta: {
      surahs: [
        { number: 2, nameEn: 'Al-Baqarah', nameTransliteration: 'Al-Baqarah', nameAr: 'البقرة' },
      ],
    },
  },
  hadith: {
    index: { books: [{ id: 'bukhari', name: { en: 'Sahih al-Bukhari', ar: 'صحيح البخاري' } }] },
  },
  ayahNotes: {
    '2:255': 'Throne verse and my patience',
    '9999:1': 'patience bad',
    'x:1': 'patience bad',
    '1:1': '   ',
  },
  hadithNotes: {
    'bukhari:1': 'Intentions and patience',
    'bukhari:2': '   ',
    '../evil:2': 'patience bad',
    'muslim:abc': 'patience bad',
    [`${LONG_BOOK}:3`]: 'patience bad',
  },
};
const journalFrom = (q, lang = 'en') => ownNoteEntries(state, lang, q);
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

test('ownNoteEntries maps ayah then hadith notes with kind, ids and ref text', () => {
  const [ayah, hadith, ...rest] = ownNoteEntries(state, 'en', 'patience');
  assert.equal(rest.length, 0);
  assert.deepEqual(ayah, {
    text: 'Throne verse and my patience',
    sub: 'Al-Baqarah · 2:255',
    kind: 'ayah',
    s: 2,
    a: 255,
    query: 'patience',
  });
  assert.deepEqual(hadith, {
    text: 'Intentions and patience',
    sub: 'Sahih al-Bukhari · #1',
    kind: 'hadith',
    bookId: 'bukhari',
    n: 1,
    query: 'patience',
  });
  const ar = ownNoteEntries({ ...state, settings: { language: 'ar' } }, 'ar', 'q');
  assert.equal(ar[0].sub, 'البقرة · 2:255');
  assert.equal(ar[1].sub, 'صحيح البخاري · #1');
});

test('unknown book / unloaded surah degrade to the bare ref', () => {
  const bare = ownNoteEntries(
    { ayahNotes: { '2:255': 'x' }, hadithNotes: { 'zz:7': 'y' } },
    'en',
    'q'
  );
  assert.equal(bare[0].sub, '2:255');
  assert.equal(bare[1].sub, 'zz · #7');
});

test('collectDeps feeds the palette from ownNoteEntries', () => {
  const src = readFileSync(new URL('../js/app/palette.js', import.meta.url), 'utf8');
  assert.ok(/\.\.\.ownNoteEntries\(state, lang, qTrim\)/.test(src));
  const at = src.indexOf('const journal = qTrim');
  assert.ok(at > -1 && src.indexOf('ownNoteEntries(state, lang, qTrim)', at) > at);
});
