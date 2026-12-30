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
  mushafFontUrls,
  mushafUrls,
  wordsUrls,
} from '../domain/offline.js';
import { HADITH_BOOK_URL, TAFSIR_TEXT_URL, VIEWS } from '../core/config.js';
import { MUSHAF_FONT_CACHE } from '../core/config/quran.js';
import { store } from '../core/state/store.js';
import { actions } from '../core/state/actions.js';
import { rt } from './rt.js';
import { isDataCacheName } from './dataCache.js';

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
    case 'mushafFonts':
      return mushafFontUrls();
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
    // The page faces live in their own bucket (MUSHAF_FONT_CACHE), which is not
    // a `-data` cache: it survives releases and it is cleared by its own row.
    names = (await cacheStore.keys()).filter(
      (name) => isDataCacheName(name) || name === MUSHAF_FONT_CACHE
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
 * (C59) Which hadith books' own files the data caches hold, in one read.
 *
 * A book's offline payload is exactly one URL (HADITH_BOOK_URL), and either
 * spelling counts - a reader with compressed downloads on holds the `.gz`
 * sibling - so presence is a two-key test on the same Set the group probe
 * builds, not a network request and not a match per tile. Bundled books are
 * service-worker-precached in the shell cache, not here, so they are left out
 * of the map and their badge keeps the stored row.
 *
 * @param {{books?: Array, cacheStore?: object}} options
 * @returns {Promise<Object<string, boolean>|null>} bookId -> present, or null
 *   when the check cannot run. A failed check is not a finding.
 */
export async function probeHadithBooks({ books, cacheStore } = {}) {
  const cache = cacheStore || globalThis.caches;
  if (!cache || typeof cache.keys !== 'function' || typeof cache.open !== 'function') return null;
  const paths = await cachedPaths(cache);
  if (!paths) return null;
  const base = appBase();
  const result = {};
  for (const book of Array.isArray(books) ? books : []) {
    const id = book?.id;
    if (typeof id !== 'string' || !ID_RE.test(id)) continue;
    if (book.bundled === true) continue;
    const href = hrefOf(HADITH_BOOK_URL(id), base);
    if (!href) continue;
    result[id] = paths.has(href) || paths.has(`${href}.gz`);
  }
  return result;
}

/**
 * (C59) Run the hadith presence check once per entry to the Ahadeeth view.
 *
 * Both faces of the view - the grid and the book page - are VIEWS.HADITH, so
 * one trigger covers the tiles and the book page. A batch in flight is left
 * alone: its own completion re-reads the answer (refreshHadithOfflineProbe),
 * so the badge is never a snapshot of a half-written cache.
 */
export function maybeProbeHadithBooks(state) {
  if (state.activeView !== VIEWS.HADITH) {
    rt.hadithOfflineProbeStarted = false;
    return;
  }
  if (rt.hadithOfflineProbeStarted) return;
  // The catalogue decides which books exist. Before it lands the map would be
  // empty, every book would fall back to its stored row, and latching then
  // would leave the row deciding for the whole visit - the very defect this
  // check exists to fix. So wait, unlatched, for the next state change.
  const books = state.hadith?.index?.books;
  if (!Array.isArray(books) || books.length === 0) return;
  if (state.offlineJobs?.running === true) return;
  rt.hadithOfflineProbeStarted = true;
  const epoch = rt.offlineProbeEpoch;
  probeHadithBooks({ books: state.hadith?.index?.books })
    .then((probe) => {
      // (v5.17.285) Same rule as the group probe: a book read that started
      // before a cache clear answers a question nobody is asking any more, and
      // writing it back would claim downloads the clear just deleted.
      if (!probeEpochIsCurrent(epoch)) return;
      store.dispatch(actions.setHadithOfflineBooks(probe));
    })
    .catch(() => {
      /* a check that cannot run leaves the stored rows alone */
    });
}

/**
 * (C59) Re-read the same answer after a download or a removal completes in the
 * Ahadeeth view, so the badge follows the cache without leaving the page. One
 * read, no poller, no timer; outside that view it does nothing.
 */
export function refreshHadithOfflineProbe() {
  const state = store.getState();
  if (state.activeView !== VIEWS.HADITH) return Promise.resolve(null);
  const epoch = rt.offlineProbeEpoch;
  return probeHadithBooks({ books: state.hadith?.index?.books })
    .then((probe) => {
      // (v5.17.285) A batch-completion re-read can also straddle a clear.
      if (!probeEpochIsCurrent(epoch)) return null;
      store.dispatch(actions.setHadithOfflineBooks(probe));
      return probe;
    })
    .catch(() => null);
}

/**
 * (C75) Is a probe result still current? A cache clear bumps the epoch, so a
 * check that started before it answers a question nobody is asking any more.
 */
export function probeEpochIsCurrent(epoch) {
  return epoch === rt.offlineProbeEpoch;
}

/**
 * (C75) Did a fresh post-clear check actually confirm nothing is present?
 *
 * Unknown (a check that could not run) and "something is still there" both
 * answer false: only a real read that finds every known group empty may be
 * reported as a confirmed clear, so the toast cannot outrun the evidence.
 */
export function clearConfirmedByProbe(probe) {
  if (!probe || typeof probe !== 'object') return false;
  const groups = Object.values(probe);
  if (groups.length === 0) return false;
  return groups.every((g) => g && Number(g.present) === 0);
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
  const epoch = rt.offlineProbeEpoch;
  probeOfflineGroups({ books, editions })
    .then((probe) => {
      // (C75) a check that started before a cache clear must not write its
      // pre-clear answer over the post-clear one.
      if (!probeEpochIsCurrent(epoch)) return;
      if (probe) store.dispatch(actions.setOfflineProbe(probe));
    })
    .catch(() => {
      /* a probe that cannot run leaves the rows alone */
    });
}

/**
 * (C75) Invalidate the current measurement and run one fresh local check.
 *
 * Called by a cache clear, which is the one moment where the measurement the
 * screen is showing describes a cache that no longer exists. Bumping the epoch
 * first means any check already in flight - the latched view-entry one or a
 * batch-completion one - is discarded when it lands instead of restoring the
 * pre-clear answer. A fresh check that cannot run sets the unknown flag rather
 * than resolving into a confident badge in either direction.
 *
 * @returns {Promise<Object<string,{present:number,total:number}>|null>}
 */
export async function invalidateAndReprobeOfflineCache() {
  rt.offlineProbeEpoch += 1;
  rt.offlineProbeStarted = false;
  // (v5.17.285) The Ahadeeth badges read the same caches, so the map measured
  // before the clear is the same stale answer: drop it and clear the latch, or
  // the tiles keep claiming downloads the clear deleted until the reader
  // leaves the view and comes back.
  rt.hadithOfflineProbeStarted = false;
  store.dispatch(actions.setOfflineProbe(null));
  store.dispatch(actions.setOfflineProbeUnknown(false));
  store.dispatch(actions.setHadithOfflineBooks(null));
  const epoch = rt.offlineProbeEpoch;
  const state = store.getState();
  let probe = null;
  try {
    probe = await probeOfflineGroups({
      books: state.hadith?.index?.books,
      editions: state.tafsirEditions?.editions,
    });
  } catch {
    probe = null;
  }
  if (!probeEpochIsCurrent(epoch)) return null;
  if (probe) store.dispatch(actions.setOfflineProbe(probe));
  else store.dispatch(actions.setOfflineProbeUnknown(true));
  // The book badges follow the same clear. A re-read that cannot run leaves the
  // map dropped: the tiles then fall back to the app's own record of what it
  // downloaded, which the clear itself reset - a measurement that failed is not
  // evidence about the device, so it must not overrule that record.
  try {
    const books = await probeHadithBooks({ books: state.hadith?.index?.books });
    if (probeEpochIsCurrent(epoch) && books) {
      store.dispatch(actions.setHadithOfflineBooks(books));
    }
  } catch {
    /* the map stays dropped */
  }
  return probe;
}
