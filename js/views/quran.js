/**
 * views/quran.js
 * The complete Qur'an: a searchable list of all 114 surahs, and a per-surah
 * reader (Arabic + Sahih International translation). Data is fetched lazily
 * by app.js (never at boot) and cached in state.quran — this view only ever
 * reads that cache and renders whatever is currently available, showing a
 * loading state while a fetch is in flight.
 */
import { t, isRTL, dateLocale } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { buildHash } from '../core/router.js';
import { escapeHTML, highlightMatch, toEasternArabicNumerals } from '../core/utils.js';
import { VIEWS, TRANSLATION_EDITIONS } from '../core/config.js';
import { readerQuranFontFamily } from '../core/config/views.js';
import { selectors } from '../core/state.js';
import { ayahTranslit } from '../domain/wordStudy.js';
import { readerShowsTranslation } from '../domain/ayahClipboard.js';
import { READER_WINDOW_SIZE, readWindow } from '../domain/readerWindow.js';
import { revealFailedNoticeHTML } from '../ui/readerNotice.js';
import { ayahAudioUrl } from '../services/mushaf.js';
import { sleepSnapshot } from '../services/surahPlayback.js';
import {
  consoleSnapshot,
  recitationChipsHTML,
  recitationEchoHTML,
} from '../ui/recitationConsole.js';
import { renderAyahWords, buildBismillahHTML } from './tafsirPanel.js';
import { buildStudyTray, isStudyTrayOpen } from './studyTray.js';
import { BISMILLAH_AR, tajweedPrefsOf } from '../domain/tajweed.js';
import { skeletonSurahList, skeletonAyahCards } from '../ui/skeleton.js';
import { loadErrorStateHTML, notFoundStateHTML } from '../ui/emptyState.js';
import { clozeAyahHTML, ayahMistakes } from '../domain/hifz.js';
import { resolveCompareTexts } from '../domain/translationCompare.js';
import { intensityBucket } from '../domain/statistics.js';
import { searchSurahs } from '../domain/search.js';
import { keyToDate } from '../domain/review.js';
import { previousAyahCount, moreAyahCount, verseCount } from '../core/i18n/plural.js';

/* ------------------------------------------------------------------ */
/* (v4.2) Ayah windowing — the reader renders a sliding window, not the  */
/* whole surah (see domain/readerWindow.js for the rationale).           */
/* ------------------------------------------------------------------ */
// (v5.2.17) The window memory moved to the ephemeral state.readerWindow
// slice (B12 — the last module-scoped view state): the transition math
// is pure domain (computeReaderWindow), app/stateSub.js derives-then-
// renders, and this view only ever READS. No module latch remains, so
// _resetReaderWindowForTests is deleted — tests drive the store instead.

/**
 * The v3.10 continuous-recitation toolbar for the classic reader:
 * "Recite surah" (ayah-by-ayah with auto-advance), a live ayah counter
 * while reciting, and the follow-highlight toggle.
 */
function surahPlayButtonHTML(state, number, lang) {
  const sp = state.surahPlayback || { active: false, surah: null, ayah: null, total: 0 };
  const active = sp.active && Number(sp.surah) === Number(number);
  const num = String(parseInt(number, 10) || 0);
  return `<button type="button" class="btn btn--sm ${active ? 'btn--primary' : 'btn--secondary'}" data-action="surah-play" data-surah="${num}">
          ${icon(active ? 'stop' : 'play', { size: 14 })}
          ${active ? t('audio.reciteStop', lang) : t('audio.reciteSurah', lang)}
        </button>`;
}

/**
 * (v5.17.347) The reader's control layer.
 *
 * Ahmed's instruction: the Qur'an is what you see, and the options slide in when
 * needed. The reader used to open on a panel of seven controls above the basmala,
 * before a single ayah - correct controls on the surface whose job is to be the
 * text. They live here now: the identity and one play control stay, everything
 * that is an action lives in this layer, which starts closed, opens from one
 * control, and fades four seconds after the last touch. Same behaviour as the
 * Android reader's bar, so a reader moving between them meets one idea.
 */
function readerControlsHTML(state, number, lang, navActions = '', metaLine = '') {
  return `
      <div class="quran-reader__controls" data-reader-controls>
        ${metaLine}
        ${recitationToolbarHTML(state, number, lang, { omitPlay: true })}
        ${hifzToolbarHTML(state, number, lang)}
        <div class="quran-reader__toolbar">
          <button type="button" class="chip ${state.settings.showTranslation ? 'chip--active' : ''}" data-action="toggle-setting" data-key="showTranslation" aria-pressed="${state.settings.showTranslation === true}">
            ${t('settings.showTranslation', lang)}
          </button>
          <button type="button" class="chip ${state.settings.showTransliteration ? 'chip--active' : ''}" data-action="toggle-setting" data-key="showTransliteration" aria-pressed="${state.settings.showTransliteration === true}">
            ${t('settings.showTransliteration', lang)}
          </button>
        </div>
        ${navActions ? `<div class="quran-reader__toolbar">${navActions}</div>` : ''}
      </div>`;
}

function recitationToolbarHTML(state, number, lang, { omitPlay = false } = {}) {
  const sp = state.surahPlayback || { active: false, surah: null, ayah: null, total: 0 };
  const active = sp.active && Number(sp.surah) === Number(number);
  const follow = state.settings.audio?.ayahFollow ?? true;
  // (v5.0.0) the surah's ayah count gates the Range affordance (a
  // single-ayah surah has no range to pick).
  const surahMeta = state.quran.meta?.surahs?.find((x) => Number(x.number) === Number(number));
  const count = surahMeta?.ayahCount || 0;
  // (v4.2) `number` arrives raw from the decoded hash segment — canonicalize
  // once so no untrusted string can ride into data-* attributes below.
  const num = String(parseInt(number, 10) || 0);
  return `
      <div class="quran-reader__toolbar">
        ${omitPlay ? '' : surahPlayButtonHTML(state, number, lang)}
        ${
          active || count > 1
            ? `<button type="button" class="btn btn--sm btn--ghost" data-action="quran-range-open" data-surah="${num}" title="${t('audio.rangeTitle', lang)}">
          ${icon('target', { size: 14 })}
          ${t('audio.rangeShort', lang)}
        </button>`
            : ''
        }
        ${active ? `<span class="quran-reader__recite-progress" dir="ltr">${escapeHTML(String(sp.ayah))}/${escapeHTML(String(sp.total))}</span>` : ''}
        <button type="button" class="chip ${follow ? 'chip--active' : ''}" data-action="recite-follow-toggle" aria-pressed="${follow}" title="${t('audio.follow', lang)}">
          ${icon(follow ? 'eye' : 'eyeOff', { size: 13 })}
          ${t('audio.follow', lang)}
        </button>
        <button type="button" class="chip ${state.settings.mushafPrefs.tajweedColoring ? 'chip--active' : ''}" data-action="toggle-mushaf-pref" data-key="tajweedColoring" aria-pressed="${state.settings.mushafPrefs.tajweedColoring}" title="${t('mushaf.tajweed', lang)}">
          ${t('mushaf.tajweed', lang)}
        </button>
        <button type="button" class="chip" data-action="tajweed-open-settings" title="${t('mushaf.tajweedSettings', lang)}">
          ${icon('sparkle', { size: 13 })}
          ${t('mushaf.tajweedSettings', lang)}
        </button>
      </div>`;
}

/**
 * Ayah transliteration line under the Arabic (classic reader only — the
 * Mushaf page stays pure Arabic). Joined from the bundled per-word
 * romanization; shown only when the global transliteration toggle is on
 * AND this surah's word data has loaded, otherwise omitted silently.
 */
export function joinTranslitLine(state, surah, ayah) {
  // (v5.2.68) romanization is inherently Latin — never in the Arabic UI,
  // regardless of the toggle (localeContent contract).
  if (state.settings.language === 'ar') return '';
  if (state.settings.showTransliteration !== true) return '';
  const words = state.quranWords?.[String(surah)]?.[String(ayah)];
  const line = ayahTranslit(words);
  if (!line) return '';
  return `<p class="ayah-card__translit" dir="ltr">${escapeHTML(line)}</p>`;
}

/**
 * v3.17 hifz toolbar: the memorize-mode toggle, its cloze level chips
 * (word / whole ayah), re-hide, and the spaced-repetition actions — mark a
 * surah memorized, or log today's review (recalled / struggled). The due
 * date shown is the record's honest next-review day from js/hifz.js.
 */
export function hifzToolbarHTML(state, number, lang) {
  const sess = state.hifzSession ?? { mode: false, surah: null, level: 'word', revealed: {} };
  const active = sess.mode && Number(sess.surah) === Number(number);
  const rec = state.hifzRecords?.[String(number)];
  const num = String(parseInt(number, 10) || 0);
  const dueLabel = rec?.due
    ? keyToDate(rec.due)?.toLocaleDateString(dateLocale(lang, 'en-US'), {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';
  const memorizeChip = `
    <button type="button" class="chip ${active ? 'chip--active' : ''}" data-action="hifz-toggle" data-surah="${num}" aria-pressed="${active}" title="${t('hifz.memorizeMode', lang)}">
      ${icon('quran', { size: 13 })}
      ${t('hifz.memorizeMode', lang)}
    </button>`;
  const reviewGroup = rec
    ? `
    <span class="hifz-due" dir="auto">${t('hifz.memorizedBadge', lang, { date: dueLabel || rec.due })}</span>
    <button type="button" class="chip" data-action="hifz-review" data-surah="${num}" data-grade="again" title="${t('hifz.again', lang)}">
      ${t('hifz.again', lang)}
    </button>
    <button type="button" class="chip" data-action="hifz-review" data-surah="${num}" data-grade="hard" title="${t('hifz.hard', lang)}">
      ${t('hifz.hard', lang)}
    </button>
    <button type="button" class="chip" data-action="hifz-review" data-surah="${num}" data-grade="good" title="${t('hifz.good', lang)}">
      ${t('hifz.good', lang)}
    </button>
    <button type="button" class="chip" data-action="hifz-review" data-surah="${num}" data-grade="easy" title="${t('hifz.easy', lang)}">
      ${t('hifz.easy', lang)}
    </button>`
    : `
    <button type="button" class="chip" data-action="hifz-mark" data-surah="${num}" title="${t('hifz.markMemorized', lang)}">
      ${icon('check', { size: 13 })} ${t('hifz.markMemorized', lang)}
    </button>`;
  const heatmap = hifzHeatmapHTML(state, num, lang);
  if (!active) {
    return `
      <div class="quran-reader__toolbar quran-reader__toolbar--hifz">${memorizeChip}${reviewGroup}${heatmap}</div>`;
  }
  const lvl = sess.level;
  const test = sess.test || null;
  const testChip = (id, labelKey) => `
        <button type="button" class="chip ${test === id ? 'chip--active' : ''}" data-action="hifz-test" data-test="${id || ''}" aria-pressed="${test === id}">${t(labelKey, lang)}</button>`;
  return `
      <div class="quran-reader__toolbar quran-reader__toolbar--hifz">
        ${memorizeChip}
        <button type="button" class="chip ${lvl === 'word' ? 'chip--active' : ''}" data-action="hifz-level" data-level="word" aria-pressed="${lvl === 'word'}">${t('hifz.levelWord', lang)}</button>
        <button type="button" class="chip ${lvl === 'ayah' ? 'chip--active' : ''}" data-action="hifz-level" data-level="ayah" aria-pressed="${lvl === 'ayah'}">${t('hifz.levelAyah', lang)}</button>
        <button type="button" class="chip" data-action="hifz-rehide">${icon('eyeOff', { size: 13 })} ${t('hifz.rehide', lang)}</button>
        ${testChip(null, 'hifz.testOff')}
        ${testChip('firstword', 'hifz.testFirstword')}
        ${testChip('mcq', 'hifz.testMcq')}
        ${reviewGroup}
        ${heatmap}
      </div>`;
}

/**
 * (v5.2.64) mistake heatmap: per-ayah lapse intensity for one surah,
 * reusing the statistics heat buckets. Renders only when at least one
 * ayah carries lapses — no mistakes, no strip (honest absence).
 */
export function hifzHeatmapHTML(state, number, lang) {
  const s = Math.floor(Number(number));
  const count =
    Math.floor(Number(state.quran?.meta?.surahs?.find((m) => Number(m.number) === s)?.ayahCount)) ||
    0;
  if (!(s >= 1 && s <= 114) || !count) return '';
  const mistakes = ayahMistakes(state.hifzAyahRecords, s, count);
  const max = Math.max(0, ...Object.values(mistakes));
  if (max <= 0) return '';
  const cells = [];
  for (let a = 1; a <= count; a += 1) {
    const bucket = intensityBucket(mistakes[a], max);
    cells.push(
      `<span class="heatmap__cell heatmap__cell--${bucket}" title="${a}: ${mistakes[a]}">${a}</span>`
    );
  }
  return `<div class="hifz-heatmap" role="img" aria-label="${escapeHTML(t('hifz.mistakes', lang))}">${cells.join('')}</div>`;
}

/**
 * Recall-check panels under the toolbars: the translation MCQ card (Arabic
 * ayah + 4 translation options + score + next) when the mcq test is armed.
 * First-word mode needs no panel — it renders inside each ayah card.
 */
function hifzMcqPanelHTML(state, surahDoc, lang) {
  const sess = state.hifzSession;
  if (!sess?.mode || sess.test !== 'mcq') return '';
  const q = sess.mcq;
  if (!q) {
    return `
      <div class="panel panel--mcq">
        <p class="panel__subtext">${t('hifz.mcqDealing', lang)}</p>
        <button type="button" class="btn btn--secondary btn--sm" data-action="hifz-mcq-new">${t('hifz.mcqNew', lang)}</button>
      </div>`;
  }
  const ayah = surahDoc?.ayahs?.find((a) => Number(a.number) === Number(q.ayah));
  const opts = q.options
    .map((o) => {
      const picked = q.picked != null && Number(o.ayah) === Number(q.picked);
      const correct = q.picked != null && Number(o.ayah) === Number(q.ayah);
      const cls = q.picked == null ? '' : correct ? 'chip--correct' : picked ? 'chip--wrong' : '';
      return `
        <button type="button" class="chip chip--mcq ${cls}" data-action="hifz-mcq-pick" data-ayah="${Number(o.ayah)}" ${q.picked != null ? 'disabled' : ''} aria-pressed="${picked}">
          ${escapeHTML(o.text)}
        </button>`;
    })
    .join('');
  return `
      <div class="panel panel--mcq" aria-live="polite">
        <div class="panel__header">
          <h2>${t('hifz.mcqTitle', lang)}</h2>
          <span class="chip__count" dir="ltr">${Number(q.right) || 0}/${(Number(q.right) || 0) + (Number(q.wrong) || 0)}</span>
        </div>
        ${ayah ? `<p class="grammar-word" dir="rtl" lang="ar">${escapeHTML(ayah.text)}</p>` : ''}
        <div class="mcq-options">${opts}</div>
        ${
          q.picked != null
            ? `<div class="editor-form__actions">
          <button type="button" class="btn btn--primary btn--sm" data-action="hifz-mcq-new">${t('hifz.mcqNew', lang)}</button>
        </div>`
            : ''
        }
      </div>`;
}

function surahListHTML(state) {
  const lang = state.settings.language;
  const meta = state.quran.meta;

  if (!meta) {
    // (v5.2.74, BUG-04) a failed quran-meta fetch used to shimmer forever:
    // the flag fired but no view rendered it. Show error + Retry (the
    // generic retry-load pass re-runs ensureQuranData via stateSub).
    return state.loadErrors?.['quran-meta']
      ? loadErrorStateHTML({ lang, tierKey: 'quran-meta', t })
      : skeletonSurahList(lang);
  }

  const surahs = searchSurahs(meta.surahs, state.activeParams.q || '');
  const filtering = Boolean(String(state.activeParams.q || '').trim());

  const tiles = surahs
    .map((s) => {
      // (UX-7) the tile renders the ONE session, not the player slice:
      // a verse session holding this surah owns the glyph and the label.
      const sess = selectors.audioSession(state);
      const mine = sess.mode !== 'none' && sess.surah === s.number;
      const sounding = mine && sess.sounding;
      // (C66) The list marks the last surah that was opened, read from the
      // bookmark's surah alone: no position inside the surah is stored or
      // shown, and the mark never appears on a filtered list.
      const lastOpened =
        !filtering && String(state.quranBookmark?.surah || '') === String(s.number);
      const labelKey =
        mine && sess.mode === 'verse'
          ? sess.sounding
            ? 'audio.pauseRecitation'
            : 'audio.resumeRecitation'
          : sounding
            ? 'audio.pause'
            : 'audio.play';
      const label = `${t(labelKey, lang)} — ${escapeHTML(lang === 'ar' ? s.nameAr : s.nameTransliteration)}`;
      return `
    <div class="surah-tile-wrap" data-roving-item>
      <a class="surah-tile" href="${buildHash(VIEWS.QURAN, { id: s.number })}" data-action="navigate" data-view="${VIEWS.QURAN}" data-id="${s.number}">
        <span class="surah-tile__num">${s.number}</span>
        <span class="surah-tile__text">
          ${lang !== 'ar' ? `<span class="surah-tile__name-en">${highlightMatch(s.nameTransliteration, String(state.activeParams.q || '').split(/\s+/))}</span>` : ''}
          <span class="surah-tile__meta-row"><span class="surah-tile__meta">${verseCount(s.ayahCount, lang)} \u2022 ${t(s.revelationType === 'Meccan' ? 'quran.meccan' : 'quran.medinan', lang)}</span>${lastOpened ? `<span class="surah-tile__last-opened">${t('quran.lastOpened', lang)}</span>` : ''}</span>
        </span>
        <span class="surah-tile__name-ar" dir="rtl" lang="ar">${highlightMatch(s.nameAr, String(state.activeParams.q || '').split(/\s+/))}</span>
      </a>
      <button type="button" class="icon-btn icon-btn--sm surah-tile__play ${sounding ? 'icon-btn--playing' : ''}" data-action="quran-play-surah" data-surah="${s.number}" aria-label="${label}" title="${label}">
        ${icon(sounding ? 'pause' : 'play', { size: 15 })}
      </button>
    </div>`;
    })
    .join('');

  return `
    <div class="search-bar quran-search">
      <span class="search-bar__icon" aria-hidden="true">${icon('search', { size: 18 })}</span>
      <input
        type="search"
        class="search-bar__input"
        id="quran-search-input"
        placeholder="${t('quran.searchPlaceholder', lang)}"
        aria-label="${t('quran.searchPlaceholder', lang)}"
        value="${escapeHTML(state.activeParams.q || '')}"
        data-bind="quran-search"
        autocomplete="off"
      />
    </div>
    <div class="surah-grid" data-roving role="group" aria-label="${t('quran.title', lang)}">${tiles || `<p class="empty-hint">${t('search.noResults', lang)}</p>`}</div>`;
}

/* ------------------------------------------------------------------ */
/* Per-ayah card memo (v5.2.75, PERF-01)                                */
/* ------------------------------------------------------------------ */
// A changed dispatch rebuilt all ~30 window cards (~115KB of template +
// tajweed classification each) for every ayah advance. Card inputs are
// immutable doc objects + tiny flags, so REFERENCE equality is exact:
// the memo reuses 29 cards and rebuilds the 1 that moved. Keyed by the
// ayah record itself (WeakMap — entries vanish with dropped surah docs,
// so no size cap or RESET_ALL hook is needed).

/** Hit/miss counters for tests (the memo is otherwise unobservable). */
export const ayahCardMemoStats = { hits: 0, misses: 0 };

/** Test seam: zero the counters between cases. */
export function resetAyahCardMemoForTests() {
  ayahCardMemoStats.hits = 0;
  ayahCardMemoStats.misses = 0;
}

const ayahCardCache = new WeakMap();

/**
 * The card's full input fingerprint as stable references. Every value the
 * template reads below must appear here (or be derived from one that
 * does): settings (language, reciter, prefs, toggles, compare edition),
 * the word records, the compare overlay doc, the quran meta (audio URLs),
 * reciting/focus flags, and the hifz session's live pieces.
 */
function ayahCardDeps(state, number, num, meta, a) {
  const hifzSession = state.hifzSession;
  const hifzActive = !!hifzSession?.mode && Number(hifzSession?.surah) === num;
  return [
    state.settings,
    state.quranWords?.[String(number)]?.[String(a.number)],
    state.quran.translationB?.[String(number)],
    state.quran.translationC?.[String(number)],
    meta,
    state.recitingAyahKey === `${number}:${a.number}`,
    String(state.activeParams?.ay || '') === String(a.number),
    hifzActive,
    hifzActive ? (hifzSession.level ?? null) : null,
    hifzActive ? (hifzSession.test ?? null) : null,
    hifzActive ? (hifzSession.revealed ?? null) : null,
    // (v5.17.54, merged-plan item 7) the inline tray + everything it
    // reads: an open/selected tray, fresh tafsir text and the active tab
    // must rebuild the card, or the memo serves the pre-tray HTML.
    state.studyTray,
    state.tafsir,
    state.tafsirEditions,
    state.mushafSession?.tafsirTab ?? null,
    // (v5.17.192, C23) this card's private note: saving/deleting it from
    // the open tray must rebuild this card (and only this card — the
    // scalar, not the whole map).
    (state.ayahNotes || {})[`${number}:${a.number}`] ?? null,
  ];
}

function sameMemoDeps(prev, next) {
  return prev.length === next.length && prev.every((d, i) => d === next[i]);
}

function surahReaderHTML(state, number, navActions = '') {
  const lang = state.settings.language;
  const num = numberToInt(number);

  // A malformed/non-existent id must never enter the loading skeleton path.
  // The route is already known to be outside the canonical 1..114 corpus, so
  // render the not-found state immediately and give assistive technology a
  // stable heading even before the Quran corpus finishes hydrating.
  if (num < 1 || num > 114) {
    return `<section class="view"><h1 class="sr-only">${escapeHTML(t('quran.notFound', lang))}</h1>${notFoundStateHTML({ title: t('quran.notFound', lang), lang, t })}</section>`;
  }

  const meta = state.quran.meta;
  const surah = state.quran.surahs[number] || state.quran.surahs[num];
  const surahMeta = meta ? meta.surahs.find((s) => String(s.number) === String(num)) : null;

  if (meta && !surahMeta) {
    return `<section class="view"><h1 class="sr-only">${escapeHTML(t('quran.notFound', lang))}</h1>${notFoundStateHTML({ title: t('quran.notFound', lang), lang, t })}</section>`;
  }

  const prev = num > 1 ? num - 1 : null;
  const next = num < 114 ? num + 1 : null;
  const showBismillah = num !== 1 && num !== 9;
  // (v4.2, v5.2.17) which slice of the surah is in the DOM right now.
  // Pure read of the derived state.readerWindow slice (stateSub keeps it
  // in sync before every QURAN render); defensive clamping keeps the view
  // renderable even with a hand-made state that lacks the slice.
  const win = surah ? readWindow(state.readerWindow, surah.ayahs.length) : null;
  // (v5.17.253, C53) The header's count line names the slice that is on
  // screen when the reader has a window rather than the whole surah:
  // "Verses 245-274 of 286" in place of "286 verses". Same line, same row,
  // so expanding to the full surah changes the words and moves nothing.
  // Plain interpolation: verse numbers are Western digits in the reader in
  // both languages, and the Eastern helper's territory is the mushaf chrome.
  const windowed = Boolean(surah && win && (win.from > 1 || win.to < surah.ayahs.length));
  const ayahCountText =
    windowed && win
      ? t('quran.windowRange', lang, { from: win.from, to: win.to, total: surah.ayahs.length })
      : verseCount(surahMeta?.ayahCount ?? 0, lang);

  const prevHidden = win ? win.from - 1 : 0;
  const nextHidden = win ? surah.ayahs.length - win.to : 0;
  const loadUp =
    prevHidden > 0
      ? `<button type="button" class="btn btn--secondary btn--sm quran-window-load" data-action="quran-window-expand" data-dir="up">${icon('chevronUp', { size: 14 })} ${previousAyahCount(Math.min(prevHidden, READER_WINDOW_SIZE), lang, { grammaticalCase: 'gen' })}</button>`
      : '';
  const loadDown =
    nextHidden > 0
      ? `<button type="button" class="btn btn--secondary btn--sm quran-window-load" data-action="quran-window-expand" data-dir="down">${moreAyahCount(Math.min(nextHidden, READER_WINDOW_SIZE), lang, { grammaticalCase: 'gen' })} ${icon('chevronDown', { size: 14 })}</button>`
      : '';

  // The transliteration and the English name are often identical
  // ("Al-Baqarah — Al-Baqarah") — show the name once in that case.
  const nameEn =
    surahMeta &&
    surahMeta.nameEn &&
    surahMeta.nameEn.toLowerCase() !== String(surahMeta.nameTransliteration || '').toLowerCase()
      ? ` \u2014 ${surahMeta.nameEn}`
      : '';
  const header = surahMeta
    ? `
    <header class="quran-reader__header quran-reader__header--line">
      <h1 class="quran-reader__name-ar" dir="rtl" lang="ar">${escapeHTML(surahMeta.nameAr)}</h1>
      <span class="quran-reader__number" dir="ltr">${escapeHTML(
        // The Arabic UI writes its numerals in Arabic digits; this number is the
        // surah's, and the rendered-language gate is right to refuse a Latin one.
        lang === 'ar' ? toEasternArabicNumerals(surahMeta.number) : String(surahMeta.number)
      )}</span>
      ${lang !== 'ar' ? `<span class="quran-reader__name-en">${escapeHTML(surahMeta.nameTransliteration)}${escapeHTML(nameEn)}</span>` : ''}
      <div class="quran-reader__identity-actions">
        ${surahPlayButtonHTML(state, number, lang)}
        <button type="button" class="icon-btn quran-reader__controls-toggle" data-action="reader-controls-toggle" aria-expanded="false" aria-controls="quran-reader-controls" aria-label="${t('card.more', lang)}" title="${t('card.more', lang)}">
          ${icon('menu', { size: 18 })}
        </button>
      </div>
    </header>
    ${readerControlsHTML(
      state,
      number,
      lang,
      navActions,
      // The count and the range live in the layer now: they are information a
      // reader asks for, not furniture that earns the first screen. One instance,
      // still above the list, so nothing was duplicated to make this fit.
      `<p class="quran-reader__meta">${escapeHTML(ayahCountText)} \u2022 ${t(surahMeta.revelationType === 'Meccan' ? 'quran.meccan' : 'quran.medinan', lang)}</p>`
    )}`
    : '';

  // (v5.17.243, C46) The loading branch names where the reader tapped. A verse
  // link lands on this view with the skeleton on screen and nothing saying
  // which verse is coming; this line answers that from the hash the reader
  // already navigated with. It exists ONLY in the loading branch, so the real
  // header replaces it and a double heading cannot happen. It names the
  // reference - the surah's name when meta has loaded, the plain 2:255 form
  // when it has not - plus the verse number, and never any Qur'an text.
  const targetAyah = numberToInt(state.activeParams?.ay);
  const loadingTarget =
    targetAyah > 0
      ? `<p class="quran-reader__loading-target">${escapeHTML(
          surahMeta
            ? t('quran.loadingVerseNamed', lang, {
                name: lang === 'ar' ? surahMeta.nameAr : surahMeta.nameTransliteration,
                n: targetAyah,
              })
            : t('quran.loadingVerseRef', lang, { ref: `${num}:${targetAyah}` })
        )}</p>`
      : '';

  const body = surah
    ? `
      ${showBismillah ? buildBismillahHTML({ text: BISMILLAH_AR, surah: number, style: state.settings.mushafPrefs.bismillahStyle, cls: 'quran-bismillah', lang, underline: state.settings.mushafPrefs.wordByWordStudy && state.settings.mushafPrefs.wordUnderline, tajweed: state.settings.mushafPrefs.tajweedColoring, prefs: tajweedPrefsOf(state) }) : ''}
      ${loadUp}
      <div class="ayah-list">
        ${surah.ayahs
          .filter((a) => a.number >= win.from && a.number <= win.to)
          .map((a) => {
            const memoDeps = ayahCardDeps(state, number, num, meta, a);
            const memoHit = ayahCardCache.get(a);
            if (memoHit && sameMemoDeps(memoHit.deps, memoDeps)) {
              ayahCardMemoStats.hits += 1;
              return memoHit.html;
            }
            ayahCardMemoStats.misses += 1;
            const audioUrl = ayahAudioUrl(meta?.surahs, state.settings.reciter, number, a.number);
            const key = `${number}:${a.number}`;
            const reciting = state.recitingAyahKey === key;
            // v3.6 deep-link focus target ('#/quran/N?ay=A'): --focus tints
            // it once arrived. Every row carries the ayah anchor id so the
            // v3.10 follow-along recitation can scroll to any ayah.
            const focus = String(state.activeParams?.ay || '') === String(a.number);
            // v3.17 memorize mode: word/whole-ayah cloze replaces the plain
            // Arabic render; in ayah-level mode the translation stays
            // visible as the recall prompt regardless of the global toggle.
            const hifzSession = state.hifzSession ?? {
              mode: false,
              surah: null,
              level: 'word',
              revealed: {},
            };
            const hifzActive = hifzSession.mode && Number(hifzSession.surah) === num;
            const revealed = hifzActive ? hifzSession.revealed[a.number] : null;
            // First-word test: the opening word stays free, the rest hides
            // behind the standard word blanks (same reveal taps, same shapes).
            const firstwordRevealed =
              hifzActive && hifzSession.test === 'firstword'
                ? { all: false, words: { 0: true, ...((revealed || {}).words || {}) } }
                : revealed;
            const arabicHTML = hifzActive
              ? clozeAyahHTML({
                  text: a.text,
                  level: hifzSession.level,
                  ayah: a.number,
                  revealed: firstwordRevealed,
                  labels: { reveal: t('hifz.reveal', lang) },
                })
              : renderAyahWords(
                  a.text,
                  state.quranWords?.[String(number)]?.[String(a.number)],
                  number,
                  a.number,
                  {
                    // (v4.6.0) words always answer a tap (tajweed at
                    // minimum); the pref governs the underline hint.
                    tappable: true,
                    underline:
                      state.settings.mushafPrefs.wordByWordStudy &&
                      state.settings.mushafPrefs.wordUnderline,
                    tajweed: state.settings.mushafPrefs.tajweedColoring,
                    prefs: tajweedPrefsOf(state),
                    lang,
                  }
                );
            // (v5.17.257, C56) the same predicate the Copy handler calls, so
            // what is copied cannot disagree with what is rendered here.
            const showTranslation = readerShowsTranslation(state, num);
            // (v5.2.0) Translation-compare: the second edition's line under
            // the primary one, with its own direction + edition label. Only
            // when the overlay doc for THIS surah+edition has landed
            // (shared resolver with the study modal + mushaf tray).
            // (v5.2.78, UP-06) up to two compare lines (B then C).
            const cmps = resolveCompareTexts(state, TRANSLATION_EDITIONS, number, a.number);
            const cmpHTML = cmps
              .map(
                (cmp) =>
                  `<p class="ayah-card__translation ayah-card__translation--compare" dir="${cmp.edition.dir === 'rtl' ? 'rtl' : 'auto'}" lang="${cmp.lang}"><span class="ayah-card__compare-label">${escapeHTML(cmp.edition.native)}</span> ${escapeHTML(cmp.text)}</p>`
              )
              .join('');
            const cardHTML = `
          <div class="ayah-card${focus ? ' ayah-card--focus' : ''}${reciting ? ' ayah-card--reciting' : ''}${hifzActive ? ' ayah-card--hifz' : ''}" id="ayah-${a.number}" tabindex="-1">
            <div class="ayah-card__top">
              <span class="ayah-card__badge">${a.number}</span>
              <div class="ayah-card__actions">
                ${
                  audioUrl
                    ? `
                <button type="button" class="icon-btn icon-btn--sm ${reciting ? 'icon-btn--playing' : ''}" data-action="play-ayah" data-url="${escapeHTML(audioUrl)}" data-key="${escapeHTML(key)}" aria-label="${t('mushaf.listen', lang)}">
                  ${icon(reciting ? 'stop' : 'volume', { size: 16 })}
                </button>`
                    : ''
                }
                <button type="button" class="icon-btn icon-btn--sm" data-action="copy-ayah" data-surah="${num}" data-ayah="${a.number}" aria-label="${t('common.copy', lang)}">
                  ${icon('copy', { size: 16 })}
                </button>
                <button type="button" class="icon-btn icon-btn--sm" data-action="ayah-share" data-surah="${num}" data-ayah="${a.number}" aria-label="${t('quran.shareAyah', lang)}" title="${t('quran.shareAyah', lang)}">
                  ${icon('share', { size: 16 })}
                </button>
                <button type="button" class="icon-btn icon-btn--sm" data-action="tafsir-open" data-surah="${num}" data-ayah="${a.number}" aria-label="${t('wordStudy.openTafsir', lang)}" title="${t('wordStudy.openTafsir', lang)}">
                  ${icon('book', { size: 16 })}
                </button>
                ${(() => {
                  // (v5.17.54, merged-plan item 7) the inline tray toggle:
                  // the same study panel under this row instead of a modal.
                  // The tafsir-open modal path above stays exactly as it was.
                  const trayOpen = isStudyTrayOpen(state, num, a.number);
                  return `<button type="button" class="icon-btn icon-btn--sm${trayOpen ? ' icon-btn--active' : ''}" data-action="study-tray-toggle" data-surah="${num}" data-ayah="${a.number}" aria-expanded="${trayOpen}" aria-label="${t('study.trayTitle', lang)}" title="${t('study.trayTitle', lang)}">
                  ${icon(trayOpen ? 'chevronUp' : 'chevronDown', { size: 16 })}
                </button>`;
                })()}
              </div>
            </div>
            <p class="ayah-card__arabic" dir="rtl" lang="ar">${arabicHTML}</p>
            ${joinTranslitLine(state, number, a.number)}
            ${showTranslation ? `<p class="ayah-card__translation" dir="auto">${escapeHTML(a.translation)}</p>` : ''}
            ${showTranslation ? cmpHTML : ''}
            ${isStudyTrayOpen(state, num, a.number) ? buildStudyTray(state, num, a.number, a.text) : ''}
          </div>`;
            ayahCardCache.set(a, { deps: memoDeps, html: cardHTML });
            return cardHTML;
          })
          .join('')}
      </div>
      ${loadDown}`
    : state.loadErrors?.['quran-surah']
      ? `\n        <h1 class="sr-only">${escapeHTML(surahMeta ? surahMeta.nameAr : t('quran.title', lang))}</h1>\n        ${loadErrorStateHTML({ lang, tierKey: 'quran-surah', t })}`
      : `${loadingTarget}${skeletonAyahCards(lang, 4)}`;

  const nav = `
    <nav class="quran-reader__nav">
      ${prev ? `<a class="quran-reader__nav-link" href="${buildHash(VIEWS.QURAN, { id: prev })}" data-action="navigate" data-view="${VIEWS.QURAN}" data-id="${prev}">${icon('chevronRight', { size: 16 })} ${t('quran.prevSurah', lang)}</a>` : '<span></span>'}
      ${next ? `<a class="quran-reader__nav-link" href="${buildHash(VIEWS.QURAN, { id: next })}" data-action="navigate" data-view="${VIEWS.QURAN}" data-id="${next}">${t('quran.nextSurah', lang)} ${icon('chevronLeft', { size: 16 })}</a>` : '<span></span>'}
    </nav>`;

  const mcqPanel = surah ? hifzMcqPanelHTML(state, surah, lang) : '';
  // (v5.17.323, C119) The give-up sentence sits above the header, in a slot that
  // exists on arrival: a note inserted below the reader would push the page under
  // them, which is the same defect it is apologising for.
  return `${revealFailedNoticeHTML(lang)}${header}${mcqPanel}${body}${surah ? nav : ''}`;
}

/** Canonical int from an untrusted hash segment, 0 when unusable. */
function numberToInt(raw) {
  const n = parseInt(raw, 10);
  return Number.isFinite(n) ? n : 0;
}

/**
 * (v4.5, APP-FLOW I1/I2) The immersive glass bar — the classic reader's
 * answer to the Mushaf's floating fs-controls. Everything a chrome-free
 * session still needs, translucent over the reading column, auto-fading
 * with the SAME idle contract as the mushaf bar (body.reader-fs-idle is
 * toggled by app/fullscreen.js's shared timer): exit, previous/next surah
 * (real routes — Back works afterwards), and the recitation control with
 * its live ayah counter. The playerbar stays visible by design for
 * follow-along; this bar rides ABOVE it, clear of the reading line.
 */
function buildReaderImmersiveBar(state, surahNum, lang) {
  const prev = surahNum > 1 ? surahNum - 1 : null;
  const next = surahNum < 114 ? surahNum + 1 : null;
  const sp = state.surahPlayback || { active: false, surah: null, ayah: null, total: 0 };
  const recitingThis = sp.active && Number(sp.surah) === Number(surahNum);
  const num = String(surahNum || 0);
  const qPos =
    recitingThis &&
    Array.isArray(sp.queue) &&
    sp.queue.length > 1 &&
    Number.isFinite(Number(sp.qIndex))
      ? ` · ${Number(sp.qIndex) + 1}/${sp.queue.length}`
      : '';
  return `
    <div class="reader-immersive-exit" data-reader-fs-controls>
      <button type="button" class="icon-btn" data-action="quran-toggle-immersive" aria-label="${t('quran.immersiveExit', lang)}" title="${t('quran.immersiveExit', lang)}">
        ${icon('compress', { size: 18 })}
      </button>
      ${prev ? `<button type="button" class="icon-btn" data-action="navigate" data-view="${VIEWS.QURAN}" data-id="${prev}" aria-label="${isRTL(lang) ? t('quran.prevSurah', lang) : `${t('quran.prevSurah', lang)}. ${t('mushaf.bookOrderNote', lang)}`}" title="${t('quran.prevSurah', lang)}">${icon('chevronRight', { size: 18 })}</button>` : ''}
      <button type="button" class="reader-immersive-exit__label" data-action="navigate" data-view="${VIEWS.QURAN}" aria-label="${t('quran.backToList', lang)}" title="${t('quran.backToList', lang)}">
        ${t('quran.backToList', lang)}
      </button>
      ${next ? `<button type="button" class="icon-btn" data-action="navigate" data-view="${VIEWS.QURAN}" data-id="${next}" aria-label="${isRTL(lang) ? t('quran.nextSurah', lang) : `${t('quran.nextSurah', lang)}. ${t('mushaf.bookOrderNote', lang)}`}" title="${t('quran.nextSurah', lang)}">${icon('chevronLeft', { size: 18 })}</button>` : ''}
      <button type="button" class="icon-btn ${recitingThis ? 'icon-btn--playing' : ''}" data-action="surah-play" data-surah="${num}" aria-label="${t(recitingThis ? 'audio.reciteStop' : 'audio.reciteSurah', lang)}" title="${t(recitingThis ? 'audio.reciteStop' : 'audio.reciteSurah', lang)}">
        ${icon(recitingThis ? 'stop' : 'play', { size: 17 })}
      </button>
      ${recitingThis ? `<button type="button" class="icon-btn" data-action="player-min-toggle" aria-label="${t('audio.playerMinimize', lang)}" title="${t('audio.minimizeHint', lang)}">${icon('chevronDown', { size: 18 })}</button>` : ''}
      ${recitingThis ? `<span class="reader-immersive-exit__count" dir="ltr">${escapeHTML(String(sp.ayah))}/${escapeHTML(String(sp.total))}${escapeHTML(qPos)}</span>` : ''}
    </div>
    ${recitingThis ? buildReaderImmersiveConsole(state, lang) : ''}`;
}

/**
 * Immersive reader's console row — the same recitation chips as the
 * windowed player bar and the Mushaf fullscreen console (ayah prev/next,
 * repeat, follow, listen, echo, sleep, voice, compare, stop). A chrome-free
 * session must never strand the listener without their controls.
 */
function buildReaderImmersiveConsole(state, lang) {
  // (v5.12.0 hostile review) minimized sessions yield to the pill — the
  // same contract as the mushaf fullscreen console — restored from the
  // pill itself, so exactly one chrome shows.
  if (state.ui?.playerMin === true) return '';
  const snap = consoleSnapshot(state.surahPlayback, state.settings, sleepSnapshot(), lang, {
    muted: state.ui?.audioMuted === true,
  });
  return `
    <div class="reader-immersive-console" data-reader-fs-controls>
      ${recitationChipsHTML(snap, lang, { chip: 'reader-immersive-chip', on: 'reader-immersive-chip--on', btn: 'icon-btn' }, { moreOpen: state.ui?.reciteMore === true })}
    </div>
    ${recitationEchoHTML(snap, lang, 'reader-immersive-echo')}`;
}

export function renderQuran(state) {
  const lang = state.settings.language;
  const id = state.activeParams.id;
  if (id != null && id !== '' && !/^[0-9]+$/.test(String(id))) {
    return `<section class="view view--quran"><h1 class="sr-only">${escapeHTML(t('quran.notFound', lang))}</h1>${notFoundStateHTML({ title: t('quran.notFound', lang), lang, t })}</section>`;
  }
  if (id != null && id !== '') {
    const n = Number(id);
    if (!Number.isInteger(n) || n < 1 || n > 114) {
      return `<section class="view view--quran"><h1 class="sr-only">${escapeHTML(t('quran.notFound', lang))}</h1>${notFoundStateHTML({ title: t('quran.notFound', lang), lang, t })}</section>`;
    }
  }

  const mushafLink = id
    ? `<button type="button" class="btn btn--secondary btn--sm quran-mushaf-toggle" data-action="mushaf-open-at-surah" data-surah="${escapeHTML(String(id))}">${icon('book', { size: 16 })} ${t('quran.viewInMushaf', lang)}</button>`
    : `<button type="button" class="btn btn--secondary btn--sm quran-mushaf-toggle" data-action="navigate" data-view="${VIEWS.MUSHAF}">${icon('book', { size: 16 })} ${t('quran.viewInMushaf', lang)}</button>`;

  // Review A9: the reader is where listening starts, so reciter selection
  // must be reachable from here — not buried in a nav view the person may
  // never open.
  const recitersLink = `<button type="button" class="btn btn--secondary btn--sm quran-mushaf-toggle" data-action="navigate" data-view="${VIEWS.AUDIO}">${icon('volume', { size: 16 })} ${t('quran.recitersLink', lang)}</button>`;
  const studyLinks = !id
    ? `<section class="quran-study-door" aria-labelledby="quran-study-title">
        <div class="quran-study-door__copy">
          <p class="quran-study-door__kicker">${escapeHTML(t('quran.studyTitle', lang))}</p>
          <p id="quran-study-title" class="quran-study-door__subtitle">${escapeHTML(t('quran.studySubtitle', lang))}</p>
        </div>
        <nav class="quran-study-door__links" aria-label="${escapeHTML(t('quran.studyTitle', lang))}">
          <a class="quran-study-door__link" href="${buildHash(VIEWS.MUSHAF)}" data-action="navigate" data-view="${VIEWS.MUSHAF}">${icon('book', { size: 16 })}<span>${escapeHTML(t('mushaf.title', lang))}</span></a>
          <a class="quran-study-door__link" href="${buildHash(VIEWS.ROOTS)}" data-action="navigate" data-view="${VIEWS.ROOTS}">${icon('search', { size: 16 })}<span>${escapeHTML(t('quran.modeWord', lang))}</span></a>
          <a class="quran-study-door__link" href="${buildHash(VIEWS.TAJWEED_COURSE)}" data-action="navigate" data-view="${VIEWS.TAJWEED_COURSE}">${icon('sparkle', { size: 16 })}<span>${escapeHTML(t('nav.tajweedCourse', lang))}</span></a>
          <a class="quran-study-door__link" href="${buildHash(VIEWS.MUTASHABIHAT)}" data-action="navigate" data-view="${VIEWS.MUTASHABIHAT}">${icon('quran', { size: 16 })}<span>${escapeHTML(t('mutashabihat.title', lang))}</span></a>
        </nav>
      </section>`
    : '';

  // (v4.5, APP-FLOW §5) Immersive reading: the reader-side sibling of the
  // Mushaf's TRUE fullscreen — chrome away, column wide, ayah cards only.
  // Enter from the view header; leave via the floating glass bar (auto-
  // fading exactly like the mushaf's, so the reading line stays clean) or
  // Esc. The bar carries the whole navigation contract (exit, prev/next
  // surah, recitation with live counter) so the mode is never a trap:
  // from ANY scroll depth the full nav is one tap away. (Invariant I1.)
  const immersiveBtn = id
    ? `<button type="button" class="icon-btn quran-immersive-btn ${state.readerImmersive ? 'icon-btn--active' : ''}" data-action="quran-toggle-immersive" aria-pressed="${state.readerImmersive === true}" aria-label="${t(state.readerImmersive ? 'quran.immersiveExit' : 'quran.immersiveEnter', lang)}" title="${t(state.readerImmersive ? 'quran.immersiveExit' : 'quran.immersiveEnter', lang)}">${icon(state.readerImmersive ? 'compress' : 'expand', { size: 18 })}</button>`
    : '';
  const immersiveExit = state.readerImmersive
    ? buildReaderImmersiveBar(state, numberToInt(id), lang)
    : '';

  return `
  <section class="view view--quran" style="--font-arabic-quran:${readerQuranFontFamily(state.settings.mushafPrefs?.font)}">
    <header class="view-header view-header--row quran-topbar">
      <div class="quran-topbar__start">
        ${id ? `<a class="back-link" href="${buildHash(VIEWS.QURAN)}" data-action="navigate" data-view="${VIEWS.QURAN}">${icon(isRTL(lang) ? 'chevronRight' : 'chevronLeft', { size: 18 })} ${t('quran.backToList', lang)}</a>` : `<h1 class="view__title">${t('quran.title', lang)}</h1>`}
      </div>
      <div class="quran-topbar__actions">
        ${id ? '' : mushafLink}
        ${id ? '' : recitersLink}
        ${id ? '' : immersiveBtn}
      </div>
    </header>
    ${!id ? `<p class="view__subtitle">${t('quran.subtitle', lang)}</p>${studyLinks}` : ''}
    ${id ? surahReaderHTML(state, id, `${mushafLink}${recitersLink}${immersiveBtn}`) : surahListHTML(state)}
    ${immersiveExit}
  </section>`;
}

/**
 * Long-press quick sheet for a classic-reader ayah: recite-from-here,
 * copy, tafsir, range — every button reuses an existing handler, so the
 * sheet adds zero new actions to the contract.
 */
export function buildAyahQuickSheet(surah, ayah, lang) {
  const s = parseInt(surah, 10) || 0;
  const a = parseInt(ayah, 10) || 0;
  const row = (action, labelKey, iconName, extra = '') => `
    <button type="button" class="mushaf-sheet__row" data-action="${action}" data-surah="${s}" data-ayah="${a}"${extra ? ` ${extra}` : ''}>
      ${icon(iconName, { size: 17 })}<span class="mushaf-sheet__label">${t(labelKey, lang)}</span>
    </button>`;
  return `
  <div class="mushaf-sheet">
    <h2 id="modal-title-ayah-quick"><span dir="ltr">${s}:${a}</span> · ${t('quran.quickActions', lang)}</h2>
    <div class="mushaf-sheet__group">
      ${row('surah-play', 'audio.reciteFromHere', 'play')}
      ${row('copy-ayah', 'common.copy', 'copy')}
      ${row('tafsir-open', 'wordStudy.openTafsir', 'book')}
      ${row('quran-range-open', 'audio.rangeTitle', 'target')}
    </div>
  </div>`;
}
