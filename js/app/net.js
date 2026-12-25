/**
 * app/net.js — the app's data-fetch layer.
 *
 * Extracted from boot.js in v4.1: boot is the composition root AND (as the
 * old home of fetchJSON) was imported by six runtime modules — lazyData,
 * quranData, quranSearch, hadithData, stateSub — which created seven
 * distinct import cycles all passing through the entry file. It only
 * worked because fetchJSON was a hoisted function declaration; any future
 * top-level const in boot.js would have broken those modules at link time.
 * Data fetching now lives here, dependency-free.
 */

import { CATALOG_URL, REFERENCE_LOCALISATION_URL } from '../core/config.js';
import { setReferenceLocalisation } from '../domain/localeContent.js';
import { fetchWithTimeout, FETCH_TIMEOUT_MS } from '../core/fetch.js';
import { migrate } from '../core/migration.js';
import { processDocument } from '../core/schema.js';
import { isSafeKey } from '../core/utils.js';
import { actions, store } from '../core/state.js';
import { buildIndex } from '../domain/search.js';
import { rt } from './rt.js';

export { FETCH_TIMEOUT_MS, fetchWithTimeout };

/**
 * Fetch and parse a JSON resource.
 *
 * Deliberately uses the browser's DEFAULT cache mode: the service worker
 * owns freshness via stale-while-revalidate, and forcing `no-cache` here
 * made every data file revalidate on every session — on the README's own
 * quick-start server (no conditional-request support) that meant a full
 * multi-megabyte re-download of every library per session.
 *
 * (v4.3) an HTTP 200 body of {"error":"offline"} also throws: the SW's
 * offline stub is 503 now, but any older cached copy (or a misbehaving
 * proxy) could still hand back the old 200 stub, which used to slip past
 * the !res.ok guard and poison callers with an "error document" that
 * rendered as empty content.
 *
 * (v5.2.2, B8) every fetch carries a timeout: browsers apply no default,
 * so a mobile-network handoff used to hang until the socket died while
 * the surah/page/tafsir ids sat in lazyData's in-flight Sets — skeleton
 * forever, no error state, no Retry. A timeout turns the hang into the
 * thrown error the loadErrors machinery already handles.
 */

export async function fetchJSON(url, { timeoutMs = FETCH_TIMEOUT_MS, signal } = {}) {
  const res = await fetchDataResponse(url, { timeoutMs, signal });
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const body = await res.json();
  if (body && typeof body === 'object' && !Array.isArray(body) && body.error === 'offline') {
    throw new Error(`Failed to fetch ${url}: offline stub`);
  }
  return body;
}

/**
 * (v5.2.87, P1-1) True when a fetch failure is a *missing optional tier*
 * (HTTP 404: seed/slim bundle, pruned install, not-yet-downloaded book).
 * Those absences are expected states with honest error+Retry UI — callers
 * log them as warnings so the e2e zero-console-error hygiene keeps
 * catching real defects (same tolerant-loop contract as v5.2.84: warn on
 * recovered skips, error on total failure). Timeouts, 5xx and the offline
 * stub stay errors: they mean something is actually broken.
 */
export function isMissingResourceError(err) {
  return err instanceof Error && /: 404$/.test(err.message);
}

/**
 * (v5.2.87) True when a fetch died on the timeout guard (core/fetch.js
 * aborts with `Timed out after <ms>ms`, which fetch surfaces as the
 * rejection reason). Callers with a graceful fallback (capped index,
 * partial content + Retry) warn on timeouts: under load a slow fetch is
 * not a defect signal, and per-dispatch retries would spam the console
 * the e2e hygiene gate watches.
 */
export function isTimeoutError(err) {
  return err instanceof Error && /Timed out after \d+ms/.test(err.message);
}

/**
 * (v5.2.88) True for an intentional bulk-build cancel (SEARCH-exit abort).
 * Aborted chunks reject with a bare AbortError — neither a missing tier
 * nor a failure — so builders swallow them SILENTLY (even a warn here
 * would spam 24 lines per cancelled build and trip the console-error
 * hygiene the aborts exist to protect).
 */
export function isBulkAbortError(err) {
  return !!err && err.name === 'AbortError';
}

/**
 * (v5.3.0) compressed downloads: when settings.compressedDownloads is on,
 * data JSON is fetched as sibling `.json.gz` files (built at packaging by
 * scripts/compress-data.mjs) and gunzipped here — transfer drops ~4× on
 * hosts without transport compression, and the SW caches the small bytes
 * so the disk saving persists. Plain `.json` is the silent fallback
 * (404 only — genuine failures still throw fast), and runtimes without
 * DecompressionStream skip the whole thing.
 */
function wantsGzip(url) {
  return (
    typeof DecompressionStream !== 'undefined' &&
    typeof url === 'string' &&
    url.endsWith('.json') &&
    !url.endsWith('.json.gz') &&
    store.getState().settings?.compressedDownloads === true
  );
}

async function decodeGzipResponse(res) {
  const contentType = res.headers?.get?.('content-type') || '';
  if ((!res.url.endsWith('.gz') && !contentType.includes('gzip')) || !res.body) return res;
  // Some static servers pre-decode .json.gz (Content-Encoding: gzip) —
  // gunzipping twice corrupts, so attempt on a clone and keep the
  // original: failure falls back to the body as received.
  try {
    const stream = res.clone().body.pipeThrough(new DecompressionStream('gzip'));
    const text = await new Response(stream).text();
    return new Response(text, {
      status: res.status,
      statusText: res.statusText,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return res;
  }
}

/** Raw Response for a data URL: timeout + optional gzip, offline-stub agnostic. */
export async function fetchDataResponse(url, { timeoutMs = FETCH_TIMEOUT_MS, signal } = {}) {
  if (wantsGzip(url)) {
    const gz = await fetchWithTimeout(`${url}.gz`, { timeoutMs, signal });
    if (gz.ok) return decodeGzipResponse(gz);
    // Host without prebuilt .gz: fall back to plain — but only on 404.
    // Anything else (offline, 500, corrupt) throws through the normal path.
    if (gz.status !== 404) {
      return gz;
    }
  }
  return fetchWithTimeout(url, { timeoutMs, signal });
}

/**
 * (v5.2.73, BUG-01) libraries that failed to fetch this session. A failed
 * library contributes NO documents, so its item ids are absent from the
 * derived itemIndex — and must therefore never be treated as "provably
 * deleted" by the dangling-ref prune below. Tracked here (not in the
 * store) because it is session fetch state, not user data; cleared per
 * library id as soon as that library loads successfully.
 */
export const failedLibraryIds = new Set();

/** Test seam: drop all recorded failures (each test starts clean). */
export function resetFailedLibrariesForTests() {
  failedLibraryIds.clear();
}

export function buildItemIndex(documents, customContent) {
  const index = {};
  const allDocs = [...Object.values(documents), ...Object.values(customContent)];
  for (const doc of allDocs) {
    for (const category of doc.categories) {
      for (const item of category.items) {
        // (S3) prototype-pollution guard: item ids become index keys.
        if (!isSafeKey(item.id)) continue;
        index[item.id] = { item, category, document: doc };
      }
    }
  }
  return index;
}

/**
 * The citation map, loaded once at boot beside the catalog.
 *
 * It is not content: it is the words a citation is built from, shared with the
 * native app so an Arabic reader sees the same line in both. A failed fetch
 * leaves it unset rather than blocking boot, and an unset map renders an
 * unmapped source as nothing instead of as Latin.
 */
export async function loadReferenceLocalisation() {
  try {
    const map = await fetchJSON(REFERENCE_LOCALISATION_URL);
    setReferenceLocalisation(map);
    return map;
  } catch (err) {
    console.error('[net] Failed to load reference-localisation.json', err);
    setReferenceLocalisation(null);
    return null;
  }
}

export async function loadLibraries() {
  const documents = {};
  const order = [];
  let libraryFailed = false;
  try {
    const catalog = await fetchJSON(CATALOG_URL);
    const libs = (catalog.libraries || [])
      .filter((l) => l.enabled !== false)
      .sort((a, b) => (a.order || 0) - (b.order || 0));

    // Fetch every library file in parallel (they're independent), then apply
    // results back in catalog order so display order stays deterministic
    // regardless of which network request happens to resolve first.
    const results = await Promise.all(
      libs.map(async (lib) => {
        try {
          const raw = await fetchJSON(lib.file);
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
    // (v4.3) the library tier finally joins the loadErrors machinery: a
    // cold cache + offline start used to "boot successfully" with zero
    // content — every list empty, no retry affordance anywhere. Flag the
    // tier when the catalog itself failed or every library did; the Home
    // and Library views render an error + Retry from this flag.
    if (libs.length > 0 && order.length === 0) libraryFailed = true;
  } catch (err) {
    console.error('[net] Failed to load catalog.json', err);
    libraryFailed = true;
  }
  store.dispatch(actions.setLoadError('library', libraryFailed));
  return { documents, order, failedLibraryIds: [...failedLibraryIds] };
}

/**
 * (v4.3) Retry the boot-time library load from the Retry button on the
 * loadErrors error state. Re-runs the same pipeline boot() uses and
 * refreshes the derived indexes, so a recovered fetch fully repopulates
 * the app without a manual reload.
 */
export async function retryLibraryLoad() {
  const { documents, order } = await loadLibraries();
  if (order.length > 0) {
    store.dispatch(actions.bootComplete({ documents, order, itemIndex: {} }));
    refreshLibraryIndex();
    rt.lastCustomContentRef = store.getState().customContent;
  }
}

export function refreshLibraryIndex() {
  const state = store.getState();
  const itemIndex = buildItemIndex(state.library.documents, state.customContent);
  store.dispatch(actions.setLibraryIndex(itemIndex));
  buildIndex(itemIndex);
  // Content edits (bundled-library updates, imports) can remove item ids that
  // favorites/collections still reference. Prune those dead references so
  // counts stay honest and backups stay clean. Reducer no-ops when clean.
  // (v5.0.0) TRUE-deleted items are RESTORABLE — their favorite refs must
  // survive the deletion so "Restore defaults" brings the whole card back,
  // favorites included. Only genuinely-gone ids (not in any doc, not in the
  // deletedItems lens) get pruned.
  // (v5.2.73, BUG-01) ...unless a library failed to load this session: its
  // ids are absent from the index but NOT provably deleted, and favorites
  // are persisted — pruning them is irreversible user-data loss. While any
  // failure stands (or the library tier itself errored, e.g. catalog 503),
  // refresh the index but skip the prune; the next successful load/retry
  // re-arms it with a complete valid set.
  if (failedLibraryIds.size > 0 || store.getState().loadErrors?.library) return;
  const deletedLens = new Set(Object.keys(state.settings?.contentPrefs?.deletedItems || {}));
  const preservedRefs = Object.keys(state.settings?.contentPrefs?.preservedItemIds || {});
  store.dispatch(
    actions.pruneDanglingRefs(
      new Set([...Object.keys(itemIndex), ...deletedLens, ...preservedRefs])
    )
  );
}
