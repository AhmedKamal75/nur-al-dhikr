/**
 * (v5.17.217, C33) Tasbih owns its own session-only Screen Wake Lock,
 * separate from Focus and the readers, reusing the same pattern
 * (app/focusWakeLock.js). Opt-in per visit, off by default, never
 * persisted: leaving the Tasbih view (or a reset/restore) releases the
 * lock, and an unsupported browser gets an honest status line instead of
 * a silent no-op.
 */
import { store } from '../core/state.js';
import { VIEWS } from '../core/config.js';
import { createFocusWakeLock } from './focusWakeLock.js';

/** One session per Tasbih visit; any other view (or none) ends it. */
export function tasbihWakeSessionKey(state) {
  return state.activeView === VIEWS.TASBIH ? 'tasbih' : null;
}

const controller = createFocusWakeLock({
  request:
    typeof navigator !== 'undefined' && navigator.wakeLock?.request
      ? () => navigator.wakeLock.request('screen')
      : null,
  visible: () => typeof document !== 'undefined' && document.visibilityState === 'visible',
  publish: (value) => {
    const current = store.getState().tasbihWake;
    if (current?.enabled !== value.enabled || current?.status !== value.status)
      store.dispatch({ type: 'TASBIH_WAKE_STATUS', value });
  },
});

export function syncTasbihWake(state) {
  controller.sync(tasbihWakeSessionKey(state));
}
export function toggleTasbihWake() {
  syncTasbihWake(store.getState());
  controller.toggle();
}
export function stopTasbihWake() {
  controller.stop();
}
export function initTasbihWake() {
  document.addEventListener('visibilitychange', () => controller.visibilityChanged());
  window.addEventListener('pagehide', () => controller.stop());
}
