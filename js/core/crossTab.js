/**
 * core/crossTab.js — (v5.17.226, C41) another tab wrote the snapshot.
 *
 * The whole persisted app lives in ONE localStorage key written by a
 * trailing-edge debounced save. Two open tabs therefore share one snapshot
 * with no coordination at all: whichever tab writes last replaces the
 * other's notes, journal, hifz records and tasbih counts, and nothing on
 * screen says so. The reader loses their own writing silently.
 *
 * This module owns the DETECTION half only: a `storage` listener on that
 * key that fires at most once, because after the first foreign write this
 * tab is stale for the rest of its life. Merging two divergent snapshots is
 * deliberately out of scope — the reader chooses (reload or restore), and
 * the stale tab's own work is kept in a separate recovery copy meanwhile.
 *
 * Pure and injectable (win, key, area) so it is unit-testable without a DOM.
 */
import { STORAGE_KEY } from './config.js';

/**
 * True when a storage event means a snapshot this tab did not write changed.
 * `key === null` is localStorage.clear() from another tab: the snapshot this
 * tab is holding is gone, so it is stale too. A sessionStorage write of the
 * same key name is not the shared snapshot, hence the area check.
 */
export function isForeignWrite(event, { key = STORAGE_KEY, area = null } = {}) {
  if (!event) return false;
  if (area && event.storageArea && event.storageArea !== area) return false;
  if (event.key === null) return true;
  return event.key === key;
}

/**
 * Listen for another tab's write. Returns a detach function. `onStale` runs
 * at most once per page life; later foreign writes are ignored because the
 * tab is already stale.
 */
export function initCrossTab({
  win = globalThis,
  key = STORAGE_KEY,
  onStale,
  baseline,
  isForeign,
} = {}) {
  if (!win || typeof win.addEventListener !== 'function') return () => {};
  let area = null;
  try {
    area = win.localStorage || null;
  } catch {
    area = null;
  }
  let fired = false;
  const handler = (event) => {
    if (fired) return;
    if (!isForeignWrite(event, { key, area })) return;
    fired = true;
    try {
      onStale?.(event);
    } catch (err) {
      console.error('[crossTab] stale handler failed', err);
    }
  };
  win.addEventListener('storage', handler);
  // A write that lands between this tab's hydrate and the listener above is
  // never delivered as an event, so a tab could sit behind a newer snapshot
  // with nothing on screen saying so — exactly the silent loss this module
  // exists to prevent. Compare the snapshot it hydrated against the one on
  // disk now, and treat a difference as the foreign write it was.
  // `undefined` means the caller did not ask for the check; null is a real
  // baseline (nothing was stored yet), so a snapshot that exists now is a
  // foreign write.
  if (baseline !== undefined) {
    let now = null;
    try {
      now = win.localStorage ? win.localStorage.getItem(key) : null;
    } catch {
      now = null;
    }
    if (now !== baseline && (typeof isForeign !== 'function' || isForeign(now))) {
      handler({ key, newValue: now });
    }
  }
  return () => {
    try {
      win.removeEventListener('storage', handler);
    } catch {
      /* detaching never throws out of a teardown */
    }
  };
}
