/**
 * app/offlineProbe.js — (CR-99) what the data cache actually holds.
 *
 * The Offline library's rows were built from `settings.offline` alone, which
 * records a FINISHED JOB, not a cache. Two things falsify that without
 * touching the row: the service worker evicts the oldest third of a data
 * cache when a write fails (sw.js, putWithEviction), and the browser can
 * clear storage itself. A reader could be shown "Downloaded · 4 Dec" with a
 * third of the files gone.
 *
 * This module answers the other question - which of a group's files are on
 * the device right now - from the caches themselves, with no network:
 *
 *  - it opens each `-data` cache ONCE and builds a Set of the paths in it,
 *    rather than calling cache.match per URL (tafsir alone is editions x 114
 *    files, words is 234: thousands of awaits on the phone that can least
 *    afford them);
 *  - it derives each group's expected list from the same builders the batch
 *    engine uses, so the count means the same thing as the stored row's
 *    total;
 *  - a group whose catalog is not loaded has no known expected list, so it is
 *    left out of the result entirely rather than reported as missing.
 *
 * A null result means the probe could not run (no Cache API, keys() or
 * open() throwing, a cache unreadable). Callers keep whatever the row said:
 * a failed check is not a finding.
 *
 * The result is derived truth, not user data: it belongs in a transient
 * field, never in settings, so it can never be restored from a backup and
 * outlive the cache it describes.
 */
import {
  OFFLINE_GROUP_IDS,
  quranUrls,
  translationUrls,
  mushafUrls,
  wordsUrls,
} from '../domain/offline.js';
import { HADITH_BOOK_URL, TAFSIR_TEXT_URL, VIEWS } from '../core/config.js';
import { store } from '../core/state/store.js';
import { actions } from '../core/state/actions.js';
import { rt } from './rt.js';

const ID_RE = /^[a-z0-9-]{1,40}$/;
const SURAH_NUMBERS = Array.from({ length: 114 }, (_, k) => k + 1);

/**
 * The URLs one group's job would write, derived without the network.
 *
 * hadith and tafsir are index-first: their URL lists come from catalogs the
 * app has already loaded (state.hadith.index.books, state.tafsirEditions
 * .editions). When a catalog is not loaded the expected list is unknown and
 * this returns null, so that row is left alone.
 *
 * @param {string} groupId
 * @param {{books?: Array, editions?: Array}} catalogs
 * @returns {string[]|null}
 */
export function groupUrlsFromCatalogs(groupId, catalogs = {}) {
  switch (groupId) {
    case 'quran':
      return quranUrls();
    case 'translations':
      return translationUrls();
    case 'mushaf':
      return mushafUrls();
    case 'words':
      return wordsUrls();
    case 'hadith': {
      const books = Array.isArray(catalogs.books) ? catalogs.books : [];
      const ids = books.map((b) => b?.id).filter((id) => typeof id === 'string' && ID_RE.test(id));
      if (!ids.length) return null;
      return ids.map((id) => HADITH_BOOK_URL(id));
    }
    case 'tafsir': {
      const editions = Array.isArray(catalogs.editions) ? catalogs.editions : [];
      const ids = editions
        .filter((e) => e?.bundled === true)
        .map((e) => e?.id)
        .filter((id) => typeof id === 'string' && ID_RE.test(id));
      if (!ids.length) return null;
      return ids.flatMap((id) => SURAH_NUMBERS.map((n) => TAFSIR_TEXT_URL(id, n)));
    }
    default:
      return null;
  }
}

/**
 * The absolute URL a cache key or an expected path refers to.
 *
 * Expected paths in core/config are relative (`data/quran/1.json`), and a
 * cache key is always absolute, resolved against wherever the app is
 * deployed - which is a SUBPATH on GitHub Pages (/nur-al-dhikr/). Comparing
 * pathnames would therefore match on localhost and miss every entry in
 * production, so both sides are resolved to a full URL against the app's own
 * base before they are compared.
 */
function hrefOf(value, base) {
  const raw = typeof value === 'string' ? value : value?.url;
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return new URL(raw, base).href;
  } catch {
    return null;
  }
}

/** The base every expected path is resolved against. */
function appBase() {
  const doc = globalThis.document;
  if (doc && typeof doc.baseURI === 'string' && doc.baseURI) return doc.baseURI;
  const loc = globalThis.location;
  if (loc && typeof loc.href === 'string' && loc.href) return loc.href;
  return 'https://offline.invalid/';
}

/**
 * Every path present in any `-data` cache, or null when the caches cannot be
 * read. Compressed downloads are fetched as the `.gz` sibling (js/app/net.js),
 * so both spellings are recorded for each cached entry.
 */
async function cachedPaths(cacheStore) {
  let names;
  try {
    names = (await cacheStore.keys()).filter(
      (name) => typeof name === 'string' && name.endsWith('-data')
    );
  } catch {
    return null;
  }
  const base = appBase();
  const paths = new Set();
  try {
    for (const name of names) {
      const cache = await cacheStore.open(name);
      const requests = await cache.keys();
      for (const request of requests) {
        const href = hrefOf(request, base);
        if (href) paths.add(href);
      }
    }
  } catch {
    return null;
  }
  return paths;
}

/**
 * Present/total for every group whose expected list is known.
 *
 * @param {{books?: Array, editions?: Array, cacheStore?: object}} options
 * @returns {Promise<Object<string,{present:number,total:number}>|null>}
 */
export async function probeOfflineGroups({ books, editions, cacheStore } = {}) {
  const store = cacheStore || globalThis.caches;
  if (!store || typeof store.keys !== 'function' || typeof store.open !== 'function') return null;
  const paths = await cachedPaths(store);
  if (!paths) return null;
  const base = appBase();
  const result = {};
  for (const id of OFFLINE_GROUP_IDS) {
    const urls = groupUrlsFromCatalogs(id, { books, editions });
    if (!urls || !urls.length) continue;
    let present = 0;
    for (const url of urls) {
      const href = hrefOf(url, base);
      if (!href) continue;
      if (paths.has(href) || paths.has(`${href}.gz`)) present += 1;
    }
    result[id] = { present, total: urls.length };
  }
  return result;
}

/**
 * Run the probe once per Offline view open.
 *
 * Same discipline as maybeProbeStorage: the trigger is the view being open,
 * the guard is a flag on the runtime, and the answer goes into state so the
 * render reads it rather than calling out from inside a render. A batch in
 * flight is left alone - its own finally block writes the measured row, and
 * the repair path re-probes when it finishes.
 *
 * A probe that cannot run dispatches nothing, so the rows keep the stored
 * values they had. A failed check is not a finding.
 *
 * @param {object} state
 */
export function maybeProbeOfflineCache(state) {
  if (state.activeView !== VIEWS.OFFLINE) {
    rt.offlineProbeStarted = false;
    return;
  }
  if (rt.offlineProbeStarted) return;
  if (state.offlineJobs?.running === true) return;
  rt.offlineProbeStarted = true;
  const books = state.hadith?.index?.books;
  const editions = state.tafsirEditions?.editions;
  probeOfflineGroups({ books, editions })
    .then((probe) => {
      if (probe) store.dispatch(actions.setOfflineProbe(probe));
    })
    .catch(() => {
      /* a probe that cannot run leaves the rows alone */
    });
}
