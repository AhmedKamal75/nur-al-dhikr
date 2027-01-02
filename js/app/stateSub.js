import { cancelBulkResources } from './bulkResources.js';
/**
 * app/stateSub.js — the store's single subscriber. Every state change
 * flows through here: theme application, lazy-data triggers, lifecycles
 * (ticker/compass), guard resets, and the view re-render itself.
 */

import { syncFocusWake, stopFocusWake } from './focusWakeLock.js';
import { syncTasbihWake, stopTasbihWake } from './tasbihWakeLock.js';
import { rt } from './rt.js';
import {
  ensureRecitersData,
  maybeSyncVerseStatus,
  maybeSyncBatchResume,
  stopReciterAudition,
  updateCompassLifecycle,
  syncPlayerIdleArmed,
} from './audioEngine.js';
import { refreshLibraryIndex } from './net.js';
import { renderErrorScreen, closeNavDrawer } from './drawer.js';
import { stopListenAll } from './listenAll.js';
import {
  ensureHadithData,
  ensureHadithIndex,
  maybeStartHadithSearchBuild,
  resetHadithBookFetches,
} from './hadithData.js';
import { ensureOfflineQuota } from './offlineJobs.js';
import { maybeProbeOfflineCache, maybeProbeHadithBooks } from './offlineProbe.js';
import {
  invalidateLazyFetches,
  isQuranMetaFetchInFlight,
  isTajweedPoolFetchInFlight,
  ensureMushafData,
  ensureWhatsNew,
  ensureOccasionContent,
  ensureMushafMeta,
  ensureQuranData,
  ensureQuranMeta,
  ensureQuranRoots,
  ensureQuranRootsFull,
} from './lazyData.js';
import { applyTranslationEdition } from './quranData.js';
import {
  maybeScrollToFocusAyah,
  rearmFocusAyah,
  maybeStartHifzFromParam,
  maybeStartQuranSearchBuild,
} from './quranSearch.js';
import { maybeStartTafsirSearchBuild } from './tafsirSearch.js';
import { maybeFollowRecitation } from './recitationFollow.js';
import { setEnabled as setGapTelemetry } from '../services/gapTelemetry.js';
import * as floatingCounter from '../services/floatingCounter.js';
import { PRESETS as TASBIH_PRESETS } from '../views/tasbih.js';
import { syncReadingTimer } from './readingTimer.js';
import { syncMushafDwell } from './mushafDwell.js';
import { render, clearScrollMemory } from './renderer.js';
import {
  maybeMarkNudgeShown,
  maybeProbeStorage,
  updateHomeTickerLifecycle,
  updatePrayerTickerLifecycle,
  updateAmbientTickerLifecycle,
  updateRamadanLifecycle,
} from './tickers.js';
import { scheduleTriggerArm } from './triggers.js';
import { settingsSectionForSlug } from '../views/settings.js';
import { refreshAppBadge } from '../services/appBadge.js';
import { syncPlayingState } from '../services/mediaSession.js';
import { armFsControlsAfterEnter, updateAmbientWakeLifecycle } from './fullscreen.js';
import { updateMushafAutoFitLifecycle, refreshMushafFit } from './autoFit.js';
import { VIEWS, isKidsActive } from '../core/config.js';
import { computeReaderWindow } from '../domain/readerWindow.js';
import { resetQuranIndex, setQuranIndexReady } from '../domain/quranSearch.js';
import { clearClassifyMemo } from '../domain/tajweed.js';
import { applyAudioCacheCapFromSettings } from '../services/audioStore.js';

import { actions, store } from '../core/state.js';
import { applyTheme } from '../core/theme.js';
import { closeModal, isModalOpen } from '../ui/modal.js';
import { buildHash } from '../core/router.js';

/* FIX (review v3.3 A2): the Settings text-size sliders dispatched
 * SETTINGS_UPDATE on every `input` tick, and the full #main innerHTML swap
 * destroyed the slider mid-drag — the thumb moved one step and the drag
 * died (pointer capture is bound to the destroyed element). The same swap
 * reset the daily-goal number field's caret to position 0, mangling
 * multi-digit entry. These settings reach the DOM either through the
 * <html>-level CSS custom properties that applyTheme() sets
 * (--font-scale / --arabic-font-scale) or through the input element the
 * person is actively editing — nothing else inside #main renders them. So
 * for these patches we apply the theme (subscriber, above) and SKIP the
 * view re-render: the control keeps its element, its drag, and its caret.
 * Every other settings change still re-renders normally. */
const SELF_RENDERED_SETTING_KEYS = new Set(['fontScale', 'arabicFontScale', 'dailyGoal']);

// Opened once per navigation, so a reader who closes the panel keeps it
// closed; if the element is not painted yet the attempt is retried on the next
// state change rather than being lost.
let routePanelOpenedFor = null;
export function maybeOpenRoutePanel(state) {
  const wants =
    state.activeView === VIEWS.CALENDAR && state.activeParams?.open === 'fasting'
      ? 'calendar-fasting'
      : null;
  if (!wants) {
    routePanelOpenedFor = null;
    return;
  }
  if (routePanelOpenedFor === wants) return;
  const el = document.getElementById(wants);
  if (!el) return;
  routePanelOpenedFor = wants;
  if (el.tagName === 'DETAILS') el.open = true;
  try {
    el.scrollIntoView({ behavior: 'auto', block: 'start' });
  } catch {
    /* no layout in this environment */
  }
}

function isSelfRenderedSettingsUpdate(action) {
  if (!action || action.type !== 'SETTINGS_UPDATE' || !action.patch) return false;
  const keys = Object.keys(action.patch);
  return keys.length > 0 && keys.every((k) => SELF_RENDERED_SETTING_KEYS.has(k));
}

/**
 * Keep the ephemeral reader-window slice in sync with the volatile
 * signals before a QURAN render. Returns true when it dispatched (the
 * caller must re-read the state). Signals mirror views/quran.js exactly:
 * the raw activeParams.id key, the ?ay= param, and the reciting key —
 * data-gated on the loaded surah doc, so pre-load skeletons never arm
 * a window for a surah with no ayahs yet.
 */
export function syncReaderWindow(state) {
  const number = state.activeParams?.id;
  if (number == null || number === '') return false;
  const surah = state.quran?.surahs?.[number];
  const total = surah?.ayahs?.length;
  if (!Number.isFinite(total) || total < 1) return false;
  const key = String(number);
  const ayParam = Number(state.activeParams?.ay) || null;
  const recitingKey = state.recitingAyahKey;
  const recitingAyah =
    recitingKey && recitingKey.startsWith(`${key}:`) ? Number(recitingKey.split(':')[1]) || 0 : 0;
  const next = computeReaderWindow(state.readerWindow, { key, ayParam, recitingAyah, total });
  if (!next) return false;
  store.dispatch(actions.setReaderWindow(next));
  // (v5.17.373, reviewer) A deep link lands on the full list first and the slice
  // second, so the verse moves after the scroll that put it in view. Landing
  // again on the list that is actually there is the difference between 1.9px
  // and 146px off centre. Only when the window actually changed.
  if (ayParam && next.ayParam === ayParam && state.readerWindow?.ayParam !== ayParam) {
    rearmFocusAyah(state);
  }
  return true;
}

/**
 * (v5.2.75, BUG-12) kids-scope reroute hash: when kids mode rewrites a
 * navigation, the requested view never renders — the caller replaces the
 * doomed browser entry with this hash so Back never burns entries with
 * no view change. Null when no reroute happened. Pure (exported for
 * tests); the window guard lives with the caller.
 */
export function kidsRerouteHash(action, state) {
  if (!action || action.type !== 'NAVIGATE') return null;
  if (!isKidsActive(state)) return null;
  if (action.view === state.activeView) return null;
  return buildHash(state.activeView, state.activeParams);
}

/**
 * (v5.2.75, PERF-03) reset-path memo hygiene: bounded-but-never-cleared
 * caches drop on RESET_ALL / RESTORE_STATE. (The qur'an search index
 * already resets through the data-gone guard above.) Pure over the
 * action; exported for tests.
 */
export function resetEphemeralCaches(action) {
  if (action && (action.type === 'RESET_ALL' || action.type === 'RESTORE_STATE')) {
    clearClassifyMemo();
    clearScrollMemory();
  }
}

/**
 * (v5.2.73, BUG-02) reset every module-level fetch guard whose data is
 * gone (RESTORE_STATE / RESET_ALL wipe ephemeral slices while the flags
 * stay true — the next navigation would otherwise sit on an eternal
 * skeleton). Pure over rt + the qur'an search index; exported for tests.
 */
export function resetStaleFetchGuards(state) {
  // (v5.17.233) Only a STALE latch is wrong. This runs on every store
  // notification, so an unconditional clear wiped the latch about 40ms into a
  // live fetch (the roots view dispatches around 25 notifications a second) and
  // the surface fell back to its skeleton for the rest of the flight. C26d
  // fixed the same shape for the hadith index latch (v5.17.197).
  if (!state.quran.meta && !isQuranMetaFetchInFlight()) rt.quranMetaFetchStarted = false;
  if (!state.mushaf.meta) rt.mushafMetaFetchStarted = false;
  // FIX (review v3.26 F1): the roots browser's uncapped index, the
  // tafsir editions catalog, and the tajweed practice pool are all
  // ephemeral slices with module-level fetch guards — RESTORE_STATE /
  // RESET_ALL wipe the slices, but the flags used to stay true, leaving
  // those surfaces stuck on loading/partial until a full reload. Same
  // lesson as the quran/mushaf guards above: whenever the data is gone,
  // the guard is wrong — reset it so the next navigation refetches.
  if (!state.quranRootsFull) rt.quranRootsFullFetchStarted = false;
  if (!state.tafsirEditions) rt.tafsirEditionsFetchStarted = false;
  if (!state.tajweedPool && !isTajweedPoolFetchInFlight()) rt.tajweedPoolFetchStarted = false;
  // (v5.2.73, BUG-02) the three guards this block missed: the hadith
  // index (+ its cached book promises, which would resolve `true` without
  // ever re-dispatching the wiped documents), the small roots index, and
  // the qur'an full-text search corpus (rt latch + domain index + ready
  // flag — a stale "ready" with an empty corpus bricks search).
  if (!state.hadith.index) {
    // (v5.17.197, C26d) This block runs on EVERY store notification while the
    // index is absent, including the ones fired mid-fetch. Nulling the
    // in-flight promise here made each notification start another GET (3-4
    // identical index requests per page load). A fetch that is actually in
    // flight owns itself and clears its own handle when it settles, so only
    // a stale latch (no fetch running) is reset.
    if (!rt.hadithIndexFetch) rt.hadithIndexStarted = false;
    rt.hadithDailyStarted = null;
    rt.hadithSearchFlight = null;
    rt.lastHadithSearchDocs = '';
    resetHadithBookFetches();
  }
  if (!state.quranRoots) rt.quranRootsFetchStarted = false;
  if (Object.keys(state.quran?.surahs || {}).length === 0) {
    rt.quranSearchBuildStarted = false;
    resetQuranIndex();
    setQuranIndexReady(false);
  }
}

export function onStateChange(stateArg, action) {
  try {
    let state = stateArg;
    const wakeBefore = store.getState();
    if (action?.type === 'RESET_ALL' || action?.type === 'RESTORE_STATE') stopFocusWake();
    syncFocusWake(state);
    // (v5.17.217, C33) the Tasbih wake lock follows the same ownership rule.
    if (action?.type === 'RESET_ALL' || action?.type === 'RESTORE_STATE') stopTasbihWake();
    syncTasbihWake(state);
    if (store.getState() !== wakeBefore) state = store.getState();
    // FIX (walkthrough v3.4 W-1): a modal left open used to survive view
    // navigation — most reproducibly via the browser Back button / mobile
    // back-swipe with a card menu open: the hash changes, the view under
    // the overlay re-renders, and the stale menu (Copy/Share/Listen for a
    // card that is no longer on screen) stays trapped on top with focus
    // still inside it. Every modal belongs to the view that opened it, so
    // any NAVIGATE now closes whatever is open. All existing call sites
    // already closeModal() before go(); this is the safety net for the
    // navigation paths that bypass handlers (history, deep links).
    if (action && action.type === 'NAVIGATE') rt.mushafNavigationIntent += 1;
    // (v5.17.300) ...except boot's own route resolution. That NAVIGATE is not
    // the reader moving between views, so a dialog they opened while the app
    // was still loading must survive it — before this, quick search opened the
    // palette during the library download and boot closed it a moment later.
    if (action && action.type === 'NAVIGATE' && action.initial !== true && isModalOpen())
      closeModal();
    // (v5.17.179, C18) a "Listen to all" session belongs to the category
    // view that started it: any navigation ends it — engine, highlight
    // and progress bar — the same ownership rule as the modal above.
    if (action && action.type === 'NAVIGATE' && store.getState().listenAll) {
      stopListenAll();
      state = store.getState();
    }
    // (v5.17.191, C21) a reciter audition belongs to the Audio view's
    // rows: any navigation ends it — the same ownership rule as the
    // "Listen to all" session above.
    if (action && action.type === 'NAVIGATE' && store.getState().audioManager?.audition) {
      stopReciterAudition();
      state = store.getState();
    }
    // The mobile "More" drawer belongs to its view too: Back-button and
    // deep-link navigations bypass tap handlers, so close it here (idempotent).
    //
    // (v5.17.311) ... except boot's own route resolution. `initial` marks the
    // one navigation boot performs to resolve the route it opened at (see
    // router.js), and it is not a reader action - the chrome is painted and
    // wired before the library finishes loading, so a reader can open the
    // drawer during that window and watch boot close it. That is the same
    // defect the modal exemption above fixed for the palette, and it cost four
    // red legs on the drawer's spec before the close instrument named this
    // line: "closeNavDrawer ... <- at onStateChange (stateSub.js) <- at
    // store.js", with no input in the trace.
    if (action && action.type === 'NAVIGATE' && action.initial !== true) closeNavDrawer();
    // (v4.2) a pending search debounce must not outlive its view: typing a
    // query then tapping a bottom-nav item within the 180ms window let the
    // timer fire AFTER navigation and yank the app back to SEARCH (or
    // mutate the params of the view just left, for the quran/roots
    // variants). Any real navigation invalidates all four debounce timers.
    if (action && action.type === 'NAVIGATE') {
      clearTimeout(rt.searchDebounceTimer);
      clearTimeout(rt.quranSearchDebounceTimer);
      clearTimeout(rt.rootsSearchTimer);
      clearTimeout(rt.hadithQueryTimer);
      clearTimeout(rt.notesSearchTimer);
      // (v5.2.48) `#/settings/<slug>` deep links persist the open section
      // (Back/forward and reloads keep landing on it); unknown slugs are
      // ignored. Nested dispatch, same discipline as the reader-window
      // sync below — the follow-up render is a patch-engine no-op.
      if (action.view === VIEWS.SETTINGS) {
        const slug =
          action.params && typeof action.params === 'object'
            ? settingsSectionForSlug(action.params.id)
            : null;
        if (slug && store.getState().settings.settingsSection !== slug) {
          store.dispatch(actions.updateSettings({ settingsSection: slug }));
          state = store.getState();
        }
      }
      // (v5.2.75, BUG-12) kids-scope reroute leaves a doomed browser
      // entry: the requested view never renders, so every Back burns an
      // entry with no view change (and the topbar Back dead-ends once the
      // logical stack is exhausted). Replace it with the resolved view's
      // hash — Back then returns to the pre-tap page directly.
      if (typeof window !== 'undefined') {
        const rerouteHash = kidsRerouteHash(action, state);
        if (rerouteHash) {
          try {
            window.history.replaceState(window.history.state, '', rerouteHash);
          } catch {
            /* opaque origins — the entry stays, Back still steps through it */
          }
        }
      }
    }
    // (v4.4) entering TRUE fullscreen Mushaf arms the control-bar
    // auto-fade (and leaving disarms it — handled inside the reset fn).
    // (v4.5) the classic reader's immersive mode shares the same contract
    // (APP-FLOW §5): entering it arms the SAME timer for the glass bar.
    if (action && action.type === 'MUSHAF_FULLSCREEN_SET' && action.on === true) {
      armFsControlsAfterEnter();
    }
    if (action && action.type === 'READER_IMMERSIVE_SET' && action.on === true) {
      armFsControlsAfterEnter();
    }
    // (v5.4.0, P0-3) fullscreen auto-fit owns its own lifecycle; prefs or
    // font changes re-fit through the same store → rAF path.
    updateMushafAutoFitLifecycle(state);
    if (
      action &&
      (action.type === 'SETTINGS_UPDATE_MUSHAF_PREFS' || action.type === 'NAVIGATE') &&
      state.mushafFullscreen === true &&
      state.activeView === VIEWS.MUSHAF
    ) {
      // Re-render replaces the text block; fit AFTER the DOM swap.
      queueMicrotask(() => requestAnimationFrame(() => refreshMushafFit()));
    }
    // (v5.17.15) keep an open floating counter honest. The window is a
    // second surface showing the SAME counter, so it must never lag behind
    // the app — a window reading "12 / 33" while the dial reads 20 is worse
    // than no window. Pushed from the one state subscription rather than from
    // the tap handler, so target changes and phrase switches land too.
    if (floatingCounter.isOpen()) {
      const activeId = state.tasbih?.activeItemId;
      const key = 'tasbih:' + (activeId || 'subhanallah');
      const counter = state.counters?.[key];
      if (counter) {
        const customs = Array.isArray(state.tasbihCustom) ? state.tasbihCustom : [];
        const preset = TASBIH_PRESETS.find((p) => p.id === activeId);
        const custom = customs.find((c) => c && c.id === activeId);
        const lang = state.settings.language;
        floatingCounter.updateFloatingCounter({
          label: preset
            ? String(lang === 'ar' ? preset.ar : preset.en || '')
            : custom
              ? String(custom.text || '')
              : '',
          count: counter.count || 0,
          target: counter.target || 33,
          lang,
        });
      }
    }
    if (state.customContent !== rt.lastCustomContentRef) {
      rt.lastCustomContentRef = state.customContent;
      refreshLibraryIndex();
      state = store.getState();
    }
    // (v5.0.0) contentPrefs changes re-lens library.documents in the
    // reducer; the derived itemIndex/search index must follow, exactly
    // like the customContent watcher above.
    if (state.settings.contentPrefs !== rt.lastContentPrefsRef) {
      rt.lastContentPrefsRef = state.settings.contentPrefs;
      refreshLibraryIndex();
      state = store.getState();
    }
    // FIX (review v3.1 A1/B3): RESTORE_STATE / RESET_ALL wipe the ephemeral
    // quran/mushaf slices, but the lazy-fetch "started" guards below are
    // module-level and used to stay true — leaving the readers stuck on
    // "Loading…" for the rest of the session. Whenever the data is gone,
    // the guard is wrong: reset it so the next navigation refetches.
    resetStaleFetchGuards(state);
    if (action && (action.type === 'RESET_ALL' || action.type === 'RESTORE_STATE')) {
      invalidateLazyFetches();
      applyAudioCacheCapFromSettings(state.settings);
    }
    // (v5.2.75, PERF-03) reset-path memo hygiene for the bounded caches.
    resetEphemeralCaches(action);
    // v3.15: translation edition changed through ANY path (settings picker,
    // backup restore, reset) → re-merge loaded surah docs once, and reset
    // the search-index latch so the index re-warms in the new language.
    if (
      rt.lastSeenTranslationEdition !== null &&
      state.settings.quranTranslation !== rt.lastSeenTranslationEdition
    ) {
      applyTranslationEdition(state.settings.quranTranslation);
    }
    rt.lastSeenTranslationEdition = state.settings.quranTranslation;
    applyTheme(state.settings);
    if (state.activeView === VIEWS.QURAN) ensureQuranData(state);
    // Direct related-study links must validate their return ayah against the
    // canonical counts, even when no reader has been opened in this session.
    if (
      (state.activeView === VIEWS.ROOTS ||
        state.activeView === VIEWS.MUTASHABIHAT ||
        state.activeView === VIEWS.TAJWEED_COURSE) &&
      (state.activeParams?.from === 'mushaf' || state.activeParams?.from === 'quran') &&
      !state.quran.meta &&
      !state.loadErrors?.['quran-meta']
    ) {
      void ensureQuranMeta();
    }
    // Kids tiles need the surah names — same lazy tier as the reader.
    if (state.activeView === VIEWS.KIDS) ensureQuranData(state);
    if (state.activeView === VIEWS.ROOTS) {
      ensureQuranRoots(state); // small precached index -> instant render
      ensureQuranRootsFull(state); // uncapped browser index -> upgrade
    }
    if (state.activeView === VIEWS.MUSHAF) {
      ensureMushafData(state); // (v4.4) also arms the translation-tray fetch when the tray pref is on
    }
    if (state.activeView === VIEWS.STATISTICS || state.activeView === VIEWS.CERTIFICATE) {
      ensureMushafMeta();
    }
    // (v5.17.253, C42) Home names the surah on the Continue listening row and
    // on the reading card above it, and both names come from quran-meta, which
    // nothing on Home used to fetch: a cold Home painted "Surah N" on both
    // rows while the same surah was named everywhere else. Warm it when that
    // panel actually has something to name; the quran-meta failure flag stops
    // a retry loop when the fetch cannot land.
    if (
      state.activeView === VIEWS.HOME &&
      (state.lastPosition?.listening?.length || state.lastPosition?.quran) &&
      !state.quran.meta &&
      !state.loadErrors?.['quran-meta']
    ) {
      void ensureQuranMeta();
    }
    // (C108) The audio page lists all 114 surahs from a static counter, so it
    // paints before any metadata exists, and its labels are the only thing that
    // names a surah there. Nothing on this route asked for quran-meta, so a
    // cold deep link to #/audio (bookmark, share link, PWA relaunch on the
    // route) left the whole column reading `#1`, `#2`, `#3` - Latin digits, in
    // both languages - until the reader happened to open the Quran view. The
    // same shape as C42 on Home, and the same guard against a retry loop.
    if (
      state.activeView === VIEWS.AUDIO &&
      !state.quran.meta &&
      !state.loadErrors?.['quran-meta']
    ) {
      void ensureQuranMeta();
    }
    if (state.activeView === VIEWS.AUDIO) ensureRecitersData(state);
    if (state.activeView === VIEWS.AUDIO) maybeSyncVerseStatus(state);
    if (state.activeView === VIEWS.AUDIO) maybeSyncBatchResume(state);
    if (state.activeView === VIEWS.HADITH) {
      // (C29d) ensureHadithData dispatches (book-switch reset, deep-link page
      // stamp). The nested notify already rendered the new state; re-read so
      // the outer render below does not paint the stale one back over it.
      const beforeHadith = store.getState();
      ensureHadithData(state);
      if (store.getState() !== beforeHadith) state = store.getState();
    }
    // (v5.17.196, C26c) "Export my writing" lives on Settings and Journal:
    // warm the surah/book names when the person has such notes, so the
    // download click does not have to wait on a fetch (it stays inside the
    // user gesture, which WebKit insists on). Failure flags stop retries.
    if (state.activeView === VIEWS.SETTINGS || state.activeView === VIEWS.JOURNAL) {
      if (
        Object.keys(state.ayahNotes || {}).length &&
        !state.quran.meta &&
        !state.loadErrors?.['quran-meta']
      ) {
        void ensureQuranMeta();
      }
      if (
        Object.keys(state.hadithNotes || {}).length &&
        !state.hadith.index &&
        !state.hadith.indexFailed
      ) {
        void ensureHadithIndex();
      }
    }
    if (state.activeView === VIEWS.OFFLINE) {
      ensureOfflineQuota();
      maybeProbeOfflineCache(state);
    } else {
      maybeProbeOfflineCache(state);
    }
    maybeProbeHadithBooks(state);
    if (
      state.activeView === VIEWS.ABOUT &&
      state.whatsNew?.releases === null &&
      !state.whatsNew?.failed
    ) {
      void ensureWhatsNew();
    }
    // (2026-12-26) the occasion content follows the surface that renders it:
    // the invitation lives on Home, so Home is where the fetch fires.
    if (
      state.activeView === VIEWS.HOME &&
      state.occasionContent?.entries === null &&
      !state.occasionContent?.failed
    ) {
      void ensureOccasionContent();
    }
    updateCompassLifecycle(state);
    // (2026-12-26) a route that names a panel opens it: the six days of
    // Shawwal's CTA lands on the calendar with the fasting panel open, not a
    // collapsed row to hunt for.
    maybeOpenRoutePanel(state);
    updateRamadanLifecycle(state);
    updateHomeTickerLifecycle(state);
    updatePrayerTickerLifecycle(state);
    updateAmbientTickerLifecycle(state);
    // (v5.2.0) ambient nightstand wake lock follows the route.
    updateAmbientWakeLifecycle(state);
    // (v5.4.0, P0-3) fullscreen no-scroll auto-fit follows the route
    // (lifecycle already updated above; this keeps the engine in sync on
    // notifications that carry no action).
    updateMushafAutoFitLifecycle(state);
    maybeMarkNudgeShown(state);
    maybeProbeStorage(state);
    // (v5.2.44) icon badge follows every state change, change-deduped
    // inside refreshAppBadge — prayer logs and dhikr counts move the
    // number; anything else is a cheap integer compare, no platform call.
    refreshAppBadge(() => store.getState());
    // (v5.2.67) lock-screen play/pause follows every state change, deduped
    // inside syncPlayingState — toggles, OS pauses, echo waits and session
    // ends all flow through the store, so no call site needs its own
    // platform update and the shade can never claim "playing" while paused.
    syncPlayingState(state);
    // (v5.2.88) SEARCH exit aborts in-flight bulk chunks immediately. The
    // v5.2.82 latch only stops inter-chunk scheduling; a same-document
    // hash "navigation" never unloads the page, so without this the
    // current 24-wide chunk drains first and starves the new view's own
    // fetches (observed: roots index timing out behind the search build).
    // Aborted chunks reject silently (isBulkAbortError) and both builds
    // re-latch, so returning to Search resumes where it left off.
    // (v5.4.0) MUTASHABIHAT is the second legitimate owner of the corpus
    // build (it drills computed pairs) — leaving Search for the drill
    // must NOT abort the build it is about to consume, but leaving EITHER
    // owner for anywhere else releases it immediately.
    // rt.bulkViewWasSearch tracks "previous view owned the bulk build".
    const ownsBulkBuild = (v) => v === VIEWS.SEARCH || v === VIEWS.MUTASHABIHAT;
    if (rt.bulkViewWasSearch && !ownsBulkBuild(state.activeView)) {
      // quranBulkAbort/tafsirBulkAbort compatibility mirrors are cleared
      // by the shared owner before old callbacks can settle.
      cancelBulkResources();
    }
    rt.bulkViewWasSearch = ownsBulkBuild(state.activeView);
    maybeStartQuranSearchBuild(state);
    // (v5.17.28) Search's ayah hits carry mushaf-page chips resolved from
    // the ayahPages map — prefetch it with the query so a cold search
    // renders chips, not reader-only rows. Best-effort like the
    // STATISTICS/CERTIFICATE prefetch above: a failure just means no chips.
    if (state.activeView === VIEWS.SEARCH && (state.activeParams?.q || '').trim()) {
      ensureMushafMeta();
    }
    maybeStartTafsirSearchBuild(state);
    maybeStartHadithSearchBuild(state);
    // v3.20: prayer settings changed through ANY path (bell toggles, location,
    // method, backup restore) → re-arm the next-24h trigger plan from the
    // fresh state. Fingerprint-checked inside, so identical plans don't
    // re-message the worker.
    if (rt.lastPrayerSettingsRef === null) rt.lastPrayerSettingsRef = state.settings.prayer;
    // (review v3.21): the trigger plan's titles/bodies are language-dependent
    // — a language switch must re-arm even though the settings object
    // reference is unchanged.
    else if (
      state.settings.prayer !== rt.lastPrayerSettingsRef ||
      state.settings.language !== rt.lastArmLang
    ) {
      rt.lastPrayerSettingsRef = state.settings.prayer;
      scheduleTriggerArm();
    }
    rt.lastArmLang = state.settings.language;
    // (v5.2.17) reader-window derivation (B12): the QURAN view reads the
    // ephemeral state.readerWindow slice purely, so the subscriber keeps
    // it in sync first — dispatch only on change (computeReaderWindow
    // returns null when the window stands), then re-read; the nested
    // notify already rendered the new window, so the outer render below
    // is a patch-engine no-op. Quiet recitation ticks cost a few integer
    // comparisons and no extra render.
    if (state.activeView === VIEWS.QURAN && syncReaderWindow(state)) state = store.getState();
    if (!isSelfRenderedSettingsUpdate(action)) render(state, { trigger: `action:${action.type}` });
    // Reading timer follows navigation (entering/leaving the two readers
    // starts/stops the clock; same-view param changes never disturb it).
    syncReadingTimer(state, action);
    // (2026-12-29) Leaving the mushaf ends the page dwell; the credit is only
    // earned by time on the page or a scroll within it.
    syncMushafDwell(state, action);
    maybeScrollToFocusAyah(state, action);
    // (v5.11.0 C) mirror the opt-in flag into the telemetry service
    // (idempotent — observer starts/stops only on change).
    setGapTelemetry(state.settings.gapTelemetry === true);
    // (v5.12.0) arm the player idle fade on audio start / clear on stop
    // (never resets a running timer — only user activity does).
    syncPlayerIdleArmed();
    maybeFollowRecitation(state);
    maybeStartHifzFromParam(state);
  } catch (err) {
    renderErrorScreen(err);
  }
}
