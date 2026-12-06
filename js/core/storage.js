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

function writeKey(key, state) {
  try {
    const raw = JSON.stringify(state);
    if (hasLocalStorage) localStorage.setItem(key, raw);
    else memoryFallback.set(key, raw);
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
    if (key === RECOVERY_INDEX_KEY || key.startsWith(RECOVERY_PREFIX)) removeKey(key);
  }
  return ok(true);
}
