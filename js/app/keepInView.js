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
/**
 * (v5.17.336) How long a smooth scroll gets to START moving the page before the
 * watch stops believing in it.
 *
 * This is the bug the 2026-12-24 gate caught, on two heads and two viewports.
 * The refusal ledger proved a refusal with two identical geometry reads 200ms
 * apart, which is a fact about the page only if the scroll was given a chance to
 * move it. Under load it was not: the trace recorded eight identical reads, a
 * target at 738 in a 720 viewport, and a compositor that had not begun the
 * animation. The watch called that a refusal, stopped for good, and the reader
 * was left with the verse below the fold. A page that has not started moving is
 * not a page that will not move.
 */
const SCROLL_START_MS = 800;
/** An instant scroll is synchronous: this much later, unchanged geometry is proof. */
const INSTANT_PROOF_MS = 120;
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
  // (v5.17.336) What the refusal ledger needs besides geometry: when the last
  // attempt was issued, whether the page moved at all since, and whether the
  // instant fallback has been spent on it.
  let attemptAt = 0;
  let movedSinceAttempt = false;
  let escalated = false;
  let startTimer = 0;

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
    clearTimeout(startTimer);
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
    if (scrollInFlight) {
      // A scroll event is the page actually moving, which is the difference
      // between "the scroller refused" and "the scroller has not started".
      movedSinceAttempt = true;
      markScrolling();
    }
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

  /**
   * (v5.17.336) One place that asks the page to scroll, and one place that
   * records what it asked for. `behavior` is the caller's preference or, on the
   * fallback, 'auto': an instant scroll is the same intent without the
   * animation, so a starved compositor cannot swallow it.
   */
  const issue = (el, behavior) => {
    lastAttempt = geometryKey(el.getBoundingClientRect());
    attemptAt = performance.now();
    movedSinceAttempt = false;
    markScrolling();
    clearTimeout(startTimer);
    startTimer = setTimeout(schedule, behavior === 'auto' ? INSTANT_PROOF_MS : SCROLL_START_MS);
    el.scrollIntoView({ behavior, block: resolveBlock(el) });
    // (2026-12-31, Main) A NUDGE THAT RUNS SYNCHRONOUSLY CANCELS THE GLIDE IT FOLLOWS. `behavior` is
    // smooth unless the reader asked for reduced motion, so a `box.scrollTop` write in the same task
    // aborts the animation and jumps the page - on every platform, where the reader had a glide.
    // The fallback therefore waits for the scroll to have had a chance to move things, and only
    // then, if the element is still outside its scroller, writes. Where scrollIntoView works the
    // animation is left alone; where it does not (WebKit, scaled sheet) the element is still outside
    // after two frames and the repair lands.
    if (behavior === 'auto') {
      nudgeScroller(el);
    } else {
      requestAnimationFrame(() => requestAnimationFrame(() => nudgeScroller(el)));
    }
    // (2026-12-31, the reviewer) THE SAME PROMISE ON EVERY ENGINE. WebKit does not reliably scroll a
    // nested overflow container for `scrollIntoView` when the sheet inside it is scaled, and the
    // mushaf's page wrap is exactly that: a scroller whose child carries a zoom transform. So the
    // arithmetic is done here as well, and only when the promise was not kept - if the element is
    // already inside its scroller this is a no-op, and where scrollIntoView worked the two agree.
  };

  /**
   * Scroll the element's own scroller just enough to show it, centred when it fits. Silent when the
   * element is already inside, so it can follow every attempt without moving a page twice.
   */
  const nudgeScroller = (el) => {
    let box = el.parentElement;
    while (box && box !== document.body) {
      const style = getComputedStyle(box);
      if (/(auto|scroll)/.test(style.overflowY) && box.scrollHeight > box.clientHeight + 1) break;
      box = box.parentElement;
    }
    if (!box || box === document.body) return;
    const rect = el.getBoundingClientRect();
    const bounds = box.getBoundingClientRect();
    if (rect.top >= bounds.top && rect.bottom <= bounds.bottom) return;
    const room = Math.max(0, (box.clientHeight - rect.height) / 2);
    const wanted = box.scrollTop + (rect.top - bounds.top) - room;
    box.scrollTop = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, wanted));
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
      escalated = false;
      return;
    }
    if (unsettled()) return;
    if (scrollInFlight) return;
    // (v5.17.336) Unchanged geometry is only a refusal once the scroller has had
    // a real chance to move. Three states, in order:
    //   1. the page moved since the attempt and came back to the same place - the
    //      scroller was asked and refused;
    //   2. the page never moved and the start window has passed - a smooth scroll
    //      the compositor never began, so ask again WITHOUT the animation;
    //   3. an instant scroll left the geometry identical - proof, and the end.
    if (lastAttempt !== null && key === lastAttempt) {
      const waited = performance.now() - attemptAt;
      if (movedSinceAttempt && waited >= SCROLL_SETTLE_MS) {
        stop({ reason: 'refused' });
        return;
      }
      if (!escalated && waited >= SCROLL_START_MS) {
        escalated = true;
        issue(el, 'auto');
        return;
      }
      if (escalated && waited >= INSTANT_PROOF_MS) {
        stop({ reason: 'refused' });
        return;
      }
      return;
    }
    escalated = false;
    issue(el, scrollBehavior());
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
    issue(el, scrollBehavior());
    if (focus) {
      try {
        const target =
          el.matches('[tabindex]') || el.tabIndex >= 0 ? el : el.querySelector('[tabindex]') || el;
        target.focus?.({ preventScroll: true });
      } catch {
        /* focus is best-effort; never let it break rendering */
      }
    }
    // issue() already marked the scroll in flight, so the first polls inside it
    // spend nothing and cannot be read as a refusal.
    interval = setInterval(schedule, 100);
  };

  arrivalTimer = setInterval(attempt, 100);
  requestAnimationFrame(attempt);

  return {
    stop: () => stop({ reason: 'caller' }),
    arrived: () => arrivedOnce,
  };
}
