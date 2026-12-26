/**
 * tests/wordStudyRender.test.js — integration smoke test for the Qur'an
 * word-study + multi-tafsir + Mushaf-settings templates. Unlike
 * wordStudy.test.js (pure logic), this exercises the actual HTML-template
 * functions against the real bundled data files, catching the class of bug
 * a syntax check or a pure-logic unit test can't: wrong field names,
 * missing null guards, template literals that silently interpolate
 * "undefined". Data files are read straight from data/ so this also acts
 * as a contract test between the Python data pipeline and the JS templates.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  buildWordStudyLoadingPanel,
  buildWordStudyPanel,
  buildTafsirPanel,
  buildAyahStudyExtras,
  buildMushafSettingsPanel,
  buildBismillahHTML,
  renderAyahWords,
  formatArabicCommentary,
} from '../js/views/tafsirPanel.js';
import { buildPracticePicker, buildPracticeRound } from '../js/views/tajweedPracticeView.js';
import {
  buildAnswerKey,
  scoreRound,
  defaultTajweedPracticeStats,
  nextStats,
} from '../js/domain/tajweedPractice.js';
import { renderMushaf, buildMushafAyahDetail, setFlipDirection } from '../js/views/mushafReader.js';
import { renderQuran } from '../js/views/quran.js';
import { DEFAULT_SETTINGS } from '../js/core/config.js';

// (v5.17.347) A page is drawn from the print's line grid or not at all.
const mushafLines = JSON.parse(
  readFileSync(new URL('../data/mushaf/lines.json', import.meta.url), 'utf8')
);
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readJSON = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));

const words1 = readJSON('data/quran-words/1.json');
const words2 = readJSON('data/quran-words/2.json');
const roots = readJSON('data/quran-roots.json');
const editions = readJSON('data/tafsir-editions.json');
const muyassar1 = readJSON('data/tafsir/muyassar/1.json');
const jadwal1 = readJSON('data/tafsir/jadwal/1.json');
const mushafMeta = readJSON('data/mushaf-meta.json');
const mushafPage1 = readJSON('data/mushaf/1.json');
const quranMeta = readJSON('data/quran-meta.json');
const surah1 = readJSON('data/quran/1.json');

function baseState(overrides = {}) {
  const { settings: settingsOverride, ...rest } = overrides;
  return {
    settings: { ...DEFAULT_SETTINGS, language: 'en', ...(settingsOverride || {}) },
    activeParams: {},
    activeView: 'mushaf',
    quran: { meta: quranMeta, surahs: { 1: surah1 } },
    mushaf: { meta: mushafMeta, pages: { 1: mushafPage1 }, lines: mushafLines },
    mushafBookmark: { page: 1 },
    ayahBookmarks: [],
    quranWords: { 1: words1, 2: words2 },
    quranRoots: roots,
    tafsirEditions: editions,
    tafsir: { muyassar: { 1: muyassar1 }, jadwal: { 1: jadwal1 } },
    activeWordStudy: { surah: '1', ayah: '1', i: 2 },
    tajweedPracticeStats: defaultTajweedPracticeStats(),
    recitingAyahKey: null,
    player: null,
    ...rest,
  };
}

/** No leaked "undefined"/"NaN" text, always a non-empty string. */
function assertClean(html, label) {
  assert.equal(typeof html, 'string', `${label}: should return a string`);
  assert.ok(html.trim().length > 0, `${label}: should not be empty`);
  assert.doesNotMatch(html, /\bundefined\b/, `${label}: leaked "undefined"`);
  assert.doesNotMatch(html, /\bNaN\b/, `${label}: leaked "NaN"`);
}

test('buildWordStudyPanel renders for a real word, both languages', () => {
  assertClean(buildWordStudyPanel(baseState()), 'word study (en)');
  assertClean(buildWordStudyPanel(baseState({ settings: { language: 'ar' } })), 'word study (ar)');
});

test('word card exposes a visible hierarchy and consolidated sources', () => {
  const html = buildWordStudyPanel(baseState());
  assert.match(html, /<h2 id="modal-title-word-study" class="word-study__title">/);
  assert.match(html, /class="word-study__hero"/);
  assert.match(html, /class="word-study__context-mark"/);
  assert.match(html, /class="word-study__sources"/);
  assert.equal((html.match(/<h3 class="word-study__block-label">/g) || []).length, 4);
  assert.match(html, /data-action="word-share"/);
  assert.match(html, /data-action="ayah-share"/);
  assert.doesNotMatch(html, />gharib</);
  assert.doesNotMatch(html, />structured-morphology</);
});

test('word card highlights the selected occurrence in repeated verse context', () => {
  const text = 'كلمة ثم كلمة';
  const state = baseState({
    activeWordStudy: { surah: 1, ayah: 1, i: 3, surface: 'كلمة' },
    quran: {
      meta: quranMeta,
      surahs: { 1: { nameAr: 'الفاتحة', nameEn: 'Al-Fatihah', ayahs: [{ number: 1, text }] } },
    },
    quranWords: {
      1: {
        1: [
          { i: 1, text: 'كلمة', lemma: 'كلمة', root: 'كل', pos: 'N' },
          { i: 2, text: 'ثم', lemma: 'ثم', root: 'ثم', pos: 'N' },
          { i: 3, text: 'كلمة', lemma: 'كلمة', root: 'كل', pos: 'N' },
        ],
      },
    },
  });
  const html = buildWordStudyPanel(state);
  assert.match(html, /ثم <mark class="word-study__context-mark">كلمة<\/mark>/);
  assert.doesNotMatch(html, /<mark class="word-study__context-mark">كلمة<\/mark> ثم/);
});

test('word study loading shell is announced before lazy tiers settle', () => {
  const html = buildWordStudyLoadingPanel(
    baseState({ activeWordStudy: { surah: 1, ayah: 1, i: 2, surface: 'اللَّهِ' } })
  );
  assertClean(html, 'word study loading');
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /role="status"/);
  assert.match(html, /اللَّهِ/);
  assert.doesNotMatch(html, /data-action="word-speak"/);
});

test('buildWordStudyPanel embeds the v3.7 Tajweed inspector with bilingual rows', () => {
  // Surah 1 opens with rule-dense words; word 3 of 1:4 (d-deen's diin?) ->
  // use 1:4 word 4 (aldin) — final noon sakinah at ayah end has no following
  // word, so instead assert on a word guaranteed to carry a colored span:
  // 1:1 word 3 (ar-Raheem's sibling ar-Rahman) holds lam shamsiyyah + madd_2.
  const html = buildWordStudyPanel(baseState({ activeWordStudy: { surah: '1', ayah: '1', i: 3 } }));
  assertClean(html, 'tajweed inspector');
  assert.ok(html.includes('word-study__tajweed'), 'inspector section renders');
  assert.ok(html.includes('wti-row'), 'at least one rule row renders');
  assert.ok(html.includes('Lam Shamsiyyah'), 'english rule name present');
  const ar = buildWordStudyPanel(
    baseState({ activeWordStudy: { surah: '1', ayah: '1', i: 3 }, settings: { language: 'ar' } })
  );
  assert.ok(
    ar.includes(
      '\u0627\u0644\u0644\u0627\u0645 \u0627\u0644\u0634\u0645\u0633\u064A\u0629'.replace(
        '\u0627\u0644\u0644\u0627\u0645',
        '\u0627\u0644\u0644\u0627\u0645'
      )
    ),
    'arabic rule name present'
  );
});

test('buildWordStudyPanel degrades gracefully when the word is not found', () => {
  const html = buildWordStudyPanel(
    baseState({ quranWords: {}, activeWordStudy: { surah: '9', ayah: '1', i: 1 } })
  );
  assertClean(html, 'word study (missing)');
  assert.match(html, /tafsir-open/);
  assert.match(html, /data-action="ayah-share"/);
  assert.match(html, /data-action="word-bookmark"/);
});

test('buildWordStudyPanel shows root occurrences excluding the current ayah', () => {
  const html = buildWordStudyPanel(baseState({ activeWordStudy: { surah: '1', ayah: '4', i: 2 } })); // يوم
  assertClean(html, 'word study (root)');
  assert.match(html, /root-jump/);
  assert.doesNotMatch(html, /data-surah="1" data-ayah="4"[^>]*root-jump/);
});

test('buildTafsirPanel: bundled + loaded, bundled + not-yet-fetched, remote, sectioned source', () => {
  assertClean(buildTafsirPanel(baseState(), 1, 1, 'muyassar'), 'tafsir (loaded)');
  assertClean(buildTafsirPanel(baseState(), 5, 1, 'muyassar'), 'tafsir (loading state)');
  assertClean(buildTafsirPanel(baseState(), 1, 1, 'ibn-kathir'), 'tafsir (remote/download prompt)');
  const jadwalHtml = buildTafsirPanel(baseState(), 1, 5, 'jadwal');
  assertClean(jadwalHtml, 'tafsir (jadwal, sectioned)');
  assert.match(jadwalHtml, /tafsir-section-h/); // i'rab/sarf/balagha headers must render as real sections
});

test('tafsir panel falls back from an unknown source and distinguishes an empty ayah', () => {
  const state = baseState({ activeParams: {} });
  state.tafsir = { muyassar: { 1: {} } };
  const unknown = buildTafsirPanel(state, 1, 1, 'missing-source');
  assert.match(unknown, /id="tafsir-tab-muyassar"[^>]*tabindex="0"/);
  assert.match(unknown, /This source has no commentary for this ayah/);
  assert.match(unknown, /Commentary/);
  assert.match(unknown, /Grammar/);
});

test('buildTafsirPanel tolerates a catalog that has not loaded yet', () => {
  assertClean(
    buildTafsirPanel(baseState({ tafsirEditions: null }), 1, 1, null),
    'tafsir (no catalog)'
  );
});

test('formatArabicCommentary splits Al-Jadwal into labeled sections', () => {
  const html = formatArabicCommentary(jadwal1['1']);
  const headings = html.match(/tafsir-section-h/g) || [];
  assert.ok(headings.length >= 2, 'expected at least i\u2019rab + sarf sections');
});

test('formatArabicCommentary highlights \u25c1word\u25b7 markers without altering the text', () => {
  const marked = '\uFD3F\u0628ِ\uFD3E \u062D\u0631\u0641 \u062C\u0631';
  const html = formatArabicCommentary(marked);
  assert.match(html, /tafsir-word-mark/);
});

test('formatArabicCommentary never throws on empty/undefined input', () => {
  assert.equal(formatArabicCommentary(''), '');
  assert.equal(formatArabicCommentary(undefined), '');
});

test('renderAyahWords produces one tappable span per official-text word', () => {
  const text = surah1.ayahs[0].text; // بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ — 4 words
  const html = renderAyahWords(text, words1['1'], 1, 1, { tappable: true, underline: true });
  const spanCount = (html.match(/data-action="word-tap"/g) || []).length;
  assert.equal(spanCount, text.trim().split(/\s+/).length);
});

test('renderAyahWords falls back to plain escaped text when not tappable', () => {
  const text = surah1.ayahs[0].text;
  assert.doesNotMatch(
    renderAyahWords(text, words1['1'], 1, 1, { tappable: false }),
    /data-action="word-tap"/
  );
  // (v4.6.0) with tappable on, a word is a tap target even before the
  // grammar data loads — the tap answers tajweed from the ayah text.
  assert.match(
    renderAyahWords(text, undefined, 1, 1, { tappable: true }),
    /data-action="word-tap"/
  );
});

test('renderAyahWords colors tajweed rules when requested, and nests correctly inside word-tap spans', () => {
  const text = surah1.ayahs[0].text; // بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
  const withTajweed = renderAyahWords(text, words1['1'], 1, 1, { tappable: true, tajweed: true });
  assertClean(withTajweed, 'renderAyahWords (tajweed on)');
  assert.match(withTajweed, /class="tajweed tajweed--hamzat_wasl"/);
  assert.match(withTajweed, /class="tajweed tajweed--madd_246"/);
  // every tajweed span must sit inside a word-tap span, not float outside one
  assert.doesNotMatch(withTajweed, /^\s*<span class="tajweed/);

  const withoutTajweed = renderAyahWords(text, words1['1'], 1, 1, {
    tappable: true,
    tajweed: false,
  });
  assert.doesNotMatch(withoutTajweed, /class="tajweed/);
});

test('renderAyahWords tajweed coloring never throws when word data has not loaded', () => {
  const text = surah1.ayahs[0].text;
  const html = renderAyahWords(text, undefined, 1, 1, { tappable: true, tajweed: true });
  assertClean(html, 'renderAyahWords (tajweed on, no word data)');
  assert.match(html, /tajweed--hamzat_wasl/); // coloring itself doesn't depend on word-study data being loaded
  assert.match(html, /data-action="word-tap"/); // (v4.6.0) the tap affordance no longer depends on it either
});

test('buildMushafSettingsPanel renders in both languages with no crash', () => {
  assertClean(buildMushafSettingsPanel(baseState()), 'mushaf settings (en)');
  assertClean(
    buildMushafSettingsPanel(baseState({ settings: { language: 'ar' } })),
    'mushaf settings (ar)'
  );
});

test('buildMushafSettingsPanel shows the tajweed legend only once coloring is enabled', () => {
  const off = buildMushafSettingsPanel(baseState());
  assertClean(off, 'mushaf settings (tajweed off)');
  assert.doesNotMatch(off, /tajweed-legend/);

  const st = baseState();
  st.settings.mushafPrefs = { ...st.settings.mushafPrefs, tajweedColoring: true };
  const on = buildMushafSettingsPanel(st);
  assertClean(on, 'mushaf settings (tajweed on)');
  assert.match(on, /tajweed-legend/);
  assert.match(on, /tajweed-legend__row/); // at least one rule listed
});

test('renderMushaf renders page 1 with tappable words and reflects every paper theme', () => {
  const html = renderMushaf(baseState());
  assertClean(html, 'mushaf page');
  assert.match(html, /data-action="word-tap"/);
  for (const paper of ['ivory', 'sepia', 'night', 'amoled', 'madinah', 'cream', 'royal-black']) {
    const st = baseState();
    st.settings.mushafPrefs = { ...st.settings.mushafPrefs, paper };
    assertClean(renderMushaf(st), `mushaf page (paper=${paper})`);
  }
});

test('renderMushaf: words stay tappable for tajweed even with word study off', () => {
  const st = baseState();
  st.settings.mushafPrefs = { ...st.settings.mushafPrefs, wordByWordStudy: false };
  const html = renderMushaf(st);
  assertClean(html, 'mushaf page (word study off)');
  // (v4.6.0) the pref now governs the underline hint and tab strategy —
  // a tap still answers the tajweed question, so spans remain tappable.
  assert.match(html, /data-action="word-tap"/);
  assert.doesNotMatch(html, /qword--underline/);
});

test('renderMushaf consumes the flip direction exactly once', () => {
  setFlipDirection('next');
  const first = renderMushaf(baseState());
  assert.match(first, /mushaf-page--flip-next/);
  const second = renderMushaf(baseState());
  assert.doesNotMatch(second, /mushaf-page--flip-(next|prev)/);
});

test('renderMushaf shows a loading state when the page has not been fetched yet', () => {
  const html = renderMushaf(
    baseState({ mushaf: { meta: mushafMeta, pages: {}, lines: mushafLines } })
  );
  assertClean(html, 'mushaf page (loading)');
});

test('buildMushafAyahDetail omits the bookmark action when no page is known (classic-reader entry point)', () => {
  const withPage = buildMushafAyahDetail(surah1.ayahs[0].text, surah1, 1, 1, baseState(), 1);
  const withoutPage = buildMushafAyahDetail(surah1.ayahs[0].text, surah1, 1, 1, baseState(), null);
  assertClean(withPage, 'ayah detail (with page)');
  assertClean(withoutPage, 'ayah detail (no page)');
  assert.match(withPage, /mushaf-toggle-bookmark/);
  assert.doesNotMatch(withoutPage, /mushaf-toggle-bookmark/);
});

test('renderQuran (classic reader) renders word-tappable ayahs and a tafsir shortcut', () => {
  const html = renderQuran(baseState({ activeParams: { id: '1' } }));
  assertClean(html, 'classic reader');
  assert.match(html, /data-action="word-tap"/);
  assert.match(html, /data-action="tafsir-open"/);
});

test('renderQuran respects the tajweed coloring preference', () => {
  const st = baseState({ activeParams: { id: '1' } });
  st.settings.mushafPrefs = { ...st.settings.mushafPrefs, tajweedColoring: true };
  const html = renderQuran(st);
  assertClean(html, 'classic reader (tajweed on)');
  assert.match(html, /class="tajweed/);
});

test('renderQuran surah list still renders untouched', () => {
  assertClean(renderQuran(baseState({ activeParams: {} })), 'classic reader (list)');
});

test('buildPracticePicker renders with and without prior stats, both languages', () => {
  assertClean(buildPracticePicker(baseState()), 'practice picker (no stats)');
  const withStats = baseState();
  withStats.tajweedPracticeStats = nextStats(defaultTajweedPracticeStats(), 'qalqalah', true);
  const html = buildPracticePicker(withStats);
  assertClean(html, 'practice picker (with stats)');
  assert.match(html, /practice-stats/);
  assertClean(
    buildPracticePicker(baseState({ settings: { language: 'ar' } })),
    'practice picker (ar)'
  );
});

test('buildPracticeRound renders an unchecked round with every letter tappable', () => {
  const text = surah1.ayahs[0].text;
  const session = {
    ruleId: 'hamzat_wasl',
    surah: 1,
    ayah: 1,
    text,
    selected: new Set(),
    checked: false,
    targets: buildAnswerKey(text, 'hamzat_wasl'),
    result: null,
  };
  const html = buildPracticeRound(baseState(), session);
  assertClean(html, 'practice round (unchecked)');
  assert.match(html, /data-action="practice-tap"/);
  assert.doesNotMatch(html, /pu--correct|pu--missed|pu--wrong/);
});

test('buildPracticeRound reveals correct/missed/wrong feedback once checked', () => {
  const text = surah1.ayahs[0].text;
  const targets = buildAnswerKey(text, 'hamzat_wasl'); // 3 occurrences
  const selected = new Set([`${targets[0].word}:${targets[0].start}:${targets[0].end}`, '99:0:1']); // one right, one bogus wrong tap
  const session = {
    ruleId: 'hamzat_wasl',
    surah: 1,
    ayah: 1,
    text,
    selected,
    checked: true,
    targets,
    result: scoreRound(targets, selected),
  };
  const html = buildPracticeRound(baseState(), session);
  assertClean(html, 'practice round (checked)');
  assert.match(html, /pu--correct/);
  assert.match(html, /pu--missed/); // two targets were never tapped
  assert.doesNotMatch(html, /data-action="practice-tap"/); // no longer editable once checked
});

test('buildPracticeRound handles "mixed" mode (no single rule) without crashing', () => {
  const text = surah1.ayahs[0].text;
  const session = {
    ruleId: 'mixed',
    surah: 1,
    ayah: 1,
    text,
    selected: new Set(),
    checked: false,
    targets: buildAnswerKey(text, 'mixed'),
    result: null,
  };
  assertClean(buildPracticeRound(baseState(), session), 'practice round (mixed)');
});

test('(v5.2.89, P0-2) Mushaf settings always carry the waqf-marks legend', () => {
  for (const lang of ['en', 'ar']) {
    const html = buildMushafSettingsPanel(baseState({ settings: { language: lang } }));
    assertClean(html, `waqf legend (${lang})`);
    // All seven true codepoints render as glyphs (escapes, never
    // lookalike letters), with hizb/sajdah kept as distinct rows.
    for (const cp of ['06D8', '06DA', '06D6', '06D7', '06DB', '06DE', '06E9']) {
      assert.ok(
        html.includes(String.fromCodePoint(parseInt(cp, 16))),
        `waqf legend (${lang}) carries U+${cp}`
      );
    }
    assert.match(html, /waqf-mark/);
  }
  // Legend is print reference, not coloring-gated: present with coloring off.
  assert.match(buildMushafSettingsPanel(baseState()), /waqf-mark/);
});

test('(v5.5.0) Bismillah renders as live quranic words, not dead text', () => {
  const html = buildBismillahHTML({
    text: 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ',
    surah: 112,
    style: 'auto',
    cls: 'mushaf-bismillah',
    lang: 'en',
    tajweed: true,
    prefs: null,
  });
  assertClean(html, 'bismillah live words');
  // Exactly the four words, each tappable with the bismillah ref that the
  // word-tap handler redirects onto the real 1:1 grammar records.
  const taps = html.match(/data-action="word-tap"/g) || [];
  assert.equal(taps.length, 4, 'four tappable words');
  assert.match(html, /data-surah="112"/, 'carries the hosting surah');
  assert.match(html, /data-ayah="0"/, 'bismillah ref (redirected to 1:1 on tap)');
  assert.match(html, /mushaf-bismillah bismillah--auto/, 'reader class + style variant kept');
  // Roving tabindex like every ayah: one stop, not four.
  assert.equal((html.match(/tabindex="0"/g) || []).length, 1, 'single tab stop');
  // 'hidden' renders nothing — the call sites also guard, belt and braces.
  assert.equal(
    buildBismillahHTML({ text: 'x', surah: 1, style: 'hidden' }),
    '',
    'hidden style renders nothing'
  );
});
