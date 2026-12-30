/**
 * js/core/methodTrace.js — one line per method call, on the timing stream.
 *
 * (2026-12-30, Ahmed's own words) "اعمل الـ print lines الأول" — do the print
 * lines first. What he asked for, three times in one day, is not a page trace
 * and not a list of slow tasks: a line per METHOD, carrying the method's name,
 * when it was called, and how long it took, written by the app itself, switched
 * on from inside the app, readable on his own phone, and exportable so what he
 * sends is what is read.
 *
 * ONE STREAM, ONE EXPORT. Every line here goes through core/perf.js — the same
 * ring, the same snapshot, the same text export the panel shows and hands over.
 * A second logger would be a second instrument, and the reader would be looking
 * at a different record from the one he sent.
 *
 * COST WHEN THE SWITCH IS OFF: the clock is read twice and a boolean is asked.
 * No string is built, and perf.js drops the entry (a method call is not a slow
 * task), so a normal reader pays nothing but the two reads.
 *
 * A METHOD THAT THROWS STILL WRITES ITS LINE, with `failed=<reason>` in it. A
 * trace that goes quiet exactly when something breaks is worse than none: the
 * absence of a line has to mean the method did not run, and nothing else.
 */
import { perfMark, perfVerbose } from './perf.js';

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** `page=540 layer=glyph` — the small facts that identify what the call was for. */
function fields(extra) {
  if (!extra || typeof extra !== 'object') return '';
  return Object.keys(extra)
    .filter((key) => extra[key] !== undefined && extra[key] !== null)
    .map((key) => `${key}=${extra[key]}`)
    .join(' ');
}

/**
 * Record one finished call. Kept separate so the console line and the ring entry
 * are written from the same measurement and cannot disagree about the duration.
 */
function record(name, started, extra, failure, bare) {
  const ms = now() - started;
  const detail = { ...(extra || {}) };
  if (failure) detail.failed = failure;
  let entry = null;
  try {
    entry = perfMark(bare ? name : `method.${name}`, ms, detail);
  } catch {
    /* the trace must never be the thing that breaks the call */
  }
  if (perfVerbose()) {
    const text = `[method] ${name} dur=${ms.toFixed(1)}ms${fields(detail) ? ` ${fields(detail)}` : ''}`;
    try {
      if (typeof console !== 'undefined' && console.log) console.log(text);
    } catch {
      /* a console that refuses the line is not a reason to fail the call */
    }
  }
  return entry;
}

/**
 * ONE LINE PER STAGE OF A ROUTE, so a sequence can be read as one turn.
 *
 * (2026-12-30, Ahmed's own reason for wanting this) "you run the real test and
 * you read it and you know what happened, and what should have happened and
 * didn't, and what was happening and shouldn't have". That is a record of a
 * ROUTE, not a stopwatch: every stage carries its page, so the lines for one
 * turn can be read in order, and a stage that ran when it should not have is
 * marked `redundant=1` so a test can assert its absence.
 *
 * Kept only while the switch is on (a route line is not slow work, so the
 * off-path reader does not pay for it in the ring).
 */
export function traceRoute(stage, page, extra) {
  // A stage is an EVENT: it marks that the turn reached here, and it measures nothing. The
  // entry says `stage: 1` so the panel prints it without a duration instead of printing
  // 0ms - Main read a log where every draw said 0ms and the long task behind it carried the
  // real 120-170ms, and a zero that means "not measured" is the same lie as a check that
  // does not check.
  const detail = { route: 1, stage: 1, ...(extra || {}) };
  if (page !== undefined && page !== null) detail.page = Number(page);
  let entry = null;
  try {
    entry = perfMark(`route.${stage}`, 0, detail);
  } catch {
    /* the trace must never be the thing that breaks the turn */
  }
  if (perfVerbose()) {
    const text = `[route] ${stage}${fields(detail) ? ` ${fields(detail)}` : ''}`;
    try {
      if (typeof console !== 'undefined' && console.log) console.log(text);
    } catch {
      /* a console that refuses the line is not a reason to fail the turn */
    }
  }
  return entry;
}

/**
 * THE DRAW, AND WHETHER IT WAS A REPEAT.
 *
 * A page drawn twice in the same layer within a moment is the re-render the
 * reader cannot see and should not be paying for, so the second line carries
 * `redundant=1` and a test can assert its absence. A page drawn as text and then
 * as the print is the one-way move the face fix makes, and it is not marked.
 * The comparison is the two draws themselves - no timer that could disagree with
 * the line beside it.
 */
const drawnSeen = new Map();

export function traceDrawn(page, layer) {
  const at = now();
  const previous = drawnSeen.get(Number(page));
  const again = previous && previous.layer === layer && at - previous.at < 1500;
  drawnSeen.set(Number(page), { layer, at });
  // (2026-12-30, Main) THE DRAW IS MEASURED TO THE PAINT, NOT TO THE RETURN. This used to
  // write a stage line the moment the call returned, which is why every draw in his own log
  // read dur=0ms while the long task behind it carried the real 120-170ms - the number was
  // measuring the return, not the drawing.
  // (2026-12-30, verdict NO on 4491e343) NO METHOD PREFIX ON THIS ONE. record() names a line
  // `method.<name>`, which turned this into `method.route.drawn`: it moved a 220-302ms line
  // out of the mushaf group into the app group, where it won the Slowest headline, undoing
  // the one-voice-per-surface property three heads had built. The name stays `route.drawn`,
  // and the surface is CARRIED, so it can never again depend on a prefix.
  const finish = () =>
    record(
      'route.drawn',
      at,
      {
        // `route: 1` is what makes this line part of the turn: the route spec reads the turn
        // as the entries carrying it, and a draw outside that set is a draw the reader's own
        // turn cannot be read from. It was carried before the span went through the wrapper
        // and the wrapper dropped it.
        route: 1,
        screen: 'mushaf',
        page: Number(page),
        layer,
        ...(again ? { redundant: 1 } : {}),
      },
      null,
      true
    );
  if (typeof requestAnimationFrame === 'function') {
    // Two frames: the first ends the current task, the second lands after the paint the
    // reader is waiting for. The same signal the swipe uses to know a page is on screen.
    requestAnimationFrame(() => requestAnimationFrame(finish));
    return null;
  }
  return finish();
}

/** Start a span whose end is not a single statement (a chain, a loop, a stage). */
export function traceStart() {
  return now();
}

/** Finish a span opened with traceStart(), with the same line as every other. */
export function traceMark(name, started, extra, failure) {
  return record(name, started, extra, failure || null);
}

/** Time a synchronous method. Returns its result; rethrows its error after the line. */
export function traceSync(name, extra, fn) {
  const started = now();
  try {
    const out = fn();
    record(name, started, extra, null);
    return out;
  } catch (err) {
    record(name, started, extra, String((err && err.message) || err).slice(0, 120));
    throw err;
  }
}

/** Time an async method. The line is written when the promise settles, either way. */
export async function traceAsync(name, extra, fn) {
  const started = now();
  try {
    const out = await fn();
    record(name, started, extra, null);
    return out;
  } catch (err) {
    record(name, started, extra, String((err && err.message) || err).slice(0, 120));
    throw err;
  }
}

/**
 * Wrap a function so every call is timed under `name`. `context` may be a
 * function of the arguments, for the calls where the page or the surface is
 * only known from them.
 */
export function traced(name, fn, context) {
  const wrapped = function tracedCall(...args) {
    const extra = typeof context === 'function' ? context(...args) : context;
    const started = now();
    let out;
    try {
      out = fn.apply(this, args);
    } catch (err) {
      record(name, started, extra, String((err && err.message) || err).slice(0, 120));
      throw err;
    }
    if (out && typeof out.then === 'function') {
      return out.then(
        (value) => {
          record(name, started, extra, null);
          return value;
        },
        (err) => {
          record(name, started, extra, String((err && err.message) || err).slice(0, 120));
          throw err;
        }
      );
    }
    record(name, started, extra, null);
    return out;
  };
  return wrapped;
}
