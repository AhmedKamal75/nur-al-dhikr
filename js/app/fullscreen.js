/**
 * app/fullscreen.js
 * (v4.4) Side-effect owner for TRUE fullscreen Mushaf reading.
 *
 * Three browser capabilities are wrapped here, each strictly best-effort
 * (the CSS full-bleed layout is the source of truth and needs none of
 * them — these just make the experience more complete where the platform
 * allows):
 *
 *  1. Native Fullscreen API  — hides the browser's own chrome (URL bar,
 *     tabs) so the mushaf owns every pixel of the physical display.
 *  2. Screen Wake Lock       — a reading session must never sleep the
 *     screen mid-ayah. Re-acquired automatically when the document
 *     becomes visible again (returning from a tab/app switch).
 *  3. fullscreenchange sync — if the browser exits native fullscreen
 *     behind our back (its own Esc, a notification swipe), the app
 *     fullscreen state follows so the shell can never be left in the
 *     half-hidden limbo of body.is-mushaf-fullscreen with visible
 *     browser chrome.
 *
 * The wake lock's platform API (`navigator.wakeLock`, Chrome/Edge/Safari
 * 16.4+; behind flags or absent elsewhere) is feature-detected per call —
 * no polyfill, no console noise, graceful absence. Import cycle safety:
 * this module imports core/state only, so handlers and events can both
 * use it freely.
 */
import { actions, store } from '../core/state.js';
import { VIEWS } from '../core/config.js';
import { setFullscreenAnim } from '../ui/readingTokens.js';

let wakeLock = null;

/* ------------------------------------------------------------------ */
/* Control auto-fade (body.mushaf-fs-idle / body.reader-fs-idle)        */
/* ------------------------------------------------------------------ */

// While the Mushaf is fullscreen OR the classic reader is immersive, the
// floating control bar fades away after a few idle seconds so NOTHING but
// the text is on screen; any pointer/key activity brings it straight back.
// 3s: long enough to read the counters, short enough that the reading line
// never feels cluttered. (v4.5: one shared timer, two body classes — the
// two fullscreen modes are specified as sharing this exact contract in
// docs/APP-FLOW.md §5.)
const FS_CONTROLS_IDLE_MS = 3000;
let fsIdleTimer = null;

function setFsControlsVisible(visible) {
  document.body.classList.toggle('mushaf-fs-idle', !visible);
  document.body.classList.toggle('reader-fs-idle', !visible);
}

/* THE TAP THAT REVEALS THE CHROME DOES NOTHING ELSE.
 *
 * While the fullscreen bar is faded, the controls are `visibility: hidden;
 * pointer-events: none` (assets/css/quran.css:1711), so a tap aimed at them lands
 * on the paper underneath and the paper's handler opens the ayah study sheet. The
 * reader reaches for the bar that has just faded and gets a sheet. That is the
 * webkit mushaf-zoom red (run 51834129276): its first click opened the sheet and
 * every retry after it was intercepted by the sheet's overlay.
 *
 * The reveal happens on pointermove as well as pointerdown - a mouse click moves
 * the pointer first - so a flag set only at pointerdown never sees the faded
 * state. The timestamp below is set by the reveal itself, wherever it came from,
 * and the action handler asks whether a reveal just happened. 600ms is the width
 * of one gesture: a reader who moves the mouse and then clicks an ayah a moment
 * later is aiming at something they can see, and keeps the ayah sheet.
 */
const REVEAL_TAP_MS = 600;
let chromeRevealedAt = 0;

/** True once per gesture: the chrome was revealed just now, so this tap was the
 *  one that asked for it and does nothing else. Consuming it here keeps the
 *  window from outliving the gesture that set it. */
export function consumeChromeRevealTap() {
  const justRevealed = chromeRevealedAt !== 0 && Date.now() - chromeRevealedAt <= REVEAL_TAP_MS;
  chromeRevealedAt = 0;
  return justRevealed;
}

/** Activity in (or entry into) a fullscreen/immersive session: show the
 *  controls and re-arm the fade timer. No-ops outside such sessions —
 *  BOTH classes are always cleared together so neither can leak onto a
 *  windowed route (same reset discipline as the state flags themselves). */
export function resetFsControlsIdleTimer() {
  const state = store.getState();
  const inMushafFs = state.mushafFullscreen && state.activeView === VIEWS.MUSHAF;
  const inReaderImmersive = state.readerImmersive && state.activeView === VIEWS.QURAN;
  if (!inMushafFs && !inReaderImmersive) {
    if (fsIdleTimer) clearTimeout(fsIdleTimer);
    fsIdleTimer = null;
    setFsControlsVisible(true);
    return;
  }
  const wasFaded =
    document.body.classList.contains('mushaf-fs-idle') ||
    document.body.classList.contains('reader-fs-idle');
  setFsControlsVisible(true);
  if (wasFaded) chromeRevealedAt = Date.now();
  if (fsIdleTimer) clearTimeout(fsIdleTimer);
  fsIdleTimer = setTimeout(() => setFsControlsVisible(false), FS_CONTROLS_IDLE_MS);
}

/** Arm the timer right after ENTERING either fullscreen mode (the
 *  renderer's subscribe callback fires before the patched DOM paints, so
 *  a microtask defers to the next frame). Called from the state
 *  subscription in app/stateSub.js. */
export function armFsControlsAfterEnter() {
  queueMicrotask(() =>
    requestAnimationFrame(() => {
      // (2026-12-28) AT REST: THE PAGE AND NOTHING ELSE. The reader's rule for the
      // mushaf is that nothing is drawn on top of the page, and the still that
      // proved it wrong showed the bar over the last row and the page number, with
      // the exit circle on the surah cartouche - because "rest" still meant three
      // seconds of visible chrome. The mushaf opens with the chrome gone; a touch
      // brings it, and the idle timer or a second touch takes it away again.
      if (store.getState().activeView === VIEWS.MUSHAF) {
        setFsControlsVisible(false);
        return;
      }
      resetFsControlsIdleTimer();
    })
  );
}

/** Request the browser's own fullscreen on the document (user-gesture
 *  context only — every call site is a click). Swallows every failure:
 *  iOS Safari on iPhone has never shipped element fullscreen, and a
 *  rejected promise must never surface as an error toast over a reading
 *  session that the CSS layout already made fullscreen. */
export function requestMushafNativeFullscreen() {
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (typeof req !== 'function') return;
  try {
    const p = req.call(el, { navigationUI: 'hide' });
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {
    /* permission/feature failures are fine — CSS full-bleed stands */
  }
  acquireWakeLock();
}

/** Leave native fullscreen if the browser put us in it. */
export function releaseMushafNativeFullscreen() {
  try {
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      const p = document.exitFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else if (
      document.webkitFullscreenElement &&
      typeof document.webkitExitFullscreen === 'function'
    ) {
      document.webkitExitFullscreen();
    }
  } catch {
    /* best effort only */
  }
  releaseWakeLock();
}

async function acquireWakeLock() {
  if (!('wakeLock' in navigator) || !navigator.wakeLock?.request) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    // The lock is silently released by the platform whenever the document
    // is hidden; re-arm on return — but only if we still OWN it (i.e. the
    // app fullscreen session is still on).
    wakeLock.addEventListener?.('release', () => {
      wakeLock = null;
    });
  } catch {
    wakeLock = null;
  }
}

function releaseWakeLock() {
  if (wakeLock && typeof wakeLock.release === 'function') {
    try {
      const p = wakeLock.release();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      /* best effort */
    }
  }
  wakeLock = null;
}

/** Called from app/events.js on visibilitychange: re-acquire the wake
 *  lock for an ONGOING fullscreen session after the tab comes back. */
export function reacquireWakeLockIfFullscreen() {
  if (store.getState().mushafFullscreen) acquireWakeLock();
}

/**
 * (v5.2.0) Ambient nightstand display owns a SEPARATE wake lock from the
 * mushaf one (the two sessions never overlap — entering one route leaves
 * the other — but sharing the handle would make "who released it" racy).
 * Best-effort everywhere: absence of the API is silence, never an error.
 */
let ambientLock = null;

async function acquireAmbientLock() {
  if (ambientLock) return;
  if (!('wakeLock' in navigator) || !navigator.wakeLock?.request) return;
  try {
    ambientLock = await navigator.wakeLock.request('screen');
    ambientLock.addEventListener?.('release', () => {
      ambientLock = null;
    });
  } catch {
    ambientLock = null;
  }
}

function releaseAmbientLock() {
  if (ambientLock && typeof ambientLock.release === 'function') {
    try {
      const p = ambientLock.release();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      /* best effort */
    }
  }
  ambientLock = null;
}

/**
 * Lifecycle for the ambient route — call from the store subscriber on
 * every notify: entering AMBIENT acquires, anything else releases.
 * Idempotent, so the per-dispatch call is free.
 */
let ambientHeld = false;

export function updateAmbientWakeLifecycle(state) {
  const onAmbient = state.activeView === VIEWS.AMBIENT;
  if (onAmbient && !ambientHeld) {
    ambientHeld = true;
    acquireAmbientLock();
  } else if (!onAmbient && ambientHeld) {
    ambientHeld = false;
    releaseAmbientLock();
  } else if (onAmbient && document.visibilityState === 'visible') {
    // Re-arm after a tab-hide dropped the platform lock mid-session.
    acquireAmbientLock();
  }
}

/* ------------------------------------------------------------------ */
/* (v5.4.0) Fullscreen auto-fit lives in app/autoFit.js: the engine      */
/* commits a measured --mushaf-fit-scale CSS var and never rewrites the  */
/* person's own prefs.fontScale (the v5.2.87 dispatch-based fitter that  */
/* used to live here is retired — see docs/RELEASES.md).                */
/* ------------------------------------------------------------------ */

/** Wire the one-time browser listeners. Called once from app/events.js
 *  at boot. fullscreenchange is the important one: the browser's own
 *  exit paths (Esc key, notification shade, tab switch) must take the
 *  app-state flag down with them, or the shell stays chrome-less with
 *  browser chrome visible — the worst of both worlds. */
export function initFullscreenSync() {
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && store.getState().mushafFullscreen) {
      setFullscreenAnim('out');
      store.dispatch(actions.setMushafFullscreen(false));
      releaseWakeLock();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      reacquireWakeLockIfFullscreen();
      // The ambient nightstand's lock is dropped by the platform on tab-hide
      // exactly like the mushaf one — but no store notify fires on return,
      // so its lifecycle (which runs per-notify) would never re-arm it.
      updateAmbientWakeLifecycle(store.getState());
    }
  });
}
