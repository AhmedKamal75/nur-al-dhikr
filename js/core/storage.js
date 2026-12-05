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
 * (v5.17.226, C41) a second key, RECOVERY_KEY: while this tab is stale
 * because another tab wrote the shared snapshot, its own saves land there
 * instead, so nothing the reader typed after the banner is lost. It is a
 * copy, never a merge — the reader restores it or discards it.
 */

import { STORAGE_KEY } from './config.js';
import { ok, fail, storageAvailable } from './utils.js';

const memoryFallback = new Map();
const hasLocalStorage = storageAvailable('localStorage');

/** (v5.17.226, C41) this tab's own copy of its snapshot while it is stale. */
export const RECOVERY_KEY = `${STORAGE_KEY}:recovery`;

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
/* (v5.17.226, C41) the stale tab's recovery copy                      */
/* ------------------------------------------------------------------ */

export function loadRecovery() {
  return readKey(RECOVERY_KEY);
}

export function saveRecovery(state) {
  return writeKey(RECOVERY_KEY, state);
}

export function clearRecovery() {
  return removeKey(RECOVERY_KEY);
}
