/**
 * js/core/perf.js — the instrument the app and the tests share.
 *
 * WHY THIS EXISTS. On 30 December a reader said the mushaf page "must move
 * with my hand" and that the next page "doesn't come until I wait a couple of
 * seconds". Every number about that was measured from outside the app, with a
 * browser harness on a machine that was not his, and the honest answer to "did
 * you do what I do - print lines with timestamps and method names?" was no.
 *
 * So the timing lives here, in the shipped code, and both ends read it:
 *
 *  - the app records it on his phone and shows it in the debug panel;
 *  - a test or a harness reads the SAME buffer through `window.__nurPerf`,
 *    whether or not the debug switch is on.
 *
 * Two counters measuring the same gesture is how a morning gets spent arguing
 * about whose number is true. There is one.
 *
 * WHAT IT COSTS WHEN NOTHING IS HAPPENING. With the switch off a mark is one
 * boolean and a return: nothing is allocated, nothing is pushed, and the
 * session's `slowest` is not written. The clock reads happen at the CALL SITE,
 * where the timing is taken, and they are the only cost a reader pays. (This
 * paragraph used to claim the same thing while the body built the entry, spread
 * `extra`, re-spread `slowest` and pushed anything over ALWAYS_MS - measured at
 * 0.281us a call, and it could name a slow operation the reader never switched
 * on. The reviewer checked it. An ERROR mark is kept either way, because a fault
 * the reader did not ask to reproduce is still evidence.) The ring is bounded,
 * so it cannot grow without limit.
 *
 * NAMES ARE REAL FUNCTION NAMES, written at the call site: `mushafSwipe.paint`,
 * `mushafSwipe.surfaces`. A hand-written label that is not the name of the
 * function it measures is worse than no label, because it reads like evidence.
 */

/**
 * How many entries the ring holds. Oldest fall out; the count is reported.
 *
 * (2027-01-01, the owner's swipe log) 400 WAS TOO SMALL AND IT DROPPED SILENTLY. His
 * session ended with `kept 400/400  dropped 464` - more than half the marks were gone,
 * and the line that says so sits under the numbers where he had to scroll to find it.
 * A ring that drops is a ring whose evidence is missing at exactly the moment he is
 * asked to send it, so the cap is raised and the drop count is printed at the top of
 * the panel rather than in the export header alone.
 */
const CAPACITY = 2000;
/**
 * Kept even with the switch off.
 *
 * 100ms, not 500: a 120ms long task is the band that reads as jank rather than
 * as a freeze, and it is the band he will look for after a bad page turn. With
 * 500 the panel showed nothing and he would conclude the app was fine.
 */
const ALWAYS_MS = 100;
/* The band a reader feels. A `main.longtask` mark carries `always`, so a stall in
   this band is kept even with the switch off - that is what ALWAYS_MS means, and
   it is used again below rather than left as a comment about a dead constant. */

const buffer = [];
let verbose = false;
let dropped = 0;
let slowest = null;
let installed = false;
let last = null;

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const bootAt = now();

function push(entry) {
  buffer.push(entry);
  if (buffer.length > CAPACITY) {
    buffer.shift();
    dropped += 1;
  }
  return entry;
}

/** Turn the verbose record on or off. Off by default; costs nothing off. */
export function perfSetVerbose(on) {
  verbose = Boolean(on);
  return verbose;
}

export function perfVerbose() {
  return verbose;
}

/** Milliseconds since this module loaded: the clock every entry is stamped on. */
export function perfBootMs() {
  return Math.round(now() - bootAt);
}

/**
 * Record one operation.
 *
 * @param {string} name the function that did the work, as written in the source
 * @param {number} ms   how long it took
 * @param {object} [extra] small facts: counts, page numbers, what was built
 */
export function perfMark(name, ms, extra, source = 'app') {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return null;
  // THE SWITCH GATES THE WHOLE PATH, and this used to be a lie: the body built
  // the entry, spread `extra`, assigned `last`, re-spread `slowest` and pushed
  // anything over ALWAYS_MS even with the switch off. Measured at 0.281us a call
  // against 1.3ms for 200k no-ops, and worse than the cost, the slowest was
  // written off-path - so the panel could name work the reader never switched
  // on. Now nothing is allocated, nothing is pushed and `slowest` is untouched
  // unless the switch is on. An ERROR is the one exception: `always` marks a
  // fault the reader did not ask to reproduce, and it is kept either way.
  const always = Boolean(extra && extra.always);
  if (!verbose && !always) return null;
  const entry = {
    at: Math.round(now() - bootAt),
    name: String(name),
    ms: Math.round(ms),
    source: source === 'harness' ? 'harness' : 'app',
  };
  // Every kept mark advances `last`: the long-task label is a claim about what
  // was running, and with the switch off nothing is kept, so it claims nothing.
  last = entry;
  if (extra && typeof extra === 'object') {
    for (const [key, value] of Object.entries(extra)) {
      if (key === 'always' || value === undefined || value === null) continue;
      entry[key] = typeof value === 'object' ? String(value) : value;
    }
  }
  // The slowest is a statement about time, so only timed work competes for it:
  // an error mark (0ms, always kept) must not become the headline.
  // (2026-12-30, Main's NO on 6bcc0a1b) THE HEADLINE MUST BE ABLE TO BE THE STALL. `!always`
  // was here to keep a 0ms error mark off the slowest line, but `ms > 0` already does that,
  // and since the long-task fix every felt stall carries `always: true` - so the one line a
  // reader most needs as the headline was the one line excluded from it. Measured on the
  // head before this fix: a 151ms main.longtask kept, and the panel's "Slowest" reading
  // 13ms render.library above it. The panel contradicted itself in its own screenshot.
  if (ms > 0 && (!slowest || entry.ms > slowest.ms)) slowest = { ...entry };
  return push(entry);
}

/**
 * ACCEPT ONE LINE THAT ARRIVED FROM ANOTHER THREAD (2026-12-30, the transport head).
 *
 * A worker's work is invisible to a main-thread trace, so a line it writes is carried here
 * over js/core/traceChannel.js and pushed into the same ring - one stream, one export, one
 * snapshot. The entry keeps `source: 'channel'` and the channel's id, which is what the
 * panel reads to say which channels have arrived this session; the session token is NOT
 * stored, because the token is the mark and not a fact about the work.
 *
 * The switch gates this exactly as it gates everything else: with the log off, nothing is
 * kept and the panel claims nothing.
 */
let traceToken = null;

/**
 * THE RING REMEMBERS THE SESSION'S TOKEN, so the gate is here and not only at the
 * subscription. Main's third mutant: the page writing a line that carries the worker's NAME
 * must not make the worker look traced. A line with no token, or another session's, is not
 * accepted - the marker alone buys nothing.
 */
export function perfSetTraceToken(token) {
  traceToken = token ? String(token) : null;
}

export function perfIngest(line) {
  if (!line || typeof line !== 'object') return null;
  if (!line.channel || !line.name) return null;
  if (!traceToken || String(line.token) !== traceToken) return null;
  if (!verbose) return null;
  const entry = {
    at: Math.round(now() - bootAt),
    name: String(line.name),
    ms: Math.round(Number(line.ms) || 0),
    source: 'channel',
    channel: String(line.channel),
  };
  for (const [key, value] of Object.entries(line)) {
    if (['token', 'channel', 'name', 'ms', 'at'].includes(key)) continue;
    if (value === undefined || value === null || typeof value === 'object') continue;
    entry[key] = value;
  }
  last = entry;
  if (entry.ms > 0 && (!slowest || entry.ms > slowest.ms)) slowest = { ...entry };
  return push(entry);
}

/**
 * Time a block. Returns the function to call when the block ends.
 *
 *   const end = perfSpan('mushafSwipe.surfaces');
 *   ... work ...
 *   end({ built: 'incoming' });
 */
export function perfSpan(name, extra) {
  const started = now();
  let done = false;
  return (more) => {
    if (done) return null;
    done = true;
    return perfMark(name, now() - started, { ...extra, ...more });
  };
}

/** The ring, oldest first. Copied, so a caller cannot mutate the record. */
export function perfBuffer() {
  return buffer.map((entry) => ({ ...entry }));
}

/**
 * THE CONTRACT: everything worth knowing about this session, in one object.
 *
 * A caller reads `snapshot()` and nothing else. The ring rotates, so the slowest
 * operation can be older than the oldest entry; reading the buffer alone would
 * miss it. One read surface, so there is no wrong one to read from.
 */
export function perfSnapshot() {
  return {
    version: 1,
    bootMs: perfBootMs(),
    verbose,
    capacity: CAPACITY,
    kept: buffer.length,
    dropped,
    slowest: slowest ? { ...slowest } : null,
    entries: perfBuffer(),
  };
}

/**
 * The whole record as text a reader can send. This is the point of the
 * exercise: he taps one button after a bad moment and the evidence is there,
 * whether or not the switch was ever on.
 */
export function perfExport() {
  const snapshot = perfSnapshot();
  const lines = [
    `nur-al-dhikr perf v${snapshot.version}`,
    `boot ${snapshot.bootMs}ms  verbose ${snapshot.verbose}  kept ${snapshot.kept}/${snapshot.capacity}  dropped ${snapshot.dropped}`,
    snapshot.slowest
      ? `slowest ${snapshot.slowest.name} ${snapshot.slowest.ms}ms at ${snapshot.slowest.at}ms`
      : 'slowest none',
    'at(ms)  ms   name  detail',
  ];
  for (const entry of snapshot.entries) {
    const detail = Object.entries(entry)
      .filter(([key]) => !['at', 'ms', 'name'].includes(key))
      .map(([key, value]) => `${key}=${value}`)
      .join(' ');
    // (2026-12-30, verdict NO on 4491e343) THE EXPORT MUST NOT PRINT THE ZERO EITHER. The
    // panel was right and the raw record was not: a stage measures nothing, so the ms column
    // says `stage` instead of 0. He pastes this record; it is the artifact, and the panel and
    // the export may not disagree about whether a line has a duration.
    const msColumn = entry.stage ? 'stage' : String(entry.ms);
    lines.push(
      `${String(entry.at).padStart(7)} ${msColumn.padStart(5)}  ${entry.name}${detail ? `  ${detail}` : ''}`
    );
  }
  return lines.join('\n');
}

export function perfReset() {
  buffer.length = 0;
  dropped = 0;
  slowest = null;
  last = null;
}

/**
 * Install the always-on layer: errors, unhandled rejections, and main-thread
 * tasks long enough to be felt. Idempotent; safe in a worker or a test.
 */
export function perfInstall(target) {
  const scope = target || (typeof window !== 'undefined' ? window : null);
  if (!scope || typeof scope.addEventListener !== 'function') return false;
  const first = !installed;
  installed = true;
  if (first) {
    scope.addEventListener('error', (event) => {
      perfMark('window.error', 0, {
        always: true,
        message: String(event?.message || 'error').slice(0, 160),
        source: String(event?.filename || '')
          .split('/')
          .pop(),
      });
    });
    scope.addEventListener('unhandledrejection', (event) => {
      perfMark('window.unhandledrejection', 0, {
        always: true,
        message: String(event?.reason?.message || event?.reason || 'rejection').slice(0, 160),
      });
    });
  }
  if (first && typeof PerformanceObserver === 'function') {
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration < ALWAYS_MS) continue;
          // `always: true` - A FELT STALL IS KEPT WITH THE SWITCH OFF. He feels a
          // stutter and THEN switches the trace on, so a recorder he has to arm in
          // advance would miss the moment he is asking about. Gating the whole body
          // on the switch was right for the fast marks and wrong for this one: the
          // switch-off cost is one object per stall a reader can feel.
          perfMark('main.longtask', entry.duration, {
            after: last ? last.name : 'boot',
            always: true,
          });
        }
      }).observe({ entryTypes: ['longtask'] });
    } catch {
      // A browser without longtask support simply records fewer things.
    }
  }
  // The shared surface: the app's panel reads this, and so does a harness.
  scope.__nurPerf = {
    // A harness mark is tagged so the reader's own record stays his: the panel
    // and the summary show the app's entries, and the export shows both.
    mark: (name, ms, extra) => perfMark(name, ms, extra, 'harness'),
    span: perfSpan,
    buffer: perfBuffer,
    snapshot: perfSnapshot,
    export: perfExport,
    reset: perfReset,
    setVerbose: perfSetVerbose,
    verbose: perfVerbose,
  };
  return first;
}
