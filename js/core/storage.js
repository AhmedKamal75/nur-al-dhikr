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
 * snapshot did. A copy is never merged into live state; the reader restores
 * it or discards it.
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

function writeKey(key, state) {
  try {
    const raw = JSON.stringify(state);
    if (hasLocalStorage) localStorage.setItem(key, raw);
    else memoryFallback.set(key, raw);
    return ok(true);
  } catch (err) {
    return fail(err);
  }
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
  const written = writeKey(`${RECOVERY_PREFIX}${tabId}`, state);
  if (!written.success) return written;
  const index = readIndex();
  index[tabId] = Date.now();
  return writeIndex(index);
}

/** Every live copy, newest first: [{ id, at, state }]. */
export function loadRecoveryCopies() {
  const index = readIndex();
  const copies = [];
  const pruned = {};
  for (const [id, at] of Object.entries(index)) {
    const result = readKey(`${RECOVERY_PREFIX}${id}`);
    if (result.success && result.value) {
      copies.push({ id, at, state: result.value });
      pruned[id] = at;
    }
  }
  if (Object.keys(pruned).length !== Object.keys(index).length) writeIndex(pruned);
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
