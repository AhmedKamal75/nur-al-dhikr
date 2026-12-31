/**
 * js/core/pageTrace.js — one greppable line per printed page, behind the switch.
 *
 * (2026-12-30, Ahmed's own words) "The app does not know it is wrong - you and
 * the console are what bring these out." He is right, and it is the fault under
 * the fault: the page drew the font's inventory and carried on, and nothing in
 * the app noticed. These lines are the app noticing.
 *
 * WHAT A LINE CARRIES, for every printed page the reader opens:
 *   page=<n>        which page
 *   face=loaded|absent  whether its face was usable when the page was drawn
 *   layer=glyph|text    which layer the reader is looking at
 *   at=<ms>         when, on the same clock the timing log uses
 *
 * The pair is the diagnosis: `layer=glyph face=absent` is the state that drew
 * the inventory, and it must never appear. `face-arrived` says the page swapped
 * from text to print, which is the one-way move the fix makes.
 *
 * (2026-12-31, Main's ruling) THE DRAW LINE IS NOT BEHIND THE SWITCH. Every other
 * line here still is. One line per page render is nothing next to a font fetch, a
 * reader never opens a console so it costs him nothing he can feel, and he asked
 * for this three times - and the switch has no visible home in the app, so a line
 * behind it is a line he does not have. The half he asked for that this does NOT
 * solve is reading it on his own phone: that is the debug mode, and the page line
 * is the first thing it should surface. Not solved in this file.
 *
 * WHAT THE DRAW LINE ADDS (2026-12-31): face-in, the time from the request for the
 * face to the face being usable; draw-in, the time from that to this draw; and
 * face-src=cached|fetched|unknown from the face request's own transferSize. A
 * field with no measurement behind it is left out rather than printed as zero,
 * and "unknown" is printed rather than a guess at cached.
 */
import { perfMark, perfVerbose } from './perf.js';

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

// page -> { requestedAt, arrivedAt, source }. One entry per page for the session;
// the first request keeps its timestamp so a retry does not restart the clock.
const faceFacts = new Map();

/** The moment the reader asked for this page's face. */
export function noteFaceRequest(page) {
  const key = Number(page);
  if (!Number.isFinite(key) || key < 1) return;
  const prev = faceFacts.get(key) || {};
  if (prev.requestedAt) return;
  faceFacts.set(key, { ...prev, requestedAt: now() });
}

/** The moment the face became usable, and whether the bytes came from cache. */
export function noteFaceArrival(page, url) {
  const key = Number(page);
  if (!Number.isFinite(key) || key < 1) return;
  const prev = faceFacts.get(key) || {};
  faceFacts.set(key, { ...prev, arrivedAt: now(), source: faceSource(url) });
}

// transferSize is the one field the browser gives us that separates a cached body
// from a fetched one: 0 means it did not come off the network. No entry at all
// means we do not know, and that is what the line says.
function faceSource(url) {
  try {
    if (typeof performance === 'undefined' || !performance.getEntriesByName) return 'unknown';
    const entry = performance.getEntriesByName(url)[0];
    if (!entry || typeof entry.transferSize !== 'number') return 'unknown';
    return entry.transferSize === 0 ? 'cached' : 'fetched';
  } catch {
    return 'unknown';
  }
}

/** The face fields for a draw happening now. Absent measurements are omitted. */
export function faceFields(page, drawnAt) {
  const fact = faceFacts.get(Number(page));
  if (!fact || !fact.requestedAt) return { 'face-src': 'unknown' };
  if (!fact.arrivedAt) return { 'face-src': fact.source || 'unknown' };
  return {
    'face-in': Math.round(fact.arrivedAt - fact.requestedAt),
    'draw-in': Math.round(drawnAt - fact.arrivedAt),
    'face-src': fact.source || 'unknown',
  };
}

/** For tests and for the debug panel: what we know about one page's face. */
export function faceFactOf(page) {
  return faceFacts.get(Number(page)) || null;
}

export function resetFaceFacts() {
  faceFacts.clear();
}

function line(name, fields) {
  const parts = Object.keys(fields).map((k) => `${k}=${fields[k]}`);
  return `[mushaf-page] ${name} ${parts.join(' ')} at=${Math.round(now())}`;
}

/** One line per printed-page draw, and the same entry in the timing buffer. */
export function tracePage(event, page, fields = {}) {
  const drawnAt = now();
  const fields_ =
    event === 'draw'
      ? { page: Number(page), ...fields, ...faceFields(page, drawnAt) }
      : { page: Number(page), ...fields };
  const verbose = perfVerbose();
  try {
    // (2026-12-30, Main, on his own phone) A ZERO THAT MEANS "NOT MEASURED" MUST NOT PRINT AS
    // A ZERO THAT MEANS "FREE". Every mushaf.page.* line printed dur=0ms and the real cost
    // landed in the long task behind it, so the log told him the drawing was free. These are
    // events, not durations, and they now say so: `stage: 1` renders without a duration.
    perfMark(`mushaf.page.${event}`, 0, { ...fields_, stage: 1 }, 'app');
  } catch {
    /* the trace must never be the thing that breaks the page */
  }
  // (2026-12-31) The draw line is the reader's line and prints always; everything
  // else stays behind the switch.
  if (!verbose && event !== 'draw') return null;
  const text = line(event, fields_);
  try {
    if (typeof console !== 'undefined' && console.log) console.log(text);
  } catch {
    /* a console that refuses the line is not a reason to fail a render */
  }
  return text;
}

/** The face's own arrival, kept out of the page's draw so the two can be compared. */
export function traceFace(event, page, fields = {}) {
  return tracePage(event, page, fields);
}
