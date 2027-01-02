/**
 * storage.js
 * The only module allowed to touch localStorage directly.
 * Everything returns a Result ({ success, value, error }) and never throws
 * during normal operation.
 *
 * (v5.15.0) the IndexedDB custom-content backend (idbPut/idbDelete/
 * idbClear + estimateStorageBytes) is gone with zero callers: custom
 * content persists inside the localStorage snapshot (PERSISTED_KEYS),
 * audio blobs live in the audio store's own database, and the reset
 * path wipes nurAlDhikrDB by name. Dead code is a liability, not an asset.
 *
 * (v5.17.226, C41) recovery copies. While a tab is stale because another tab
 * wrote the shared snapshot, its own saves land in a copy instead, so
 * nothing the reader typed after the banner is lost. Copies are PER TAB
 * (`<key>:recovery:<tabId>` plus a small index), because two stale tabs
 * sharing one slot would erase each other exactly the way the shared
 * snapshot did. Each copy carries its own write time inside an envelope, so
 * a restore can tell whether it would replace newer live data.
 */

import { STORAGE_KEY } from './config.js';
import { ok, fail, storageAvailable } from './utils.js';

const memoryFallback = new Map();
const hasLocalStorage = storageAvailable('localStorage');

/** Prefix of a per-tab recovery copy. */
export const RECOVERY_PREFIX = `${STORAGE_KEY}:recovery:`;
/** Index of live copies: JSON { [tabId]: writtenAtMs }. */
export const RECOVERY_INDEX_KEY = `${STORAGE_KEY}:recovery-index`;
/** A short id that is unique per page (tab) instance. */
export function newTabId() {
  return `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function readKey(key) {
  try {
    const raw = hasLocalStorage ? localStorage.getItem(key) : memoryFallback.get(key);
    if (!raw) return ok(null);
    return ok(JSON.parse(raw));
  } catch (err) {
    return fail(err);
  }
}

/**
 * The raw snapshot string this tab last wrote. A tab's own write is not
 * another tab's, and the boot window cannot tell them apart by content alone:
 * a pending change lives in memory while the disk still holds this tab's
 * previous write, so disk and state differ without anything foreign happening.
 */
let lastOwnSnapshot = null;

/**
 * (2027-01-02, Main) A WRITE TO THE MEMORY MAP IS NOT A SAVE.
 *
 * When localStorage is unavailable every write landed in `memoryFallback` and
 * this returned success, so the store cleared its failure flag, never called
 * onPersistError, and the reader was told nothing while everything they did was
 * going to vanish when the app closed. The failure machinery works - a
 * QuotaExceeded from setItem produces the toast correctly - and the Map is
 * exactly what switched it off.
 *
 * So a write that only reached memory reports failure, with a reason of its own
 * so a caller can tell "the disk refused" from "there is no disk".
 */
export const STORAGE_UNAVAILABLE = 'storage-unavailable';

function writeKey(key, state) {
  try {
    const raw = JSON.stringify(state);
    if (hasLocalStorage) {
      localStorage.setItem(key, raw);
    } else {
      // Kept for this session so the app still behaves; reported as a failure
      // because it is not a save.
      memoryFallback.set(key, raw);
      if (key === STORAGE_KEY) lastOwnSnapshot = raw;
      return fail(new Error(STORAGE_UNAVAILABLE));
    }
    if (key === STORAGE_KEY) lastOwnSnapshot = raw;
    return ok(true);
  } catch (err) {
    return fail(err);
  }
}

/** The raw snapshot this tab last wrote, or null if it has not written one. */
export function lastWrittenSnapshot() {
  return lastOwnSnapshot;
}

function removeKey(key) {
  try {
    if (hasLocalStorage) localStorage.removeItem(key);
    else memoryFallback.delete(key);
    return ok(true);
  } catch (err) {
    return fail(err);
  }
}

function allKeys() {
  if (!hasLocalStorage) return [...memoryFallback.keys()];
  const keys = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key) keys.push(key);
    }
  } catch {
    /* a broken store yields no keys, never a throw */
  }
  return keys;
}

/* ------------------------------------------------------------------ */
/* localStorage: settings + lightweight state snapshot                 */
/* ------------------------------------------------------------------ */

export function loadState() {
  return readKey(STORAGE_KEY);
}

/**
 * The raw snapshot string, unparsed. Used only to answer "did another tab
 * write between my hydrate and my listener being attached" — a string
 * comparison, so nothing can be lost to a parse.
 */
export function loadStateRaw() {
  try {
    if (hasLocalStorage) return localStorage.getItem(STORAGE_KEY);
    return memoryFallback.get(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

export function saveState(state) {
  return writeKey(STORAGE_KEY, state);
}

/* ------------------------------------------------------------------ */
/* (v5.17.239, B127) the rescue slot for a snapshot this build cannot  */
/* use: a payload stamped by a newer shell, or bytes that will not     */
/* parse at all.                                                       */
/* ------------------------------------------------------------------ */

/**
 * One key per payload version, or `parse` when the bytes could not be read.
 * It holds the EXACT raw string, because a re-serialized copy would be this
 * build's reading of a payload it does not understand, which is the thing the
 * guard exists to prevent.
 *
 * `saveState` cannot reach these keys: it writes STORAGE_KEY and nothing else.
 * Only the rescue path writes here, and a factory reset sweeps the prefix.
 */
export const FAULT_RESCUE_PREFIX = `${STORAGE_KEY}:future:`;

function writeRawKey(key, raw) {
  try {
    if (hasLocalStorage) {
      localStorage.setItem(key, raw);
      return ok(true);
    }
    memoryFallback.set(key, raw);
    return fail(new Error(STORAGE_UNAVAILABLE));
  } catch (err) {
    return fail(err);
  }
}

function readRawKey(key) {
  try {
    const raw = hasLocalStorage ? localStorage.getItem(key) : memoryFallback.get(key);
    return typeof raw === 'string' && raw ? raw : null;
  } catch {
    return null;
  }
}

function faultSlot(version) {
  return version === null || version === undefined ? 'parse' : String(version);
}

/** Keep the raw snapshot. Returns { success } like every other write. */
export function saveFaultRescue(version, raw) {
  if (typeof raw !== 'string' || !raw)
    return fail(new Error('saveFaultRescue needs the raw snapshot'));
  return writeRawKey(`${FAULT_RESCUE_PREFIX}${faultSlot(version)}`, raw);
}

/** The raw snapshot kept for that version, or null. */
export function loadFaultRescue(version) {
  return readRawKey(`${FAULT_RESCUE_PREFIX}${faultSlot(version)}`);
}

/* ------------------------------------------------------------------ */
/* (v5.17.226, C41) per-tab recovery copies                            */
/* ------------------------------------------------------------------ */

function readIndex() {
  const result = readKey(RECOVERY_INDEX_KEY);
  const value =
    result.success && result.value && typeof result.value === 'object' ? result.value : {};
  const out = {};
  for (const [id, at] of Object.entries(value)) {
    if (typeof id === 'string' && id && Number.isFinite(Number(at))) out[id] = Number(at);
  }
  return out;
}

function writeIndex(index) {
  return writeKey(RECOVERY_INDEX_KEY, index);
}

/** Save this tab's copy. Never touches another tab's copy. */
export function saveRecovery(tabId, state) {
  if (!tabId) return fail(new Error('saveRecovery needs a tab id'));
  const at = Date.now();
  const written = writeKey(`${RECOVERY_PREFIX}${tabId}`, { at, state });
  if (!written.success) return written;
  const index = readIndex();
  index[tabId] = at;
  return writeIndex(index);
}

/** Accept either the envelope or a bare snapshot (pre-envelope copy). */
function unpack(value) {
  if (value && typeof value === 'object' && value.state && typeof value.state === 'object') {
    return { at: Number.isFinite(Number(value.at)) ? Number(value.at) : 0, state: value.state };
  }
  return { at: 0, state: value };
}

/**
 * Every live copy, newest first: [{ id, at, state }].
 *
 * A copy whose index entry never landed (the index write is the second,
 * smaller write and can fail at quota) is adopted here rather than left
 * invisible on disk forever.
 */
export function loadRecoveryCopies() {
  const index = readIndex();
  const next = { ...index };
  let changed = false;
  for (const key of allKeys()) {
    if (!key.startsWith(RECOVERY_PREFIX)) continue;
    const id = key.slice(RECOVERY_PREFIX.length);
    if (!id || Object.prototype.hasOwnProperty.call(index, id)) continue;
    const raw = readKey(key);
    if (!raw.success || !raw.value) continue;
    next[id] = unpack(raw.value).at || Date.now();
    changed = true;
  }
  const copies = [];
  const kept = {};
  for (const [id, at] of Object.entries(next)) {
    const result = readKey(`${RECOVERY_PREFIX}${id}`);
    if (result.success && result.value) {
      const { at: own, state } = unpack(result.value);
      copies.push({ id, at: own || at, state });
      kept[id] = own || at;
    } else {
      changed = true; // index entry whose copy is gone
    }
  }
  if (changed) writeIndex(kept);
  return copies.sort((a, b) => b.at - a.at);
}

/** Drop one copy (the reader restored or discarded it). */
export function clearRecoveryCopy(tabId) {
  removeKey(`${RECOVERY_PREFIX}${tabId}`);
  const index = readIndex();
  delete index[tabId];
  return writeIndex(index);
}

/** Drop every copy and the index (a reset means reset). */
export function clearAllRecoveries() {
  for (const key of allKeys()) {
    if (
      key === RECOVERY_INDEX_KEY ||
      key.startsWith(RECOVERY_PREFIX) ||
      // (v5.17.239, B127) a reset means reset: the rescue copy of a payload
      // this build could not read goes with everything else.
      key.startsWith(FAULT_RESCUE_PREFIX)
    )
      removeKey(key);
  }
  return ok(true);
}
