/**
 * libraryLoad.js — the library tier's fetch, migrate and validate, as one
 * function that can run on either thread.
 *
 * (v5.17.386) WHY THIS FILE EXISTS. The live-origin profile put the same defect
 * in three numbers: 2.25MB of library JSON parsed and validated on the main
 * thread cost 808ms between first contentful paint and first real content on a
 * cold open, 358-401ms on every warm launch (322-367ms of it blocking), and the
 * 183/206/143ms chain behind a single letter typed in search. The parse is
 * `res.json()` and the validate is `processDocument`, and both lived inside
 * `loadLibraries()` in net.js, which the main thread runs before anything is
 * shown.
 *
 * So the work moves into this module, which knows nothing about the store, the
 * DOM or the service worker: it takes a `fetchJSON` and a catalog URL and
 * returns the same `{ documents, order }` shape `loadLibraries()` has always
 * returned, plus the two failure facts the caller already had to track. The
 * worker (libraryWorker.js) imports this; net.js imports it too and keeps its
 * own contract, so a worker that fails to start is a fallback rather than an
 * outage.
 *
 * WHAT THIS FILE MUST NOT LEARN: it must not dispatch, must not read
 * `store`, must not import the app graph. A module worker that pulls net.js
 * would fetch the whole application to parse a JSON file, which is the defect
 * this work exists to remove.
 */
import { migrate } from '../core/migration.js';
import { processDocument } from '../core/schema.js';
import { isSafeKey } from '../core/utils.js';

/**
 * Fetch, migrate and validate every enabled library in the catalog, in catalog
 * order.
 *
 * @param {object} options
 * @param {string} options.catalogUrl  catalog.json's URL
 * @param {(url: string) => Promise<any>} options.fetchJSON  fetch + parse + offline-stub check
 * @param {Set<string>} [options.failedLibraryIds]  ids already known to have failed;
 *   mutated in place, exactly as loadLibraries() has always done, because the
 *   prune in refreshLibraryIndex reads it to avoid deleting a library's
 *   favourites while the library itself is merely unreachable.
 * @returns {Promise<{documents: object, order: string[], failedLibraryIds: string[], libraryFailed: boolean}>}
 */
export async function loadLibraryDocuments({
  catalogUrl,
  fetchJSON,
  fetchText,
  parseText,
  failedLibraryIds = new Set(),
}) {
  // (v5.17.386) THE PARSE CAN RUN SOMEWHERE ELSE. When the caller supplies a
  // text fetch and an off-thread parse, the JSON is read and parsed without the
  // main thread building 2.25MB of object graph; when it does not, the original
  // fetchJSON path runs unchanged. Same result either way, and a browser with no
  // worker keeps the inline path instead of failing.
  const read =
    fetchText && parseText
      ? async (url) => {
          const body = await parseText(await fetchText(url));
          // The offline stub is a JSON body the service worker serves instead of
          // the file; fetchJSON rejects it, and so does this path - the parse
          // moved, the contract did not.
          if (
            body &&
            typeof body === 'object' &&
            !Array.isArray(body) &&
            body.error === 'offline'
          ) {
            throw new Error(`Failed to fetch ${url}: offline stub`);
          }
          return body;
        }
      : fetchJSON;
  const documents = {};
  const order = [];
  let libraryFailed = false;

  try {
    const catalog = await read(catalogUrl);
    const libs = (catalog.libraries || [])
      .filter((l) => l.enabled !== false)
      .sort((a, b) => (a.order || 0) - (b.order || 0));

    // Fetch every library file in parallel (they're independent), then apply
    // results back in catalog order so display order stays deterministic
    // regardless of which network request happens to resolve first.
    const results = await Promise.all(
      libs.map(async (lib) => {
        try {
          const raw = await read(lib.file);
          const migrated = migrate(raw, lib.id);
          const result = processDocument(migrated);
          if (!result.success) {
            console.error(`[net] ${lib.id} failed validation:`, result.error);
            return { id: lib.id, failed: true };
          }
          return { id: lib.id, doc: result.value };
        } catch (err) {
          console.error(`[net] Failed to load library "${lib.id}"`, err);
          return { id: lib.id, failed: true };
        }
      })
    );

    for (const entry of results) {
      if (!entry || entry.failed) {
        // (v5.2.73, BUG-01) remember the failure so the prune below (and
        // every later refreshLibraryIndex while the failure stands) skips
        // rather than permanently deleting the library's favorites.
        if (entry && entry.id && isSafeKey(entry.id)) failedLibraryIds.add(entry.id);
        continue;
      }
      // (S3) catalog ids become documents-map keys.
      if (!isSafeKey(entry.id)) continue;
      failedLibraryIds.delete(entry.id);
      documents[entry.id] = entry.doc;
      order.push(entry.id);
    }

    // (v4.3) the library tier finally joins the loadErrors machinery: a cold
    // cache + offline start used to "boot successfully" with zero content —
    // every list empty, no retry affordance anywhere. Flag the tier when the
    // catalog itself failed or every library did; the Home and Library views
    // render an error + Retry from this flag.
    if (libs.length > 0 && order.length === 0) libraryFailed = true;
  } catch (err) {
    console.error('[net] Failed to load catalog.json', err);
    libraryFailed = true;
  }

  return { documents, order, failedLibraryIds: [...failedLibraryIds], libraryFailed };
}
