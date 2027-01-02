/**
 * domain/offline.js — offline-library content inventory (v5.3.0). Pure
 * URL builders over core/config: no fetching, no state. The batch engine
 * (app/offlineJobs.js) walks these lists through fetchJSON, which warms
 * the service worker's data cache file by file — state is never loaded,
 * so a 50MB hadith book costs bandwidth and disk, not memory.
 */

import {
  QURAN_META_URL,
  QURAN_SURAH_URL,
  TRANSLATION_EDITIONS,
  TRANSLATION_URL,
  MUSHAF_META_URL,
  MUSHAF_LINES_URL,
  MUSHAF_PAGE_URL,
  MUSHAF_PAGE_COUNT,
  HADITH_INDEX_URL,
  HADITH_BOOK_URL,
  TAFSIR_EDITIONS_URL,
  TAFSIR_TEXT_URL,
  QURAN_WORDS_URL,
  QURAN_WORD_STUDY_URL,
  QURAN_DICT_URL,
  ROOTS_MEANING_URL,
  QURAN_ROOTS_URL,
  QURAN_ROOTS_FULL_URL,
  TAJWEED_PRACTICE_POOL_URL,
  RECITERS_URL,
} from '../core/config.js';
import { MUSHAF_GLYPH_FONT_URL } from '../core/config/quran.js';

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, k) => from + k);
const SURAH_NUMBERS = range(1, 114);
const ID_RE = /^[a-z0-9-]{1,40}$/;

/** Display order, ids (persisted in settings.offline), honest sizes. */
export const OFFLINE_GROUPS = Object.freeze([
  // (2026-12-30) THE SIZES ARE MEASURED ON DISK, NOT DECLARED. Each figure below
  // is what a real download of that group put on the device, measured in the
  // harness on 2026-12-30, one group per run, in MiB, rounded UP to the whole MB
  // the row shows. They replace figures nobody
  // had ever checked against a download: five of the six over-declared (hadith
  // said 50 and weighs 35, words said 65 and weighs 46) and the mushaf row
  // under-declared (said 3, weighs 4.5). A row whose job is telling a reader what
  // a download costs cannot carry an estimate. If you change what a group
  // downloads, measure it again; do not re-derive it from these.
  // A ROW IS A CEILING: it may never promise less than the download costs, so
  // every figure below is the measured size rounded UP. Over-promising by half a
  // megabyte costs a reader nothing; under-promising costs him a surprise on his
  // data plan. Do not "fix" these back to nearest-integer.
  { id: 'quran', sizeMB: 6, gzMB: 1 }, // device delta 5.11 MiB, 2 Jan 2027
  { id: 'translations', sizeMB: 11, gzMB: 2 }, // device delta 10.42 MiB, 2 Jan 2027
  // The page data only - meta, 604 pages, the lines file. The printed faces are
  // the row below, and each row states what tapping that row downloads.
  { id: 'mushaf', sizeMB: 6, gzMB: 2 }, // device delta 5.01 MiB, 2 Jan 2027
  // (2026-12-30) The 604 printed-page faces. MEASURED, not estimated: HEAD on all
  // 604 URLs from the CDN sums to 97,748,500 bytes (smallest 40,956, largest
  // 226,556), which is 93.2MiB - so the row said 94 before the 2 Jan re-measure,
  // and says 95 now (rounded up, see the rule above); it started at 80. woff2 is
  // already compressed, so the compressed figure is the same. TO RE-MEASURE: open
  // the Offline library on a fresh profile with service workers allowed, tap this
  // row, wait until the caches go quiet, and take
  // navigator.storage.estimate().usage after minus before - not a sum of the
  // files, which under-counts against what the device actually stores.
  // Their own row because they are their own decision: a reader taps for them,
  // and the mushaf row does not claim the pages are offline until they are here.
  { id: 'mushafFonts', sizeMB: 95, gzMB: 94 }, // device delta 94.06 MiB, 2 Jan 2027
  { id: 'hadith', sizeMB: 71, gzMB: 6 }, // device delta 70.60 MiB, 2 Jan 2027
  { id: 'tafsir', sizeMB: 52, gzMB: 8 }, // device delta 51.35 MiB, 2 Jan 2027
  { id: 'words', sizeMB: 69, gzMB: 5 }, // device delta 68.66 MiB (peak 81.08), 2 Jan 2027
]);

export const OFFLINE_GROUP_IDS = Object.freeze(OFFLINE_GROUPS.map((g) => g.id));

export function quranUrls() {
  return [RECITERS_URL, QURAN_META_URL, ...SURAH_NUMBERS.map((n) => QURAN_SURAH_URL(n))];
}

export function translationUrls() {
  return TRANSLATION_EDITIONS.filter((e) => !e.inline).flatMap((e) =>
    SURAH_NUMBERS.map((n) => TRANSLATION_URL(e.id, n))
  );
}

export function mushafUrls() {
  // (2026-12-26) THE GRID IS PART OF THE MUSHAAF, and leaving it out was a
  // defect in what shipped: a reader who downloaded the mushaf for offline got
  // 605 files and not the one that makes a page drawable, so every page opened
  // as the permanent skeleton - frame, cartouche, folio, eight grey bars, no
  // text, no retry. 347's own bug, surviving its fix by another route.
  // The grid goes LAST on purpose. The batch writes these into DATA_CACHE in
  // order and putWithEviction drops the oldest third when a put hits quota, so
  // the last file written is the one least likely to be dropped by the batch
  // that is writing it. The durable answer is the shell - see the note in sw.js
  // - and that waits for a release note in Main's words.
  return [
    MUSHAF_META_URL,
    ...range(1, MUSHAF_PAGE_COUNT).map((n) => MUSHAF_PAGE_URL(n)),
    MUSHAF_LINES_URL,
  ];
}

/**
 * The 604 page faces, built from the one URL builder the renderer uses - never
 * retyped, so a change to where the faces live cannot leave this list behind.
 */
export function mushafFontUrls() {
  return range(1, MUSHAF_PAGE_COUNT).map((n) => MUSHAF_GLYPH_FONT_URL(n));
}

export function wordsUrls() {
  return [
    QURAN_ROOTS_URL,
    QURAN_ROOTS_FULL_URL,
    ROOTS_MEANING_URL,
    QURAN_DICT_URL,
    TAJWEED_PRACTICE_POOL_URL,
    ...SURAH_NUMBERS.flatMap((n) => [QURAN_WORDS_URL(n), QURAN_WORD_STUDY_URL(n)]),
  ];
}

/**
 * (v5.17.221, C38) one hadith book as its own offline job. Its completion
 * row lives in settings.offline under `hadith:<bookId>`, the same
 * { done, total, at } row every group uses, so no new storage shape. The
 * `hadith` GROUP row is never touched by a single-book job, so one book
 * can neither complete nor fail the group.
 */
export const HADITH_BOOK_ROW_RE = /^hadith:[a-z0-9-]{1,40}$/;

export function hadithBookRowKey(bookId) {
  return typeof bookId === 'string' && ID_RE.test(bookId) ? `hadith:${bookId}` : null;
}

/** A settings.offline key is a group id or a single-hadith-book row. */
export function isOfflineRowKey(key) {
  return (
    typeof key === 'string' && (OFFLINE_GROUP_IDS.includes(key) || HADITH_BOOK_ROW_RE.test(key))
  );
}

/**
 * The job for ONE book, or null when the id is not in the catalog. The URL
 * is exactly the one the group job and the reader fetch (HADITH_BOOK_URL),
 * so the cached bytes are what the network serves, untouched.
 */
export function hadithBookJob(books, bookId) {
  const key = hadithBookRowKey(bookId);
  if (!key || !Array.isArray(books) || !books.some((b) => b?.id === bookId)) return null;
  return { key, urls: [HADITH_BOOK_URL(bookId)] };
}

/**
 * (C59) 'ready' | 'missing' for one book, decided the way the badge must read
 * it. The stored rows record a FINISHED job, so they can say "offline" about a
 * file the cache no longer holds. When the view has a cache answer for this
 * book (`probe`), that answer wins; when the check could not run, the stored
 * row stands unchanged — a failed check is not a finding.
 *
 * A bundled book is service-worker-precached and its badge was always honest,
 * so it stays ready without a probe.
 *
 * @param {{id:string,bundled?:boolean}} book
 * @param {{offline?:object, probe?:Object<string,boolean>|null}} sources
 */
export function hadithBookOfflineStatus(book, { offline, probe } = {}) {
  const id = book?.id;
  if (typeof id !== 'string' || !id) return 'missing';
  if (book.bundled === true) return 'ready';
  if (probe && typeof probe === 'object' && Object.prototype.hasOwnProperty.call(probe, id)) {
    return probe[id] ? 'ready' : 'missing';
  }
  return hadithBookOfflineState(offline, id) === 'done' ? 'ready' : 'missing';
}

/**
 * 'done' | 'partial' | 'none' for one book: its own row, or the whole
 * hadith group row when that finished. Strict done === total, like groups.
 */
export function hadithBookOfflineState(offline, bookId) {
  const complete = (row) => {
    const total = Number(row?.total);
    const done = Number(row?.done);
    return Number.isFinite(total) && total > 0 && done === total;
  };
  const key = hadithBookRowKey(bookId);
  if (complete(offline?.hadith)) return 'done';
  const row = key ? offline?.[key] : null;
  if (complete(row)) return 'done';
  return row && Number(row.total) > 0 ? 'partial' : 'none';
}

/** Index-first groups: book/edition ids come from their catalogs. */
export async function hadithUrls(fetchJSON) {
  const index = await fetchJSON(HADITH_INDEX_URL);
  const books = Array.isArray(index?.books) ? index.books : [];
  const ids = books.map((b) => b?.id).filter((id) => typeof id === 'string' && ID_RE.test(id));
  return { indexUrl: HADITH_INDEX_URL, urls: ids.map((id) => HADITH_BOOK_URL(id)) };
}

export async function tafsirUrls(fetchJSON) {
  const catalog = await fetchJSON(TAFSIR_EDITIONS_URL);
  const editions = Array.isArray(catalog?.editions) ? catalog.editions : [];
  const ids = editions
    .filter((e) => e?.bundled === true)
    .map((e) => e?.id)
    .filter((id) => typeof id === 'string' && ID_RE.test(id));
  return {
    indexUrl: TAFSIR_EDITIONS_URL,
    urls: ids.flatMap((id) => SURAH_NUMBERS.map((n) => TAFSIR_TEXT_URL(id, n))),
  };
}
