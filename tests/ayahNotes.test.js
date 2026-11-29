/**
 * tests/ayahNotes.test.js — (v5.17.192, C23) private per-ayah notes: the
 * reducer contract (corpus-ranged keys, blank-deletes, caps), the restore
 * sanitizer boundary, the study-rail affordance, and the My notes list.
 * Notes are local only: nothing here shares, uploads, or claims fiqh.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { reduce } from '../js/core/state/reducer.js';
import { initialState, PERSISTED_KEYS } from '../js/core/state/initial.js';
import { actions } from '../js/core/state/actions.js';
import { sanitizeRestoredPayload } from '../js/core/state/restore.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildStudyTray } from '../js/views/studyTray.js';
import { renderMyNotes, myNotesRows } from '../js/views/myNotes.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

describe('AYAH_NOTE_SET', () => {
  test('sets, updates, and deletes on blank', () => {
    let s = { ...initialState(), ayahNotes: {} };
    s = reduce(s, actions.setAyahNote('2:255', 'first thought'));
    assert.deepEqual(s.ayahNotes, { '2:255': 'first thought' });
    s = reduce(s, actions.setAyahNote('2:255', 'revised'));
    assert.deepEqual(s.ayahNotes, { '2:255': 'revised' });
    s = reduce(s, actions.setAyahNote('2:255', '   '));
    assert.deepEqual(s.ayahNotes, {}, 'blank deletes');
  });

  test('canonicalizes zero-padded keys', () => {
    let s = { ...initialState(), ayahNotes: {} };
    s = reduce(s, actions.setAyahNote('002:255', 'padded'));
    assert.deepEqual(s.ayahNotes, { '2:255': 'padded' });
  });

  test('drops out-of-corpus keys and hostile shapes, caps text', () => {
    const s0 = { ...initialState(), ayahNotes: {} };
    for (const a of [
      actions.setAyahNote('0:1', 'hi'),
      actions.setAyahNote('115:1', 'hi'),
      actions.setAyahNote('2:0', 'hi'),
      actions.setAyahNote('2:287', 'hi'),
      actions.setAyahNote('no-colon', 'hi'),
      actions.setAyahNote('__proto__:1', 'pollute'),
      { type: 'AYAH_NOTE_SET', key: '2:255', text: 42 },
      { type: 'AYAH_NOTE_SET', key: 42, text: 'hi' },
    ]) {
      const s = reduce(s0, a);
      assert.deepEqual(s.ayahNotes, {}, JSON.stringify(a));
    }
    const long = reduce(s0, actions.setAyahNote('2:255', 'a'.repeat(5000)));
    assert.equal(long.ayahNotes['2:255'].length, 2000, 'text capped');
    assert.equal({}.polluted, undefined, 'no prototype pollution');
  });

  test('no-op when the text is unchanged or deleting a missing key', () => {
    let s = { ...initialState(), ayahNotes: {} };
    s = reduce(s, actions.setAyahNote('1:1', 'same'));
    assert.equal(reduce(s, actions.setAyahNote('1:1', 'same')), s, 'unchanged text is a no-op');
    const empty = { ...initialState(), ayahNotes: {} };
    assert.equal(reduce(empty, actions.setAyahNote('1:1', '')), empty, 'missing delete is a no-op');
  });

  test('map caps at 1000 entries', () => {
    let s = { ...initialState(), ayahNotes: {} };
    for (let a = 1; a <= 286; a++) s = reduce(s, actions.setAyahNote(`1:${a}`, 'n'));
    for (let a = 1; a <= 200; a++) s = reduce(s, actions.setAyahNote(`2:${a}`, 'n'));
    for (let a = 1; a <= 286; a++) s = reduce(s, actions.setAyahNote(`3:${a}`, 'n'));
    for (let a = 1; a <= 228; a++) s = reduce(s, actions.setAyahNote(`4:${a}`, 'n'));
    assert.equal(Object.keys(s.ayahNotes).length, 1000);
    const after = reduce(s, actions.setAyahNote('5:1', 'over'));
    assert.equal(Object.keys(after.ayahNotes).length, 1000, 'new key over the cap refused');
    assert.equal('5:1' in after.ayahNotes, false);
  });

  test('notes persist across reloads', () => {
    assert.ok(PERSISTED_KEYS.includes('ayahNotes'));
  });
});

describe('restore sanitizer', () => {
  test('keeps valid notes, drops hostile ones, caps the map', () => {
    const out = sanitizeRestoredPayload({
      ayahNotes: {
        '2:255': 'my reflection',
        'bad key!': 'x',
        '2:abc': 'x',
        '999:1': 'x',
        '1:0': 'x',
        '3:100': '   ',
        '3:101': 42,
        '002:007': 'padded',
      },
    });
    assert.deepEqual(out.ayahNotes, { '2:255': 'my reflection', '2:7': 'padded' });
    const big = {};
    for (let i = 1; i <= 1200; i++) big[`1:${(i % 286) + 1}:${i}`] = 'n';
    for (let i = 1; i <= 1200; i++) big[`${(i % 114) + 1}:${(i % 7) + 1}`] = `note ${i}`;
    assert.equal(
      Object.keys(sanitizeRestoredPayload({ ayahNotes: big }).ayahNotes).length <= 1000,
      true
    );
  });
});

/* ------------------------------------------------------------------ */
/* Study rail affordance                                                */
/* ------------------------------------------------------------------ */

const trayState = (lang = 'en', ayahNotes = {}) => ({
  settings: { language: lang, showTranslation: false, quranTranslation: 'en-sahih' },
  quran: { surahs: { 2: { ayahs: [{ number: 255, text: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ' }] } } },
  quranWords: {
    2: { 255: [{ i: 1, text: 'اللَّهُ', lemma: 'اللَّه', root: 'أله', en: 'Allah' }] },
  },
  wordDict: { index: {} },
  rootsMeaning: { index: {} },
  quranRoots: {},
  mushafSession: { tafsirTab: null },
  studyTray: { surah: '2', ayah: '255', word: 1, surface: 'اللَّهُ' },
  ayahNotes,
});

describe('study rail note', () => {
  test('add control renders when no note exists; the note block stays hidden', () => {
    const html = buildStudyTray(trayState(), 2, 255, 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ');
    assert.match(html, /data-action="ayah-note-open"/);
    assert.match(html, /Add note/);
    assert.ok(!html.includes('study-tray__note-text'), 'no note block without a note');
  });

  test('existing note renders in the rail and the control switches to edit', () => {
    const html = buildStudyTray(
      trayState('en', { '2:255': 'read this before Fajr' }),
      2,
      255,
      'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ'
    );
    assert.match(html, /study-tray__note-text/);
    assert.match(html, /read this before Fajr/);
    assert.match(html, /Edit note/);
  });

  test('note text is escaped and localized in Arabic', () => {
    const html = buildStudyTray(
      trayState('ar', { '2:255': '<script>alert(1)</script>تدبر' }),
      2,
      255,
      'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ'
    );
    assert.ok(!html.includes('<script>alert'), 'note text is escaped');
    assert.match(html, /تحرير الملاحظة/);
  });
});

/* ------------------------------------------------------------------ */
/* My notes list                                                        */
/* ------------------------------------------------------------------ */

const listState = (lang = 'en', ayahNotes = {}) => ({
  settings: { language: lang },
  quran: {
    meta: {
      surahs: [
        { number: 1, nameTransliteration: 'Al-Fatihah', nameAr: 'الفاتحة' },
        { number: 2, nameTransliteration: 'Al-Baqarah', nameAr: 'البقرة' },
      ],
    },
  },
  ayahNotes,
});

describe('my notes list', () => {
  test('rows are corpus-ordered and malformed keys never render', () => {
    const rows = myNotesRows(
      listState('en', {
        '2:255': 'b',
        '1:1': 'a',
        '2:7': 'c',
        evil: 'x',
        '999:1': 'x',
        '3:2': '   ',
      })
    );
    assert.deepEqual(
      rows.map((r) => r[0]),
      ['1:1', '2:7', '2:255']
    );
  });

  test('singular count reads "1 note" / "ملاحظة واحدة"', () => {
    assert.match(renderMyNotes(listState('en', { '1:1': 'one' })), /1 note/);
    assert.ok(!renderMyNotes(listState('en', { '1:1': 'one' })).includes('1 notes'));
    assert.match(renderMyNotes(listState('ar', { '1:1': 'واحدة' })), /ملاحظة واحدة/);
  });

  test('renders rows with deep links, edit controls, and the count', () => {
    const html = renderMyNotes(listState('en', { '1:1': 'opening note', '2:255': 'throne verse' }));
    assert.match(html, /My notes/);
    assert.match(html, /2 notes/);
    assert.match(html, /#\/quran\/1\?ay=1/);
    assert.match(html, /data-action="ayah-note-open" data-surah="2" data-ayah="255"/);
    assert.match(html, /Al-Fatihah/);
    assert.match(html, /opening note/);
  });

  test('renders the honest empty state', () => {
    const html = renderMyNotes(listState('en', {}));
    assert.match(html, /No notes yet/);
    assert.ok(!html.includes('my-notes__row'));
  });

  test('renders Arabic chrome with Arabic surah names', () => {
    const html = renderMyNotes(listState('ar', { '2:255': 'تدبر' }));
    assert.match(html, /ملاحظاتي/);
    assert.match(html, /البقرة/);
    assert.match(html, /تدبر/);
  });
});

/* ------------------------------------------------------------------ */
/* Planner-caught regressions (v5.17.192 review)                        */
/* ------------------------------------------------------------------ */

describe('C23 review fixes', () => {
  test('my-notes styles ride the always-loaded cards.css, never quran.css', () => {
    // quran.css is route-lazy (PERF-02-ARCH): a cold #/my-notes open would
    // render unstyled if the rules lived there.
    assert.ok(
      !read('assets/css/quran.css').includes('.my-notes__'),
      'quran.css must not style my-notes'
    );
    assert.ok(
      read('assets/css/cards.css').includes('.my-notes__row'),
      'cards.css owns my-notes styles'
    );
    assert.ok(read('index.html').includes('assets/css/cards.css'), 'cards.css is always loaded');
  });

  test('the ayah card memo depends on this ayah note scalar', () => {
    // Saving a note from the open study tray must rebuild that card, or
    // the tray stays stale until reopened. The dep is the per-ayah scalar
    // (never the whole map) so other cards keep their memo.
    const src = read('js/views/quran.js');
    const depsBody = src.slice(
      src.indexOf('function ayahCardDeps'),
      src.indexOf('function sameMemoDeps')
    );
    assert.ok(depsBody.includes('ayahNotes'), 'ayahCardDeps lost the ayahNotes dep');
  });
});
