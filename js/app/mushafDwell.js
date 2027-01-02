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
 *
 * (2026-12-29, reviewer's measurement) THE SCROLL HALF IS KEPT, THE CARD DOES NOT
 * PROMISE IT. Where the page opens - fullscreen, fitted - nothing scrolls: the
 * document is exactly one viewport and the reader turns pages instead, so a real
 * wheel credits nothing. The scroll that DOES happen is in the zoomed reader
 * (manual fit), where the column scrolls inside the sheet; that reader has moved
 * through the page and is credited at once. The listener stays for that case, and
 * the note to the reader says only the time clause, because that is the clause
 * true in the state the page opens in.
 *
 * AND THE CLOCK IS THE SAME EVENT. The credit is what starts the reading timer
 * (js/app/readingTimer.js, unlockReadingClock): a glance banks no second, creates
 * no day and starts no streak.
 */
import { VIEWS } from '../core/config.js';
import { actions, store } from '../core/state.js';
import { unlockReadingClock } from './readingTimer.js';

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
  // The same event starts the reading clock: until a page has been credited, a
  // glance in the reader banks no second and creates no day.
  // The visible time on the credited page set is the reader's reading time, so the clock starts with
  // it banked rather than from zero: a reader who sat seventeen seconds is credited seventeen.
  const visibleMs = dwellElapsedMs();
  unlockReadingClock(Date.now(), visibleMs);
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

/**
 * (2026-12-29) ARM WHEN THE PAGE IS DRAWN, NOT WHEN ITS DATA RESOLVES.
 *
 * The arming used to sit at the end of the load path in lazyData, so on a cold
 * slow link the fifteen seconds started before the reader had seen a letter of
 * type - the credit could land for a page he had not yet been shown. The
 * renderer calls this after it has committed the mushaf view; the double frame
 * waits for the paint, and the pages it reads are the ones actually on screen,
 * not the ones that were fetched.
 */
export function noteMushafDrawn() {
  if (typeof document === 'undefined' || !document.querySelector) return;
  const read = () => {
    // (2026-12-30) THE PREPARED DRAG STAGE IS NOT A PAGE THE READER TURNED TO.
    // mushafSwipe keeps the next gesture's pages in a hidden inert stage inside
    // body; its pages carry data-page and would be credited as reading time.
    const nodes = [
      ...document.querySelectorAll('#main .view--mushaf .mushaf-page[data-page]'),
    ].filter((node) => !node.closest('.mushaf-drag-prepared'));
    const pages = [];
    for (const node of nodes) {
      // A pending sheet holds its place but draws no type: it is not a page the
      // reader can be reading yet.
      if (node.classList.contains('mushaf-page--pending')) continue;
      const page = node.getAttribute('data-page');
      if (page && !pages.includes(page)) pages.push(page);
    }
    return pages;
  };
  const raf =
    typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 0);
  raf(() =>
    raf(() => {
      const pages = read();
      if (pages.length) noteMushafPagesShown(pages);
    })
  );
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
