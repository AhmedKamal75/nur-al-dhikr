import { claimSpeaker } from '../audioEngine.js';
import { rt } from '../../app/rt.js';
import { reportFitAudit } from '../../domain/mushafFitAudit.js';
import * as COURSE from '../../domain/tajweedCourse.js';
import { fetchJSON } from '../net.js';
import { playFlipSound } from '../inputs.js';
import { dispatchSurahDoc } from '../quranData.js';
import {
  currentAyahDetailPage,
  ensureQuranMeta,
  ensureQuranRoots,
  ensureQuranWordsData,
  ensureTafsirEditions,
  ensureTafsirText,
  ensureTajweedPool,
  ensureWordDict,
  ensureRootsMeaning,
  ensureMushafNavigationPages,
  openAyahStudy,
} from '../lazyData.js';
import {
  renderPracticeRound,
  startPracticeRound,
  advancePracticeRound,
  openPracticePicker,
  startClassifyRound,
  answerClassify,
  advanceClassifyRound,
} from '../practice.js';

import { MUSHAF_META_URL, VIEWS } from '../../core/config.js';
import { t } from '../../core/i18n.js';
import { perfReset, perfSetVerbose, perfSnapshot, perfVerbose } from '../../core/perf.js';
import {
  buildDebugPanelHTML,
  channelRows,
  shouldFade,
  debugExportText,
  surfaceRows,
  surfaceStateRows,
} from '../../views/debugPanel.js';
import { go, parseHash, replaceGo } from '../../core/router.js';
import { actions, store } from '../../core/state.js';
import { getVerseAudio } from '../../services/audioStore.js';
import {
  buildAnswerKey,
  buildWordAnswerKey,
  scoreRound,
  scoreWordRound,
  TAJWEED_QUIZ_MODES,
} from '../../domain/tajweedPractice.js';
import { setSessionFlag, setSessionValue } from '../../domain/sessionFlags.js';
import {
  activeTafsirEditionId,
  getWord,
  dictEntryFor,
  wordBookmarkKey,
} from '../../domain/wordStudy.js';
import { ayahClipboardText, detailShowsTranslation } from '../../domain/ayahClipboard.js';
import { ayahStepTarget } from '../../domain/ayahStep.js';
import * as speech from '../../services/speech.js';
import {
  clampPage,
  resolvePage,
  prevPage as mushafPrevPage,
  nextPage as mushafNextPage,
  mushafSpreadActive,
  spreadRightPage,
  spreadLeftPage,
  nextSpreadPage,
  prevSpreadPage,
  globalAyahNumber,
} from '../../services/mushaf.js';
import { closeModal, getModalGeneration, isModalOpen, openModal } from '../../ui/modal.js';
import { showToast } from '../../ui/toast.js';
import { escapeHTML } from '../../core/utils.js';
import * as recitation from '../../services/recitation.js';
import * as surahPlayback from '../../services/surahPlayback.js';
import { verseAudioCandidates } from '../../services/surahPlayback.js';
import { setFlipDirection, setFullscreenAnim } from '../../ui/readingTokens.js';
/**
 * (v5.2.18) Mushaf builders load on demand: every static import of the
 * book view pulled ~700 lines (+ tafsir console builders) into the boot
 * parse. Call sites below await this loader instead; async-handler
 * rejections surface through the events.js boundary, so a failed chunk
 * toasts instead of stranding the tap silently.
 */
async function mushafView() {
  return import('../../views/mushafReader.js');
}
import {
  requestMushafNativeFullscreen,
  resetFsControlsIdleTimer,
  releaseMushafNativeFullscreen,
} from '../fullscreen.js';
import {
  buildMushafSettingsPanel,
  buildWordStudyFailedPanel,
  buildWordStudyLoadingPanel,
  buildWordStudyPanel,
  buildSavedWordsPanel,
} from '../../views/tafsirPanel.js';
import { buildTajweedSettingsPanel } from '../../views/tajweedSettings.js';
import {
  TAJWEED_FAMILY_VARS,
  TAJWEED_RULE_VARS,
  TAJWEED_COLOR_CHOICES,
  tajweedRule,
  tajweedPrefsOf,
  ruleInConvention,
} from '../../domain/tajweed.js';
import { wordStudyContextParams } from '../../views/studyContext.js';

/** (v4.6.0) Push the user's family color overrides onto <html> as the
 *  --tw-* custom properties the .tajweed--* classes resolve through. No
 *  overrides = remove the inline properties so variables.css wins again.
 *  Exported so boot can apply a restored state on startup. */
export function applyTajweedColors(state) {
  if (typeof document === 'undefined') return; // node/tests
  const prefs = tajweedPrefsOf(state);
  const overrides = prefs.colors || {};
  for (const [familyId, vars] of Object.entries(TAJWEED_FAMILY_VARS)) {
    const color = overrides[familyId];
    for (const v of vars) {
      if (typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color)) {
        document.documentElement.style.setProperty(v, color);
      } else {
        document.documentElement.style.removeProperty(v);
      }
    }
  }
  for (const [ruleId, variable] of Object.entries(TAJWEED_RULE_VARS)) {
    const color = overrides[ruleId];
    if (typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color))
      document.documentElement.style.setProperty(variable, color);
  }
}

/**
 * Shared Mushaf page-turn path for buttons, keyboard and touch. The old
 * callers all computed the destination independently and navigated
 * immediately, which made a fast swipe/arrow race the lazy page fetch and
 * briefly render the loading/black page. This helper establishes one
 * invariant: never route to a page until every page required by the current
 * spread is resident.
 */
export async function navigateMushafPage(direction, { animate = true } = {}) {
  const generation = rt.lazyDataGeneration;
  const state = store.getState();
  if (state.activeView !== VIEWS.MUSHAF) return false;
  // (v5.17.21, FIXED) The page you are turning FROM comes from the same
  // resolution the reader renders with (mushafRoutePage). A `?s=2&ay=255`
  // arrival carries no `page` at all, so reading the page off the URL sent
  // the turn to page 1|2 while the book was open at 42 — one "next" and the
  // reader jumped backwards through half of Al-Baqarah. The re-read below
  // uses it too, or that staleness guard would fire on every turn from an
  // ayah deep link and refuse to turn at all.
  const { mushafRoutePage } = await mushafView();
  // (v5.17.83, B167) The page you are turning FROM is resolved from the URL,
  // not from state.activeParams. Every navigation writes location.hash first
  // and dispatches NAVIGATE after (router.js go()), so between the two the URL
  // is ahead of the state by exactly one navigation — and a turn resolved from
  // the older state page computes the wrong destination (a back-to-back pair
  // turned 4→2 instead of 4→3) and was then abandoned by the staleness guard
  // below once state caught up, so the key did nothing at all. Reading the URL
  // keeps the resolution chain intact: params come from the same parseHash the
  // router uses, so an ayah deep link (`?s=2&ay=255`, no `page`) still resolves
  // through ayahPages exactly as mushafRoutePage always has.
  const urlPage = () =>
    mushafRoutePage({ ...store.getState(), activeParams: parseHash().params }).page;
  const page = urlPage();
  const spreadOn = mushafSpreadActive(state.settings.mushafPrefs);
  const right = spreadOn ? spreadRightPage(page) : page;
  const dest =
    direction === 'next'
      ? spreadOn
        ? nextSpreadPage(right)
        : mushafNextPage(page)
      : spreadOn
        ? prevSpreadPage(right)
        : mushafPrevPage(page);
  if (dest == null || dest === page) return false;
  const intent = (rt.mushafNavigationIntent || 0) + 1;
  rt.mushafNavigationIntent = intent;

  try {
    await ensureMushafNavigationPages(dest);
    if (generation !== rt.lazyDataGeneration) return false;
  } catch (err) {
    console.error('[mushaf] navigation page load failed', dest, err);
    const retryLang = store.getState().settings.language;
    showToast(t('mushaf.loadFailed', retryLang), {
      assertive: true,
      actionLabel: t('common.retry', retryLang),
      onAction: () => {
        void ensureMushafNavigationPages(dest);
      },
    });
    return false;
  }

  const current = store.getState();
  // Compare URL to URL: a real navigation that landed during the awaited page
  // load still abandons this turn (that is what the guard is for), but the
  // store merely catching up to the URL we turned from no longer counts as
  // interference.
  const currentPage = urlPage();
  if (
    rt.mushafNavigationIntent !== intent ||
    current.activeView !== state.activeView ||
    currentPage !== page
  ) {
    return false;
  }

  setFlipDirection(animate ? direction : null);
  playFlipSound();
  go(VIEWS.MUSHAF, { page: String(dest) });
  return true;
}

/**
 * app/handlers — feature-scoped controller modules. Each exports a
 * partial click-handler map (pure (dataset, element, event) functions);
 * app/events.js merges them into the single delegation table.
 */

/**
 * (v5.2.75, UP-01) resolve the tapped word exactly like the popup does
 * (surface-anchored via getWord), so per-word actions never operate on a
 * different word than the one shown. Returns { word, key } or null.
 */
function resolveTappedWord(ds, target) {
  const key = wordBookmarkKey(ds.surah, ds.ayah, ds.i);
  if (!key) return null;
  const state = store.getState();
  const active = state.activeWordStudy;
  const activeSurface =
    active &&
    String(active.surah) === String(ds.surah) &&
    String(active.ayah) === String(ds.ayah) &&
    String(active.i) === String(ds.i)
      ? active.surface
      : null;
  const surface = activeSurface || target?.textContent?.trim().slice(0, 140) || null;
  const word = getWord(state.quranWords, ds.surah, ds.ayah, Number(ds.i), surface);
  if (!word || typeof word.text !== 'string' || !word.text) return null;
  return { word, key };
}

/**
 * (v5.17.54, merged-plan item 7) move keyboard focus into the freshly
 * opened inline tray's heading (tabindex="-1"). Best-effort and async —
 * the tray renders on the dispatch notify just above, so one frame later
 * the node exists. Node/test runtimes have no document: guard and no-op.
 */
function focusStudyTray(surah, ayah) {
  if (typeof document === 'undefined') return;
  const sel = `[data-study-tray="${surah}:${ayah}"] .study-tray__title`;
  const apply = () => {
    const el = document.querySelector(sel);
    if (el && typeof el.focus === 'function') el.focus();
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(apply);
  else setTimeout(apply, 0);
}

function wordStudyRequestIsCurrent(request) {
  const state = store.getState();
  const active = state.activeWordStudy;
  return (
    request.requestId === rt.wordStudyRequestId &&
    state.activeView === request.view &&
    active &&
    String(active.surah) === String(request.surah) &&
    String(active.ayah) === String(request.ayah) &&
    String(active.i) === String(request.i) &&
    (active.surface || null) === (request.surface || null)
  );
}

/** (v5.17.366) How long the sheet may say "preparing" before it says what
 *  happened instead. The layers normally land in well under a second; this is
 *  long enough that a slow phone on a slow connection is not accused, and
 *  short enough that a reader is not left holding a skeleton. */
const WORD_STUDY_SLOW_MS = 12000;

async function openWordStudy(request) {
  const requestId = rt.wordStudyRequestId + 1;
  rt.wordStudyRequestId = requestId;
  const trackedRequest = { ...request, requestId };
  const initial = store.getState();
  const hasWord = Boolean(
    getWord(initial.quranWords, request.surah, request.ayah, request.i, request.surface || null)
  );
  if (hasWord) {
    openModal(buildWordStudyPanel(initial), { labelledBy: 'modal-title-word-study' });
  } else {
    openModal(buildWordStudyLoadingPanel(initial), { labelledBy: 'modal-title-word-study' });
  }
  const modalGeneration = getModalGeneration();
  // (v5.17.366, video walk) the skeleton had no end. Past the point where a
  // load should have finished, the sheet stops saying "preparing" and says
  // what happened, with a retry. If the layers arrive after that, the real
  // panel still replaces this one - the failure state is an answer, not a
  // verdict on the data.
  let timedOut = false;
  const slowTimer = setTimeout(() => {
    timedOut = true;
    if (getModalGeneration() !== modalGeneration || !isModalOpen()) return;
    if (!wordStudyRequestIsCurrent(trackedRequest)) return;
    openModal(buildWordStudyFailedPanel(store.getState(), trackedRequest), {
      labelledBy: 'modal-title-word-study',
    });
  }, WORD_STUDY_SLOW_MS);
  const surahReady = store.getState().quran.surahs[String(request.surah)]
    ? Promise.resolve()
    : dispatchSurahDoc(String(request.surah)).catch((err) => {
        console.error('[wordStudy] failed to load surah text', request.surah, err);
      });
  await Promise.allSettled([
    ensureQuranWordsData(store.getState(), request.surah),
    ensureQuranRoots(store.getState()),
    ensureWordDict(),
    ensureRootsMeaning(),
    surahReady,
  ]);
  clearTimeout(slowTimer);
  if (!wordStudyRequestIsCurrent(trackedRequest) || !isModalOpen()) return;
  // A generation change means someone else owns the modal now - unless it was
  // this handler's own timeout, in which case the data that finally arrived
  // is what the reader asked for and it takes the sheet back.
  if (!timedOut && getModalGeneration() !== modalGeneration) return;
  openModal(buildWordStudyPanel(store.getState()), { labelledBy: 'modal-title-word-study' });
}

// (C79) One step at a time, with depth one behind it. The modal is closed and
// rebuilt for the target ayah, so a second tap that arrived before the first
// open landed would race two builds. Instead of throwing that tap away (an
// inert control loses a reader's intent) or queueing every tap (a burst would
// run away), exactly one pending step is remembered and it runs from live state
// when the step in flight lands. Two quick taps move two ayahs; three move two.
let ayahStepInFlight = false;
let ayahStepPending = null;

/** Step the study modal to the neighbouring ayah.
 *
 *  `open` and `isOpen` are the seams the tests drive: in the app they are
 *  `openAyahStudy`, which closes and rebuilds the modal, and `isModalOpen`.
 *  Deliberately not routed through `tafsir-open`, which resets the edition:
 *  the session tab rides along and is remembered for each target, so a later
 *  direct tap on that ayah keeps the reader's choice. The reader behind the
 *  modal does not move.
 */
export async function runAyahStep(ds, { open = openAyahStudy, isOpen = isModalOpen } = {}) {
  if (ayahStepInFlight) {
    // Depth one: the most recent tap replaces any earlier pending one.
    ayahStepPending = { dir: ds.dir };
    return null;
  }
  ayahStepInFlight = true;
  try {
    // The button names the ayah it steps TO — the view already resolved it and
    // rendered it disabled when there is nowhere to go. Stepping from
    // `ds.ayah` here would treat that target as the current ayah and skip one
    // on every tap (shipped that way in 5.17.293, found in the served check).
    let target = { surah: Number(ds.surah), ayah: Number(ds.ayah) };
    let dir = ds.dir;
    let landed = null;
    for (;;) {
      const surahs = store.getState().quran?.meta?.surahs;
      const tab = store.getState().mushafSession?.tafsirTab;
      if (tab) setSessionValue(`study-tab:${target.surah}:${target.ayah}`, tab);
      const page = currentAyahDetailPage(target.surah, target.ayah);
      // Keep focus on the control that was used, unless the step landed on a
      // boundary where that control is disabled — then let the modal take its
      // own focus rather than aim at a button that cannot receive it.
      const stillUsable = ayahStepTarget(surahs, target.surah, target.ayah, dir);
      await open(target.surah, target.ayah, page, {
        focusSelector: stillUsable ? `[data-action="ayah-step"][data-dir="${dir}"]` : null,
      });
      landed = target;
      // The pending step resolves its target here, from where the modal
      // actually is now — never from the ayah it was tapped on. A reader who
      // closed the modal in the meantime has dropped it.
      if (!ayahStepPending) break;
      dir = ayahStepPending.dir;
      ayahStepPending = null;
      if (!isOpen()) break;
      const nextTarget = ayahStepTarget(
        store.getState().quran?.meta?.surahs,
        target.surah,
        target.ayah,
        dir
      );
      if (!nextTarget) break;
      target = nextTarget;
    }
    return landed;
  } finally {
    ayahStepInFlight = false;
    ayahStepPending = null;
  }
}

/**
 * (v5.17.341) Fill the tafsir tier of the study tray with the edition the
 * panel will actually show.
 *
 * The tray names an edition (the reader's tab, their default, or the first
 * bundled one) and draws that edition's text. It used to request text only when
 * a default was set, so for a reader with no default the panel named the first
 * bundled edition, drew a skeleton, and nothing had ever asked for it: three
 * shimmer bars that never resolved, 20s after the tap, with no error and no
 * request. Resolve the edition first, then fetch exactly it.
 */
async function ensureTrayTafsirText(state, surah) {
  await ensureTafsirEditions(state);
  const now = store.getState();
  const editionId = activeTafsirEditionId(now, now.mushafSession?.tafsirTab ?? null);
  if (!editionId) return;
  await ensureTafsirText(now, editionId, surah);
}

/**
 * (2026-12-30) THE PANEL IS LIVE WHILE IT IS OPEN. He reads it on his own phone
 * while he turns pages, so the lines have to arrive as he works: the method list
 * is redrawn from the same stream every half second, and the slowest of the
 * lines shown is bolded by the same measurement that produced their durations.
 * One interval, cleared when the modal disposes - a timer that outlives its
 * panel is a leak with a log attached.
 */
let perfPanelTimer = null;
function openPerfPanel() {
  openModal(buildDebugPanel(store.getState()), {
    labelledBy: 'modal-title-debug',
    onDispose: () => {
      if (perfPanelTimer) clearInterval(perfPanelTimer);
      perfPanelTimer = null;
    },
  });
  if (perfPanelTimer) clearInterval(perfPanelTimer);
  // THE LIVE REFRESH REBUILDS WHAT THE PANEL SHOWS, and it used to rebuild the OLD
  // flat list: the grouped markup was painted once and then replaced every half
  // second by the list it had just replaced, so the panel looked unchanged. Both the
  // groups and the not-covered line are refreshed from the same snapshot here.
  // THE FADE IS A READING OF THE BOX, not a decoration: it is on while there is more below and
  // off the moment the reader reaches the end, and it is recomputed on scroll as well as on the
  // refresh tick because a list that grows under the reader must not keep a stale edge.
  const updateFade = () => {
    const scroll = document.querySelector('.debug-panel__scroll');
    if (!scroll) return;
    scroll.classList.toggle('is-fading', shouldFade(scroll));
  };
  updateFade();
  const scrollHost = document.querySelector('.debug-panel__scroll');
  if (scrollHost && !scrollHost.dataset.fadeWired) {
    scrollHost.dataset.fadeWired = '1';
    scrollHost.addEventListener('scroll', updateFade, { passive: true });
  }
  perfPanelTimer = setInterval(() => {
    const labels = debugLabels(store.getState());
    const snapshot = perfSnapshot();
    const host = document.querySelector('[data-debug-methods]');
    if (host) {
      const rows = surfaceRows(labels, snapshot);
      if (rows && host.innerHTML !== rows) host.innerHTML = rows;
    }
    // THE SCREENS AND THE CHANNELS BOTH REFRESH, in the same three words: a surface that
    // starts reporting while the panel is open must not stay "wired, nothing yet" until the
    // reader closes and reopens it.
    for (const [selector, render] of [
      ['[data-debug-surfaces]', surfaceStateRows],
      ['[data-debug-channels]', channelRows],
    ]) {
      const host = document.querySelector(selector);
      if (!host) continue;
      const html = render(labels, snapshot);
      if (host.innerHTML !== html) host.innerHTML = html;
    }
    updateFade();
  }, 500);
}

/** The debug panel, with the reader's own words and their digits. */
/** The panel's words, in the reader's language, in one place: the panel and the
 *  export read the same labels, so the file he sends says what the screen said. */
function debugLabels(state) {
  const lang = state.settings.language || 'en';
  return {
    title: t('debug.title', lang),
    slowest: t('debug.slowest', lang),
    kept: t('debug.kept', lang),
    firstMove: t('debug.firstMove', lang),
    drag: t('debug.drag', lang),
    commit: t('debug.commit', lang),
    settle: t('debug.settle', lang),
    surfaces: t('debug.surfaces', lang),
    empty: t('debug.empty', lang),
    page: t('debug.page', lang),
    units: t('debug.units', lang),
    send: t('debug.send', lang),
    clear: t('debug.clear', lang),
    surfaceApp: t('debug.surfaceApp', lang),
    channelHeading: t('debug.channelHeading', lang),
    channelArrived: t('debug.channelArrived', lang),
    channelWiredQuiet: t('debug.channelWiredQuiet', lang),
    channelUnwired: t('debug.channelUnwired', lang),
    channelCaveat: t('debug.channelCaveat', lang),
    fitAudit: t('debug.fitAudit', lang),
    fitAuditOk: t('debug.fitAuditOk', lang),
    fitAuditNoPitch: t('debug.fitAuditNoPitch', lang),
    fitAuditSettling: t('debug.fitAuditSettling', lang),
    fitAuditBorrowed: t('debug.fitAuditBorrowed', lang),
    fitAuditHint: t('debug.fitAuditHint', lang),
  };
}

function buildDebugPanel(state) {
  const lang = state.settings.language || 'en';
  const labels = debugLabels(state);
  const checked = perfVerbose() ? 'checked' : '';
  // The instruction and the switch are handed to the panel so they land between
  // its title and its rows: the order a reader needs, with one heading.
  const head = `
      <p class="debug-sheet__hint">${t('debug.hint', lang)}</p>
      <label class="switch-row">
        <span class="switch-row__label">${t('debug.open', lang)}</span>
        <span class="switch"><input type="checkbox" data-action="debug-toggle" ${checked} /><span class="switch__track"></span></span>
      </label>`;
  const panel = buildDebugPanelHTML(
    labels,
    lang,
    t('debug.unitShort', lang),
    head,
    reportFitAudit(document)
  );
  return `<div class="debug-sheet">${panel}</div>`;
}

export const clickHandlers = {
  // (C79) the study modal's previous/next pair; see runAyahStep above.
  'ayah-step': (ds) => runAyahStep(ds),

  // (v4.4) TRUE fullscreen Mushaf: the book expands to fill the whole
  // viewport. One handler owns every side effect so the view stays a
  // pure template: the state flag (renderer maps it to
  // body.is-mushaf-fullscreen), the one-shot animation direction, the
  // native Fullscreen API (browser chrome gone too, best-effort), the
  // screen wake lock (a reading session must not sleep the display), and
  // the control auto-fade timer armed in app/events.js.
  'mushaf-toggle-fullscreen': () => {
    const on = !store.getState().mushafFullscreen;
    setFullscreenAnim(on ? 'in' : 'out');
    store.dispatch(actions.setMushafFullscreen(on));
    if (on) {
      requestMushafNativeFullscreen();
    } else {
      releaseMushafNativeFullscreen();
    }
  },

  // (v4.4) The Mushaf action sheet — the feature-parity drawer.
  'mushaf-more': async () => {
    const { buildMushafSheet } = await mushafView();
    openModal(buildMushafSheet(store.getState()), { labelledBy: 'modal-title-mushaf-sheet' });
  },

  // (v4.2, v5.2.17) classic-reader windowing: extend the visible ayah
  // window by one page of ~30. Window memory is a store slice now, so the
  // expand rides with the render-nudge dispatch in one batch — the tap
  // re-renders exactly once.
  'quran-window-expand': (ds) => {
    store.batch(() => {
      store.dispatch(actions.expandReaderWindow(ds.dir === 'up' ? 'up' : 'down'));
      store.dispatch(actions.setSpeakingItem(null));
    });
  },
  'mushaf-prev': () => navigateMushafPage('prev'),

  'mushaf-next': () => navigateMushafPage('next'),

  'mushaf-open-page-find': async () => {
    const { buildMushafPageFind } = await import('../../views/mushafPageFind.js');
    openModal(buildMushafPageFind(store.getState()), {
      labelledBy: 'modal-title-mushaf-page-find',
      focusSelector: '#mushaf-page-find-input',
    });
  },

  'mushaf-open-jump': async () => {
    const { buildMushafJump } = await mushafView();
    openModal(buildMushafJump(store.getState()), { labelledBy: 'modal-title-mushaf-jump' });
  },

  // Khatma progress lives in its own TRACK panel (opened from the ⋯ sheet),
  // never inside the Jump drawer — navigation stays pure navigation.
  'mushaf-open-track': async () => {
    const { buildMushafTrack } = await mushafView();
    openModal(buildMushafTrack(store.getState()), { labelledBy: 'modal-title-mushaf-track' });
  },

  'mushaf-find-page-result': async (ds) => {
    const page = clampPage(ds.page);
    const surah = Number(ds.surah);
    const ayah = Number(ds.ayah);
    if (!Number.isFinite(surah) || !Number.isFinite(ayah)) return;
    closeModal();
    try {
      await ensureMushafNavigationPages(page);
      go(VIEWS.MUSHAF, { page: String(page), s: String(surah), ay: String(ayah) });
    } catch (err) {
      console.error('[mushaf] find result load failed', page, err);
      const retryLang = store.getState().settings.language;
      showToast(t('mushaf.loadFailed', retryLang), {
        assertive: true,
        actionLabel: t('common.retry', retryLang),
        onAction: () => {
          void ensureMushafNavigationPages(page);
        },
      });
    }
  },

  'mushaf-jump-page': async (ds) => {
    closeModal();
    const state = store.getState();
    const page = clampPage(ds.page);
    // (v4.5) in a spread, a jump to an even page aligns down to the odd
    // right page whose spread contains it — page 200 is the LEFT page of
    // the 199|200 spread.
    const dest = mushafSpreadActive(state.settings.mushafPrefs) ? spreadRightPage(page) : page;
    try {
      await ensureMushafNavigationPages(dest);
    } catch (err) {
      console.error('[mushaf] jump page load failed', dest, err);
      const retryLang = store.getState().settings.language;
      showToast(t('mushaf.loadFailed', retryLang), {
        assertive: true,
        actionLabel: t('common.retry', retryLang),
        onAction: () => {
          void ensureMushafNavigationPages(dest);
        },
      });
      return;
    }
    // Bookmark rows carry an exact ayah as well as its printed page. Keep
    // both pieces of context when reopening a saved ayah so the reader can
    // restore its target highlight instead of merely landing on the page.
    const surah = Number(ds.surah);
    const ayah = Number(ds.ayah);
    const hasAyahTarget =
      Number.isInteger(surah) && surah >= 1 && surah <= 114 && Number.isInteger(ayah) && ayah >= 1;
    go(
      VIEWS.MUSHAF,
      hasAyahTarget
        ? { page: String(dest), s: String(surah), ay: String(ayah) }
        : { page: String(dest) }
    );
  },

  // (v4.5) Feature parity: from the Mushaf's ayah detail straight into the
  // classic study reader centered on that ayah (deep-link ?ay= machinery
  // re-centers the window and focuses the card).
  'study-open-in-mushaf': (ds) => {
    const state = store.getState();
    if (state.activeView === VIEWS.MUSHAF) return;
    const surah = Number(ds.surah);
    const ayah = Number(ds.ayah);
    const page = resolvePage(state.mushaf?.meta?.ayahPages, surah, ayah);
    if (page === null) return;
    closeModal();
    go(VIEWS.MUSHAF, { page, s: surah, ay: ayah });
  },

  'mushaf-open-in-study': (ds) => {
    closeModal();
    const surah = parseInt(ds.surah, 10);
    const ayah = parseInt(ds.ayah, 10);
    if (!(surah >= 1 && surah <= 114) || !(ayah >= 1)) return;
    go(VIEWS.QURAN, { id: String(surah), ay: String(ayah) });
  },

  // (v4.5) Classic-reader immersive mode: chrome away, column wide.
  'quran-toggle-immersive': () => {
    store.dispatch(actions.setReaderImmersive(!store.getState().readerImmersive));
  },

  'mushaf-open-at-surah': async (ds) => {
    let state = store.getState();
    // (2026-12-31) one door: the index and the line grid arrive together, or the grid is retried.
    if (!state.mushaf.meta || !state.mushaf.lines) {
      try {
        const { ensureMushafMeta } = await import('../lazyData.js');
        await ensureMushafMeta();
      } catch (err) {
        console.error('[mushaf] failed to load page index', err);
      }
      state = store.getState();
    }
    const page = state.mushaf.meta?.surahFirstPage?.[String(ds.surah)] || 1;
    // (GROWTH-01 delight 2) one-shot resume: opening the bookmarked surah
    // retires the Home continue card for this session (session flag, never
    // persisted — the bookmark itself is untouched).
    if (String(ds.surah) === String(state.quranBookmark?.surah)) setSessionFlag('continueResumed');
    try {
      await ensureMushafNavigationPages(page);
    } catch (err) {
      console.error('[mushaf] surah page load failed', page, err);
      const retryLang = store.getState().settings.language;
      showToast(t('mushaf.loadFailed', retryLang), {
        assertive: true,
        actionLabel: t('common.retry', retryLang),
        onAction: () => {
          void ensureMushafNavigationPages(page);
        },
      });
      return;
    }
    go(VIEWS.MUSHAF, { page: String(page) });
  },

  'mushaf-ayah-tap': async (ds, _e, target) => {
    const state = store.getState();
    const surah = parseInt(ds.surah, 10);
    const ayah = parseInt(ds.ayah, 10);
    if (!(surah >= 1 && surah <= 114) || !(ayah >= 1 && ayah <= 286)) return;

    // (v5.17.384) VERSE-FIRST: a tap on a verse opens the verse, and the chrome
    // is not part of the gesture. The reveal used to win the first tap here,
    // which made the deliberate gesture cost two taps and the incidental one
    // cost one - and left the reader with a toolbar when they had aimed at a
    // word. The reveal now has its own routes (the handle in the page's
    // furniture, a scroll-up or drag down past the top, the hardware back), so
    // nothing here has to share a gesture with them.

    // Fullscreen is intentionally paper-only: the contextual rail is a
    // windowed reading surface, so a direct ayah tap there retains the
    // established modal study path rather than creating hidden state that
    // cannot be rendered until fullscreen is closed.
    if (state.mushafFullscreen === true) {
      store.dispatch(actions.setMushafSession({ tafsirTab: null }));
      await openAyahStudy(surah, ayah, currentAyahDetailPage(surah, ayah));
      return;
    }

    // Word taps are a distinct interaction handled by `word-tap`. An ayah
    // tap now opens the contextual study rail on the reading surface instead
    // of jumping straight into a modal. This preserves reading context and
    // makes Tafsir a deliberate second-level study action.
    const cur = state.studyTray;
    if (cur && String(cur.surah) === String(surah) && String(cur.ayah) === String(ayah)) {
      store.dispatch(actions.closeStudyTray());
      return;
    }

    store.dispatch(actions.setMushafSession({ tafsirTab: null }));
    store.dispatch(actions.setStudyTray(surah, ayah, null, null));
    focusStudyTray(surah, ayah);
    const st = store.getState();
    await Promise.allSettled([
      ensureQuranWordsData(st, surah),
      ensureQuranRoots(st),
      ensureWordDict(),
      ensureRootsMeaning(),
      ensureTrayTafsirText(st, surah),
      ...(st.quran.surahs[String(surah)] ? [] : [dispatchSurahDoc(String(surah)).catch(() => {})]),
    ]);
  },

  'word-tap': async (ds, e, target) => {
    // (v5.17.384) Verse-first, same as `mushaf-ayah-tap`: a word span sits inside
    // the ayah span, so a coordinate tap on the paper lands on the word and runs
    // this handler. The chrome is not part of this gesture any more - the
    // reveal has its own routes - so the tap opens the word and nothing else.
    // (v5.5.0) Bismillah taps (data-ayah="0") redirect onto the real
    // 1:1 grammar records — the four words are identical, so the popup
    // answers with genuine i'rab/sarf/root instead of an empty token
    // shell. Index-clamped at the edge like every other tap path.
    if (String(ds.ayah) === '0') {
      const bi = Number(ds.i);
      if (!(bi >= 1 && bi <= 4)) return;
      const surface = target?.textContent?.trim().slice(0, 140) || null;
      const view = store.getState().activeView;
      store.dispatch(actions.openWordStudy(1, 1, bi, surface));
      await openWordStudy({ view, surah: 1, ayah: 1, i: bi, surface });
      return;
    }
    const surah = ds.surah,
      ayah = ds.ayah,
      i = Number(ds.i);
    // (v5.17.186, C17) memorize hide on the Mushaf: a hidden word's tap
    // is the classic reader's reveal, never the study popup. The span
    // keeps data-action="word-tap" so roving tabindex and arrow
    // navigation are untouched; revealed words fall through to study as
    // usual. Mushaf-only: the classic reader renders its cloze blanks
    // with their own hifz-reveal action, and study-tray word runs of the
    // same surah must keep opening the study panel.
    const hifzSt = store.getState();
    const sess = hifzSt.hifzSession;
    if (
      hifzSt.activeView === 'mushaf' &&
      sess?.mode &&
      sess.level === 'word' &&
      Number(sess.surah) === Number(surah)
    ) {
      const wIdx = i - 1; // data-i is 1-based canonical; revealed.words is 0-based
      const rev = sess.revealed?.[Number(ayah)];
      if (!(rev?.all || rev?.words?.[wIdx])) {
        store.dispatch(actions.hifzReveal({ ayah: Number(ayah), word: wIdx }));
        return;
      }
    }
    // (v5.17.54, merged-plan item 7) a word tap on the ayah row that
    // carries the open inline tray selects the word INSIDE the tray —
    // lemma/root/grammar chips under the row, never a modal. Every other
    // word tap keeps the modal path exactly as it was.
    const tray = store.getState().studyTray;
    if (tray && String(tray.surah) === String(surah) && String(tray.ayah) === String(ayah)) {
      const surface = target?.textContent?.trim().slice(0, 140) || null;
      store.dispatch(actions.setStudyTray(surah, ayah, i, surface));
      const st = store.getState();
      await Promise.allSettled([
        ensureQuranWordsData(st, surah),
        ensureQuranRoots(st),
        ensureWordDict(),
        ensureRootsMeaning(),
      ]);
      return;
    }
    // (v5.3.0) the tapped surface anchors popup resolution for the
    // handful of true spelling-split ayahs (37:164 etc.) where even
    // canonical indices diverge between sources.
    // (2026-12-30, reviewer) A PRINTED-PAGE GLYPH'S TEXT IS NOT A WORD. On the
    // printed page the span carries the font's own codepoints, so passing them
    // as `surface` put the right grammar under a garbage word - measured on
    // 57:21 word 8: the sheet read "kaʿarḍi" with the print's PUA glyphs above
    // it. The canonical word is what the study needs, and the index already
    // names it, so the glyph passes no surface at all.
    const surface =
      target?.classList?.contains?.('mushaf-glyph') === true
        ? null
        : target?.textContent?.trim().slice(0, 140) || null;
    const view = store.getState().activeView;
    store.dispatch(actions.openWordStudy(surah, ayah, i, surface));
    await openWordStudy({ view, surah, ayah, i, surface });
  },

  // (v5.2.75, UP-01) per-word actions for the study popup. All resolve
  // the tapped word exactly like the popup does (surface-anchored), so
  // an action never operates on a different word than the one shown.
  //
  // (v5.17.54, merged-plan item 7) the inline tray's own three actions.
  // The tray renders on dispatch (store notify → re-render); the ensures
  // below only fill its word/tafsir tiers, and the focus move lands the
  // keyboard inside the tray heading (Elder/a11y: the tray is natively
  // keyboard-operable — buttons throughout — with managed focus on open).
  'study-tray-toggle': async (ds) => {
    const surah = parseInt(ds.surah, 10);
    const ayah = parseInt(ds.ayah, 10);
    if (!(surah >= 1 && surah <= 114) || !(ayah >= 1 && ayah <= 286)) return;
    const cur = store.getState().studyTray;
    if (cur && String(cur.surah) === String(surah) && String(cur.ayah) === String(ayah)) {
      store.dispatch(actions.closeStudyTray());
      return;
    }
    store.dispatch(actions.setStudyTray(surah, ayah, null, null));
    focusStudyTray(surah, ayah);
    const st = store.getState();
    await Promise.allSettled([
      ensureQuranWordsData(st, surah),
      ensureQuranRoots(st),
      ensureWordDict(),
      ensureRootsMeaning(),
      ensureTrayTafsirText(st, surah),
      ...(st.quran.surahs[String(surah)] ? [] : [dispatchSurahDoc(String(surah)).catch(() => {})]),
    ]);
  },

  'study-tray-close': () => {
    store.dispatch(actions.closeStudyTray());
  },

  // (v5.17.192, C23) Personal ayah notes: a small modal with the existing
  // note (if any). Local only, never shared. Saving an empty note
  // deletes it (same contract as hadith notes).
  'ayah-note-open': (ds) => {
    const st = store.getState();
    const lang = st.settings.language;
    const surah = Math.floor(Number(ds.surah));
    const ayah = Math.floor(Number(ds.ayah));
    if (!(surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= 286)) return;
    const key = `${surah}:${ayah}`;
    const cur = (st.ayahNotes || {})[key] || '';
    openModal(
      `
      <form class="editor-form" data-form="ayah-note" data-key="${escapeHTML(key)}">
        <h2 id="modal-title-ayah-note">${t('notes.modalTitle', lang)}</h2>
        <p class="editor-form__note" dir="ltr">${escapeHTML(key)}</p>
        <label class="field">${t('notes.field', lang)}
          <textarea class="input" name="note" dir="auto" rows="4" maxlength="2000" placeholder="${escapeHTML(t('notes.placeholder', lang))}">${escapeHTML(cur)}</textarea>
        </label>
        <div class="editor-form__actions">
          ${cur ? `<button type="button" class="btn btn--danger btn--sm" data-action="ayah-note-delete" data-key="${escapeHTML(key)}">${t('common.delete', lang)}</button>` : ''}
          <button type="button" class="btn btn--ghost" data-action="modal-close">${t('editor.cancel', lang)}</button>
          <button type="submit" class="btn btn--primary">${t('common.save', lang)}</button>
        </div>
      </form>`,
      { labelledBy: 'modal-title-ayah-note' }
    );
  },

  'ayah-note-delete': (ds) => {
    if (!ds.key) return;
    closeModal();
    store.dispatch(actions.setAyahNote(ds.key, ''));
    showToast(t('notes.deleted', store.getState().settings.language));
  },

  // Word chips inside the tray: select the word in place (the tray shows
  // its lemma/root/grammar chips + sources). Never a modal — the modal
  // word path above only runs when no tray is open for this ayah.
  // (v5.17.366) the retry on the sheet's failure state. It re-runs the same
  // open the tap ran, so a reader who presses it gets exactly what the first
  // attempt would have given them, including a second attempt at the loads
  // that did not finish.
  'word-study-retry': async (ds) => {
    const surah = Number(ds.surah);
    const ayah = Number(ds.ayah);
    const i = Number(ds.i);
    if (!Number.isFinite(surah) || !Number.isFinite(ayah) || !Number.isFinite(i)) return;
    const surface = ds.surface || null;
    const view = store.getState().activeView;
    store.dispatch(actions.openWordStudy(surah, ayah, i, surface));
    await openWordStudy({ view, surah, ayah, i, surface });
  },

  'word-study-from-tray': async (ds, e, target) => {
    const surah = parseInt(ds.surah, 10);
    const ayah = parseInt(ds.ayah, 10);
    const i = Math.floor(Number(ds.i));
    if (!(surah >= 1 && surah <= 114) || !(ayah >= 1 && ayah <= 286) || !(i >= 1)) return;
    const surface =
      (typeof ds.surface === 'string' && ds.surface.slice(0, 140)) ||
      target?.textContent?.trim().slice(0, 140) ||
      null;
    const view = store.getState().activeView;
    store.dispatch(actions.openWordStudy(surah, ayah, i, surface));
    await openWordStudy({ view, surah, ayah, i, surface });
  },

  'study-tray-word': async (ds, e, target) => {
    const surah = parseInt(ds.surah, 10);
    const ayah = parseInt(ds.ayah, 10);
    const i = Math.floor(Number(ds.i));
    if (!(surah >= 1 && surah <= 114) || !(ayah >= 1 && ayah <= 286) || !(i >= 1)) return;
    const surface =
      (typeof ds.surface === 'string' && ds.surface.slice(0, 140)) ||
      target?.textContent?.trim().slice(0, 140) ||
      null;
    store.dispatch(actions.setStudyTray(surah, ayah, i, surface));
    const st = store.getState();
    await Promise.allSettled([
      ensureQuranWordsData(st, surah),
      ensureQuranRoots(st),
      ensureWordDict(),
      ensureRootsMeaning(),
    ]);
  },
  'word-speak': (ds, e, target) => {
    const st = store.getState();
    const lang = st.settings.language;
    if (st.settings.soundEnabled !== true) {
      showToast(t('wordStudy.soundOff', lang));
      return;
    }
    if (!speech.isSupported()) {
      showToast(t('wordStudy.speechUnsupported', lang));
      return;
    }
    const found = resolveTappedWord(ds, target);
    if (!found) return;
    // A pseudo-item so the speech service's toggle contract works
    // unchanged (the hadith reader does the same for single hadiths).
    // (v5.17.193, C25) no Arabic voice means nothing to read here — say so
    // rather than leaving the tap silent.
    speech.speakItem(
      { id: `word-${found.key}`, arabic: found.word.text, transliteration: '' },
      {
        onMode: (mode) => {
          if (mode !== 'arabic') showToast(t('speech.noArabicVoice', lang));
        },
      }
    );
  },

  'word-copy': async (ds, e, target) => {
    const st = store.getState();
    const lang = st.settings.language;
    const found = resolveTappedWord(ds, target);
    if (!found) return;
    const dict = dictEntryFor(st.wordDict, found.word.lemma);
    const gloss = found.word.en || dict?.en || '';
    const text = gloss
      ? `${found.word.text} — ${gloss}\n\n\u2014 ${found.key}`
      : `${found.word.text}\n\n\u2014 ${found.key}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast(t('card.copied', lang));
    } catch {
      showToast(t('card.copyFailed', lang));
    }
  },

  'word-share': async (ds, e, target) => {
    const st = store.getState();
    const lang = st.settings.language;
    const found = resolveTappedWord(ds, target);
    if (!found) return;
    const dict = dictEntryFor(st.wordDict, found.word.lemma);
    const contextual = found.word.study?.contextualMeaning;
    const meaning =
      lang === 'ar'
        ? dict?.ar || (typeof contextual?.ar === 'string' ? contextual.ar : '')
        : found.word.en || dict?.en || (typeof contextual?.en === 'string' ? contextual.en : '');
    const text = `${found.word.text}${meaning ? ` — ${meaning}` : ''}\n\n— ${found.key}`;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: t('wordStudy.title', lang), text });
      } else {
        await navigator.clipboard.writeText(text);
        showToast(t('card.copied', lang));
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(text);
        showToast(t('card.copied', lang));
      } catch {
        showToast(t('common.error', lang));
      }
    }
  },

  'word-bookmark': (ds) => {
    const key = wordBookmarkKey(ds.surah, ds.ayah, ds.i);
    if (!key) return;
    store.dispatch(actions.toggleWordBookmark(key));
    const marked = store.getState().wordBookmarks?.[key] === true;
    const label = t(
      marked ? 'wordStudy.bookmarked' : 'wordStudy.bookmark',
      store.getState().settings.language
    );
    if (typeof document !== 'undefined') {
      const button = [...document.querySelectorAll('[data-action="word-bookmark"]')].find(
        (el) =>
          el.dataset.surah === String(ds.surah) &&
          el.dataset.ayah === String(ds.ayah) &&
          el.dataset.i === String(ds.i)
      );
      if (button) {
        button.classList.toggle('icon-btn--active', marked);
        button.setAttribute('aria-pressed', String(marked));
        button.setAttribute('aria-label', label);
        button.setAttribute('title', label);
      }
    }
    showToast(label);
  },

  'word-bookmarks-open': () => {
    openModal(buildSavedWordsPanel(store.getState()), {
      labelledBy: 'modal-title-word-bookmarks',
    });
  },

  'word-bookmark-open': async (ds) => {
    const key = String(ds.key || '');
    const state = store.getState();
    if (state.wordBookmarks?.[key] !== true || !/^\d{1,3}:\d{1,3}:\d{1,4}$/.test(key)) return;
    const [surah, ayah, i] = key.split(':').map(Number);
    if (surah < 1 || surah > 114 || ayah < 1 || ayah > 286 || i < 1) return;
    const view = state.activeView;
    closeModal();
    store.dispatch(actions.openWordStudy(surah, ayah, i, null));
    await openWordStudy({ view, surah, ayah, i, surface: null });
  },

  'word-bookmark-remove': (ds) => {
    const key = String(ds.key || '');
    const existed = store.getState().wordBookmarks?.[key] === true;
    if (existed) store.dispatch(actions.removeWordBookmark(key));
    openModal(buildSavedWordsPanel(store.getState()), {
      labelledBy: 'modal-title-word-bookmarks',
    });
    if (existed) showToast(t('wordStudy.savedWordRemoved', store.getState().settings.language));
  },

  'root-jump': async (ds) => {
    closeModal();
    store.dispatch(actions.setMushafSession({ tafsirTab: null }));
    await openAyahStudy(ds.surah, ds.ayah, null);
  },

  // v3.22.0 root-family browser: from the word popover's root section
  // straight into the dedicated view for that root.
  'roots-open': (ds) => {
    closeModal();
    const state = store.getState();
    go(VIEWS.ROOTS, { id: ds.root, ...wordStudyContextParams(state) });
  },

  // From a word-form group's ref chip into the classic reader at that ayah
  // (the deep-link scroll machinery picks the ayah up once it renders).
  'roots-jump': (ds) => {
    go(VIEWS.QURAN, { id: ds.surah, ay: ds.ayah });
  },

  // (v5.2.55) roots index paging: replaceGo keeps tab/q, drops page 1 —
  // the search-typing discipline (no history spam, URL stays shareable).
  'roots-page': (ds) => {
    const page = Math.max(1, Math.floor(Number(ds.page)) || 1);
    replaceGo(VIEWS.ROOTS, {
      ...(ds.q ? { q: ds.q } : {}),
      ...(page > 1 ? { page: String(page) } : {}),
    });
  },

  // (v5.2.75, UP-09) root detail tabs (forms/confusables): replaceGo keeps
  // the root id and drops the default tab — the roots-page no-history-
  // spam discipline, with a shareable URL per the deep-link contract.
  'roots-confusables-page': (ds) => {
    if (!ds.root) return;
    replaceGo(VIEWS.ROOTS, {
      id: ds.root,
      tab: 'confusables',
      page: String(Math.max(1, Math.floor(Number(ds.page)) || 1)),
    });
  },

  'roots-tab': (ds) => {
    if (!ds.root) return;
    replaceGo(VIEWS.ROOTS, {
      id: ds.root,
      ...(ds.tab && ds.tab !== 'forms' ? { tab: ds.tab } : {}),
    });
  },

  // (v5.2.55) per-group ref overflow: pure DOM toggle (no nav, no state —
  // expansion is a reading gesture, like the Mushaf control auto-fade).
  'roots-expand': (ds, _e, target) => {
    const root = target?.closest?.('.root-form');
    const more = root?.querySelector?.('.root-form__more');
    const label = target?.querySelector?.('.roots-expand__label');
    if (!root || !more || !label) return;
    const opening = more.hasAttribute('hidden');
    if (opening) more.removeAttribute('hidden');
    else more.setAttribute('hidden', '');
    target.setAttribute('aria-expanded', String(opening));
    label.textContent = opening ? target.dataset.labelLess || '' : target.dataset.labelMore || '';
  },

  'tafsir-open': async (ds) => {
    closeModal();
    // (v4.1) Same rule as mushaf-ayah-tap/root-jump: a NEW ayah always
    // starts from the default tafsir source. The word-study shortcut used
    // to inherit the previous ayah's tab — including possibly an unloaded
    // remote edition — while direct taps reset. One intent, one behavior.
    store.dispatch(actions.setMushafSession({ tafsirTab: null }));
    await openAyahStudy(ds.surah, ds.ayah, null, {
      focusSelector: '#tafsir-panel-content',
    });
  },

  'tafsir-tab': async (ds) => {
    store.dispatch(actions.setMushafSession({ tafsirTab: ds.edition }));
    // (GROWTH-01 delight 3) remember this ayah's panel for the session.
    if (ds.surah != null && ds.ayah != null && typeof ds.edition === 'string') {
      setSessionValue(`study-tab:${ds.surah}:${ds.ayah}`, ds.edition);
    }
    await ensureTafsirText(store.getState(), ds.edition, ds.surah);
    // (v5.17.341) A tab fills the panel it sits in. When the inline study tray
    // is the surface showing these tabs, the dispatch above re-renders the tray
    // with the new edition and the fetch above gives it text — opening the study
    // modal here moved the reader off the panel they had just tapped, which is
    // the one thing a tab must not do.
    const tray = store.getState().studyTray;
    if (tray && String(tray.surah) === String(ds.surah) && String(tray.ayah) === String(ds.ayah)) {
      return;
    }
    // (v5.2.75, UX-03) the re-opened modal keeps focus on the active tab
    // (WAI-ARIA tabs) instead of snapping it to the first body element.
    await openAyahStudy(ds.surah, ds.ayah, currentAyahDetailPage(ds.surah, ds.ayah), {
      focusSelector: `#tafsir-tab-${ds.edition}`,
    });
  },

  // Tafsir compare: an extra source under the active tab. Tapping the
  // active pick turns compare off. Re-opens the study modal in place so
  // the new column renders immediately (same pattern as tafsir-tab).
  // (v5.2.78, UP-06) data-slot B (default, backward-compat) or C.
  'tafsir-compare': async (ds) => {
    const slot = ds.slot === 'C' ? 'tafsirCompareC' : 'tafsirCompareB';
    const cur = store.getState().settings[slot] || null;
    const next = ds.edition && ds.edition !== cur ? ds.edition : null;
    store.dispatch(actions.updateSettings({ [slot]: next }));
    if (next) await ensureTafsirText(store.getState(), next, ds.surah);
    await openAyahStudy(ds.surah, ds.ayah, currentAyahDetailPage(ds.surah, ds.ayah));
  },

  'tafsir-download': async (ds) => {
    const lang = store.getState().settings.language;
    const ok = await ensureTafsirText(store.getState(), ds.edition, ds.surah, true);
    showToast(t(ok ? 'tafsir.downloadDone' : 'tafsir.downloadFailed', lang));
    if (ok) {
      store.dispatch(actions.setMushafSession({ tafsirTab: ds.edition }));
      await openAyahStudy(ds.surah, ds.ayah, currentAyahDetailPage(ds.surah, ds.ayah));
    }
  },

  // (v5.2.74, UP-08) compare-column download: an uncached remote second
  // source fetches on explicit tap — the same on-demand rule as the
  // primary tab's download, but the primary tab stays put.
  'tafsir-compare-download': async (ds) => {
    const lang = store.getState().settings.language;
    const ok = await ensureTafsirText(store.getState(), ds.edition, ds.surah, true);
    showToast(t(ok ? 'tafsir.downloadDone' : 'tafsir.downloadFailed', lang));
    if (ok) {
      await openAyahStudy(ds.surah, ds.ayah, currentAyahDetailPage(ds.surah, ds.ayah));
    }
  },

  // (v5.17.384) THE CHROME'S OWN ROUTE BACK. The council's decision moved the
  // reveal off the tap and onto a gesture: this is the handle the reader can
  // always see in the page's furniture, and it is one of three (the other two
  // are a scroll-up or drag past the top, and the hardware back). Without a
  // non-tap route the verse-first tap would trap a reader in a mode with no
  // exit, which is the condition the decision was made under.
  'mushaf-reveal-chrome': () => {
    resetFsControlsIdleTimer();
  },

  // (v5.17.388) The one writer that sets autoFit back to true. takeoverManualZoom
  // is the only writer of false; this is its reverse, and the button that
  // carries it is rendered only while the page is in manual zoom.
  'mushaf-fit-page': () => {
    store.dispatch(actions.updateMushafPrefs({ autoFit: true }));
  },

  'mushaf-open-settings': () => {
    openModal(buildMushafSettingsPanel(store.getState()), {
      labelledBy: 'modal-title-mushaf-settings',
    });
  },

  // Multi-surah page: pick which surah on these pages to recite.
  'mushaf-play-pick': async () => {
    const { buildMushafPlayPick } = await mushafView();
    openModal(buildMushafPlayPick(store.getState()), {
      labelledBy: 'modal-title-mushaf-pick',
    });
  },

  'practice-open': async () => {
    await ensureTajweedPool(store.getState());
    openPracticePicker();
  },

  'practice-mode': (ds) => {
    // 'classify' joins the two tap modes: a third round type, reachable.
    if (!TAJWEED_QUIZ_MODES.includes(ds.mode)) return;
    rt.practicePickerMode = ds.mode;
    openPracticePicker();
  },

  'practice-start': async (ds) => {
    const mode = ds.mode || rt.practicePickerMode;
    if (mode === 'classify') {
      await startClassifyRound(ds.rule || 'mixed');
      return;
    }
    await startPracticeRound(ds.rule, mode);
  },

  // (v5.17.19) Tajweed course. The spine is pure data; these four actions
  // are the whole bridge to it, and every one validates its input rather
  // than trusting a data-attribute from a crafted DOM.
  'tajweed-course-toggle-done': (ds) => {
    const { findSession, sanitizeTajweedCourseProgress } = COURSE;
    const session = findSession(String(ds.session || ''));
    if (!session) return;
    const current = sanitizeTajweedCourseProgress(store.getState().tajweedCourseProgress);
    const next = { ...current };
    if (next[session.id]) delete next[session.id];
    else next[session.id] = { at: Date.now() };
    store.dispatch(actions.setTajweedCourseProgress(next));
    // (merged-plan item 2) touching a session marks the lesson last-place,
    // studied or unmarked — the reader was here either way.
    store.dispatch(actions.setTajweedLast({ sessionId: session.id }));
  },
  'tajweed-course-drill-rule': async (ds) => {
    // The rule chip is the precise action: one chip, one rule, one round.
    const rule = String(ds.rule || '');
    store.dispatch(actions.setTajweedLast({ ruleId: rule }));
    await startPracticeRound(rule, rt.practicePickerMode || 'find-spans');
  },
  'tajweed-course-drill': async (ds) => {
    // Session-level drill, only offered where a session maps to ONE round.
    // A mixed session uses the mixed pool; anything else would be silently
    // choosing one of several rules, so the handler refuses instead.
    // Spread sessions (makharij/sifat counts) are refused for the same
    // reason one step further: drilling them would resolve a disagreement
    // the course exists to show, so the view offers no button and this
    // guard covers a crafted DOM.
    const session = COURSE.findSession(String(ds.session || ''));
    if (!session || !COURSE.isDrivable(session)) return;
    // (merged-plan item 2) a drill starts from its lesson; a single-focus
    // session also names its rule. Mixed names no rule (it is every rule).
    store.dispatch(actions.setTajweedLast({ sessionId: session.id }));
    const focus = session.focus || [];
    if (session.mixed) {
      await startPracticeRound('mixed', rt.practicePickerMode || 'find-spans');
      return;
    }
    if (focus.length !== 1) return;
    await startPracticeRound(focus[0], rt.practicePickerMode || 'find-spans');
  },

  // (v5.10.1) guided rule lesson: validate the id, ensure the pool, and
  // open the lesson modal with pool-drawn examples (never invented refs).
  'practice-lesson': async (ds) => {
    const { tajweedLessonRule, tajweedLessonExamples } =
      await import('../../domain/tajweedLessons.js');
    const rule = tajweedLessonRule(ds.rule);
    if (!rule || !ruleInConvention(rule.id, store.getState().settings.tajweedConvention)) return;
    // (merged-plan item 2) opening a rule lesson marks the rule last-place.
    store.dispatch(actions.setTajweedLast({ ruleId: rule.id }));
    // Per-surah ayah counts are required to reject impossible pool references
    // (e.g. 114:286). This is the same shared, cache-first metadata fetch used
    // by the reader, not a second source of verse counts.
    await ensureQuranMeta();
    await ensureTajweedPool(store.getState());
    let nextState = store.getState();
    const examples = tajweedLessonExamples(
      nextState.tajweedPool,
      rule.id,
      undefined,
      nextState.quran.meta?.surahs || []
    );
    const missingSurahs = [
      ...new Set(examples.map((e) => String(e.s)).filter((s) => !nextState.quran.surahs[s])),
    ];
    if (missingSurahs.length) {
      await Promise.all(missingSurahs.map((surah) => dispatchSurahDoc(surah).catch(() => null)));
      nextState = store.getState();
    }
    const examplesWithText = examples.map((e) => ({
      ...e,
      text:
        nextState.quran.surahs[String(e.s)]?.ayahs?.find((a) => Number(a.number) === Number(e.a))
          ?.text || '',
    }));
    const { buildPracticeLesson } = await import('../../views/tajweedPracticeView.js');
    openModal(buildPracticeLesson(nextState, rule.id, examplesWithText), {
      labelledBy: 'modal-title-practice',
    });
  },

  'practice-tap': (ds) => {
    if (!rt.practiceSession || rt.practiceSession.checked) return;
    const session = rt.practiceSession;
    if (session.answerMode === 'find-word') {
      const word = Number(ds.word);
      const count = session.text.trim().split(/\s+/).filter(Boolean).length;
      if (!Number.isInteger(word) || word < 1 || word > count) return;
      if (session.selected.has(word)) session.selected.delete(word);
      else session.selected.add(word);
    } else {
      const key = `${ds.word}:${ds.start}:${ds.end}`;
      if (session.selected.has(key)) session.selected.delete(key);
      else session.selected.add(key);
    }
    renderPracticeRound();
  },

  'practice-check': () => {
    if (!rt.practiceSession || rt.practiceSession.checked) return;
    const session = rt.practiceSession;
    const result =
      session.answerMode === 'find-word'
        ? scoreWordRound(session.targetWords, session.selected)
        : scoreRound(session.targets, session.selected);
    session.checked = true;
    session.result = result;
    store.dispatch(
      actions.recordTajweedPracticeResult(session.targetRuleId || session.ruleId, result.perfect)
    );
    if (Array.isArray(session.results)) {
      session.results.push({
        perfect: result.perfect,
        ruleId: session.targetRuleId || session.ruleId,
      });
    }
    session.roundStreak = result.perfect ? (session.roundStreak || 0) + 1 : 0;
    renderPracticeRound();
  },

  'practice-next': async () => {
    if (!rt.practiceSession) return;
    await advancePracticeRound();
  },

  // (v5.17.20) The classify round. Validation lives in answerClassify: an
  // option that is not on the question is a crafted click, not an answer.
  'practice-classify': (ds) => {
    answerClassify(String(ds.rule || ''));
  },
  'practice-classify-next': () => {
    advanceClassifyRound();
  },

  'practice-review': async (ds) => {
    await startPracticeRound('review', ds?.mode || rt.practicePickerMode);
  },

  'practice-this-ayah': async (ds) => {
    // (B11) dataset values are hostile: clamp at the edge like
    // mushaf-open-in-study so a forged value can never reach the
    // template interpolations or the practice session.
    const surah = parseInt(ds.surah, 10);
    const ayah = parseInt(ds.ayah, 10);
    if (!(surah >= 1 && surah <= 114) || !(ayah >= 1 && ayah <= 286)) return;
    const state = store.getState();
    const surahDoc = state.quran.surahs[String(surah)];
    const ayahText = surahDoc?.ayahs?.find((a) => String(a.number) === String(ayah))?.text;
    if (!ayahText) return;
    // (v5.9.0) nearest-ayah fallback: a rule-less ayah no longer dead-ends
    // with a toast — the round starts on the closest ayah in the SAME
    // surah that carries marked rules (outward scan, nearer wins, earlier
    // wins ties), and the toast names the substitute honestly. A surah
    // with no marked rules anywhere keeps the original toast.
    let useAyah = ayah;
    let useText = ayahText;
    const context = (a) => ({ surah, ayah: a, convention: state.settings.tajweedConvention });
    let targets = buildAnswerKey(ayahText, 'mixed', context(ayah));
    if (!targets.length && Array.isArray(surahDoc?.ayahs)) {
      const textByNum = new Map(surahDoc.ayahs.map((a) => [String(a.number), a.text]));
      for (let d = 1; d < surahDoc.ayahs.length && !targets.length; d += 1) {
        for (const cand of [ayah - d, ayah + d]) {
          const txt = textByNum.get(String(cand));
          if (!txt) continue;
          const tg = buildAnswerKey(txt, 'mixed', context(cand));
          if (tg.length) {
            useAyah = cand;
            useText = txt;
            targets = tg;
            break;
          }
        }
      }
      if (targets.length) {
        showToast(t('practice.nearestAyah', state.settings.language, { s: surah, a: useAyah }));
      }
    }
    if (!targets.length) {
      showToast(t('practice.nothingHere', state.settings.language));
      return;
    }
    rt.practiceSession = {
      ruleId: 'mixed',
      answerMode: 'find-spans',
      targetRuleId: 'mixed',
      mode: 'single',
      surah,
      ayah: useAyah,
      text: useText,
      selected: new Set(),
      checked: false,
      targets,
      targetWords: buildWordAnswerKey(useText, 'mixed', context(useAyah)),
      result: null,
      results: [],
      roundStreak: 0,
    };
    renderPracticeRound();
  },

  'mushaf-set-font': (ds) => {
    store.dispatch(actions.updateMushafPrefs({ font: ds.font }));
    openModal(buildMushafSettingsPanel(store.getState()), {
      labelledBy: 'modal-title-mushaf-settings',
    });
  },

  'mushaf-set-paper': (ds) => {
    store.dispatch(actions.updateMushafPrefs({ paper: ds.paper }));
    openModal(buildMushafSettingsPanel(store.getState()), {
      labelledBy: 'modal-title-mushaf-settings',
    });
  },

  // (v5.2.68) default tafsir source picker (Settings → Compare section).
  // Hostile ids clamp to a short string; the tabs resolve unknown ids to
  // book order at render, so a stale pick can never blank the panel.
  'mushaf-set-tafsir': (ds) => {
    const id = String(ds.edition || '').slice(0, 40);
    if (!id) return;
    store.dispatch(actions.updateMushafPrefs({ defaultTafsir: id }));
  },
  /* ------- the performance log the reader can read himself ------- */

  'debug-open': () => {
    openPerfPanel();
  },

  'debug-toggle': () => {
    perfSetVerbose(!perfVerbose());
    openPerfPanel();
  },

  'debug-clear': () => {
    perfReset();
    openPerfPanel();
  },

  'debug-export': async () => {
    const state = store.getState();
    const text = debugExportText(
      debugLabels(state),
      state.settings.language || 'en',
      t('debug.unitShort', state.settings.language || 'en')
    );
    // A phone: share it if the browser can, copy it if it cannot, download it
    // as the last resort. The point is that the record leaves the phone.
    try {
      if (navigator.share) {
        await navigator.share({ title: 'nur-al-dhikr perf', text });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
      }
    } catch {
      // A refused share is not a failure worth a dialog: fall through to a file.
    }
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nur-al-dhikr-perf.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  /* ------- (v4.6.0) Tajweed rules & colors ------- */

  'tajweed-open-settings': () => {
    openModal(buildTajweedSettingsPanel(store.getState()), {
      labelledBy: 'modal-title-tajweed-settings',
    });
  },

  'tajweed-set-convention': (ds) => {
    if (!['lpmq', 'dar-al-maarifah'].includes(ds.convention)) return;
    store.dispatch(actions.updateSettings({ tajweedConvention: ds.convention }));
    openModal(buildTajweedSettingsPanel(store.getState()), {
      labelledBy: 'modal-title-tajweed-settings',
    });
  },

  'tajweed-set-color': (ds) => {
    const prefs = tajweedPrefsOf(store.getState());
    const key = ds.rule || ds.family;
    if (
      !TAJWEED_COLOR_CHOICES.includes(ds.color) ||
      (!TAJWEED_FAMILY_VARS[key] && !TAJWEED_RULE_VARS[key])
    )
      return;
    if (ds.rule && !ruleInConvention(ds.rule, prefs.convention)) return;
    const colors = { ...(prefs.colors || {}), [key]: ds.color };
    store.dispatch(actions.updateSettings({ tajweedPrefs: { ...prefs, colors } }));
    applyTajweedColors(store.getState());
    openModal(buildTajweedSettingsPanel(store.getState()), {
      labelledBy: 'modal-title-tajweed-settings',
    });
  },

  'tajweed-toggle-rule': (ds) => {
    const prefs = tajweedPrefsOf(store.getState());
    if (!tajweedRule(ds.rule) || !ruleInConvention(ds.rule, prefs.convention)) return;
    const rules = { ...(prefs.rules || {}) };
    if (rules[ds.rule] === false) delete rules[ds.rule];
    else rules[ds.rule] = false;
    store.dispatch(actions.updateSettings({ tajweedPrefs: { ...prefs, rules } }));
    openModal(buildTajweedSettingsPanel(store.getState()), {
      labelledBy: 'modal-title-tajweed-settings',
    });
  },

  'tajweed-reset': () => {
    store.dispatch(actions.updateSettings({ tajweedPrefs: {} }));
    applyTajweedColors(store.getState());
    const lang = store.getState().settings.language;
    openModal(buildTajweedSettingsPanel(store.getState()), {
      labelledBy: 'modal-title-tajweed-settings',
    });
    showToast(t('tajweed.resetDone', lang));
  },

  'mushaf-set-bismillah': (ds) => {
    store.dispatch(actions.updateMushafPrefs({ bismillahStyle: ds.style }));
    openModal(buildMushafSettingsPanel(store.getState()), {
      labelledBy: 'modal-title-mushaf-settings',
    });
  },

  'mushaf-toggle-bookmark': async (ds) => {
    // (B11) same edge cladding: forged data-surah/data-ayah/data-page
    // must not reach the stored bookmark or the re-opened study modal.
    // Canonical strings keep the stored shape identical for honest input.
    const surah = parseInt(ds.surah, 10);
    const ayah = parseInt(ds.ayah, 10);
    if (!(surah >= 1 && surah <= 114) || !(ayah >= 1 && ayah <= 286)) return;
    const page = clampPage(ds.page);
    const key = `${surah}:${ayah}`;
    const state = store.getState();
    const wasMarked = state.ayahBookmarks.some((b) => b.key === key);
    store.dispatch(actions.toggleAyahBookmark(key, String(surah), String(ayah), page));
    // Keep the modal open and re-render its content in place so the person
    // can also listen/copy right after (un)bookmarking without losing context.
    await openAyahStudy(surah, ayah, page);
    const lang = store.getState().settings.language;
    showToast(t(wasMarked ? 'mushaf.bookmarkRemoved' : 'mushaf.bookmarkAdded', lang));
  },

  'mushaf-open-bookmarks': async () => {
    const { buildMushafBookmarks } = await mushafView();
    openModal(buildMushafBookmarks(store.getState()), {
      labelledBy: 'modal-title-mushaf-bookmarks',
    });
  },

  'mushaf-remove-bookmark': async (ds) => {
    const { buildMushafBookmarks } = await mushafView();
    store.dispatch(actions.removeAyahBookmark(ds.key));
    openModal(buildMushafBookmarks(store.getState()), {
      labelledBy: 'modal-title-mushaf-bookmarks',
    });
  },

  'mushaf-reset-progress': async () => {
    const { buildMushafTrack } = await mushafView();
    const lang = store.getState().settings.language;
    store.dispatch(actions.resetMushafProgress());
    openModal(buildMushafTrack(store.getState()), { labelledBy: 'modal-title-mushaf-track' });
    showToast(t('mushaf.khatmaResetDone', lang));
  },

  'khatma-open-plan': async () => {
    const { buildKhatmaPlanForm } = await mushafView();
    openModal(buildKhatmaPlanForm(store.getState()), { labelledBy: 'modal-title-khatma-plan' });
  },

  'khatma-clear-plan': async () => {
    const { buildMushafTrack } = await mushafView();
    // Removing the schedule never touches reading progress — say so.
    store.dispatch(actions.clearKhatmaPlan());
    openModal(buildMushafTrack(store.getState()), { labelledBy: 'modal-title-mushaf-track' });
    showToast(t('khatma.planCleared', store.getState().settings.language));
  },

  'mushaf-copy-ayah': async (ds) => {
    const state = store.getState();
    const lang = state.settings.language;
    // (v5.17.257, C56) the same rule as the reader's card: the translation
    // rides along only when this detail is rendering one. The ayah is read
    // from the same state.quran doc the detail was built from, so the copy
    // cannot disagree with the screen about the verse or its translation.
    const ayah = state.quran.surahs?.[String(ds.surah)]?.ayahs?.find(
      (a) => String(a.number) === String(ds.ayah)
    );
    const text = ayahClipboardText({
      arabic: ds.text,
      translation: ayah?.translation,
      reference: `\u2014 ${ds.surah}:${ds.ayah}`,
      showTranslation: detailShowsTranslation(state),
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast(t('card.copied', lang));
    } catch {
      showToast(t('card.copyFailed', lang));
    }
  },

  'play-ayah': async (ds) => {
    if (!ds.url && !ds.key) return;
    if (recitation.isPlaying(ds.key) || surahPlayback.isActive()) {
      surahPlayback.stop();
      if (recitation.isPlaying(ds.key)) recitation.stop();
    } else {
      // FIX (review A3): one voice at a time. v5.17.43 — the pause-the-player
      // branch handled one of four other voices; TTS and a dhikr clip spoke
      // over the tapped ayah.
      claimSpeaker('verse');
      // (v5.2.61) offline-first single verses: the key carries surah:ayah,
      // so a stored Blob wins over the rendered CDN url (which stays the
      // fallback when nothing is stored).
      // (v5.10.4) mirror walk: the rendered data-url is ONE primary-CDN
      // file — on a flaky connection that single file's death was the
      // whole story ("تعذّر التشغيل" on every tap). Build the full
      // ordered candidate list and let recitation.play() walk it silently,
      // toasting only when every mirror is spent.
      let urls = [];
      const [s, a] = String(ds.key || '')
        .split(':')
        .map(Number);
      if (Number.isFinite(s) && Number.isFinite(a)) {
        const st = store.getState();
        const g = globalAyahNumber(st.quran.meta?.surahs, s, a);
        if (g != null) {
          try {
            const blob = await getVerseAudio(st.settings.reciter, g);
            if (blob) urls = [URL.createObjectURL(blob)];
          } catch {
            /* storage failure reads as streaming */
          }
        }
        if (!urls.length) {
          const st2 = store.getState();
          const g2 = globalAyahNumber(st2.quran.meta?.surahs, s, a);
          urls = verseAudioCandidates(st2.settings.reciter, s, a, g2);
          if (ds.url && !urls.includes(ds.url)) urls.push(ds.url);
        }
      } else if (ds.url) {
        urls = [ds.url];
      }
      if (!urls.length) return;
      recitation.play(urls, ds.key);
    }
  },
};

/** change/input registries (Blueprint D): { sel, run(ds, el, e) }. */
export const changeHandlers = [
  {
    // (v5.17.19) Guided vs open access. A change handler, not a click handler:
    // a radio's value lives on the element, and the change pipeline is where
    // the app reads el.value after the browser has actually toggled it. Read
    // from `ds` this stays undefined and the switch silently does nothing.
    sel: '[data-action="tajweed-course-mode"]',
    run: (ds, el) => {
      const mode = String(el?.value || '');
      if (mode !== 'guided' && mode !== 'open') return;
      // A preference, not a capability gate: switching never touches progress.
      store.dispatch(actions.updateSettings({ tajweedPathMode: mode }));
    },
  },

  {
    sel: '[data-bind="bookmark-folder"]',
    run: async (ds, el) => {
      const { buildMushafBookmarks } = await mushafView();
      store.dispatch(actions.updateAyahBookmark(ds.key, { folderId: el.value || null }));
      openModal(buildMushafBookmarks(store.getState()), {
        labelledBy: 'modal-title-mushaf-bookmarks',
      });
    },
  },
];

export const inputHandlers = [
  {
    sel: '[data-bind="mushaf-page-find"]',
    run: async (_ds, el) => {
      const { renderMushafPageFindResults } = await import('../../views/mushafPageFind.js');
      const status = el.closest('.mushaf-page-find')?.querySelector('.mushaf-page-find__status');
      if (status) status.innerHTML = renderMushafPageFindResults(store.getState(), el.value);
    },
  },
  {
    sel: '[data-bind="bookmark-note"]',
    run: (ds, el) => {
      // Modal inputs live outside #main, so re-renders never steal focus
      // here — dispatch straight through with no refocus dance.
      // Debounced: every keystroke used to dispatch a full re-render of
      // the underlying view plus a scheduled full-state persist. Same
      // keyed-timer pattern as the zakat inputs.
      const key = String(ds.key || '');
      const value = el.value;
      clearTimeout(rt.bookmarkNoteTimer);
      rt.bookmarkNoteTimer = setTimeout(() => {
        store.dispatch(actions.updateAyahBookmark(key, { note: value }));
      }, 250);
    },
  },
];
