/**
 * jsonParseWorker.js — parse a large JSON payload off the main thread.
 *
 * (v5.17.386) LIFTED, NOT WRITTEN. This was `parseLargeJSON` inside
 * js/app/hadithData.js, where it has parsed Bukhari (~13MB) since v4.3. The
 * library tier needs exactly the same thing for 2.25MB of library JSON, and two
 * worker implementations in one app is a cost nobody pays back - so the
 * mechanism moved here and both callers use it.
 *
 * WHAT IT IS: a blob-URL worker that does `JSON.parse` on a string and posts the
 * result back, with a request id per parse so several payloads can be in flight
 * on ONE worker without resolving each other's documents (the v4.1 cross-
 * resolution bug, held down by routeWorkerReply's own test), an error fan-out
 * that rejects everything pending when the worker itself fails and resets it, and
 * a main-thread fallback so a browser without workers - or a worker that throws -
 * never turns a slow parse into a broken feature.
 *
 * WHAT IT IS NOT: it does not fetch, and it does not validate. The caller owns
 * the response; schema validation stays where it already is.
 */
let jsonParseWorker = null;
let jsonParseReqId = 0;
// (2026-12-30, the transport head) THIS WORKER'S WORK HAS NO SCREEN, so its lines travel to
// the page's ring over js/core/traceChannel.js with the session token the page hands it.
// Without a token it reports nothing - the token IS the mark, and a marker string the page
// wrote itself must never count as this thread's work.
let jsonParseTraceToken = null;

export function setJsonWorkerTraceToken(token) {
  jsonParseTraceToken = token || null;
  if (jsonParseWorker && jsonParseTraceToken) {
    try {
      jsonParseWorker.postMessage({ traceToken: jsonParseTraceToken });
    } catch {
      /* a worker that cannot be told is a worker that reports nothing */
    }
  }
}
// (v4.3) pending parse requests keyed by request id, routed by ONE persistent
// listener through routeWorkerReply() — extracted so the v4.1 cross-resolution
// bug class (parallel parses resolving each other's documents) has a direct
// unit test.
const pendingParses = new Map();

/**
 * How long a worker may hold a parse before it is treated as dead.
 * (v5.17.386) Creation failure and the worker's own `error` event were already
 * covered. A worker that is created and then NEVER ANSWERS was not, and that
 * reader waits on a blank screen with no error and no retry. A parse that has
 * not answered in this long is not slow, it is dead: terminate it, drop the
 * pending request and parse on the main thread, which is slower but finishes.
 */
const PARSE_TIMEOUT_MS = 8000;

/** Route one worker reply to its pending request (pure over the map).
 *  @returns {boolean} true when the reply matched a pending request. */
export function routeWorkerReply(pending, msg) {
  if (!pending || !msg || typeof msg !== 'object') return false;
  const entry = pending.get(msg.id);
  if (!entry) return false;
  pending.delete(msg.id);
  if (msg.ok) entry.resolve(msg.value);
  else entry.reject(new Error(msg.message || 'worker parse failed'));
  return true;
}

function ensureWorker() {
  if (jsonParseWorker) return jsonParseWorker;
  const src = `let traceToken = null;
  const report = (ms, bytes) => {
    if (!traceToken) return;
    try {
      const bc = new BroadcastChannel('nur-trace');
      bc.postMessage({ token: traceToken, channel: 'worker', name: 'jsonParse', ms, bytes, at: Date.now() });
      bc.close();
    } catch (e) {
      /* a transport that refuses is not a reason to fail the parse */
    }
  };
  self.onmessage = (e) => {
    if (e.data && e.data.traceToken) { traceToken = e.data.traceToken; return; }
    const started = performance.now();
    try {
      const value = JSON.parse(e.data.text);
      report(performance.now() - started, String(e.data.text || '').length);
      self.postMessage({ id: e.data.id, ok: true, value });
    } catch (err) {
      report(performance.now() - started, String(e.data.text || '').length);
      self.postMessage({ id: e.data.id, ok: false, message: String(err && err.message) });
    }
  };`;
  // The blob URL can be revoked the moment the worker exists: the worker keeps
  // its own reference (v4.2 — the URL previously leaked).
  const blobUrl = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
  try {
    jsonParseWorker = new Worker(blobUrl);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
  if (jsonParseTraceToken) {
    try {
      jsonParseWorker.postMessage({ traceToken: jsonParseTraceToken });
    } catch {
      /* see setJsonWorkerTraceToken */
    }
  }
  jsonParseWorker.addEventListener('message', (ev) => {
    routeWorkerReply(pendingParses, ev.data);
  });
  jsonParseWorker.addEventListener('error', () => {
    // Worker-level failure: reject EVERYTHING still pending (the per-request
    // path can no longer succeed) and reset so a later parse re-creates the
    // worker instead of posting into a void.
    for (const entry of pendingParses.values()) {
      entry.reject(new Error('worker error'));
    }
    pendingParses.clear();
    jsonParseWorker = null;
  });
  return jsonParseWorker;
}

/**
 * Parse `text` off the main thread, falling back to the main thread when there
 * is no worker or the worker path fails. Never rejects for a worker problem -
 * only for JSON that does not parse, which is the same failure the caller would
 * have had inline.
 */
export async function parseTextOffThread(text, { timeoutMs = PARSE_TIMEOUT_MS } = {}) {
  if (typeof Worker === 'undefined') return JSON.parse(text);
  try {
    const worker = ensureWorker();
    return await new Promise((resolve, reject) => {
      const id = ++jsonParseReqId;
      const timer = setTimeout(() => {
        // Nothing will arrive for this id. Reset the worker so the next parse
        // builds a fresh one instead of posting into a dead thread, and reject
        // so the caller's catch does the main-thread parse.
        if (!pendingParses.has(id)) return;
        pendingParses.delete(id);
        jsonParseWorker = null;
        try {
          worker.terminate();
        } catch {
          /* already gone */
        }
        reject(new Error('worker parse timed out'));
      }, timeoutMs);
      const settle = (fn) => (value) => {
        clearTimeout(timer);
        fn(value);
      };
      pendingParses.set(id, { resolve: settle(resolve), reject: settle(reject) });
      worker.postMessage({ id, text });
    });
  } catch (err) {
    console.warn('[json] worker parse unavailable — using main thread', err);
    return JSON.parse(text);
  }
}
