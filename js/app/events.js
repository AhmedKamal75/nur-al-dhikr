import { initMushafSwipe } from './mushafSwipe.js';
import { initFocusWake } from './focusWakeLock.js';
import { initTasbihWake } from './tasbihWakeLock.js';
import { rt } from './rt.js';
import { bindOverlayPressTracking, isBackdropDismissal } from '../ui/overlayPress.js';
import { closeNavDrawer } from './drawer.js';
import { handleAdhanImport, handleImportFile, handleImportPlanFile } from './fileImports.js';
import { handleFocusKeydown, navigateFocusAdjacent } from './focusRuntime.js';
import { handlePromptForm, formHandlers } from './forms.js';

import { VIEWS } from '../core/config.js';
import { t } from '../core/i18n.js';

import { actions, store } from '../core/state.js';
import { pinDisclosure } from '../ui/disclosurePins.js';
import { vibrate, clamp, escapeHTML } from '../core/utils.js';
import { takeoverManualZoom } from './autoFit.js';
import { bookmarkFor, mushafRoutePage, setMushafWideLayout } from '../services/mushaf.js';
import { closeModal, isModalOpen, openLazyModal, openModal, cycleTabFocus } from '../ui/modal.js';
import { settingsSlugForSection } from '../views/settings.js';
import {
  focusSwipeTurn,
  isPlayerDismissSwipe,
  resolveMinControl,
  findTouch,
} from '../domain/gestures.js';
import { armPaletteShortcut } from './palette.js';
import { showToast } from '../ui/toast.js';
import * as recitation from '../services/recitation.js';
import {
  clickHandlers as navClick,
  inputHandlers as navigationInput,
} from './handlers/navigation.js';
import { clickHandlers as itemsClick, changeHandlers as itemsChange } from './handlers/items.js';
import {
  clickHandlers as systemClick,
  changeHandlers as systemChange,
  inputHandlers as systemInput,
} from './handlers/system.js';
import {
  clickHandlers as locationClick,
  changeHandlers as locationChange,
} from './handlers/location.js';
import { clickHandlers as quizClick } from './handlers/quiz.js';
import {
  clickHandlers as quranClick,
  changeHandlers as quranChange,
  inputHandlers as quranInput,
  navigateMushafPage,
} from './handlers/quran.js';
import {
  clickHandlers as quranAudioClick,
  changeHandlers as quranAudioChange,
  inputHandlers as quranAudioInput,
} from './handlers/quranAudio.js';
import { clickHandlers as hifzClick } from './handlers/hifz.js';
import {
  clickHandlers as worshipClick,
  changeHandlers as worshipChange,
  inputHandlers as worshipInput,
} from './handlers/worship.js';
import { clickHandlers as zakatClick, inputHandlers as zakatInput } from './handlers/zakat.js';
import { clickHandlers as speechClick } from './handlers/speech.js';
import {
  clickHandlers as audioClick,
  changeHandlers as audioChange,
  inputHandlers as audioInput,
} from './handlers/audio.js';
import { clickHandlers as tasbihClick } from './handlers/tasbih.js';
import { clickHandlers as editorClick } from './handlers/editor.js';
import {
  clickHandlers as contentClick,
  changeHandlers as contentChange,
} from './handlers/content.js';
import { clickHandlers as viewMenusClick } from './handlers/viewMenus.js';
import { clickHandlers as journalClick } from './handlers/journal.js';
import { clickHandlers as grammarClick } from './handlers/grammar.js';
import {
  clickHandlers as offlineClick,
  changeHandlers as offlineChange,
} from './handlers/offline.js';

import { initFullscreenSync, resetFsControlsIdleTimer } from './fullscreen.js';

/**
 * app/events.js — THE single delegated event listener. Click, change,
 * input, submit, and keydown on document resolve [data-action] /
 * [data-bind] / [data-form] attributes into tables owned by the feature
 * modules: click actions merge into ONE dispatch table, change/input
 * selectors merge into TWO registries. Views stay pure string templates;
 * no view ever attaches a listener.
 */

/** The complete click-dispatch table: one merged view over every
 * feature-scoped handler module. Keys are unique; order is irrelevant. */
const clickHandlers = {
  ...navClick,
  ...itemsClick,
  ...systemClick,
  ...locationClick,
  ...quizClick,
  ...quranClick,
  ...quranAudioClick,
  ...hifzClick,
  ...worshipClick,
  ...zakatClick,
  ...speechClick,
  ...audioClick,
  ...tasbihClick,
  ...editorClick,
  ...contentClick,
  ...viewMenusClick,
  ...journalClick,
  ...grammarClick,
  ...offlineClick,
};

// (v4.3) test surface: the merged table and its source maps are exported so
// a gate test can prove the merge is collision-free (a duplicated key
// across two feature modules silently overwrites one handler — the dead-UI
// bug class this app has shipped twice).
export const handlerMaps = [
  ['navigation', navClick],
  ['content', contentClick],
  ['items', itemsClick],
  ['system', systemClick],
  ['location', locationClick],
  ['quiz', quizClick],
  ['quran', quranClick],
  ['quranAudio', quranAudioClick],
  ['hifz', hifzClick],
  ['worship', worshipClick],
  ['zakat', zakatClick],
  ['speech', speechClick],
  ['audio', audioClick],
  ['tasbih', tasbihClick],
  ['editor', editorClick],
  ['viewMenus', viewMenusClick],
  ['journal', journalClick],
  ['grammar', grammarClick],
  ['offline', offlineClick],
];
export const mergedClickHandlers = clickHandlers;

/**
 * Change/input registries (Blueprint D). Each entry is
 * { sel, run(ds, el, e) } owned by the feature module that renders the
 * control; first matching selector wins, mirroring the old if/else-chain
 * order. run() may be async — rejections surface through the same
 * boundary as click handlers (an async throw inside an arm used to be
 * an unhandled rejection).
 */
export const changeRegistry = [
  ...audioChange,
  ...contentChange,
  ...systemChange,
  ...worshipChange,
  ...locationChange,
  ...itemsChange,
  ...quranChange,
  ...quranAudioChange,
  ...offlineChange,
];

export const inputRegistry = [
  ...worshipInput,
  ...audioInput,
  ...systemInput,
  ...navigationInput,
  ...zakatInput,
  ...quranInput,
  ...quranAudioInput,
];

function matchRegistry(registry, el) {
  for (const entry of registry) {
    try {
      if (el?.matches?.(entry.sel)) return entry;
    } catch {
      /* an invalid selector fails the gate test loudly instead */
    }
  }
  return null;
}

export { matchRegistry };

function dispatchPromise(action, result) {
  if (result && typeof result.catch === 'function') {
    result.catch((err) => reportHandlerError(action, err));
  }
}

export function dispatchRegistry(kind, registry, e) {
  const entry = matchRegistry(registry, e.target);
  if (!entry) return false;
  try {
    dispatchPromise(`${kind}:${entry.sel}`, entry.run(e.target.dataset, e.target, e));
  } catch (err) {
    reportHandlerError(`${kind}:${entry.sel}`, err);
  }
  return true;
}

/**
 * Rejection boundary for delegated handlers. Every user action in the app
 * flows through one of two dispatch calls below; before v4.1 neither
 * awaited nor caught, so any async throw (~30 handlers: surah-play,
 * audio-download-all, adhan import…) escaped as an unhandled rejection —
 * the tap silently did nothing (this is exactly how the broken adhan
 * import path shipped unnoticed). Now every failure is logged with its
 * action name and surfaced as a toast.
 */
function reportHandlerError(action, err) {
  console.error('[events] handler failed:', action, err);
  showToast(t('common.error', store.getState().settings.language));
}

function dispatchHandler(action, ds, e, target) {
  const handler = clickHandlers[action];
  if (!handler) return;
  try {
    dispatchPromise(action, handler(ds, e, target));
  } catch (err) {
    reportHandlerError(action, err);
  }
}

/* Global event delegation                                             */
/* ------------------------------------------------------------------ */

const LONG_PRESS_MS = 550;
const LONG_PRESS_MOVE_PX = 12;

function cancelAyahLongPress() {
  if (rt.longPressTimer) {
    clearTimeout(rt.longPressTimer);
    rt.longPressTimer = null;
  }
  rt.longPressAnchor = null;
}

const KIDS_EXIT_HOLD_MS = 2000;
const KIDS_EXIT_STEPS = 4;
const KIDS_EXIT_TAP_WINDOW_MS = 6000;
const KIDS_EXIT_TAPS_TO_HINT = 3;

function trackKidsExitTaps() {
  const now = Date.now();
  rt.kidsExitTaps = (rt.kidsExitTaps || []).filter((ts) => now - ts < KIDS_EXIT_TAP_WINDOW_MS);
  rt.kidsExitTaps.push(now);
  if (rt.kidsExitTaps.length >= KIDS_EXIT_TAPS_TO_HINT) {
    rt.kidsExitTaps = [];
    showToast(t('kids.exitHow', store.getState().settings.language));
  }
}

function paintKidsExitStep(btn, step) {
  const fill = btn?.querySelector('.kids-exit__fill');
  if (fill) fill.style.width = `${Math.min(100, step * 25)}%`;
}

function cancelKidsExitHold() {
  if (rt.kidsExitTimer) {
    clearTimeout(rt.kidsExitTimer);
    rt.kidsExitTimer = null;
  }
  if (rt.kidsExitPaint) {
    clearInterval(rt.kidsExitPaint);
    rt.kidsExitPaint = null;
  }
  const btn = document.querySelector('.kids-exit.is-holding');
  btn?.classList.remove('is-holding');
  paintKidsExitStep(btn, 0);
}

function startKidsExitHold(btn) {
  cancelKidsExitHold();
  btn.classList.remove('is-holding');
  void btn.offsetWidth; // restart the stepped fill on re-press
  btn.classList.add('is-holding');
  paintKidsExitStep(btn, 0);
  let step = 0;
  rt.kidsExitPaint = setInterval(() => {
    step += 1;
    paintKidsExitStep(btn, step);
  }, KIDS_EXIT_HOLD_MS / KIDS_EXIT_STEPS);
  rt.kidsExitTimer = setTimeout(() => {
    rt.kidsExitTimer = null;
    if (rt.kidsExitPaint) {
      clearInterval(rt.kidsExitPaint);
      rt.kidsExitPaint = null;
    }
    btn.classList.remove('is-holding');
    if (store.getState().settings.hapticsEnabled) vibrate(20);
    openParentGate();
  }, KIDS_EXIT_HOLD_MS);
}

/**
 * (v5.14.0, V12b) parent gate: the 2s hold proved a press, not a person —
 * a 7-year-old can hold a button. One 2-digit addition stands between a
 * sibling and the full app; a grown-up answers in seconds. Wrong answers
 * never exit; the modal simply stays for another try.
 */
export function openParentGate() {
  const lang = store.getState().settings.language;
  const a = 11 + Math.floor(Math.random() * 9);
  const b = 6 + Math.floor(Math.random() * 4);
  const correct = a + b;
  const options = [correct, correct + 1, correct - 2].sort(() => Math.random() - 0.5);
  openModal(
    `<div class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="modal-title-gate">
      <h2 id="modal-title-gate">${escapeHTML(t('kids.gateTitle', lang))}</h2>
      <p class="panel__subtext">${escapeHTML(t('kids.gateHint', lang))}</p>
      <p dir="ltr" aria-label="${a} + ${b}"><strong>${a} + ${b} = ?</strong></p>
      <div class="editor-form__actions">
        ${options.map((n) => `<button type="button" class="btn btn--secondary" data-action="kids-gate-answer" data-correct="${n === correct ? '1' : '0'}" dir="ltr">${n}</button>`).join('')}
        <button type="button" class="btn btn--ghost" data-action="modal-close">${escapeHTML(t('common.cancel', lang))}</button>
      </div>
    </div>`,
    { labelledBy: 'modal-title-gate' }
  );
}

/** Hold-to-exit for Kids mode: a full 2s press fires 'kids-exit' (a plain
 *  tap never does — the click table has no entry that exits on tap).
 *  Pointer covers mouse + touch + pen; the keydown path covers
 *  keyboard-only desktop (hold Enter/Space on the focused button). Both
 *  paint the button's progress fill so the hold is discoverable. */
function armKidsExitHold() {
  document.addEventListener(
    'pointerdown',
    (e) => {
      cancelKidsExitHold();
      if (e.button != null && e.button !== 0) return;
      const btn = e.target?.closest?.('[data-action="kids-exit-hold"]');
      if (!btn) return;
      startKidsExitHold(btn);
    },
    { passive: true }
  );
  document.addEventListener('pointerup', cancelKidsExitHold, { passive: true });
  document.addEventListener('pointercancel', cancelKidsExitHold, { passive: true });
  document.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const btn = e.target?.closest?.('[data-action="kids-exit-hold"]');
    if (!btn || rt.kidsExitTimer) return;
    startKidsExitHold(btn);
  });
  document.addEventListener('keyup', (e) => {
    if (e.key === 'Enter' || e.key === ' ') cancelKidsExitHold();
  });
}

/** Arm the press-and-hold detector for classic-reader ayah text. */
function armAyahLongPress() {
  document.addEventListener(
    'pointerdown',
    (e) => {
      cancelAyahLongPress();
      if (e.button != null && e.button !== 0) return;
      const card = e.target?.closest?.('.ayah-card');
      if (!card || e.target?.closest?.('button, a, input, select, textarea')) return;
      const state = store.getState();
      if (state.activeView !== VIEWS.QURAN || !state.activeParams?.id) return;
      const ayah = parseInt(card.id?.replace('ayah-', ''), 10);
      const surah = parseInt(state.activeParams.id, 10);
      if (!Number.isFinite(ayah) || !Number.isFinite(surah)) return;
      rt.longPressAnchor = { x: e.clientX, y: e.clientY, surah, ayah };
      rt.longPressTimer = setTimeout(() => {
        rt.longPressTimer = null;
        const anchor = rt.longPressAnchor;
        rt.longPressAnchor = null;
        if (!anchor) return;
        const lang = store.getState().settings.language;
        if (store.getState().settings.hapticsEnabled) vibrate(10);
        rt.suppressClickUntil = Date.now() + 600;
        // (v5.2.18/19) the quick sheet loads on demand (static import
        // pulled the whole classic reader into the boot parse); the
        // QURAN guard drops the sheet when the press outlives its view.
        openLazyModal(
          () =>
            import('../views/quran.js').then(({ buildAyahQuickSheet }) =>
              buildAyahQuickSheet(anchor.surah, anchor.ayah, lang)
            ),
          { labelledBy: 'modal-title-ayah-quick', viewGuard: VIEWS.QURAN }
        );
      }, LONG_PRESS_MS);
    },
    { passive: true }
  );
  const moveCancels = (e) => {
    const a = rt.longPressAnchor;
    if (!a || e.clientX == null) return;
    if (Math.hypot(e.clientX - a.x, e.clientY - a.y) > LONG_PRESS_MOVE_PX) cancelAyahLongPress();
  };
  document.addEventListener('pointermove', moveCancels, { passive: true });
  document.addEventListener('pointerup', cancelAyahLongPress, { passive: true });
  document.addEventListener('pointercancel', cancelAyahLongPress, { passive: true });
}

/**
 * The [data-action] click delegation: one document listener that turns a
 * tap on any control the app renders into its handler call.
 *
 * Exported (v5.17.299) because boot paints the chrome before the library
 * download. A header a reader can see and tap must answer the tap, so the
 * delegation is bound BEFORE that paint; bindGlobalEvents() calls it again
 * at the end of boot and the second call is a no-op, so there is one
 * registration and one body.
 */
function delegatedClick(e) {
  if (Date.now() < rt.suppressClickUntil) {
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  // (v4.2) the skip-to-content link must never touch the hash: routing it
  // through the normal hash pipeline treated '#main' as a view name,
  // threw the user to Home, and showed a spurious "error" toast — the one
  // affordance built for keyboard users was a trap. Focus #main directly.
  const skip = e.target.closest?.('a.skip-link');
  if (skip) {
    e.preventDefault();
    document.getElementById('main')?.focus({ preventScroll: false });
    return;
  }
  // Backdrop-click-to-close: only when the overlay itself is the exact element clicked.
  // (Handled first and separately so that closest() below never treats an unrelated
  // descendant — e.g. a modal's submit button — as if it clicked the overlay.)
  if (e.target.classList?.contains('modal-overlay')) {
    if (!isBackdropDismissal(e.target)) return;
    recitation.stop();
    closeModal();
    return;
  }

  const target = e.target.closest('[data-action]');
  if (!target) {
    // In Mushaf fullscreen a tap on the paper itself reveals the reading
    // chrome. Word/ayah controls are data-action surfaces and therefore
    // never enter this branch.
    if (
      store.getState().mushafFullscreen &&
      e.target.closest?.('.view--mushaf-fullscreen, .mushaf-page') &&
      !e.target.closest?.('button, a, input, select, textarea, [data-action]')
    ) {
      e.preventDefault();
      resetFsControlsIdleTimer();
    }
    return;
  }
  const action = target.dataset.action;
  // Card bodies are count targets, but native <details>/<summary> is a
  // nested reading affordance. A summary click must stay a disclosure
  // action; it must never bubble into the card's counter-tap handler.
  if (
    action === 'counter-tap' &&
    target.matches('.card[data-action=\"counter-tap\"]') &&
    e.target.closest?.('details')
  ) {
    return;
  }
  if (action === 'modal-close-overlay') return;
  // Kids exit has no tap handler on purpose — but repeated taps mean a
  // grown-up who missed the hint. After 3 taps in 6s, say plainly that
  // only a 2-second HOLD exits (the hold paints progress meanwhile).
  if (action === 'kids-exit-hold') trackKidsExitTaps();

  // A real anchor keeps the browser's own behaviour. A modified click or a
  // non-primary click is the reader asking for a new tab or window, and
  // preventDefault plus an in-page dispatch takes that away: for the study
  // modal's "Open in Mushaf" link it also closed the dialog they were in.
  // Narrow on purpose, only anchors, and only ones that name a destination
  // (a bare "#" placeholder has nowhere to go, so it still routes through
  // the table). Every real destination in this app is a hash route, so a
  // "#/..." href counts as one here.
  const anchor = target.closest?.('a[href]');
  const href = anchor?.getAttribute('href') ?? '';
  if (
    anchor &&
    href &&
    href !== '#' &&
    (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
  ) {
    return;
  }

  const handler = clickHandlers[action];
  if (handler) {
    // (v5.17.17) A checkbox/radio's default action IS its state toggle, and
    // preventDefault() cancels it. Dispatching through the click table with
    // preventDefault meant the handler read the pre-toggle `checked` and
    // wrote the same value back — the switch silently did nothing (this is
    // how the storage-mode toggle shipped broken). Checkboxes belong to the
    // change pipeline; if one is handled here anyway, let the native toggle
    // happen so the handler at least sees the post-click value.
    const isToggle = target.matches?.('input[type="checkbox"], input[type="radio"]');
    if (!isToggle) e.preventDefault();
    dispatchHandler(action, target.dataset, e, target);
  }
}

let clickDelegationBound = false;
let submitDelegationBound = false;
let inputDelegationBound = false;
let keyDelegationBound = false;

/**
 * (v5.17.308) The input delegation, bound before the first paint for the same
 * reason the click delegation is.
 *
 * bindGlobalEvents() runs at the END of boot, after the library download. A
 * field painted before that — the gift-list filter in an editor opened from the
 * first screen — took keystrokes nobody heard: the input event fired, no handler
 * was listening, and the list stayed unfiltered while the box showed the query.
 * That is the v5.17.299 fast-tap bug one event type over. The spec that exposed
 * it is tests/e2e/recovery-gift-lists.spec.js: it waits for the painted chrome,
 * opens the editor, fills the filter, and read `data-query=""` for twenty
 * seconds — a fill nobody heard. Do not move this call back below the paint for
 * tidiness: the field is on screen before boot finishes, so the delegation has
 * to be too.
 *
 * Idempotent, so bindGlobalEvents() calling it again is a no-op.
 */
export function bindInputDelegation() {
  if (inputDelegationBound) return;
  inputDelegationBound = true;
  document.addEventListener('input', (e) => {
    dispatchRegistry('input', inputRegistry, e);
  });
}

function delegatedKeydown(e) {
  // (CR-104) The Favorites sort is a native radio group. A browser activates
  // a radio with Space and with arrows, but not with Enter, and Enter did
  // work on the tab buttons this replaced — so keep it, scoped to this one
  // group and with no other keyboard behaviour touched.
  if (
    e.key === 'Enter' &&
    e.target instanceof Element &&
    e.target.matches('input[name="favorites-sort"]')
  ) {
    e.preventDefault();
    dispatchHandler('favorites-sort', e.target.dataset, e, e.target);
    return;
  }
  // FIX (review A4/B5): elements exposed as role="button" (Mushaf ayahs)
  // must actually behave like buttons — Enter/Space activates them through
  // the same delegated path a click takes. Real <button>/<a> elements fire
  // native click events and are excluded, as are form fields.
  if (
    (e.key === 'Enter' || e.key === ' ') &&
    e.target instanceof Element &&
    e.target.matches('[role="button"][data-action]') &&
    !e.target.matches('button, a[href], input, select, textarea, [contenteditable="true"]')
  ) {
    e.preventDefault();
    dispatchHandler(e.target.dataset.action, e.target.dataset, e, e.target);
    return;
  }
  // (v4.2) ROVING ARROWS for the big link/button groups (surah list: 114
  // tiles × 2 tab stops, hadith book grid, the Mushaf jump drawer's 144
  // buttons INSIDE a focus-trapped modal). Any container with [data-roving]
  // moves focus between its [data-roving-item] children on ArrowUp/Down
  // and jumps to the ends on Home/End. Tab still works everywhere — this
  // is a keyboard shortcut on top, not a replacement; the containers keep
  // honest group semantics rather than fake listbox roles over composite
  // tiles (a tile contains its own play button, which listbox forbids).
  if (
    (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') &&
    e.target instanceof Element
  ) {
    const container = e.target.closest('[data-roving]');
    if (container) {
      const items = Array.from(container.querySelectorAll('[data-roving-item]'));
      const current = e.target.closest('[data-roving-item]');
      const idx = items.indexOf(current);
      if (idx >= 0 && items.length) {
        e.preventDefault();
        let next = null;
        if (e.key === 'Home') next = items[0];
        else if (e.key === 'End') next = items[items.length - 1];
        else {
          const step = e.key === 'ArrowDown' ? 1 : -1;
          next = items[(idx + step + items.length) % items.length];
        }
        if (next) {
          // Focus the item's interactive child (the tile link) when the
          // roving item itself is a wrapper; plain buttons focus directly.
          (next.matches('a[href], button') ? next : next.querySelector('a[href], button'))?.focus();
        }
      }
    }
  }
  // ARIA tabs pattern (the tafsir panel): Left/Right move focus between
  // tabs and auto-activate — a keyboard-only path that the roving
  // tabindex markup alone can't provide.
  if (
    (e.key === 'ArrowRight' || e.key === 'ArrowLeft') &&
    e.target instanceof Element &&
    e.target.closest('[role="tablist"]') &&
    e.target.matches('[role="tab"]')
  ) {
    const tablist = e.target.closest('[role="tablist"]');
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const idx = tabs.indexOf(e.target);
    if (idx >= 0) {
      e.preventDefault();
      const rtl = document.documentElement.dir === 'rtl';
      const step = (e.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1);
      const next = tabs[(idx + step + tabs.length) % tabs.length];
      next.focus();
      next.click();
    }
    return;
  }
  // (v5.2.74, BUG-06) roving tabindex for ayah words: Tab lands on the
  // first .qword of each ayah only; Left/Right walk the sibling words
  // of the SAME ayah and move the single tab stop along. Word runs are
  // always RTL Arabic, so Left advances visually-forward (next word)
  // regardless of the UI language direction.
  if (
    (e.key === 'ArrowRight' || e.key === 'ArrowLeft') &&
    e.target instanceof Element &&
    e.target.matches('.qword[data-action="word-tap"]')
  ) {
    const scope = e.target.parentElement;
    const words = scope ? Array.from(scope.querySelectorAll('.qword[data-action="word-tap"]')) : [];
    const idx = words.indexOf(e.target);
    if (idx >= 0 && words.length > 1) {
      e.preventDefault();
      const step = e.key === 'ArrowLeft' ? 1 : -1;
      const next = words[(idx + step + words.length) % words.length];
      e.target.setAttribute('tabindex', '-1');
      next.setAttribute('tabindex', '0');
      next.focus();
    }
    return;
  }
  // (v5.12.0 hostile review) roving tabindex for tajweed drill units:
  // same book-order walk as the mushaf ayahs below, scoped to the
  // round's .practice-ayah container (letters are RTL Arabic flow).
  if (
    (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') &&
    e.target instanceof Element &&
    e.target.matches('.pu[data-action="practice-tap"]')
  ) {
    const scope = e.target.closest('.practice-ayah');
    const stops = scope
      ? Array.from(scope.querySelectorAll('.pu[data-action="practice-tap"]'))
      : [];
    const idx = stops.indexOf(e.target);
    if (idx >= 0 && stops.length > 1) {
      e.preventDefault();
      let next = null;
      if (e.key === 'Home') next = stops[0];
      else if (e.key === 'End') next = stops[stops.length - 1];
      else {
        const step = e.key === 'ArrowLeft' ? 1 : -1;
        next = stops[(idx + step + stops.length) % stops.length];
      }
      if (next) {
        e.target.setAttribute('tabindex', '-1');
        next.setAttribute('tabindex', '0');
        next.focus();
      }
    }
    return;
  }
  // (v5.12.0 hostile review) roving tabindex for mushaf ayahs: Tab lands
  // on the page's first ayah only; Left/Right walk the page's ayahs in
  // book order (DOM order — Left advances, same visual-forward rule as
  // the word runs above, since ayah flow is RTL) and move the single tab
  // stop along; Home/End jump to the page ends. Enter/Space activation
  // rides the role=button path above, untouched.
  if (
    (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') &&
    e.target instanceof Element &&
    e.target.matches('.mushaf-ayah[tabindex], .mushaf-ayah__marker[tabindex]')
  ) {
    const scope = e.target.closest('.mushaf-page');
    const stops = scope
      ? Array.from(scope.querySelectorAll('.mushaf-ayah[tabindex], .mushaf-ayah__marker[tabindex]'))
      : [];
    const idx = stops.indexOf(e.target);
    if (idx >= 0 && stops.length > 1) {
      e.preventDefault();
      let next = null;
      if (e.key === 'Home') next = stops[0];
      else if (e.key === 'End') next = stops[stops.length - 1];
      else {
        const step = e.key === 'ArrowLeft' ? 1 : -1;
        next = stops[(idx + step + stops.length) % stops.length];
      }
      if (next) {
        e.target.setAttribute('tabindex', '-1');
        next.setAttribute('tabindex', '0');
        next.focus();
      }
    }
    return;
  }
  if (e.key === 'Escape') {
    // (v4.5, APP-FLOW I2) Esc unwinds EXACTLY ONE layer, top-first:
    // modal → drawer → mushaf-fullscreen → reader-immersive. The modal
    // owns its own Esc listener (ui/modal.js, later on the bubble path);
    // when one is open the global chain must stand down, or a single Esc
    // used to close the modal AND strip the reading mode underneath it —
    // two layers gone with one keypress, the exact "can't go back"
    // confusion this ordering rule exists to prevent.
    if (isModalOpen()) return;
    if (document.body.classList.contains('nav-drawer-open')) {
      closeNavDrawer();
      return;
    }
    // (v4.4) Esc leaves TRUE fullscreen Mushaf. When the native
    // Fullscreen API is active the browser consumes Esc itself and the
    // fullscreenchange sync in app/fullscreen.js carries the flag down;
    // this branch is the path for platforms without the API (iOS) or
    // API-less CSS-only sessions.
    if (store.getState().mushafFullscreen) {
      dispatchHandler('mushaf-toggle-fullscreen', {}, e, e.target);
      return;
    }
    // (v4.5) Esc also leaves the classic reader's immersive mode — the
    // same "give me my screen back" gesture, same keyboard-only path.
    if (store.getState().readerImmersive) {
      store.dispatch(actions.setReaderImmersive(false));
      return;
    }
  }
  // (v4.4) Page-turn arrows while reading the Mushaf (windowed or
  // fullscreen): a physical Arabic book turns right-to-left, so
  // ArrowLeft = next page and ArrowRight = previous — in BOTH UI
  // languages, matching the swipe gesture. Skipped whenever focus sits
  // in a widget that owns its own arrow semantics (roving groups, tab
  // lists, inputs).
  // (C81) ...but never under an open dialog. The modal's keydown trap owns Tab
  // and Escape only, so without this an arrow inside the study modal, jump
  // sheet, page find or drawer fell through to the branch below, turned the
  // page behind the dialog and pushed a history entry: the reader closed the
  // dialog onto a different page, and Back walked page history instead of
  // closing anything. `isModalOpen()` rather than a query for `.modal-overlay`,
  // because the modal stays "open" through its exit animation and a query for
  // the overlay misses that leaving ghost. The drawer is matched by the same
  // class the Tab trap below uses.
  const dialogOwnsKeys = isModalOpen() || document.body.classList.contains('nav-drawer-open');
  if (
    (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
    store.getState().activeView === VIEWS.MUSHAF &&
    !dialogOwnsKeys &&
    !(
      e.target instanceof Element &&
      e.target.closest(
        'input, select, textarea, [contenteditable="true"], [data-roving], [role="tablist"]'
      )
    )
  ) {
    const toNext = e.key === 'ArrowLeft'; // RTL book: leftward is forward
    e.preventDefault();
    dispatchPromise('mushaf-key-turn', navigateMushafPage(toNext ? 'next' : 'prev'));
    return;
  }
  // Basic focus containment for the mobile nav drawer: Tab cycles inside
  // it while open (the dialog is a small, flat list — a full trap isn't
  // needed, just keep Tab from escaping into the covered page).
  if (e.key === 'Tab' && document.body.classList.contains('nav-drawer-open')) {
    const drawer = document.querySelector('.nav-drawer');
    const focusables = drawer ? drawer.querySelectorAll('a[href], button:not([disabled])') : null;
    if (!focusables || !focusables.length) return;
    // (v5.2.20, F-015) cycling math shared with the modal trap.
    cycleTabFocus(e, drawer, focusables, document.activeElement);
  }
  if (e.target.matches('[data-bind="search-query"]') && e.key === 'Enter') {
    const value = e.target.value.trim();
    if (value) store.dispatch(actions.addSearchHistory(value));
  }
  if (document.body.classList.contains('is-focus-mode')) {
    handleFocusKeydown(e);
  }
}

/**
 * (v5.17.333) The keydown delegation, bound BEFORE the first paint for the same
 * reason the click (v5.17.299) and input (v5.17.308) delegations are.
 *
 * bindGlobalEvents() runs at the END of boot, after the library download, so a
 * drawer opened from the chrome painted above that download opened on a tap and
 * then ignored Escape: the opener was live and the closer was not. That is the
 * 2026-12-24 red (navigation-shell.spec.js, Escape pressed at :424 with the class
 * never coming off) reproduced deterministically by holding the data requests and
 * clicking the menu inside the boot window: `__drawerCloses` stayed empty until
 * boot finished, then Escape closed it.
 *
 * Registered exactly once, from boot beside bindClickDelegation. Do not also call
 * it from bindGlobalEvents: the guard makes that harmless, but one call site is
 * what makes "bound once" true by construction rather than by the guard.
 */
export function bindKeyDelegation() {
  if (keyDelegationBound) return;
  keyDelegationBound = true;
  document.addEventListener('keydown', delegatedKeydown);
}

/** (5.17.335) The app's own form submission, bound with the click delegation
 *  rather than at the end of boot.
 *
 *  It used to be added inside bindGlobalEvents(), which runs after the library
 *  download. A sheet opened through the early click delegation and submitted
 *  inside that window had no listener to stop it, so the browser did what a form
 *  does: a GET navigation carrying every field in the URL. The sheet, and the
 *  note typed in it, were destroyed - and the note landed in the URL bar and the
 *  history. Found in gate 51591915689 (tests/e2e/sheet-dismiss-and-save.spec.js,
 *  tablet) and present in gate 51582645199's trace too
 *  (`GET /?amount=&note=Unsaved+draft`).
 *
 *  Capture phase, and preventDefault before anything else, so a submit cannot
 *  become a navigation even if a handler throws. */
function delegatedSubmit(e) {
  const form = e.target;
  if (!form || !form.dataset) return;
  const name = form.dataset.form;
  const action = form.dataset.action;
  if (!name && !action) return;
  e.preventDefault();
  if (name) formHandlers[name]?.(form);
  else handlePromptForm(form);
}

export function bindSubmitDelegation() {
  if (submitDelegationBound) return;
  submitDelegationBound = true;
  document.addEventListener('submit', delegatedSubmit, true);
}

export function bindClickDelegation() {
  if (clickDelegationBound) return;
  clickDelegationBound = true;
  bindOverlayPressTracking();
  document.addEventListener('click', delegatedClick);
}

export function bindGlobalEvents() {
  // (v4.4) TRUE fullscreen Mushaf: browser-exit sync + wake-lock re-arm.
  initFullscreenSync();
  initFocusWake();
  initTasbihWake();
  // (v4.4) Control auto-fade: any pointer/key activity in a fullscreen
  // session brings the bar back and re-arms the fade timer. pointermove
  // covers mouse approach; pointerdown covers TOUCH — a stationary tap
  // fires no pointermove at all, so without it the first tap on a faded
  // bar fell through to the page and the bar only woke on the SECOND tap.
  // (v5.17.384) VERSE-FIRST, AND THE CHROME ON ITS OWN GESTURES.
  // A pointerdown that lands on a verse or a word is a tap on that verse, not a
  // request for the toolbar: it must not reveal the chrome, or the reveal eats
  // the tap the reader aimed (that was 5.17.379 to 5.17.383). The chrome has
  // three routes of its own, none of them a tap on the page: the handle in the
  // furniture (data-action="mushaf-reveal-chrome"), a drag or scroll up past the
  // top, and the hardware back. A pointermove still reveals - a mouse approaching
  // the bar is not a tap on a word, and the click that follows it now opens the
  // verse anyway because the handlers no longer consume a reveal.
  // (v5.17.387) THE SKIP IS FOR A TAP, NOT FOR A MOUSE MOVING - and the comment
  // directly above already said so while the code did the opposite.
  //
  // Since 384 every glyph on the printed page carries
  // data-action="mushaf-ayah-tap" (138 of 138 on page 3), and this handler was
  // bound to pointermove as well as pointerdown. So a mouse moving over the text
  // was read as "a tap on a verse" and revealed nothing: on a fullscreen mushaf
  // page a desktop reader could not bring the chrome back by moving the mouse at
  // all - only by the handle, wheel-up, or the hardware back. Measured at
  // 1280x720 on page 4: four distinct moves over text, zero revealed; the one
  // move that landed between rows, off a glyph, revealed.
  //
  // The exclusion stays exactly as it was for pointerdown, where it is correct:
  // a pointerdown on a glyph IS a tap, and that tap opens the verse.
  const chromeActivity = (e) => {
    // (2027-01-02, 5.17.435) A TAP ON A VERSE OR A WORD BRINGS THE CHROME BACK
    // TOO. This returned early for a pointerdown on a glyph, so a touch on a
    // word opened its sheet and left the bar hidden - the chrome was away while
    // a modal sat over the page, and a reader who had just opened something had
    // no controls. The verse handler still gets its tap: this only stops the
    // idle timer from being skipped, it consumes nothing. Measured before the
    // change: a touch tap on paper brought the bar back and opened nothing, a
    // touch tap on a word opened the sheet and left mushaf-fs-idle set.
    resetFsControlsIdleTimer();
  };
  document.addEventListener('pointermove', chromeActivity, { passive: true });
  document.addEventListener('pointerdown', chromeActivity, { passive: true });
  document.addEventListener('keydown', resetFsControlsIdleTimer);

  // The scroll-up route, in the two shapes a reader can make it. The fullscreen
  // page is fitted to the screen and does not scroll, so the wheel (desktop) and
  // a downward drag (touch) are the same gesture: "up past the top".
  document.addEventListener(
    'wheel',
    (e) => {
      if (e.deltaY < 0) resetFsControlsIdleTimer();
    },
    { passive: true }
  );
  let dragFromY = null;
  document.addEventListener(
    'pointerdown',
    (e) => {
      dragFromY = e.pointerType === 'mouse' ? null : e.clientY;
    },
    { passive: true }
  );
  document.addEventListener(
    'pointerup',
    (e) => {
      if (dragFromY != null && e.clientY - dragFromY > 48) resetFsControlsIdleTimer();
      dragFromY = null;
    },
    { passive: true }
  );

  // (v4.5) Double-page spread: ONE source of truth for "is the viewport
  // wide enough for facing pages" — set once at boot and re-set on every
  // breakpoint crossing, with a cheap re-render nudge so an open Mushaf
  // picks the spread up (or drops it) without needing a navigation.
  try {
    const wideMQ = window.matchMedia?.('(min-width: 900px)');
    if (wideMQ) {
      setMushafWideLayout(wideMQ.matches);
      const onWideChange = (ev) => {
        setMushafWideLayout(ev.matches);
        const state = store.getState();
        if (state.activeView === VIEWS.MUSHAF) {
          // (v5.17.21) A crossing re-bookmarks so the spread's odd right-hand
          // page wins — but through the ROUTE's resolution, never the URL's.
          // A `?s=2&ay=255` arrival names no page, so reading it directly
          // wrote page 1 into the persisted bookmark: rotate a phone mid
          // deep link and the reader's remembered position silently jumped
          // back to Al-Fatihah.
          const stamp = bookmarkFor(state, mushafRoutePage(state).page);
          store.dispatch(
            actions.setMushafBookmark(stamp.page, { surah: stamp.surah, ayah: stamp.ayah })
          );
        }
      };
      if (typeof wideMQ.addEventListener === 'function')
        wideMQ.addEventListener('change', onWideChange);
      else if (typeof wideMQ.addListener === 'function') wideMQ.addListener(onWideChange);
    }
  } catch {
    /* matchMedia unavailable — the single-page layout stands */
  }

  // (v4.5) Desktop text zoom: ctrl + wheel over the Mushaf scales the
  // persisted font size (the mouse/trackpad equivalent of the pinch) —
  // the same value the settings slider owns, clamped to its full range.
  document.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey || store.getState().activeView !== VIEWS.MUSHAF) return;
      e.preventDefault();
      const current = Number(store.getState().settings.mushafPrefs.fontScale) || 1;
      const next = clamp(current + (e.deltaY < 0 ? 0.08 : -0.08), 0.6, 2.2);
      if (next !== current) {
        store.dispatch(actions.updateMushafPrefs({ fontScale: Math.round(next * 100) / 100 }));
        // (v5.9.0) zooming in fullscreen takes manual control: flip out
        // of auto-fit so the engine stops overriding the gesture.
        takeoverManualZoom();
      }
    },
    { passive: false }
  );

  // (v5.2.89, P2) floating back-to-top visibility: the WINDOW is the
  // scroller (#main never scrolls), so one passive window listener
  // toggles the body flag the .category-top FAB's CSS keys off. Attached
  // once at boot (never per view — Vector E); programmatic scrolls
  // (renderer scroll memory, router top-jumps) fire scroll events too,
  // so the flag self-corrects across navigations.
  window.addEventListener(
    'scroll',
    () => {
      document.body.classList.toggle('is-scrolled-deep', window.scrollY > 600);
    },
    { passive: true }
  );

  // Long-press ayah quick actions (classic reader): holding ayah text
  // 550ms opens the quick sheet; the release click is suppressed so the
  // underlying control never double-fires. Interactive descendants
  // (buttons/links/inputs) are excluded — their own tap still wins.
  // Movement beyond 12px cancels (scrolls stay scrolls).
  armAyahLongPress();
  // Kids-mode hold-to-exit (2s press on the exit button; taps never exit).
  armKidsExitHold();
  // Command palette (Ctrl/⌘K) from anywhere.
  armPaletteShortcut();
  bindClickDelegation();

  document.addEventListener('change', (e) => {
    if (dispatchRegistry('change', changeRegistry, e)) return;
    // App-wide file inputs live here, not in a feature: importing a
    // backup or a custom adhan recording. Both are async — rejections
    // surface through the same boundary as every other handler.
    const target = e.target;
    if (target.id === 'backup-file-input' && target.files?.[0]) {
      dispatchPromise('backup-file-input', handleImportFile(target.files[0]));
    }
    if (target.id === 'plan-file-input' && target.files?.[0]) {
      dispatchPromise('plan-file-input', handleImportPlanFile(target.files[0]));
    }
    if (target.id === 'adhan-file-input' && target.files?.[0]) {
      dispatchPromise(
        'adhan-file-input',
        handleAdhanImport(target.files[0], target.dataset.kind === 'fajr' ? 'fajr' : 'standard')
      );
    }
  });

  bindInputDelegation();

  let touchStartX = null;
  let touchStartY = null;
  let touchStartId = null;
  document.addEventListener(
    'touchstart',
    (e) => {
      if (
        !document.body.classList.contains('is-focus-mode') ||
        isModalOpen() ||
        e.touches.length !== 1 ||
        e.target?.closest?.(
          'button, a, input, select, textarea, [contenteditable="true"], .modal, .sheet'
        ) ||
        !e.target?.closest?.('.focus__scroll')
      ) {
        touchStartX = null;
        touchStartY = null;
        touchStartId = null;
        return;
      }
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchStartId = e.touches[0].identifier ?? null;
    },
    { passive: true }
  );
  document.addEventListener(
    'touchend',
    (e) => {
      if (touchStartX == null || !document.body.classList.contains('is-focus-mode')) return;
      // (v5.17.4) match the tracked finger — a second finger's touchend
      // must not be measured against the first finger's start.
      const touch =
        touchStartId == null ? e.changedTouches[0] : findTouch(e.changedTouches, touchStartId);
      const dx = touch ? touch.clientX - touchStartX : NaN;
      const dy = touch ? touch.clientY - touchStartY : NaN;
      touchStartX = null;
      touchStartY = null;
      touchStartId = null;
      if (!touch || isModalOpen()) return;
      const isRTL = document.documentElement.getAttribute('dir') === 'rtl';
      const turn = focusSwipeTurn(dx, dy, isRTL);
      if (turn) navigateFocusAdjacent(turn === 'next' ? 1 : -1);
    },
    { passive: true }
  );

  initMushafSwipe();

  // (v5.12.0) mini-player swipe-down-to-MINIMIZE: a mostly-vertical
  // downward swipe that STARTS on the full player bar clicks its minimize
  // control — audio keeps playing behind a slim pill. (sweep) the mushaf
  // fullscreen consoles are the bar's stand-in over the book (the docked
  // bar is hidden there), so swipes starting on them minimize the same
  // way. Killing playback from an accidental scroll gesture was the old
  // behavior; quitting stays on the explicit X (data-player-dismiss, tap
  // only). Horizontal drags (seek) and upward swipes never minimize —
  // see isPlayerDismissSwipe.
  let playerTouch = null;
  document.addEventListener(
    'touchstart',
    (e) => {
      const origin = e.target instanceof Element ? e.target : null;
      // The fullscreen transport row (page controls) carries no player
      // buttons — a swipe starting there belongs to the sibling console
      // row (resolved at touchend), so the whole glass cluster minimizes.
      const bar =
        origin?.closest?.(
          '.player-bar[data-player-mounted], .mushaf-fs-console, .mushaf-fs-controls'
        ) ?? null;
      if (!bar || e.touches.length !== 1) {
        playerTouch = null;
        return;
      }
      playerTouch = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        // (v5.17.4) track the finger — see the mushaf note above.
        id: e.touches[0].identifier ?? null,
        bar,
      };
    },
    { passive: true }
  );
  document.addEventListener(
    'touchend',
    (e) => {
      if (!playerTouch) return;
      const { bar, id, x, y } = playerTouch;
      playerTouch = null;
      const touch = id == null ? e.changedTouches[0] : findTouch(e.changedTouches, id);
      if (!touch) return;
      const dx = touch.clientX - x;
      const dy = touch.clientY - y;
      if (!isPlayerDismissSwipe(dx, dy)) return;
      // Already a pill: a downward swipe restores nothing and quits
      // nothing — only the full bar minimizes from this gesture.
      if (bar.classList.contains('player-bar--min')) return;
      const min = resolveMinControl(bar);
      if (min && typeof min.click === 'function') min.click();
    },
    { passive: true }
  );

  // (v5.17.257, B158) settings accordion memory (persisted) + single-expansion.
  //
  // The pin is written from the GESTURE, synchronously, in the same task as the
  // tap, and the gesture's own default action is suppressed so that state is
  // the only thing that opens or closes these panels. Until v5.17.256 the pin
  // was written from the asynchronous `toggle` event, and that event reads
  // `panel.open` when it is DELIVERED, not when the tap happened. A render
  // landing inside that window (a switch write in the section dispatches; the
  // renderer patches `open` from the pin, which was still the old value) shut
  // the panel before the event arrived. The handler then took its `else`
  // branch, wrote no pin, and the section a person had just opened stayed shut
  // for good. Measured 3/3 on the tap; the spec for it is
  // tests/e2e/settings-accordion-pin.spec.js.
  //
  // `panel.open` is read here synchronously, inside the click handler and
  // before the default action, so it is the state the browser itself is about
  // to flip: this gesture's intent, not a reading of the DOM after something
  // else may have changed it. Nothing is read after an await, and nothing here
  // re-opens later: no timer, no frame, no retry.
  //
  // The `toggle` listener that used to live here is gone rather than kept for
  // `e.newState`: with the default action suppressed, these panels no longer
  // emit toggle events at all, and nothing else in the tree listened for them.
  // (v5.17.264, B159) nav section pins. The nav doors are `data-open-controlled`
  // and their open state is derived from the active view, so before this the
  // only open a person could see was one the render agreed with: opening
  // "Library" by hand and then changing the language patched it shut. The pin
  // is written here, from the gesture and in the same task as the tap, and read
  // by renderNav; the default action is suppressed so the pin is the only
  // writer, exactly as the settings accordions below work.
  //
  // One pin per section, shared by the desktop rail and the drawer: both render
  // the same doors, and a section a person opened means the same thing in
  // either. The other copy is written in the same task as the tap, because a
  // person can reach it without any render in between.
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const summary = target?.closest?.('summary');
      const panel = summary?.closest?.('details[data-pin-key]') ?? null;
      if (!panel) return;
      const key = panel.getAttribute('data-pin-key');
      if (!key) return;
      e.preventDefault();
      const open = !panel.open;
      // Every copy of the section, not only the one tapped. The drawer a person
      // opens at phone width is the SAME node it was at desktop width - opening
      // the drawer adds a class and does not re-render the nav - so a pin alone
      // would leave the untouched copy showing whatever the last render said
      // until some unrelated render happened. Measured: closing LIBRARY in the
      // rail at 1440, narrowing to 390 without a reload and opening the drawer
      // showed it open again.
      for (const copy of document.querySelectorAll('details[data-pin-key]')) {
        if (copy.getAttribute('data-pin-key') === key) copy.open = open;
      }
      pinDisclosure(key, open);
    },
    true
  );

  document.addEventListener(
    'click',
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const summary = target?.closest?.('summary');
      const panel = summary?.closest?.('details.settings-acc') ?? null;
      if (!panel || !panel.id) return;
      const slug = settingsSlugForSection(panel.id);
      if (!slug) return;
      // The pin decides and the render applies it; letting the native toggle
      // also run would flip the panel straight back after the render.
      e.preventDefault();
      if (!panel.open) {
        // Open now, and pin now: a render in this same task sees the pin, and a
        // deep-linked open (#/settings?id=…) has no pin of its own to lean on.
        panel.open = true;
        for (const other of document.querySelectorAll('details.settings-acc[open]')) {
          if (other !== panel) other.open = false;
        }
        if (store.getState().settings.settingsSection !== slug) {
          store.dispatch(actions.updateSettings({ settingsSection: slug }));
        }
      } else {
        // A deep-linked section can be open with no pin naming it, so the
        // panel is shut here as well as the pin being cleared.
        panel.open = false;
        if (store.getState().settings.settingsSection === slug) {
          store.dispatch(actions.updateSettings({ settingsSection: null }));
        }
      }
    },
    true
  );
}
