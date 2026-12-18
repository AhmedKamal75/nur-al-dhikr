/**
 * domain/audioBatch.js — (NF03-RESUME) pure batch-queue logic.
 *
 * No DOM, no store, no IDB: the persistence edge lives in
 * services/audioStore.js (batchQueue object store) and the orchestration
 * in app/handlers/audio.js. Everything here is a pure function over
 * plain data, trivially unit-testable.
 */

const validSurah = (n) => Number.isFinite(n) && n >= 1 && n <= 114;

function cleanList(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.map(Number).filter(validSurah))].sort((a, b) => a - b);
}

/**
 * Truly-pending surahs: queued, minus already-downloaded files, minus
 * learned-missing surahs (a 404 is permanent classification, never work).
 * `downloadedKeys` are audioKey strings (`<moshaf>:<surah>`);
 * `missing` is an iterable of surah numbers for the same moshaf.
 */
export function reconcilePending(queued, moshafId, downloadedKeys, missing) {
  const have = new Set();
  if (downloadedKeys && typeof downloadedKeys === 'object') {
    for (const k of downloadedKeys) {
      const m = /^(.+):(\d+)$/.exec(String(k));
      if (m && m[1] === moshafId) have.add(Number(m[2]));
    }
  }
  const gone = new Set((missing || []).map(Number).filter(validSurah));
  return cleanList(queued).filter((n) => !have.has(n) && !gone.has(n));
}

/** Queue remainder after one surah finished (success or permanent miss). */
export function remainingAfter(queue, finishedSurah) {
  const done = Number(finishedSurah);
  return cleanList(queue).filter((n) => n !== done);
}

/** True when there is resumable work left after reconciliation. */
export function hasResumableWork(pending) {
  return Array.isArray(pending) && pending.length > 0;
}

/** The full-surah batch covers every surah of the mushaf. */
export const BATCH_SURAHS = 114;

/**
 * (C68) Who the full-surah batch would actually queue, from the same two
 * facts the handler uses: no download record for this reciter, and no known
 * reciter-specific 404. The view and the handler both call this, so the number
 * on the button and the work the tap does cannot disagree.
 *
 * It is a snapshot of records and known 404s, not a disk inventory: a file
 * whose record says downloaded but whose bytes were evicted still counts as
 * recorded here, exactly as it does in the handler.
 */
export function batchEligibility({ downloads, moshafId, isUnavailable } = {}) {
  const eligible = [];
  let downloaded = 0;
  let unavailable = 0;
  for (let n = 1; n <= BATCH_SURAHS; n += 1) {
    const recorded = Boolean(downloads && downloads[`${moshafId}:${n}`]);
    if (recorded) {
      downloaded += 1;
      continue;
    }
    if (typeof isUnavailable === 'function' && isUnavailable(n)) {
      unavailable += 1;
      continue;
    }
    eligible.push(n);
  }
  return {
    eligible,
    downloaded,
    unavailable,
    // The two zero states are different facts: everything recorded, or nothing
    // left that this reciter can serve. A view must never show one for the other.
    allDownloaded: downloaded === BATCH_SURAHS,
  };
}

/**
 * (C68, v5.17.301) Which action label a batch of `n` files takes. Only two
 * remain, because only two are different sentences: up to ten files the label
 * is the action plus the counted phrase («تحميل ٣ ملفات»), and above ten it
 * names the remainder («تحميل الملفات المتبقية (١١)»). Agreement inside the
 * phrase is the count table's job now, not this function's — a second
 * one/two/few split here would be a second grammar to keep in step.
 */
export function downloadActionKey(n) {
  const count = Number(n);
  if (!Number.isFinite(count) || count <= 0) return null;
  if (count > 10) return 'audio.downloadMany';
  return 'audio.downloadAction';
}

/**
 * (C68) The message an empty queue gets. The two ways of being empty are
 * different facts and must never share a sentence: everything recorded is not
 * the same news as nothing left to fetch from this reciter.
 */
export function emptyBatchKey(allDownloaded) {
  return allDownloaded ? 'audio.allDone' : 'audio.noneAvailable';
}
