/**
 * libraryWorker.js — the library tier's parse, off the main thread.
 *
 * (v5.17.386) WHAT THIS SOLVES, in the numbers it was measured against on the
 * live origin (390x844, 4x CPU, 1.5Mbps/150ms): 808ms between first contentful
 * paint and first real content on a cold open, 358-401ms on EVERY warm launch
 * with 322-367ms of it blocking, and the 183/206/143ms chain behind one letter
 * typed in search. All three are the same work: 2.25MB of library JSON parsed
 * and validated on the main thread before the reader sees anything.
 *
 * WHAT RUNS HERE: fetch, migrate, validate - `loadLibraryDocuments` from
 * libraryLoad.js, which imports only migration, schema and utils. It posts back
 * the same `{ documents, order, failedLibraryIds, libraryFailed }` the caller
 * has always received, so nothing downstream learns a new shape.
 *
 * WHAT MUST NOT RUN HERE: the store. `documents` is a plain structure of
 * validated JSON; the main thread applies it exactly as it applies the inline
 * result, which is why a browser that refuses a worker keeps the old path
 * instead of failing to boot.
 *
 * THE PRECACHE: this file is fetched by `new Worker(...)`, so it is NOT covered
 * by the entry's module graph and must be listed in sw.js's APP_SHELL by hand -
 * tests/library-worker-precached.test.js fails if it is missing, and fails if
 * that guard's own line is deleted.
 */
import { loadLibraryDocuments } from './libraryLoad.js';
import { fetchWithTimeout, FETCH_TIMEOUT_MS } from '../core/fetch.js';

/**
 * The worker's own fetch: the same timeout, the same offline-stub rejection as
 * net.js's fetchJSON. It is duplicated here on purpose rather than imported,
 * because importing net.js would pull the store, the router and every handler
 * into a worker whose only job is to parse a file.
 */
async function fetchJSON(url) {
  const res = await fetchWithTimeout(url, { timeoutMs: FETCH_TIMEOUT_MS });
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const body = await res.json();
  if (body && typeof body === 'object' && !Array.isArray(body) && body.error === 'offline') {
    throw new Error(`Failed to fetch ${url}: offline stub`);
  }
  return body;
}

self.addEventListener('message', async (event) => {
  const data = event.data || {};
  if (data.type !== 'load-libraries') return;
  const started = Date.now();
  try {
    const loaded = await loadLibraryDocuments({
      catalogUrl: data.catalogUrl,
      fetchJSON,
      failedLibraryIds: new Set(data.failedLibraryIds || []),
    });
    self.postMessage({
      type: 'libraries-loaded',
      id: data.id,
      ok: true,
      ms: Date.now() - started,
      documents: loaded.documents,
      order: loaded.order,
      failedLibraryIds: loaded.failedLibraryIds,
      libraryFailed: loaded.libraryFailed,
    });
  } catch (err) {
    // The caller falls back to the inline path on this, so the message has to
    // say why rather than leaving a worker that answered nothing.
    self.postMessage({
      type: 'libraries-loaded',
      id: data.id,
      ok: false,
      ms: Date.now() - started,
      error: err && err.message ? err.message : String(err),
    });
  }
});
