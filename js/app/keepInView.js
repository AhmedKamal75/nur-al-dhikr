/**
 * app/keepInView.js — one implementation of "keep this element on screen".
 *
 * (v5.17.323, C119) This was the mushaf reveal's watch, written in place in
 * renderer.js. The reader's deep link had its own, much older, much smaller
 * attempt loop in quranSearch.js, and on 2026-12-21 a gate run caught what that
 * cost: the reader's reveal landed the verse, called its own cancel, and then
 * the word-study data arrived, grew the ayah cards above the verse, pushed it
 * below the fold, and nothing was watching any more. The mushaf had been given
 * exactly that lesson in C119 — stay armed after arrival, because the page
 * re-renders under you — and the reader's path never got it, in the same app,
 * because they were two separate pieces of code.
 *
 * So there is one watch now, parameterised by what it keeps in view and what
 * ends it. Two reveals with two implementations is how a fix lands in one path
 * and the same bug stays in the other for six months.
 *
 * The watch ends on facts, never on a count:
 *   1. the reader's own gesture — wheel, touchstart or keydown, never `scroll`,
 *      because a programmatic scroll fires a trusted scroll event too and would
 *      otherwise end the watch the moment it moved the page itself;
 *   2. the route no longer asking for this target;
 *   3. a provable refusal — a re-scroll that moved neither the page nor the
 *      target, which is a fact about the scroller rather than a count, and which
 *      is forgotten the moment an attempt works (v5.17.321), because the
 *      geometry it names can come back for reasons of its own;
 *   4. the backstop deadline, rescoped: it does not mean "the reader might be
 *      reading", it means "the page never stopped moving".
 *
 * Arrival does NOT end the watch. It stops it spending, and it stays armed,
 * because a page that moves the target off screen a moment later is the same
 * failure this exists for. That is the whole point of the extraction.
 *
 * A watch that ends without the target on screen says so, through onGiveUp. A
 * silent give-up is the worst outcome here: the reader asked for a verse, did
 * not get it, and nothing tells them.
 */
import { scrollBehavior } from '../core/utils.js';

/** How long to wait for the element to exist before giving up on it. */
export const KEEP_IN_VIEW_ARRIVAL_TIMEOUT_MS = 15000;
/** A smooth scroll takes longer than one poll; polls inside it spend nothing. */
const SCROLL_SETTLE_MS = 200;
/** A layout that never reports settled must not suppress the watch for ever. */
const UNSETTLED_MAX_MS = 2000;

/**
 * @param {object} options
 * @param {string|(() => string)} options.selector the element to keep on screen
 * @param {() => boolean} [options.stillWanted] whether the app still wants this
 *   target in view (a changed route means it does not)
 * @param {'center'|'start'|'nearest'|((el: Element) => string)} [options.block] placement
 *   for scrollIntoView, or a function of the element when the alignment depends on it
 * @param {boolean} [options.focus] move focus to the element on arrival
 * @param {() => void} [options.onGiveUp] called once if the watch ends with the
 *   target off screen
 * @param {() => boolean} [options.layoutUnsettled] true while the app knows the
 *   layout is mid-rebuild, so a poll in that state spends nothing
 * @param {number} [options.arrivalTimeoutMs]
 * @returns {{ stop: () => void, arrived: () => boolean }}
 */
export function keepInView({
  selector,
  stillWanted = () => true,
  block = 'center',
  focus = true,
  onGiveUp = null,
  layoutUnsettled = () => false,
  arrivalTimeoutMs = KEEP_IN_VIEW_ARRIVAL_TIMEOUT_MS,
}) {
  const sel = typeof selector === 'function' ? selector() : selector;
  if (!sel) return { stop: () => {}, arrived: () => false };

  const arrivalDeadline = performance.now() + arrivalTimeoutMs;
  let stopped = false;
  let arrivedOnce = false;
  let gaveUp = false;
  let scheduled = 0;
  let interval = 0;
  let arrivalTimer = 0;
  let settleTimer = 0;
  let scrollInFlight = true;
  let lastAttempt = null;

  // Alignment can depend on the element: a hadith card taller than the viewport
  // takes the minimal-scroll alignment so its own header is not pushed off the
  // top, and that is a rule rather than a preference (hadithRevealBlock).
  const resolveBlock = (el) => {
    if (typeof block !== 'function') return block;
    try {
      return block(el) || 'center';
    } catch {
      return 'center';
    }
  };
  const current = () => document.querySelector(sel);
  const onScreen = (el) => {
    const rect = el.getBoundingClientRect();
    return rect.top < window.innerHeight && rect.bottom > 0;
  };

  const giveUp = () => {
    if (gaveUp) return;
    gaveUp = true;
    try {
      onGiveUp?.();
    } catch {
      /* a notification must never break the reveal */
    }
  };

  // One exit, one place that cleans up. Every ending goes through stop(): an
  // earlier version returned early when the reader took over and left its
  // listeners attached for the life of the page.
  const stop = ({ reason = 'stopped' } = {}) => {
    if (stopped) return;
    stopped = true;
    if (scheduled) cancelAnimationFrame(scheduled);
    scheduled = 0;
    clearTimeout(settleTimer);
    clearInterval(interval);
    clearInterval(arrivalTimer);
    window.removeEventListener('wheel', onReaderGesture);
    window.removeEventListener('touchstart', onReaderGesture);
    window.removeEventListener('keydown', onReaderGesture);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('scroll', onWatchScroll);
    // A watch that ends while the target is not on screen has failed at the one
    // thing it was for. Say so — except when the app itself moved on (the route
    // changed) or the reader took over, which are both successes in the sense
    // that matter: the reader is not waiting for anything.
    const el = current();
    const off = !el || !onScreen(el);
    // A deadline that ends with the target off screen is a failure, and so is a
    // provable refusal: the scroller was asked twice and moved neither the page
    // nor the target. Both speak. The reader's own gesture, a changed route and
    // a caller stop do not - the reader is not waiting for anything in those.
    if (off && (reason === 'deadline' || reason === 'refused')) giveUp();
  };

  // Only a reader's own gesture counts. Programmatic scrolls fire trusted scroll
  // events too, so scroll is not a signal here - wheel, touch and key are.
  const onReaderGesture = (event) => {
    if (event.isTrusted) stop({ reason: 'reader' });
  };
  window.addEventListener('wheel', onReaderGesture, { passive: true });
  window.addEventListener('touchstart', onReaderGesture, { passive: true });
  window.addEventListener('keydown', onReaderGesture, { passive: true });

  // The geometry this watch decides on, as one comparable value: where the page
  // is and where the target is. It is how a refusal is proved - a re-scroll that
  // leaves this value identical moved nothing.
  const geometryKey = (rect) => `${window.scrollY}:${Math.round(rect.top)}`;

  const markScrolling = () => {
    scrollInFlight = true;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = 0;
      scrollInFlight = false;
      schedule();
    }, SCROLL_SETTLE_MS);
  };
  const onWatchScroll = () => {
    if (scrollInFlight) markScrolling();
  };
  window.addEventListener('scroll', onWatchScroll, { passive: true });

  const unsettledDeadline = performance.now() + UNSETTLED_MAX_MS;
  const unsettled = () => {
    if (performance.now() >= unsettledDeadline) return false;
    try {
      return layoutUnsettled() === true;
    } catch {
      return false;
    }
  };

  const check = () => {
    scheduled = 0;
    if (stopped) return;
    // The one backstop, and it is about the page rather than the reader.
    if (performance.now() >= arrivalDeadline) {
      stop({ reason: 'deadline' });
      return;
    }
    const el = current();
    if (!el) {
      if (!stillWanted()) stop({ reason: 'route' });
      return;
    }
    const rect = el.getBoundingClientRect();
    const key = geometryKey(rect);
    // Arrival: the promise is kept, and the watch stops spending. It stays
    // armed as a guard rather than dying here, because the page re-renders
    // under it and a page that moves the target off screen a moment later is
    // the same failure this watch exists for. Arrival also CLEARS the refusal
    // ledger: a refusal is a fact about one attempt, and an attempt that worked
    // is not evidence about the next one (v5.17.321).
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      arrivedOnce = true;
      lastAttempt = null;
      return;
    }
    if (unsettled()) return;
    if (scrollInFlight) return;
    // A re-scroll that moved neither the page nor the target: the scroller will
    // not move, so there is nothing left to try. Facts, not a count.
    if (lastAttempt !== null && key === lastAttempt) {
      stop({ reason: 'refused' });
      return;
    }
    lastAttempt = key;
    markScrolling();
    el.scrollIntoView({ behavior: scrollBehavior(), block: resolveBlock(el) });
  };

  // Coalesce every signal into at most one check per frame.
  const schedule = () => {
    if (stopped || scheduled) return;
    scheduled = requestAnimationFrame(check);
  };
  window.addEventListener('scroll', schedule, { passive: true });

  // The arrival wait: the target may not exist yet (a skeleton, a document still
  // loading). Poll at 100ms rather than every frame, for the same reason the
  // watch does, and hand over to the watch the moment it appears.
  const attempt = () => {
    if (stopped) return;
    if (!stillWanted()) {
      stop({ reason: 'route' });
      return;
    }
    if (performance.now() >= arrivalDeadline) {
      stop({ reason: 'deadline' });
      return;
    }
    const el = current();
    if (!el) return;
    clearInterval(arrivalTimer);
    arrivalTimer = 0;
    el.scrollIntoView({ behavior: scrollBehavior(), block: resolveBlock(el) });
    if (focus) {
      try {
        const target =
          el.matches('[tabindex]') || el.tabIndex >= 0 ? el : el.querySelector('[tabindex]') || el;
        target.focus?.({ preventScroll: true });
      } catch {
        /* focus is best-effort; never let it break rendering */
      }
    }
    // The scroll this code just issued is in flight, so the first polls inside
    // it spend nothing and cannot be read as a refusal.
    markScrolling();
    interval = setInterval(schedule, 100);
  };

  arrivalTimer = setInterval(attempt, 100);
  requestAnimationFrame(attempt);

  return {
    stop: () => stop({ reason: 'caller' }),
    arrived: () => arrivedOnce,
  };
}
