/**
 * app/offlineJobs.js — offline-library batch downloads (v5.3.0).
 *
 * One tap warms the service worker's data cache for every on-demand
 * corpus: each URL goes through fetchJSON (validating, SW-cached) and
 * its body is discarded — state is never loaded, so bulk-fetching 50MB
 * of hadith costs bandwidth and disk, not memory. 3-wide pool (the
 * audio batch's proven shape), cancellable, quota-preflighted, with
 * throttled progress dispatches and per-group completion persisted to
 * settings.offline (explicit downloads only; casual browsing warms the
 * same cache untracked).
 */

import { fetchWithTimeout } from '../core/fetch.js';
import { fetchJSON } from './net.js';
import { actions, store } from '../core/state.js';
import { VIEWS } from '../core/config.js';
import { t } from '../core/i18n.js';
import { showToast } from '../ui/toast.js';
import { rt } from './rt.js';
import { isDataCacheName } from './dataCache.js';
import { audioCacheUsage } from '../services/audioStore.js';
import { probeOfflineGroups, invalidateAndReprobeOfflineCache } from './offlineProbe.js';
import {
  OFFLINE_GROUPS,
  HADITH_BOOK_ROW_RE,
  quranUrls,
  translationUrls,
  mushafFontUrls,
  mushafUrls,
  wordsUrls,
  hadithUrls,
  tafsirUrls,
  hadithBookJob,
  hadithBookRowKey,
  hadithBookOfflineState,
} from '../domain/offline.js';
import { fileCount } from '../core/i18n/plural.js';
import { MUSHAF_FONT_CACHE, MUSHAF_FONT_CACHE_PREFIX } from '../core/config/quran.js';

const POOL_WIDTH = 3;

/**
 * (5.17.386) FETCH THE BYTES, DO NOT PARSE THEM.
 *
 * The essentials batch exists to put ~650 corpus files into the service
 * worker's data cache. It used to do that through `fetchJSON`, which reads
 * every response with `res.json()` - so the batch built 650 JavaScript object
 * graphs on the main thread for data it never looks at, while the reader was
 * using the app.
 *
 * Measured on the live origin (390x844, 4x CPU, 1.5Mbps/150ms), two cold runs
 * identical except that the batch's data URLs were blocked in one, both sampled
 * at t=36s: one letter typed in search cost 9 long tasks and 3,694ms of
 * main-thread task time with the batch running against 3 long tasks and
 * 1,086ms without it; a dhikr tap 5 long tasks against 2; a tab switch 1,012ms
 * of task time against 253ms. None of that was the download - it was the parse.
 *
 * `priority: 'low'` asks the network layer to put these behind anything the
 * reader is waiting for, and the body is drained rather than parsed so the
 * service worker still caches the response.
 */
async function fetchBytes(url) {
  const res = await fetchWithTimeout(url, { priority: 'low' });
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  await res.arrayBuffer();
}

/**
 * (5.17.385) How often a running batch may redraw progress — and, with the
 * gate in setProgress below, the rule that makes the batch free when nobody is
 * watching it: a background download never dispatches into the store.
 *
 * It used to flush every ten files OR every 500ms, whichever came first, and
 * every flush was a whole dispatch -> render -> applyTheme of whatever screen
 * the reader happened to be on. Ten files pass in a few milliseconds on a warm
 * cache, so a stationary Home took four or five dispatches a second for the
 * length of the essentials batch: 862ms of main thread per 12 seconds, about a
 * third of a core, with nothing on screen changing. The progress bar is the
 * only thing those dispatches ever changed, so now they go out only while that
 * bar is on screen, and never more often than this floor.
 */
const PROGRESS_EVERY_MS = 500;

/**
 * The only two groups that are small enough to ship as the app's baseline
 * promise: ~2.7 MB gzipped for the whole Qur'an text plus all 604 mushaf
 * pages. Translations, hadith, tafsir and word-study are 10-50x larger and
 * stay opt-in on the Offline screen — that choice is honest there, but it
 * made the About line "works offline" false for the corpus people actually
 * recite from.
 */
const ESSENTIAL_GROUPS = Object.freeze(['quran', 'mushaf']);

/** Test-only view of the list, so a test can assert on it without guessing. */
export const ESSENTIAL_GROUPS_TEST = ESSENTIAL_GROUPS;

/**
 * How long after boot the essentials batch may start. A floor, not a timeout:
 * a background download of ~2.7 MB across ~1,400 requests has no business
 * competing with the library load or the reader's first tap.
 */
export const ESSENTIALS_DEFER_MS = 15000;

/**
 * (5.17.385) How long the reader must have been still before a background
 * download takes another file, and the clock that says when they last touched
 * the screen.
 *
 * A batch that keeps fetching while the reader is scrolling is competing with
 * the thing they are looking at: every fetch and every parse lands on the same
 * main thread as their tap. So the workers wait for a quiet moment instead of
 * taking the next file immediately. The download is slower by exactly as long
 * as the reader was busy, which is the right trade for a job nobody is
 * watching.
 */
const INTERACTION_QUIET_MS = 900;
let lastInteraction = 0;
let interactionBound = false;

/** Record that the reader did something. Exported so a test can drive it. */
export function noteReaderInteraction() {
  lastInteraction = Date.now();
}

function bindInteractionClock() {
  if (interactionBound || typeof window === 'undefined' || !window.addEventListener) return;
  interactionBound = true;
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) {
    // capture + passive: the clock must see the event even when a handler stops
    // it, and it must never be able to make a scroll janky.
    window.addEventListener(ev, noteReaderInteraction, { passive: true, capture: true });
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Wait until the reader has been still for INTERACTION_QUIET_MS. Returns
 * immediately (no await at all) when they already have been, so a quiet phone
 * pays nothing for this.
 */
async function waitForReaderToBeStill() {
  if (Date.now() - lastInteraction >= INTERACTION_QUIET_MS) return;
  while (!rt.offlineBatchCancelled && Date.now() - lastInteraction < INTERACTION_QUIET_MS) {
    await sleep(120);
  }
}

/**
 * True once a group is recorded fully downloaded (measured, not requested).
 *
 * Strict equality on purpose: a row claiming MORE files than the group has
 * is a corrupt row, and reading it as "downloaded" would strand the reader
 * behind a permanently false Offline row. The engine can only ever write
 * done <= total, so this costs nothing and refuses to believe a liar.
 */
function groupComplete(settings, id) {
  const row = settings?.offline?.[id];
  if (!row) return false;
  const total = Number(row.total);
  const done = Number(row.done);
  return Number.isFinite(total) && total > 0 && done === total;
}

/**
 * Should the essentials batch start right now? Every condition is a
 * reason NOT to spend a reader's bandwidth unasked, so this returns a
 * reason string for the caller to log rather than a bare boolean.
 */
export function essentialsAutoBlocker(settings, online, faces = null) {
  if (settings?.offlineEssentialsAuto === false) return 'opted-out';
  if (!online) return 'offline';
  if (ESSENTIAL_GROUPS.every((id) => groupComplete(settings, id))) {
    // (2026-12-30, verdict fa18e628 blocker 3) THE STORED ROW IS NOT THE QUESTION
    // THE SCREEN ASKS. The mushaf row is complete only when the printed faces are
    // here too; this branch read the stored row alone, so a device with zero
    // faces was told "the Qur'an and mushaf are already downloaded for offline
    // use" - the sentence Ahmed photographed, moved into a toast. When the caller
    // knows the faces (the same probe the row reads), the answer is the row's.
    if (
      ESSENTIAL_GROUPS.includes('mushaf') &&
      faces &&
      Number(faces.total) > 0 &&
      Number(faces.present) < Number(faces.total)
    ) {
      return 'complete-no-faces';
    }
    return 'complete';
  }
  // A batch already in flight owns the cache and the progress row.
  if (settings === null) return 'no-settings';
  // Respect an explicit data-saver. This is the one signal a reader on a
  // metered connection has given us, and it outranks our own claim.
  const conn = typeof navigator !== 'undefined' ? navigator.connection : null;
  if (conn?.saveData === true) return 'save-data';
  if (conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '2g') return 'slow-connection';
  return null;
}

/**
 * Warm the essential corpus in the background once the app is usable.
 *
 * Deliberately NOT part of the service worker's install-time addAll: that
 * call is all-or-nothing, so folding 1,436 corpus files into it would let
 * one flaky fetch fail the entire shell install. This reuses the same
 * tolerant, resumable, per-group-counted engine as a manual download, so
 * the Offline screen's "downloaded" rows are measured the same way whether
 * the batch was tapped or automatic.
 */
export function maybeAutoDownloadEssentials(faces = null) {
  const state = store.getState();
  const online = typeof navigator === 'undefined' || navigator.onLine !== false;
  const blocker = essentialsAutoBlocker(state.settings, online, faces);
  if (blocker) return blocker;
  if (state.offlineJobs?.running) return 'already-running';
  // Never compete with first paint, the library download, or the reader's
  // first tap. (v5.17.17) This floor is 15s, not ~1s, and the e2e suite is
  // why: a 1,436-request batch kicked off during boot made three unrelated
  // specs time out, because every fresh context was still saturating the
  // static server while the test wanted the main thread. Starting it right
  // after the home screen settles is just as automatic for a reader and
  // costs them nothing they were using.
  const idle = globalThis.requestIdleCallback;
  const start = () => {
    try {
      const again = essentialsAutoBlocker(store.getState().settings, online, faces);
      if (again || store.getState().offlineJobs?.running) return;
      void runOfflineBatch([...ESSENTIAL_GROUPS]);
    } catch (err) {
      console.error('[offline] essentials auto-download failed to start', err);
    }
  };
  setTimeout(() => {
    if (typeof idle === 'function') idle(start, { timeout: 5000 });
    else start();
  }, ESSENTIALS_DEFER_MS);
  return 'started';
}

function builders() {
  return {
    quran: () => quranUrls(),
    translations: () => translationUrls(),
    mushaf: () => mushafUrls(),
    mushafFonts: () => mushafFontUrls(),
    words: () => wordsUrls(),
    hadith: async () => (await hadithUrls(fetchJSON)).urls,
    tafsir: async () => (await tafsirUrls(fetchJSON)).urls,
  };
}

/**
 * The last progress this module reported, so a flush that is held back still
 * starts from the true tally rather than from the store's older one.
 */
let lastProgress = null;

/**
 * The two screens that draw the running tally: the Offline screen's progress
 * bar and the hadith book row's. Anywhere else the numbers are invisible, so
 * there is nothing for a dispatch to change.
 */
function progressOnScreen() {
  const view = store.getState().activeView;
  return view === VIEWS.OFFLINE || view === VIEWS.HADITH;
}

/**
 * (5.17.385) A batch that starts or finishes is state other code reads — a
 * second batch must refuse, the offline probe must stand down, the finished
 * row must redraw — so a phase change always lands. The running tally only
 * goes out while it is drawn somewhere.
 */
function setProgress(patch, { force = false } = {}) {
  const prev = lastProgress || store.getState().offlineJobs || {};
  const next = { ...prev, ...patch };
  lastProgress = next;
  if (!force && prev.running === next.running && !progressOnScreen()) return;
  store.dispatch(actions.setOfflineProgress(next));
}

/**
 * (2027-01-01, Main) THE END-OF-BATCH PROGRESS OBJECT IS A PURE FUNCTION OF ITS INPUTS, so the thing
 * that decides the stopped sentence can be tested where it is produced rather than only where it is
 * rendered. The bug this replaces was one word in the call site - reading rt.offlineBatchCancelled
 * thirty-five lines after the line that clears it - and every test built state directly, so nothing
 * drove the producer and nothing could see it write false.
 */
export function batchFinalProgress({ cancelled, done, total, failed }) {
  return {
    running: false,
    group: null,
    done: Number(done) || 0,
    total: Number(total) || 0,
    failed: Number(failed) || 0,
    stopped: cancelled === true,
  };
}

/** Storage preflight: refuse to start when the device can't hold the rest. */
export async function checkOfflineRoom(groupIds, lang) {
  let estimate = null;
  try {
    estimate = (await navigator.storage?.estimate?.()) || null;
  } catch {
    estimate = null;
  }
  if (!estimate || !Number.isFinite(estimate.quota)) return { ok: true, estimate };
  const compressed = store.getState().settings?.compressedDownloads === true;
  const needMB = OFFLINE_GROUPS.filter((g) => groupIds.includes(g.id)).reduce(
    (n, g) => n + (compressed ? g.gzMB : g.sizeMB),
    0
  );
  const freeMB = (estimate.quota - (estimate.usage || 0)) / (1024 * 1024);
  if (freeMB < needMB + 100) {
    showToast(t('offline.lowStorage', lang), { assertive: true });
    return { ok: false, estimate };
  }
  return { ok: true, estimate };
}

export function stopOfflineBatch() {
  rt.offlineBatchCancelled = true;
}

/**
 * (v5.3.0) wipe the SW data cache (both encodings) + forget measured
 * completion: the old-encoding bytes would otherwise sit beside the new ones,
 * costing MORE storage. Audio (IndexedDB) and the shell precache are untouched.
 *
 * (5.17.289) This is the unclaimed primitive. Anything that clears on the
 * reader's behalf goes through `clearStudyData`, which takes the data-cache claim
 * first; calling this directly skips the claim and can delete under a running
 * batch. It stays exported only because `tests/offline-gzip.test.js` pins its
 * no-Cache-API behaviour, and that test exercises the primitive deliberately.
 */
export async function clearTextCache() {
  try {
    if (typeof caches === 'undefined') return 0;
    const keys = await caches.keys();
    let n = 0;
    for (const k of keys) {
      if (isDataCacheName(k) && (await caches.delete(k))) n += 1;
    }
    return n;
  } catch {
    return 0;
  }
}

/**
 * (5.17.288) The data-cache claim.
 *
 * The clear and the batch are the only two things that write or delete the data
 * caches, and both used to check `offlineJobs.running` and then act after an
 * await: the clear waits on `storage.estimate` before deleting, and the batch
 * waits on the room check and its URL lists before it sets `running`. Either side
 * could start inside the other's window, which left a batch writing into a cache
 * the clear had just deleted.
 *
 * This is the claim that closes both windows. A token rather than a flag on the
 * progress row, because that row is presentation and is also written by throttled
 * flushes. Acquiring is synchronous, so there is no window between deciding and
 * holding, and a release only frees the claim it actually holds, so a stale
 * release cannot free someone else's.
 *
 * It sits below the handlers on purpose: the storage-mode flip clears through
 * clearStudyData, so it is covered without knowing this exists.
 */
let dataCacheClaim = null;

/** Hold the data caches for `owner` ('batch' | 'clear'), or null if held. */
export function acquireDataCacheClaim(owner) {
  if (dataCacheClaim) return null;
  dataCacheClaim = { owner };
  return dataCacheClaim;
}

/** Release a claim this caller still holds. A stale token is ignored. */
export function releaseDataCacheClaim(token) {
  if (token && dataCacheClaim === token) dataCacheClaim = null;
}

/** Who holds the data caches right now: 'batch', 'clear', or null. */
export function dataCacheClaimOwner() {
  return dataCacheClaim ? dataCacheClaim.owner : null;
}

/**
 * (5.17.288, 5.17.289) The sentence a refusal gets, chosen from who holds the
 * caches and what was refused. Keying it on the holder alone was wrong: a clear
 * refused by a clear told the reader a download had not started.
 *
 *   (batch, clear)  a download is running, nothing was cleared
 *   (clear, batch)  a clear is running, the download did not start
 *   (clear, clear)  nothing said: the action the reader asked for is the one
 *                   already running, and its own sentence is about to arrive
 *   (batch, batch)  unreachable - a batch returns before it claims when one is
 *                   already running - and silent if it ever becomes reachable
 */
export function refusalMessageKey(holder, action) {
  if (action === 'clear') return holder === 'batch' ? 'offline.clearRefusedBatch' : null;
  if (action === 'batch') return holder === 'clear' ? 'offline.batchRefusedClear' : null;
  return null;
}

/**
 * (v5.17.2, audit F-04) explicit study-data budget action: drop text-corpus
 * downloads + measured rows, report the before/after estimate for the
 * storage panel. Audio (IndexedDB) and settings are untouched.
 */

/**
 * (5.17.290) Tell the service worker a clear is starting or finishing, and wait
 * for its acknowledgement before anything is deleted. postMessage is
 * asynchronous, so sending "begin" and deleting straight away would leave the
 * same window the message exists to close, only smaller.
 *
 * The wait is bounded: a worker that never answers must not stop a reader from
 * clearing their own device, and the post-clear probe is what keeps the screen
 * honest if the worker did miss the message.
 */
const CLEAR_ACK_TIMEOUT_MS = 1000;

function tellServiceWorkerClear(phase) {
  const container = typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined;
  const worker = container && container.controller;
  if (!worker) return Promise.resolve(false);
  return new Promise((resolve) => {
    let settled = false;
    let timer = null;
    const channel = typeof MessageChannel === 'function' ? new MessageChannel() : null;
    const done = (acked) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      // Both ports are closed however this ends: a live port keeps a worker (and
      // a test runner) awake, and nothing else is going to use it.
      try {
        channel?.port1.close();
      } catch {
        /* already gone */
      }
      resolve(acked);
    };
    timer = setTimeout(() => done(false), CLEAR_ACK_TIMEOUT_MS);
    if (!channel) {
      done(false);
      return;
    }
    try {
      channel.port1.onmessage = (event) => done(event.data?.type === 'DATA_CLEAR_ACK');
      worker.postMessage({ type: `DATA_CLEAR_${phase}` }, [channel.port2]);
    } catch {
      done(false);
    }
  });
}

export async function clearStudyData(heldClaim = null) {
  const claim = heldClaim || acquireDataCacheClaim('clear');
  if (!claim) return { refused: dataCacheClaimOwner() };
  try {
    return await clearStudyDataInner();
  } finally {
    // A claim handed in belongs to the caller, who releases it.
    if (!heldClaim) releaseDataCacheClaim(claim);
  }
}

async function clearStudyDataInner() {
  // (5.17.290) Stop the worker writing into the data caches before the delete.
  // The ack is awaited, with a bound; a missed ack is not a reason to refuse.
  await tellServiceWorkerClear('BEGIN');
  try {
    return await clearTextCacheAndReport();
  } finally {
    // The worker may resume its own writes now, after a grace period. Sent even
    // when the clear threw, so a failed clear cannot pause caching for good.
    await tellServiceWorkerClear('END');
  }
}

async function clearTextCacheAndReport() {
  let before = null;
  try {
    before = (await navigator.storage?.estimate?.()) || null;
  } catch {
    before = null;
  }
  const cachesCleared = await clearTextCache();
  store.dispatch(actions.updateSettings({ offline: {} }));
  setProgress({ quota: null });
  await ensureOfflineQuota();
  // (C75) The measurement the screen is showing described the cache that was
  // just removed. Drop it, discard any check still in flight, and re-read the
  // caches once when the Offline view is the one on screen - the result is what
  // the toast and the badge are allowed to say.
  const fresh =
    store.getState().activeView === VIEWS.OFFLINE ? await invalidateAndReprobeOfflineCache() : null;
  return { cachesCleared, before, fresh };
}

/** Refresh the storage meter (called when the Offline view opens). */
export async function ensureOfflineQuota() {
  try {
    const estimate = (await navigator.storage?.estimate?.()) || null;
    if (!estimate) return;
    const quota = {
      usage: Number(estimate.usage) || 0,
      quota: Number(estimate.quota) || 0,
    };
    // (v5.2.75, PERF-02) the audio-cache budget rides the same meter so
    // GB-scale reciter packs stay visible next to the device numbers.
    const audioCache = await audioCacheUsage();
    const prev = store.getState().offlineJobs;
    if (
      prev?.quota?.usage !== quota.usage ||
      prev?.quota?.quota !== quota.quota ||
      JSON.stringify(prev?.audioCache || null) !== JSON.stringify(audioCache)
    ) {
      setProgress({ quota, audioCache });
    }
  } catch {
    /* meter is best-effort */
  }
}

/**
 * Run the batch for group ids (strings) and/or one custom job
 * `{ key, urls }` (C38: a single hadith book). A custom job fetches exactly
 * its URL list through the same fetchJSON pool and records its completion
 * under its own row key only; it never writes a group row.
 */
export async function runOfflineBatch(groupIds) {
  if (store.getState().offlineJobs?.running) return;
  // (5.17.288) A clear owns the caches while it runs: refuse rather than write
  // into a cache it is about to delete.
  const claim = acquireDataCacheClaim('batch');
  if (!claim) return { refused: dataCacheClaimOwner() };
  try {
    return await runOfflineBatchInner(groupIds);
  } finally {
    releaseDataCacheClaim(claim);
  }
}

async function runOfflineBatchInner(groupIds) {
  bindInteractionClock();
  const lang = store.getState().settings.language;
  if (typeof navigator !== 'undefined' && 'onLine' in navigator && !navigator.onLine) {
    showToast(t('offline.needOnline', lang), {
      assertive: true,
      actionLabel: t('common.retry', lang),
      onAction: () => {
        void runOfflineBatch(groupIds);
      },
    });
    return;
  }
  const ids = OFFLINE_GROUPS.map((g) => g.id).filter((id) => groupIds.includes(id));
  const customJobs = groupIds.filter(
    (j) =>
      j &&
      typeof j === 'object' &&
      typeof j.key === 'string' &&
      HADITH_BOOK_ROW_RE.test(j.key) && // never a group row key
      Array.isArray(j.urls) &&
      j.urls.length > 0 &&
      j.urls.every((u) => typeof u === 'string')
  );
  if (!ids.length && !customJobs.length) return;
  const room = await checkOfflineRoom(ids, lang);
  if (!room.ok) return;

  rt.offlineBatchCancelled = false;
  const build = builders();
  // Index-first groups resolve their URL lists up front (one catalog
  // fetch each); a failed index fails just that group, not the batch.
  const lists = customJobs.map((j) => ({ id: j.key, urls: [...j.urls] }));
  for (const id of ids) {
    try {
      lists.push({ id, urls: await build[id]() });
    } catch (err) {
      console.error('[offline] failed to list group', id, err);
      lists.push({ id, urls: [], listFailed: true });
    }
    if (rt.offlineBatchCancelled) break;
  }
  const total = lists.reduce((n, l) => n + l.urls.length, 0);
  // A lone one-book job names its row from the start: it can finish before
  // the first throttled flush, and the book page needs the key to show Stop.
  const soloKey = !ids.length && customJobs.length === 1 ? customJobs[0].key : null;
  setProgress({
    running: true,
    group: soloKey,
    done: 0,
    total,
    failed: 0,
    quota: null,
    stopped: false,
  });
  showToast(t('offline.started', lang, { n: fileCount(total, lang, { grammaticalCase: 'gen' }) }));

  let done = 0;
  let failed = 0;
  let lastFlush = 0;
  const flush = (force, group) => {
    const now = Date.now();
    // Time is the only trigger: the file count used to be one too, and that is
    // what turned a fast cache into hundreds of dispatches a second.
    if (!force && now - lastFlush < PROGRESS_EVERY_MS) return;
    lastFlush = now;
    setProgress({ running: true, group, done, total, failed });
  };
  const okByGroup = {};
  const failByGroup = {};
  const queue = [];
  for (const l of lists) for (const url of l.urls) queue.push({ group: l.id, url });

  // (CR-99) Cached-first: a file already on the device is not fetched again.
  // Before this, re-running a group re-downloaded everything, because the
  // service worker is stale-while-revalidate and every request went back to
  // the network. Reading the cache once and skipping what is in it is what
  // makes the Repair action cheap enough to be the reader's first move.
  const presentBefore = await cachedHrefSet();
  const hrefOf = (url) => new URL(url, appBaseHref()).href;
  const alreadyOnDevice = (url) => {
    const href = hrefOf(url);
    return presentBefore.has(href) || presentBefore.has(`${href}.gz`);
  };
  // Every file this batch expects to be on the device when it ends: the ones
  // it found there, plus the ones whose fetch resolved. The row's read waits
  // for these, because "the cache stopped changing" is not the same as "the
  // worker finished writing" - a write that has not started yet looks exactly
  // like one that failed.
  const expectedAfter = new Set();

  const worker = async () => {
    while (!rt.offlineBatchCancelled) {
      // (5.17.385) Never take a file while the reader is touching the app. The
      // wait sits before the shift, not after a queue-length check: three
      // workers can pass that check, all wait, and then two of them would find
      // an empty queue - which is a crash, not a pause.
      await waitForReaderToBeStill();
      if (rt.offlineBatchCancelled) break;
      const job = queue.shift();
      if (!job) break;
      if (alreadyOnDevice(job.url)) {
        expectedAfter.add(hrefOf(job.url));
        done += 1;
        okByGroup[job.group] = (okByGroup[job.group] || 0) + 1;
        flush(false, job.group);
        continue;
      }
      try {
        await fetchBytes(job.url);
        // A FACE IS ATOMIC AND THE CORPUS IS INCREMENTAL. The worker writes a
        // face all-or-nothing: a put that cannot fit empties the bucket and
        // still hands the bytes back to the page, so "the fetch resolved" is not
        // "the page is on the device". Counting it done would let the row
        // complete with a page missing - the claim this feature exists to stop -
        // so the face is read back before it counts.
        if (job.group === 'mushafFonts' && !(await cachedHas(hrefOf(job.url)))) {
          failed += 1;
          failByGroup[job.group] = (failByGroup[job.group] || 0) + 1;
          flush(false, job.group);
          continue;
        }
        expectedAfter.add(hrefOf(job.url));
        done += 1;
        okByGroup[job.group] = (okByGroup[job.group] || 0) + 1;
      } catch {
        failed += 1;
        failByGroup[job.group] = (failByGroup[job.group] || 0) + 1;
      }
      flush(false, job.group);
    }
  };
  try {
    await Promise.all(Array.from({ length: POOL_WIDTH }, () => worker()));
  } finally {
    const cancelled = rt.offlineBatchCancelled;
    rt.offlineBatchCancelled = false;
    // Persist per-group completion (measured truth overwrites any stale row).
    const prev = store.getState().settings.offline || {};
    const next = { ...prev };
    const at = Date.now();
    // (CR-99) Count what is actually in the cache now, not what the requests
    // said. A fetch that resolves is not proof the file persisted: the
    // service worker can fail a write, and its quota path evicts the oldest
    // third of the cache. So the row is written from a fresh read of the
    // caches, and a resolved fetch whose bytes did not survive counts as
    // missing.
    const presentAfter = await cachedHrefSetSettled(expectedAfter);
    const survived = (url) => {
      const href = new URL(url, appBaseHref()).href;
      return presentAfter.has(href) || presentAfter.has(`${href}.gz`);
    };
    for (const l of lists) {
      const groupTotal = l.urls.length;
      const ok = l.urls.filter(survived).length;
      if (groupTotal > 0) next[l.id] = { done: ok, total: groupTotal, at };
    }
    store.batch(() => {
      store.dispatch(actions.updateSettings({ offline: next }));
      // Through setProgress, so the phase change is seen by the gate and the
      // next batch starts from a running:false that was actually recorded.
      // (2027-01-01, Main) THE FLAG, NOT THE COUNTERS. done > 0 is true after every batch that
      // finished, so a reader whose 722 files all downloaded was told "Stopped at 722 of 722", and a
      // repair on a device that already had everything printed it too. What makes the sentence true
      // is that the batch was cancelled, so that is what travels.
      // `cancelled` was captured BEFORE the clear three dozen lines above; reading the runtime flag
      // here instead answers false on every path, which made the sentence unreachable.
      setProgress(batchFinalProgress({ cancelled, done, total, failed }));
    });
    // (CR-99) The row the reader is looking at is redrawn from the same
    // source that drew it, so a repair that finished updates the gap it just
    // filled instead of waiting for the next view open.
    {
      const now = store.getState();
      probeOfflineGroups({
        books: now.hadith?.index?.books,
        editions: now.tafsirEditions?.editions,
      })
        .then((probe) => {
          if (probe) store.dispatch(actions.setOfflineProbe(probe));
        })
        .catch(() => {
          /* a probe that cannot run leaves the rows alone */
        });
    }
    showToast(
      t(
        cancelled ? 'offline.cancelled' : failed ? 'offline.doneWithErrors' : 'offline.done',
        lang,
        {
          n: done,
        }
      ),
      { assertive: failed > 0 }
    );
  }
}

/* ------------------------------------------------------------------ */
/* C45 (v5.17.251): remove ONE hadith book again, the way it was added */
/* ------------------------------------------------------------------ */

/**
 * Every data cache the app has written, found by the same `-data` suffix
 * the service worker names them with and the reset path already filters on.
 * Enumerating instead of rebuilding the name keeps this from becoming a
 * second source of truth for the cache name.
 */
/**
 * (CR-99) The absolute URLs present in every data cache right now.
 *
 * One read for the whole batch: the alternative, a cache.match per file, is
 * thousands of awaits on the phone that can least afford them. A cache that
 * cannot be read contributes nothing rather than failing the batch.
 */
/**
 * The set, read until every URL this batch expects to be on the device is
 * there - or until the ceiling, whichever comes first.
 *
 * The worker stores a response's bytes on `event.waitUntil` instead of before
 * it answers (sw.js staleWhileRevalidate: "Store the fresh copy WITHOUT
 * delaying the response"), so the cache keeps filling after the last fetch
 * resolves and a single read taken then reports a finished download as short.
 * Two identical reads do not settle that either: they only prove nothing moved
 * between them, and a write that has not started yet looks exactly like one
 * that failed. So the wait ends on the one condition that means done - every
 * expected URL present - and the ceiling only bounds how long a genuinely lost
 * write can hold the row. A write still missing at the ceiling is reported as
 * missing, which is the honest reading of a bounded check.
 */
async function cachedHrefSetSettled(expected, { ceilingMs = 5000, pollMs = 150 } = {}) {
  const started = Date.now();
  let set = await cachedHrefSet();
  const shortOf = () => {
    let missing = 0;
    for (const href of expected) {
      if (!set.has(href) && !set.has(`${href}.gz`)) missing += 1;
    }
    return missing;
  };
  while (shortOf() > 0 && Date.now() - started < ceilingMs) {
    await new Promise((resolve) => setTimeout(resolve, pollMs));
    set = await cachedHrefSet();
  }
  return set;
}

/** The base a relative data path resolves against: this document. */
function appBaseHref() {
  const doc = globalThis.document;
  if (doc && typeof doc.baseURI === 'string' && doc.baseURI) return doc.baseURI;
  const loc = globalThis.location;
  return loc && typeof loc.href === 'string' ? loc.href : 'https://offline.invalid/';
}

/** Is this exact URL on the device right now, in any cache the batch reads? */
async function cachedHas(href) {
  for (const cache of await openDataCaches()) {
    try {
      if (await cache.match(href)) return true;
    } catch {
      /* a cache that will not answer is not evidence the file is there */
    }
  }
  return false;
}

async function cachedHrefSet() {
  const list = await openDataCaches();
  const set = new Set();
  for (const cache of list) {
    let requests = [];
    try {
      requests = await cache.keys();
    } catch {
      continue;
    }
    for (const request of requests) {
      const url = typeof request === 'string' ? request : request?.url;
      if (!url) continue;
      try {
        set.add(new URL(url, appBaseHref()).href);
      } catch {
        /* a key that is not a URL cannot match a file */
      }
    }
  }
  return set;
}

async function openDataCaches() {
  const cacheStore = globalThis.caches;
  if (
    !cacheStore ||
    typeof cacheStore.keys !== 'function' ||
    typeof cacheStore.open !== 'function'
  ) {
    return [];
  }
  try {
    // (2026-12-30, verdict on 1fa9ebc3 point 3) THE FACE BUCKET IS ONE OF THE
    // CACHES THIS BATCH READS. It was not, and three things followed: cached-first
    // never saw a face, so a stopped batch restarted from page 1 and the hint's
    // promise that it carries on was false; the row written after a faces batch
    // was counted from a set that could not contain a face; and a face the worker
    // failed to store was indistinguishable from one it stored.
    const names = (await cacheStore.keys()).filter(
      (name) => isDataCacheName(name) || name === MUSHAF_FONT_CACHE
    );
    return await Promise.all(names.map((name) => cacheStore.open(name)));
  } catch {
    return [];
  }
}

/**
 * How many of the hadith group's book files are in the cache right now.
 *
 * The group row's number is read as "N of M files on this device", so it has
 * to come from the cache rather than from the run that wrote it: a book
 * downloaded on its own is the same file, and a file the reader removed is
 * not there any more. Returns null when the catalog is not loaded, in which
 * case the row is left alone.
 */
async function cachedHadithBookCount(books) {
  const ids = (Array.isArray(books) ? books : [])
    .map((b) => b?.id)
    .filter((id) => typeof id === 'string' && hadithBookJob(books, id));
  if (!ids.length) return null;
  const cacheList = await openDataCaches();
  if (!cacheList.length) return null;
  let present = 0;
  for (const id of ids) {
    const url = hadithBookJob(books, id).urls[0];
    for (const cache of cacheList) {
      let hit = null;
      try {
        hit = await cache.match(url);
      } catch {
        hit = null;
      }
      if (hit) {
        present += 1;
        break;
      }
    }
  }
  return present;
}

/**
 * Bytes the browser frees for one cached response; 0 when it cannot say.
 *
 * (v5.17.299) Measured from the STORED BODY, not from content-length. The
 * Cache API holds the decoded bytes, while a data file served with
 * `content-encoding: gzip` reports its compressed transfer length in the
 * header. Reading the header had the app promise 5.2 MB on the tile and free
 * 1.2 MB on removal for the same book — two numbers for one fact, which is
 * how a reader learns to distrust every number on the screen. The body is the
 * same measure the tile and the download control state, so the number that
 * comes back is the number that went in. The header is a fallback only, for a
 * response whose body cannot be read.
 */
async function cachedBytes(response) {
  if (!response) return 0;
  try {
    const blob = await response.clone().blob();
    if (Number.isFinite(blob?.size) && blob.size > 0) return blob.size;
  } catch {
    /* body read failed — fall back to the header */
  }
  try {
    const length = Number(response.headers?.get?.('content-length'));
    if (Number.isFinite(length) && length > 0) return length;
  } catch {
    return 0;
  }
  return 0;
}

/**
 * What removing this book would free, measured from the cached responses the
 * download itself wrote. (v5.17.299) That is the book's file size — the same
 * number the tile and the download control show — because the cache stores the
 * decoded bytes. It is never estimated from the record count. Returns 0 when
 * the book is unknown or its entry is gone, and the dialog then says so rather
 * than naming a number it does not have.
 */
export async function hadithBookCachedBytes(bookId) {
  const job = hadithBookJob(store.getState().hadith?.index?.books, bookId);
  if (!job) return 0;
  let bytes = 0;
  for (const cache of await openDataCaches()) {
    for (const url of job.urls) {
      let hit = null;
      try {
        hit = await cache.match(url);
      } catch {
        hit = null;
      }
      if (hit) bytes += await cachedBytes(hit);
    }
  }
  return bytes;
}

/**
 * Remove ONE hadith book's downloaded text.
 *
 * Deletes that book's own cached entries and nothing else. The hadith index,
 * every other book, the shell cache and the audio store are separate entries,
 * and the reader's notes, highlights, bookmarks and place in the book live in
 * the persisted state payload rather than in this cache entry — so they cannot
 * be reached by this deletion. That is why the confirmation can promise they
 * survive without a "unless" clause.
 *
 * The completion rows are recomputed rather than wiped: the book's own row
 * goes, and the hadith group row is recounted from the cache, so the Offline
 * screen shows how many of the group's files are actually on the device
 * instead of a row that says "downloaded" about something that is not. A
 * partial row over-reports in the same way, so it is recounted too.
 *
 * Returns { removed, bytes, deleted, reason }. `reason: 'not-downloaded'` is
 * the no-op case; the caller must not turn it into a dialog. `reason: 'busy'`
 * means a batch owns the cache right now.
 */
/** The names of every face bucket the app has written, current or older. */
async function faceCacheNames() {
  if (typeof caches === 'undefined' || !caches.keys) return [];
  try {
    return (await caches.keys()).filter((name) =>
      String(name).startsWith(MUSHAF_FONT_CACHE_PREFIX)
    );
  } catch {
    return [];
  }
}

/** Every face bucket the app has written, current generation or older. */
async function openFaceCaches() {
  if (typeof caches === 'undefined' || !caches.keys) return [];
  let names = [];
  try {
    names = await caches.keys();
  } catch {
    return [];
  }
  const out = [];
  for (const name of names) {
    if (!String(name).startsWith(MUSHAF_FONT_CACHE_PREFIX)) continue;
    try {
      out.push(await caches.open(name));
    } catch {
      /* a cache that will not open holds nothing this can free */
    }
  }
  return out;
}

/** What the faces on this device weigh, in bytes. */
export async function mushafFontsCachedBytes() {
  let bytes = 0;
  for (const cache of await openFaceCaches()) {
    let keys = [];
    try {
      keys = await cache.keys();
    } catch {
      continue;
    }
    for (const req of keys) {
      try {
        const hit = await cache.match(req);
        if (hit) bytes += await cachedBytes(hit);
      } catch {
        /* an unreadable entry weighs nothing this can report */
      }
    }
  }
  return bytes;
}

/**
 * (2026-12-30, verdict fa18e628 blocker 1) THE FACES A READER CAN TAKE BACK.
 *
 * Before this there was no path in the app that deleted this bucket: the study
 * clear only touches `-data` caches, the offline screen removed hadith books
 * only, activate now exempts the bucket, and the batch evicts only on a failed
 * put. So a reader who tapped the row spent 94MB that no control could give
 * back. This frees it, and it deletes the STORED ROW with the bytes: leaving a
 * complete row over an empty bucket would read as the evicted state - "was
 * downloaded, not on this device now" - for a removal the reader asked for.
 */
export async function removeMushafFonts() {
  const state = store.getState();
  if (state.offlineJobs?.running) return { removed: false, bytes: 0, deleted: 0, reason: 'busy' };
  const stored = Boolean(state.settings?.offline?.mushafFonts);
  // THE SIZE THE READER IS TOLD THEY GOT BACK IS THE BUCKET'S OWN BYTES, read
  // from the stored bodies before anything is deleted - never the row's declared
  // figure. A number that came from a constant is wrong the day the cut changes.
  let bytes = 0;
  for (const cache of await openFaceCaches()) {
    let keys = [];
    try {
      keys = await cache.keys();
    } catch {
      continue;
    }
    for (const req of keys) {
      try {
        const hit = await cache.match(req);
        if (hit) bytes += await cachedBytes(hit);
      } catch {
        /* bytes are a courtesy in the toast, not the proof of removal */
      }
    }
  }
  // A cache is deleted whole or not at all, so a removal that fails partway
  // cannot leave a half-emptied bucket behind.
  let deleted = 0;
  for (const name of await faceCacheNames()) {
    try {
      if (await caches.delete(name)) deleted += 1;
    } catch {
      /* the check below decides what the row is allowed to say */
    }
  }
  const stillThere = [];
  for (const name of await faceCacheNames()) {
    try {
      const cache = await caches.open(name);
      if ((await cache.keys()).length > 0) stillThere.push(name);
    } catch {
      stillThere.push(name);
    }
  }
  // The bucket and the row go together or neither does: a row that says
  // not-downloaded over a bucket that still holds faces is the same class of
  // wrong as a row that says complete over an empty one.
  if (stillThere.length) return { removed: false, bytes, deleted, reason: 'incomplete' };
  // An empty bucket is not a removal: nothing was freed and nothing was
  // recorded, so the control should not have been offered at all.
  if (!bytes && !stored) return { removed: false, bytes: 0, deleted, reason: 'not-downloaded' };
  const prev = { ...(store.getState().settings?.offline || {}) };
  delete prev.mushafFonts;
  store.dispatch(actions.updateSettings({ offline: prev }));
  return { removed: true, bytes, deleted };
}

export async function removeHadithBook(bookId) {
  const state = store.getState();
  const key = hadithBookRowKey(bookId);
  const job = hadithBookJob(state.hadith?.index?.books, bookId);
  if (!key || !job) return { removed: false, bytes: 0, deleted: 0, reason: 'unknown-book' };
  if (hadithBookOfflineState(state.settings?.offline, bookId) !== 'done') {
    return { removed: false, bytes: 0, deleted: 0, reason: 'not-downloaded' };
  }
  // A batch owns the cache and the rows while it runs. The control is
  // disabled then, but a confirmation opened just before the batch started
  // can still land here, so the check lives in the removal itself.
  if (state.offlineJobs?.running) {
    return { removed: false, bytes: 0, deleted: 0, reason: 'busy' };
  }
  let bytes = 0;
  let deleted = 0;
  for (const cache of await openDataCaches()) {
    for (const url of job.urls) {
      let hit = null;
      try {
        hit = await cache.match(url);
      } catch {
        hit = null;
      }
      if (!hit) continue;
      bytes += await cachedBytes(hit);
      try {
        if (await cache.delete(url)) deleted += 1;
      } catch {
        /* a cache that refuses the delete leaves the row honest below */
      }
    }
  }
  const prev = { ...(state.settings?.offline || {}) };
  const at = Date.now();
  const group = prev.hadith;
  if (group && Number(group.total) > 0) {
    // The row is read as "N of M files on this device", so it is recomputed
    // from the cache instead of decremented: a partial row over-reports too,
    // and the row does not record which files its count covered.
    const present = await cachedHadithBookCount(state.hadith?.index?.books);
    if (present !== null) {
      const total = Number(group.total) || 0;
      prev.hadith = { ...group, done: Math.min(total, Math.max(0, present)), at };
    }
  }
  delete prev[key];
  store.dispatch(actions.updateSettings({ offline: prev }));
  return { removed: true, bytes, deleted };
}
