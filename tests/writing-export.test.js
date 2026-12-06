/**
 * (v5.17.194, C26) "Export my writing": one plain-text file of the person's
 * own words. Pure builder + wiring pins. TZ is pinned: the file's date lines
 * are device-local days.
 */
process.env.TZ = 'UTC';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildWritingExport } from '../js/domain/writingExport.js';
import { initialState } from '../js/core/state/initial.js';
import { renderSettings } from '../js/views/settings.js';
import { en as EN } from '../js/core/i18n/en.js';
import { ar as AR } from '../js/core/i18n/ar.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

function full() {
  const st = initialState();
  st.duaJournal = [
    {
      id: 'd1',
      ts: Date.UTC(2026, 10, 2, 12),
      date: '2026-11-02',
      text: 'Ya Allah, ease my exams',
      answered: true,
    },
    { id: 'd2', ts: Date.UTC(2026, 10, 1, 12), text: 'Guide my family', answered: false },
  ];
  st.reflections = [
    { id: 'r1', ts: Date.UTC(2026, 10, 3, 9), week: '2026-W45', text: 'Patience this week' },
  ];
  st.ayahNotes = {
    '2:255': 'Ayat al-Kursi note',
    '1:2': 'Alhamdulillah note',
    '999:1': 'bad',
    'x:y': 'bad',
  };
  st.hadithNotes = { 'nawawi:2': 'second note', 'nawawi:1': 'first note', '../x:1': 'bad' };
  st.calendarNotes = [
    { id: 'c2', title: 'Fast', body: 'Mondays', startDate: '2026-12-01', recurrence: 'weekly' },
    {
      id: 'c1',
      title: 'Retreat',
      body: '',
      startDate: '2026-11-20',
      endDate: '2026-11-22',
      recurrence: 'range',
    },
  ];
  st.quran = {
    ...st.quran,
    meta: {
      surahs: [
        { number: 1, nameTransliteration: 'Al-Fatihah', nameAr: 'الفاتحة', nameEn: 'The Opening' },
        { number: 2, nameTransliteration: 'Al-Baqarah', nameAr: 'البقرة', nameEn: 'The Cow' },
      ],
    },
  };
  st.hadith = {
    ...st.hadith,
    index: {
      books: [{ id: 'nawawi', name: { en: 'Forty Hadith of an-Nawawi', ar: 'الأربعون النووية' } }],
    },
  };
  return st;
}

test('every kind of writing lands in one file, labelled and ordered', () => {
  const { text, counts, empty } = buildWritingExport(full(), 'en');
  assert.equal(empty, false);
  assert.deepEqual(counts, {
    duas: 2,
    reflections: 1,
    ayahNotes: 2,
    hadithNotes: 2,
    calendarNotes: 2,
  });
  for (const s of [
    'Nur al-Dhikr \u2014 My writing',
    '== My duas ==',
    '[2026-11-02] \u2713',
    'Ya Allah, ease my exams',
    '[2026-11-01]',
    '== Reflections ==',
    '[2026-11-03]',
    'Patience this week',
    'Al-Fatihah 1:2',
    'Al-Baqarah 2:255',
    'Forty Hadith of an-Nawawi \u2014 Hadith 1',
    'Forty Hadith of an-Nawawi \u2014 Hadith 2',
    '[2026-11-20 \u2192 2026-11-22] Retreat',
    '[2026-12-01] Fast',
    'Mondays',
  ])
    assert.ok(text.includes(s), `missing: ${s}`);
  assert.ok(text.indexOf('1:2') < text.indexOf('2:255'), 'ayah notes in corpus order');
  assert.ok(text.indexOf('Hadith 1') < text.indexOf('Hadith 2'), 'hadith notes by number');
  assert.ok(text.indexOf('Retreat') < text.indexOf('Fast'), 'calendar notes by date');
});

test('duas and reflections read oldest first, like the notes sections', () => {
  const st = full();
  st.reflections = [
    { id: 'r2', ts: Date.UTC(2026, 10, 9), text: 'later reflection' },
    { id: 'r1', ts: Date.UTC(2026, 10, 3), text: 'earlier reflection' },
  ];
  const { text } = buildWritingExport(st, 'en');
  assert.ok(text.indexOf('Guide my family') < text.indexOf('Ya Allah, ease my exams'), 'duas');
  assert.ok(text.indexOf('earlier reflection') < text.indexOf('later reflection'), 'reflections');
});

test('Arabic fallback when the surah name is not loaded', () => {
  const st = initialState();
  st.ayahNotes = { '2:255': 'n' };
  assert.ok(buildWritingExport(st, 'ar').text.includes('سورة 2، آية 255'));
});

test('the download loads the surah and book metadata before building', () => {
  const h = read('js/app/handlers/journal.js');
  const fn = h.slice(
    h.indexOf('async function downloadWritingExport'),
    h.indexOf('/* ---------------- In-place edit')
  );
  assert.ok(fn.indexOf('ensureQuranMeta') < fn.indexOf('buildWritingExport('), 'quran meta first');
  assert.ok(
    fn.indexOf('ensureHadithIndex') < fn.indexOf('buildWritingExport('),
    'hadith index first'
  );
  assert.match(fn, /allSettled/, 'a failed load never blocks the export');
});

test('an entry with no date omits the date line instead of "[]"', () => {
  const st = initialState();
  st.duaJournal = [
    { id: 'a', text: 'undated dua', answered: false },
    { id: 'b', text: 'undated answered dua', answered: true },
  ];
  st.reflections = [{ id: 'r', text: 'undated reflection' }];
  const { text } = buildWritingExport(st, 'en');
  assert.ok(!text.includes('[]'), 'no empty brackets');
  assert.ok(text.includes('undated dua') && text.includes('undated reflection'));
  assert.ok(text.includes('\u2713\nundated answered dua'), 'answered mark kept');
});

test('click handlers catch the async export; names are warmed when Settings/Journal render', () => {
  const h = read('js/app/handlers/journal.js');
  assert.match(h, /downloadWritingExport\(\)\.catch\(/);
  assert.ok(h.includes("'writing.exportFailed'"));
  assert.ok(
    !/'(journal-export|export-writing)': \(\) => \{\s*downloadWritingExport\(\);/.test(h),
    'no bare floating promise'
  );
  const sub = read('js/app/stateSub.js');
  const at = sub.indexOf('(v5.17.196, C26c)');
  assert.ok(at > 0);
  const block = sub.slice(at, at + 900);
  assert.ok(block.includes('VIEWS.SETTINGS') && block.includes('VIEWS.JOURNAL'));
  assert.ok(block.includes('ensureQuranMeta()') && block.includes('ensureHadithIndex()'));
  assert.ok(
    block.includes('indexFailed') && block.includes("loadErrors?.['quran-meta']"),
    'no retry loop on failure'
  );
  assert.ok(EN['writing.exportFailed'] && AR['writing.exportFailed']);
});

test('malformed keys never reach the file', () => {
  const { text } = buildWritingExport(full(), 'en');
  assert.ok(!text.includes('bad'));
  assert.ok(!text.includes('999'));
});

test('honest empty state: nothing written means no file, not a header-only file', () => {
  const st = initialState();
  const out = buildWritingExport(st, 'en');
  assert.equal(out.empty, true);
  assert.equal(out.text, '');
  st.ayahNotes = { '1:1': '   ' };
  st.duaJournal = [{ id: 'x', ts: 1, text: '  ' }];
  assert.equal(buildWritingExport(st, 'en').empty, true, 'blank notes do not count');
});

test('names degrade to the bare reference when metadata is not loaded', () => {
  const st = initialState();
  st.ayahNotes = { '2:255': 'n' };
  st.hadithNotes = { bukhari: undefined, 'bukhari:7': 'h' };
  const { text } = buildWritingExport(st, 'en');
  assert.ok(text.includes('Surah 2, ayah 255'));
  assert.ok(text.includes('bukhari \u2014 Hadith 7'));
});

test('Arabic export uses Arabic headings and names', () => {
  const { text } = buildWritingExport(full(), 'ar');
  assert.ok(text.includes('أدعيتي'));
  assert.ok(text.includes('البقرة 2:255'));
  assert.ok(text.includes('الأربعون النووية'));
});

test("only the person's own words: the module never touches corpus text, network or storage", () => {
  const src = read('js/domain/writingExport.js');
  for (const bad of [
    'fetch(',
    'XMLHttpRequest',
    'localStorage',
    'indexedDB',
    'navigator.',
    'document.',
  ]) {
    assert.ok(!src.includes(bad), `no ${bad}`);
  }
  assert.ok(
    !/\.arabic|\.translation|\.text\b.*item/.test(
      src.replace(/d\.text|r\.text|a\.text|n\.text/g, '')
    ),
    'no corpus fields'
  );
});

test('wiring: journal link and Settings > Data share one download; backup untouched', () => {
  const h = read('js/app/handlers/journal.js');
  assert.match(h, /'journal-export': \(\) => \{\s*runWritingExport\(\)/);
  assert.match(h, /'export-writing': \(\) => \{\s*runWritingExport\(\)/);
  assert.ok(
    !/\bfetch\(/.test(
      h.slice(
        h.indexOf('function downloadWritingExport'),
        h.indexOf('/* ---------------- In-place edit')
      )
    ),
    'no network'
  );
  const html = renderSettings({ ...initialState(), activeView: 'settings', activeParams: {} });
  assert.ok(html.includes('data-action="export-writing"'), 'Settings data row');
  assert.ok(html.includes('data-action="export-backup"'), 'JSON backup still there');
  const jv = read('js/views/journal.js');
  assert.ok(jv.includes('data-action="journal-export"'));
  assert.ok(read('sw.js').includes("'js/domain/writingExport.js'"), 'precached');
});

test('EN and AR strings exist and differ', () => {
  for (const k of ['writing.export', 'writing.exportEmpty', 'journal.export']) {
    assert.ok(EN[k] && AR[k], k);
    assert.notEqual(EN[k], AR[k], k);
  }
});

test('C26d: the guard-reset block never drops an in-flight hadith index fetch', () => {
  const sub = read('js/app/stateSub.js');
  const at = sub.indexOf('if (!state.hadith.index) {');
  assert.ok(at > 0);
  const block = sub.slice(at, at + 700);
  assert.ok(!/rt\.hadithIndexFetch = null/.test(block), 'does not null the in-flight promise');
  assert.match(block, /if \(!rt\.hadithIndexFetch\) rt\.hadithIndexStarted = false/);
  const hd = read('js/app/hadithData.js');
  const fn = hd.slice(
    hd.indexOf('export async function ensureHadithIndex'),
    hd.indexOf('export async function ensureHadithBook')
  );
  assert.ok(
    fn.indexOf('rt.hadithIndexFetch = flight') < fn.indexOf('await fetchJSON(HADITH_INDEX_URL)'),
    'promise published before the loader runs'
  );
});

test('C27: every backoff tier is in TIER_COOLDOWNS and an explicit Retry clears it', async () => {
  const lazy = readFileSync(new URL('../js/app/lazyData.js', import.meta.url), 'utf8');
  assert.match(lazy, /singleton\('quranMetaFetchStarted', 'quranMetaCooldownUntil'\)/);
  const map = lazy.slice(
    lazy.indexOf('const TIER_COOLDOWNS = {'),
    lazy.indexOf('};', lazy.indexOf('const TIER_COOLDOWNS = {'))
  );
  // Every field that arms a 30s backoff must be clearable by key.
  const armed = [...lazy.matchAll(/rt\.(\w+CooldownUntil) = Date\.now\(\) \+ 30_000/g)].map(
    (m) => m[1]
  );
  assert.equal(new Set(armed).size, 5, 'five tiers arm a cooldown');
  for (const field of new Set(armed))
    assert.ok(map.includes(`'${field}'`), `${field} is in TIER_COOLDOWNS`);
  assert.match(
    lazy,
    /export function clearTierCooldown\(key\) \{\s*const field = TIER_COOLDOWNS\[key\];\s*if \(field\) rt\[field\] = 0;/
  );
  assert.match(lazy, /export function retryQuranMeta\(\) \{\s*clearTierCooldown\('quran-meta'\);/);
  // (v5.17.233) Coverage is not pairing: swapping two keys' fields keeps the
  // loop above green while Retry clears the wrong tier. One exact pair each.
  for (const [key, field] of [
    ['quran-meta', 'quranMetaCooldownUntil'],
    ['quran-roots', 'quranRootsCooldownUntil'],
    ['quran-roots-full', 'quranRootsFullCooldownUntil'],
    ['tafsir-editions', 'tafsirEditionsCooldownUntil'],
    ['tajweed-pool', 'tajweedPoolCooldownUntil'],
  ]) {
    assert.ok(map.includes(`'${key}': '${field}'`), `${key} must map to ${field}`);
  }
  const sys = readFileSync(new URL('../js/app/handlers/system.js', import.meta.url), 'utf8');
  assert.match(sys, /clearTierCooldown\(ds\.key\)/);
});

test('C28: the quran-meta latch is only cleared when no fetch is in flight', async () => {
  const lazy = readFileSync(new URL('../js/app/lazyData.js', import.meta.url), 'utf8');
  assert.match(
    lazy,
    /export function isQuranMetaFetchInFlight\(\) \{\s*return Boolean\(quranMetaResource\.pending\);/
  );
  const sub = readFileSync(new URL('../js/app/stateSub.js', import.meta.url), 'utf8');
  assert.match(sub, /isQuranMetaFetchInFlight,[\s\S]*\} from '\.\/lazyData\.js';/);
  assert.match(
    sub,
    /if \(!state\.quran\.meta && !isQuranMetaFetchInFlight\(\)\) rt\.quranMetaFetchStarted = false;/
  );
  // The unconditional clear wiped the latch mid-fetch; it must not come back.
  assert.ok(
    !/if \(!state\.quran\.meta\) rt\.quranMetaFetchStarted = false;/.test(sub),
    'the latch is never cleared unconditionally'
  );
});
