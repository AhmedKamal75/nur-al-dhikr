/**
 * app/readingTimer.js — the reading session timer. While the person sits in
 * the Qur'an or Mushaf readers, wall-clock seconds accumulate into today's
 * statistics entry (`dailyHistory[key].readingSec`), shown on the Statistics
 * view. Pure-local, zero network, and honest about its limits: backgrounded
 * tabs freeze timers, so time is only counted while the page is visible and
 * flushed on navigation / tab-hide / pagehide (anything unflushed by a
 * hard crash is simply not counted, never estimated).
 */

import { rt } from './rt.js';
import { VIEWS } from '../core/config.js';
import { actions, store } from '../core/state.js';

const READING_VIEWS = new Set([VIEWS.QURAN, VIEWS.MUSHAF]);

/** Is this a reading view whose time counts? Pure (unit-tested). */
export function isReadingView(view) {
  return READING_VIEWS.has(view);
}

/** Whole seconds between two timestamps, never negative. Pure. */
export function elapsedSeconds(sinceMs, nowMs) {
  const d = Math.floor((Number(nowMs) - Number(sinceMs)) / 1000);
  return Number.isFinite(d) && d > 0 ? d : 0;
}

/** Flush the open reading stretch into today's statistics (no-op when idle
 *  or under a second). Called on navigation-away, tab-hide, and pagehide. */
export function flushReading(nowMs = Date.now()) {
  if (rt.readingSince == null) return 0;
  const secs = elapsedSeconds(rt.readingSince, nowMs);
  rt.readingSince = null;
  if (secs < 1) return 0;
  store.dispatch(actions.addReadingSeconds(secs));
  return secs;
}

/**
 * (2026-12-29) THE SAME FIFTEEN SECONDS IN THE CLASSIC READER.
 *
 * Main's extension, the same day: "a rule that holds on one screen and not the
 * other is not a rule - it is a fix with a hole in it, and the hole is where the
 * same lie shows up next." The Qur'an reader has no page credit to gate on
 * (markMushafPageVisited is the mushaf's own event), so its dwell is time on the
 * screen: fifteen visible seconds before the first second banks. A glance there
 * creates no day and no streak either.
 *
 * The mushaf keeps its own dwell in js/app/mushafDwell.js, measured on the page
 * (and on a scroll within it, which the classic reader has no equivalent of);
 * this gate is the same number applied to the one surface that has no page.
 */
export const READING_DWELL_MS = 15000;

const gate = { since: null, accumulated: 0, timer: null };
const gateAt = (ms) => (Number.isFinite(ms) ? ms : Date.now());
const gateVisible = () =>
  typeof document === 'undefined' || !document.visibilityState
    ? true
    : document.visibilityState !== 'hidden';

/** Visible time on the reader before the clock may start, in ms. */
export function readingGateElapsedMs(nowMs) {
  const t = gateAt(nowMs);
  return gate.accumulated + (gate.since != null ? Math.max(0, t - gate.since) : 0);
}

function clearGateTimer() {
  if (gate.timer) {
    clearTimeout(gate.timer);
    gate.timer = null;
  }
}

function clearGate() {
  gate.since = null;
  gate.accumulated = 0;
  clearGateTimer();
}

/** The gate has run: the reader has been here long enough to be reading. */
export function checkReadingDwell(nowMs) {
  if (rt.readingSince != null) return false;
  const visibleMs = readingGateElapsedMs(nowMs);
  if (visibleMs < READING_DWELL_MS) return false;
  clearGate();
  // The visible time that opened the gate is banked with it: the gate answers whether this reader is
  // reading, and the clock counts what he spent getting there.
  return unlockReadingClock(gateAt(nowMs), visibleMs);
}

function armGate(nowMs) {
  clearGateTimer();
  if (gate.since == null || rt.readingSince != null) return;
  const left = READING_DWELL_MS - readingGateElapsedMs(nowMs);
  if (left <= 0) {
    checkReadingDwell(nowMs);
    return;
  }
  if (typeof setTimeout !== 'function') return;
  gate.timer = setTimeout(() => {
    gate.timer = null;
    checkReadingDwell();
  }, left);
}

/** Start (or keep) the gate for a reader who has just arrived. */
function openGate(nowMs) {
  if (rt.readingSince != null) return;
  if (gate.since == null) {
    if (!gateVisible()) return;
    gate.since = gateAt(nowMs);
  }
  armGate(nowMs);
}

/** The tab went away: the gate stops with the clock. */
export function pauseReadingGate(nowMs) {
  if (gate.since == null) return;
  gate.accumulated = readingGateElapsedMs(nowMs);
  gate.since = null;
  clearGateTimer();
}

/** The tab came back: the gate resumes where it stopped. */
export function resumeReadingGate(nowMs) {
  if (gate.since != null || rt.readingSince != null) return;
  if (!isReadingView(store.getState().activeView)) return;
  if (!gateVisible()) return;
  gate.since = gateAt(nowMs);
  armGate(nowMs);
}

/**
 * Visibility in one call: hidden banks the open stretch and stops the gate,
 * visible resumes it. boot.js calls this on visibilitychange.
 */
export function syncReadingVisibility(nowMs) {
  if (!gateVisible()) {
    flushReading(gateAt(nowMs));
    pauseReadingGate(nowMs);
    return 0;
  }
  resumeReadingGate(nowMs);
  return 0;
}

/**
 * (2026-12-29) THE CLOCK STARTS AT THE CREDIT, NOT AT THE DOOR.
 *
 * Main's ruling of 28 December puts ONE event behind every figure the reader is
 * shown, and the reviewer measured the half that was still missing at 1fd63ad8:
 * a two-second glance at the mushaf banked two reading seconds, which made a
 * day, an active day and a streak of one, and wrote a data row into the CSV
 * export while the Statistics view said "Nothing to summarize yet".
 *
 * So entering the MUSHAF no longer starts this clock. js/app/mushafDwell.js
 * starts it when the page is credited — the same fifteen seconds of visible
 * time, the same one event — and until that credit no second is banked, no day
 * exists and nothing derives from a glance. A reader who has demonstrably read
 * one page is reading, so from that moment the clock runs normally.
 *
 * The classic Qur'an reader is deliberately unchanged: it has no page credit to
 * gate on (markMushafPageVisited is the mushaf's own event), so its clock still
 * starts on entry. Extending the dwell to it is a product decision, not a fix.
 */
export function unlockReadingClock(nowMs = Date.now(), preDwellVisibleMs = 0) {
  if (rt.readingSince != null) return false;
  if (!isReadingView(store.getState().activeView)) return false;
  clearGate();
  rt.readingSince = nowMs;
  // (2027-01-01, Main) THE DWELL DECIDES WHETHER TO CREDIT, NOT WHAT TO CREDIT. The clock used to
  // start at the moment the dwell completed, so seventeen visible seconds banked two and the reader
  // was told "1s" in his own record. The gate's answer is yes or no; the seconds it counts are the
  // visible ones, all of them, so the stretch that opened the gate is banked here and the clock runs
  // on from now. Two seconds still credits nothing, because the gate never opens.
  const preSecs = Math.floor(Math.max(0, Number(preDwellVisibleMs) || 0) / 1000);
  if (preSecs >= 1) store.dispatch(actions.addReadingSeconds(preSecs));
  return true;
}

/**
 * Track the timer across navigation: entering a reading view starts (or
 * keeps) the clock; leaving one flushes. Runs from the store subscriber —
 * same-view param changes (surah turns, page flips) never disturb it.
 *
 * (2026-12-31, the reviewer) WHAT A WRONG CLOCK BUYS, said out loud: `now` is the instant the reader
 * arrived, and openGate starts the dwell from it. A caller that passes a time 15 seconds or more in
 * the past credits the dwell at once - the gate is satisfied before the reader has been on the screen
 * at all - so only a test, which is choosing the instant deliberately, may pass one. Every production
 * call site passes two arguments and lets the default read the clock. This is a seam for measurement,
 * not a way to skip the wait.
 */
export function syncReadingTimer(state, action, now = Date.now()) {
  if (!action || action.type !== 'NAVIGATE') return;
  if (isReadingView(action.view)) {
    // (2026-12-29) the mushaf's clock is unlocked by the page dwell, not by
    // arriving — see unlockReadingClock above.
    if (action.view === VIEWS.MUSHAF) return;
    // The classic reader has no page to dwell on, so the same fifteen seconds
    // is measured on the screen: arriving opens the gate, it does not start the
    // clock.
    //
    // (2026-12-31, Main) THE CLOCK IS PASSED IN, NOT READ AGAIN. This read the clock a second time -
    // once here, and once more inside openGate through gateAt - so the gate's start was a different
    // instant from the caller's. A test that measured the fifteen-second boundary from its own clock
    // read was therefore asserting that no time passed between two statements, which is true on an
    // idle box and false in a 243-file batch: tests/readingTimer.test.js failed only in a batch, and
    // only by the millisecond or two those statements took. Two clock reads where one will do is the
    // same fault as measuring something other than the thing you are doing; with the time passed in,
    // the caller's instant IS the gate's start and the assumption does not exist to be tolerated.
    openGate(now);
    return;
  }
  flushReading();
  clearGate();
}

/** Test hook: read/reset the open stretch without touching the store. */
export function _readingSinceForTests() {
  return rt.readingSince;
}
