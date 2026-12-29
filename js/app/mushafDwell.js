/**
 * app/mushafDwell.js — a page is credited when it has been READ, not when it
 * has loaded.
 *
 * (2026-12-29, Main's ruling of 28 December) Until this file existed the credit
 * lived in the load path: js/app/lazyData.js dispatched markMushafPageVisited
 * for every page whose data arrived, so opening page 1 for two seconds gave a
 * reader a page read, an active day and a streak of one. That is the class the
 * app must never fail at - a reader looking at his own record being told
 * something he did not do.
 *
 * THE RULE, one event and one rule everywhere it is counted: a page is credited
 * after FIFTEEN SECONDS of visible time on it, or on a scroll within it,
 * whichever comes first. A page opened and left credits nothing: not a page, not
 * a day, not a streak, not a second of reading time. Visible time only, so a
 * page left open overnight is not a night of reading. Everything derived from
 * the credit - "days with something logged", active days, both streaks - starts
 * from this one event.
 *
 * Fifteen seconds is deliberate: a fifteen-line page takes a reader a minute or
 * more, so it cannot over-credit a real reader, and it is far above a glance.
 * If it ever over-credits on short pages the number changes here, once.
 */
import { VIEWS } from '../core/config.js';
import { actions, store } from '../core/state.js';

export const MUSHAF_DWELL_MS = 15000;

const dwell = {
  pages: [],
  since: null, // ms when the current set became visible, null while paused
  accumulated: 0, // visible ms banked before the last pause
  timer: null,
  listener: null,
};

const at = (ms) => (Number.isFinite(ms) ? ms : Date.now());
const visible = () =>
  typeof document === 'undefined' || !document.visibilityState
    ? true
    : document.visibilityState !== 'hidden';

/** Visible time on the current page set, in ms. */
export function dwellElapsedMs(nowMs) {
  const t = at(nowMs);
  return dwell.accumulated + (dwell.since != null ? Math.max(0, t - dwell.since) : 0);
}

function clearTimer() {
  if (dwell.timer) {
    clearTimeout(dwell.timer);
    dwell.timer = null;
  }
}

function resetSet() {
  dwell.pages = [];
  dwell.since = null;
  dwell.accumulated = 0;
  clearTimer();
}

/** Dispatch the credit for the current set, once per page, and tell the
 *  listener (the khatma milestone lives there). Returns how many were credited. */
function credit() {
  if (!dwell.pages.length) return 0;
  const pages = dwell.pages.slice();
  const before = Object.keys(store.getState().mushafPagesRead || {}).length;
  const read = store.getState().mushafPagesRead || {};
  let credited = 0;
  for (const page of pages) {
    const key = String(page);
    if (read[key]) continue;
    store.dispatch(actions.markMushafPageVisited(key));
    credited += 1;
  }
  resetSet();
  if (credited && dwell.listener) {
    const after = Object.keys(store.getState().mushafPagesRead || {}).length;
    try {
      dwell.listener({ pages, credited, before, after });
    } catch {
      /* a listener must never break the reader */
    }
  }
  return credited;
}

function creditIfDue(nowMs) {
  if (dwellElapsedMs(nowMs) >= MUSHAF_DWELL_MS) return credit();
  return 0;
}

function arm(nowMs) {
  clearTimer();
  if (!dwell.pages.length || dwell.since == null) return;
  const left = MUSHAF_DWELL_MS - dwellElapsedMs(nowMs);
  if (left <= 0) {
    credit();
    return;
  }
  if (typeof setTimeout !== 'function') return;
  dwell.timer = setTimeout(() => {
    dwell.timer = null;
    creditIfDue();
  }, left);
}

/** The reader is now looking at these pages. Called when a page has been
 *  rendered, never as a proxy for having read it. */
export function noteMushafPagesShown(pages, nowMs) {
  const next = (pages || []).map(String).filter(Boolean);
  if (!next.length) return;
  const same = next.length === dwell.pages.length && next.every((p, i) => p === dwell.pages[i]);
  if (same) {
    // Re-noted (a re-render of the same spread): the dwell keeps running, it
    // does not restart - otherwise a page that re-renders every ten seconds
    // would never be credited.
    if (dwell.since == null && visible()) {
      dwell.since = at(nowMs);
      arm(nowMs);
    }
    return;
  }
  creditIfDue(nowMs);
  dwell.pages = next;
  dwell.accumulated = 0;
  dwell.since = visible() ? at(nowMs) : null;
  arm(nowMs);
}

/** A scroll inside the page is the other half of the rule: it credits at once. */
export function noteMushafScroll() {
  if (!dwell.pages.length) return 0;
  return credit();
}

/** The tab went away: bank nothing but stop the clock. */
export function pauseMushafDwell(nowMs) {
  if (dwell.since == null) return;
  dwell.accumulated = dwellElapsedMs(nowMs);
  dwell.since = null;
  clearTimer();
}

/** The tab came back: the clock resumes where it stopped. */
export function resumeMushafDwell(nowMs) {
  if (!dwell.pages.length || dwell.since != null || !visible()) return;
  dwell.since = at(nowMs);
  arm(nowMs);
}

/** Leaving the reader (pagehide, navigation away): credit only if the dwell was
 *  actually reached, then forget the set. */
export function flushMushafDwell(nowMs) {
  creditIfDue(nowMs);
  resetSet();
}

/** Store subscriber hook: navigation away from the mushaf ends the dwell. */
export function syncMushafDwell(state, action) {
  if (!action || action.type !== 'NAVIGATE') return;
  if (state.activeView === VIEWS.MUSHAF) return;
  flushMushafDwell();
}

/** Register the milestone listener (lazyData's khatma toast and chime). */
export function setMushafDwellListener(fn) {
  dwell.listener = typeof fn === 'function' ? fn : null;
}

/** Test hook. */
export function _resetMushafDwellForTests() {
  resetSet();
  dwell.listener = null;
}
