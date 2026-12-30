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
 * COST WHEN THE SWITCH IS OFF: one string is not built. The check comes first,
 * so a normal reader pays a boolean per page.
 */
import { perfMark, perfVerbose } from './perf.js';

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function line(name, fields) {
  const parts = Object.keys(fields).map((k) => `${k}=${fields[k]}`);
  return `[mushaf-page] ${name} ${parts.join(' ')} at=${Math.round(now())}`;
}

/** One line per printed-page draw, and the same entry in the timing buffer. */
export function tracePage(event, page, fields = {}) {
  const fields_ = { page: Number(page), ...fields };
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
  if (!verbose) return null;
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
