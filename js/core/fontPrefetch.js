/**
 * js/app/fontPrefetch.js — fill the page-face cache AHEAD of the draw.
 *
 * (2026-12-30, Main, after the cold/warm measurement) The store already exists: sw.js serves
 * the page faces cache-first out of nur-mushaf-fonts-hafs-v2, and 5.17.394 shipped the opt-in
 * 94MB download of all 604. What was missing is timing. A face is fetched the first time a
 * page is drawn, so the first read of every page pays the network inside the reader's turn:
 * measured cold at 835/940/714ms for pages 540/539/541, with five long tasks up to 595ms and
 * a text-then-glyph re-draw - the page showing him one thing and then replacing it.
 *
 * So this module does not add a cache. It fetches the faces the reader is about to need while
 * he is reading the page he has, in the direction he is already travelling.
 *
 * THREE RULES, all Main's:
 *   1. WIDER IN THE DIRECTION OF TRAVEL. The swipe prepares two because that is what a swipe
 *      needs. The direction is a fact the app already knows, so several pages ahead are
 *      fetched during idle, and the two behind stay warm.
 *   2. NEVER SPEND HIS DATA QUIETLY. Four faces is most of a megabyte. saveData, a 2G-class
 *      connection, or a connection that has just struggled gets the page being drawn and
 *      nothing more - and the panel shows which mode it is in, so a page that is smooth and
 *      one that is not have their reason in the instrument rather than in someone's head.
 *   3. ORDER IS THE PROPERTY, NOT LATENCY. The trace line for a prefetch is written BEFORE
 *      the fetch starts, so a test can assert that the prefetch for a page began before the
 *      gesture that turned to it. A wall-clock number in that assertion would go red on a
 *      slow machine and teach nothing.
 */
import { traceRoute } from './methodTrace.js';

/**
 * THE FETCH IS INJECTED, not imported. This module sits in core/ because both the mushaf view
 * and the panel read it, and the layer rule forbids views from reaching into app/ - the same
 * rule that keeps a view from owning storage. The app layer wires the real fetcher once at
 * boot (js/app.js), so core stays free of app and app stays free of view.
 */
let ensureFace = null;
export function setFontPrefetchFetcher(fn) {
  ensureFace = typeof fn === 'function' ? fn : null;
}

/** How many pages ahead a good connection may fetch during idle. */
export const AHEAD_GOOD = 4;
export const AHEAD_MEDIUM = 2;
export const AHEAD_MINIMAL = 0;
/**
 * Two pages, for a connection the browser will not describe.
 *
 * (2026-12-31, Main, measured) ONE WAS NOTHING. The plan's first page is always the prepared
 * neighbour, which the swipe fetches on every connection class, so a one-page plan changed the
 * label and left the network identical: cold open of 540 then a turn to 541 requested 540, 539,
 * 541, 542 on BOTH 0-ahead and 1-ahead. The first page a prefetch can actually contribute is the
 * one AFTER the destination - dest+1 - so two is the smallest number that changes anything.
 */
export const AHEAD_UNKNOWN = 2;

/**
 * The plan for one page, as a pure function of the connection facts. Exported so the
 * decisions are testable without a browser.
 */
export function prefetchPlan(conn, direction = 1) {
  const facts = conn || {};
  if (facts.saveData === true) return { ahead: AHEAD_MINIMAL, reason: 'save-data' };
  const type = String(facts.effectiveType || '');
  if (type === 'slow-2g' || type === '2g') return { ahead: AHEAD_MINIMAL, reason: 'slow' };
  if (type === '3g') return { ahead: AHEAD_MEDIUM, reason: 'medium' };
  if (!type) {
    // (2026-12-31, verdict NO on cf1064da) UNKNOWN IS NOT GOOD. This used to return good/4
    // when the browser had no Network Information API - Safari, and every browser on iOS
    // including Chrome on iOS - so on those phones the data saver could never fire and the
    // panel printed "good" about a connection it had never measured. Measured with
    // navigator.connection deleted: six faces, about 1.2MB, and the panel saying good. A rule
    // that only works when we know the phone is not a rule, so unknown backs off to nothing
    // and says so.
    // (2026-12-31, Main, after the YES on 7bb64cf7) UNKNOWN MUST NOT MEAN NOTHING. Backing off
    // to zero made this release INERT ON EVERY IPHONE, where the browser reports no connection
    // at all. One page ahead costs the session nothing: that face is data the turn was going to
    // spend anyway unless he never turns, and it buys the whole point of the head on the
    // platform where it currently does nothing. One, never four, and the panel says why.
    return { ahead: AHEAD_UNKNOWN, reason: 'unknown' };
  }
  return { ahead: AHEAD_GOOD, reason: 'good' };
}

const connectionOf = () => {
  try {
    return typeof navigator !== 'undefined' ? navigator.connection || null : null;
  } catch {
    return null;
  }
};

/** The pages a reader is likely to reach next: ahead in the direction of travel. */
export function pagesAhead(page, direction, ahead, total) {
  const out = [];
  const step = direction < 0 ? -1 : 1;
  for (let i = 1; i <= ahead; i += 1) {
    const next = Number(page) + step * i;
    if (next < 1 || next > total) break;
    out.push(next);
  }
  return out;
}

let lastPlanned = '';

/**
 * Warm the faces the reader is about to need, during idle.
 *
 * `direction` is +1 for forward, -1 for backward, and 0 when it is not known - a cold open or a
 * jump. Zero plans NOTHING: there may be no turn coming, and that is the one case where "he was
 * going to spend that data anyway" is false.
 */
export function prefetchFacesAround(page, direction = 1, total = 604, conn = connectionOf()) {
  const current = Number(page);
  if (!Number.isFinite(current) || current < 1) return { pages: [], reason: 'no-page' };
  const plan = prefetchPlan(conn, direction);
  // (2026-12-31, the reviewer's condition) NO DIRECTION, NO PLAN. A cold open or a jump may have
  // no turn coming, and "he was going to spend that data anyway" is false in exactly that case.
  // The settle after a turn carries +1 or -1 and gets its pages then.
  const pages = direction === 0 ? [] : pagesAhead(current, direction, plan.ahead, total);
  const why = direction === 0 ? 'no-direction' : plan.reason;
  const key = `${current}:${pages.join(',')}`;
  // ONE LINE PER PLAN, not per render: the record is what he reads, and eight identical
  // lines say nothing the first one did not. The line still goes down BEFORE the work, so the
  // order of the record stays the order of the app.
  if (key !== lastPlanned) {
    traceRoute('prefetch', current, {
      pages: pages.join(',') || 'none',
      ahead: direction === 0 ? 0 : plan.ahead,
      why,
      // (2026-12-31, Main) A JUMP IS NOT A DIRECTION. If he used the page selector or a search
      // result, the last swipe's direction is not his direction - it is unknown, and the line
      // says so the way the connection does.
      dir: direction < 0 ? 'back' : direction > 0 ? 'forward' : 'unknown',
    });
    lastPlanned = key;
  }
  if (!pages.length) return { pages, reason: why };
  const run = () => {
    for (const next of pages) {
      // The fetcher memoises per page, so a page already in hand costs nothing.
      if (!ensureFace) continue;
      try {
        void Promise.resolve(ensureFace(next)).catch(() => {});
      } catch {
        /* a face that cannot be fetched is not a reason to break the turn */
      }
    }
  };
  // (2026-12-30, measured) NOT IDLE-ONLY. requestIdleCallback was the obvious place for this
  // and it never ran in time: the plan was made at 1419ms, the reader turned at ~3.5s, and the
  // face for the destination was still fetched inside the turn at 4508ms because the page's own
  // work starved every idle slot. So the work starts on a short timer instead - late enough to
  // stay out of the current draw, early enough to be in hand before the next gesture.
  setTimeout(run, 300);
  return { pages, reason: why };
}

/** For tests and the panel: the mode the app would prefetch in right now. */
export function prefetchMode(conn = connectionOf()) {
  return prefetchPlan(conn, 1).reason;
}
