/**
 * (v5.17.219, C36) Palette typing controller. The browser paints each typed
 * character on its own; this keeps the SEARCH off the keystroke path so slow
 * phones stay smooth. A burst of input events runs one search, a stale run
 * is dropped by a token, Enter flushes the pending search first, and an IME
 * composition (Arabic keyboards) is never debounced. Ranking and results are
 * untouched: `run` is the palette's own update.
 *
 * Pure on purpose: timers and the busy flag are injected so it is unit-tested
 * without a DOM.
 */
export const PALETTE_DEBOUNCE_MS = 100;

export function createPaletteTyping({
  run,
  setBusy = () => {},
  schedule = (fn, ms) => setTimeout(fn, ms),
  cancel = (h) => clearTimeout(h),
  delay = PALETTE_DEBOUNCE_MS,
}) {
  let token = 0;
  let handle = null;
  let pending = false;
  let composing = false;
  const settle = () => {
    pending = false;
    handle = null;
    setBusy(false);
  };
  const runNow = () => {
    if (handle != null) cancel(handle);
    token++;
    settle();
    run();
  };
  return {
    /** An input event: debounce, or run immediately mid-composition. */
    input() {
      if (composing) {
        runNow();
        return;
      }
      if (handle != null) cancel(handle);
      const mine = ++token;
      pending = true;
      setBusy(true);
      handle = schedule(() => {
        if (mine !== token) return; // stale run, a newer input owns the search
        settle();
        run();
      }, delay);
    },
    compositionStart() {
      composing = true;
    },
    compositionEnd() {
      composing = false;
      runNow();
    },
    /** Enter: run the pending search now so the pick reflects what is typed. */
    flush() {
      if (pending) runNow();
    },
    /** The palette closed: drop anything pending. */
    stop() {
      if (handle != null) cancel(handle);
      token++;
      composing = false;
      settle();
    },
    isPending: () => pending,
  };
}
