/**
 * core/state — package root docs live in core/state.js (the facade).
 */

import { sanitizeSettings } from '../config.js';
import { debounce } from '../utils.js';
import { normalizeCustomContentMap } from '../schema.js';
import {
  clearAllRecoveries as clearAllRecoveryCopies,
  clearRecoveryCopy,
  loadRecoveryCopies,
  loadState,
  loadStateRaw,
  newTabId,
  saveFaultRescue,
  saveRecovery,
  saveState,
} from '../storage.js';
import { initialState, pickPersisted, PERSISTED_KEYS } from './initial.js';
import { reduce } from './reducer.js';
import { checkSlices } from './sliceWatch.js';
import { sanitizeRestoredPayload, freshSessionCounters, isFuturePayload } from './restore.js';

/**
 * Compatibility migration for the Focus default changed in v5.17.82.
 * Prior releases persisted `autoAdvanceFocus: false` as the shipped default,
 * so a legacy snapshot with no explicit-choice marker must not silently keep
 * the old product default. Once the person changes the setting,
 * `autoAdvanceFocusExplicit` protects that explicit choice on future loads.
 */
export function migrateFocusAutoAdvanceSetting(settings) {
  const source = settings && typeof settings === 'object' ? settings : {};
  const out = { ...source };
  if (out.autoAdvanceFocusExplicit !== true && out.autoAdvanceFocus === false) {
    out.autoAdvanceFocus = true;
  }
  out.autoAdvanceFocusExplicit = out.autoAdvanceFocusExplicit === true;
  return out;
}

/**
 * Stable serialization: key order must not make two equal snapshots look
 * different, or a restore would keep a copy of the identical snapshot.
 */
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value === undefined ? null : value);
}

/** True when the two persisted payloads differ in anything the app saves. */
export function snapshotsDiffer(a, b) {
  const left = pickPersisted(a && typeof a === 'object' ? a : {});
  const right = pickPersisted(b && typeof b === 'object' ? b : {});
  return PERSISTED_KEYS.some((key) => canonical(left[key]) !== canonical(right[key]));
}

class Store {
  constructor() {
    this.state = initialState();
    this._listeners = new Set();
    this._persistFailed = false;
    // (v5.17.226, C41) another tab wrote the shared snapshot: this tab's
    // state is behind it. Set once, for the life of the page. While stale,
    // saves go to the recovery copy instead of over the newer snapshot.
    this._stale = false;
    // (v5.17.239, B127) the snapshot on disk is one this build cannot use:
    // null | { cause: 'future' | 'parse', stampedVersion }. Session-only, set by
    // hydrate/_applySnapshot, cleared only by a successful hydrate. While it
    // says 'future', nothing here may write over those bytes.
    this.storageFault = null;
    this._faultRescued = false;
    this._faultCopyKept = false;
    // Recovery copies are per tab: two stale tabs writing one shared slot
    // would erase each other exactly like the shared snapshot did.
    this._tabId = newTabId();
    // v3.7: multi-action atomicity. A single logical user gesture (e.g. one
    // tasbih tap = counter update + statistics + history) used to notify
    // subscribers — and therefore re-render the whole app via innerHTML —
    // once PER dispatch. Batched dispatches coalesce into exactly one
    // notification + one persist after the outermost batch exits.
    this._batchDepth = 0;
    this._batchDirty = false;
    // (v4.2) dirty-slice persistence: ephemeral actions (player ticks,
    // surahPlayback ayah changes, the cheap SPEECH_SET_ACTIVE render
    // nudges) produce new state objects but never touch a persisted slice.
    // They used to trigger the debounced saveState anyway — serializing the
    // FULL persisted blob (customContent + dailyHistory + history + …,
    // potentially hundreds of KB) and writing localStorage on every one.
    // During continuous recitation that was a full serialize per ayah.
    this._persistDirty = false;
    // FIX (review v3.1 A4): a quota-exceeded (or otherwise failing) save used
    // to be swallowed silently — the app appeared to save and didn't.
    // Register a callback to tell the person, once, that persistence is
    // broken (every further write this session is being lost).
    this.onPersistError = null;
    this._persist = debounce(() => {
      this._persistNow();
    }, 200);
    // (v4.3) the debounce is trailing-edge: during sustained tasbih tapping
    // (<200ms apart — the canonical rhythm) NO write lands until the taps
    // stop. Swiping the app away inside that final 200ms window silently
    // lost the whole burst. flushPersist() runs the pending save
    // synchronously from pagehide/visibilitychange, where localStorage
    // writes still complete reliably.
    this._persistPending = false;
  }

  hydrate() {
    // A hydrate is the one thing that clears the fault: it re-reads the disk.
    // The rescue latch is session-scoped and deliberately survives a re-hydrate:
    // one copy per session, written at the boot that found the bytes.
    this.storageFault = null;
    const result = loadState();
    if (!result.success) {
      // (v5.17.239, B127) bytes are there but will not parse: truncated or
      // corrupt, which no version of this app can read. Keep the exact bytes,
      // record the cause, and carry on as a fresh install so the app can save
      // again — a read-only shell here would trap the reader behind an
      // instruction ("update the app") that cannot possibly help them.
      this._rescueFault('parse', null);
      this.storageFault = {
        cause: 'parse',
        stampedVersion: null,
        copyKept: this._faultCopyKept,
      };
      return this._freshInstall();
    }
    if (!result.value) return this._freshInstall();
    // (v5.2.74, BUG-03) a future writer's blob (e.g. localStorage shared
    // across an app downgrade) is left on disk untouched and ignored —
    // never mangled into live state. The next upgrade hydrates it again.
    // (v5.17.239, B127) a payload from a newer build is not adopted, so this
    // boot shows a fresh install and gets the same one-time OS-language
    // courtesy as any other: otherwise an Arabic-only reader meets the strip
    // in English, which is the exact case _freshInstall exists to prevent.
    if (!this._applySnapshot(result.value)) return this._freshInstall();
    return this.state;
  }

  /**
   * (v5.13.0, V1) fresh install: honor the OS language once. An Arabic-only
   * grandmother is otherwise stranded in English chrome with no way to find
   * Settings. Runs only when nothing readable is stored; an explicit choice
   * always wins afterwards.
   */
  _freshInstall() {
    try {
      const nav = typeof navigator !== 'undefined' ? navigator : null;
      const first = nav?.languages?.[0] || nav?.language || '';
      if (typeof first === 'string' && first.toLowerCase().startsWith('ar')) {
        this.state = {
          ...this.state,
          settings: { ...this.state.settings, language: 'ar' },
        };
      }
    } catch {
      /* detection never breaks boot */
    }
    return this.state;
  }

  /**
   * (v5.17.239, B127) Keep the exact bytes this build cannot use, once.
   *
   * Best effort on purpose: a full disk must not relax the refusal, and the
   * cause is already recorded by the caller. The latch is per session and the
   * slot is per payload version, so a second persist cannot rewrite the copy
   * and a reboot that finds the same bytes already kept does not either.
   */
  _rescueFault(cause, stampedVersion) {
    if (this._faultRescued) return;
    this._faultRescued = true;
    this._faultCopyKept = false;
    try {
      const raw = loadStateRaw();
      if (!raw) return;
      const version = cause === 'future' ? stampedVersion : null;
      const written = saveFaultRescue(version, raw);
      // (v5.17.239, B127) the notice must say which thing happened. A copy that
      // did not land is the one case where the reader's notes are gone with no
      // record, and a sentence promising a copy would be a lie.
      this._faultCopyKept = written.success === true;
      if (!written.success) {
        console.warn(
          '[state] could not keep a copy of the unreadable snapshot',
          written.error?.name || ''
        );
      }
    } catch (err) {
      console.warn('[state] rescue copy failed', err?.message || err);
    }
  }

  /**
   * Adopt a persisted payload as live state. Used by hydrate() and by
   * restoreFromRecovery() (v5.17.226, C41), so a restored copy is
   * sanitized exactly like a normal load. Returns false when the payload is
   * from a newer schema and must be left alone.
   */
  _applySnapshot(payload) {
    if (isFuturePayload(payload)) {
      const stamped = Number(payload.schemaVersion);
      // (v5.17.239, B127) this build cannot read that payload, so it must not
      // write over it: the next upgrade would find the notes gone. The refusal
      // is decided here, once, and _persistNow only consults the flag — a
      // rescue copy that fails to land must never relax it.
      this._rescueFault('future', stamped);
      this.storageFault = {
        cause: 'future',
        stampedVersion: stamped,
        copyKept: this._faultCopyKept,
      };
      console.warn(
        '[state] ignoring persisted snapshot with future schemaVersion',
        payload.schemaVersion
      );
      return false;
    }
    const sanitized = sanitizeRestoredPayload(payload);
    this.state = {
      ...this.state,
      ...sanitized,
      // (v5.2.25) a reload is a fresh routine: target-bound counts
      // restart at 0 (cycles + completion day survive; dial keys keep
      // their live count — see freshSessionCounters).
      counters: freshSessionCounters(sanitized.counters),
      // FIX (review v3.3 B1/B4/B5): settings from storage are untrusted
      // (tampered localStorage, hostile/older backup imports). The old
      // shallow spread let crafted strings reach HTML attributes
      // (stored XSS) and dropped every default key a partial payload
      // lacked, silently disabling features. sanitizeSettings validates
      // every field, clamps numbers, checks enums, and deep-merges the
      // nested objects (prayer / audio / mushafPrefs) over their
      // defaults.
      settings: migrateFocusAutoAdvanceSetting(sanitizeSettings(payload.settings)),
      // Defense-in-depth: localStorage can end up holding malformed custom
      // content from a bad import, manual tampering, or a bug in an older
      // version of this app. Normalize on every load so a single corrupted
      // field can never crash boot — see the "type confusion" incident in
      // the product review (a string where an array was expected crashed
      // the entire app on every subsequent load until storage was wiped).
      customContent: normalizeCustomContentMap(payload.customContent),
    };
    return true;
  }

  /** Run the pending debounced persist NOW (if any). Safe to call when
   *  nothing is dirty — the write is skipped entirely. */
  flushPersist() {
    if (!this._persistPending) return;
    this._persist.cancel?.();
    this._persistNow();
  }

  /** Write now. Returns true when the write landed. */
  _persistNow() {
    this._persistPending = false;
    // (v5.17.239, B127) read-only while the disk holds a payload from a newer
    // shell. Writing here would replace notes this build cannot read with an
    // empty copy of its own, and the upgrade that could have read them would
    // never get the chance. Checked before anything else, and never conditional
    // on the rescue copy having landed.
    if (this.storageFault?.cause === 'future') return false;
    // (v5.17.226, C41) while this tab is stale the shared snapshot belongs
    // to the other tab. Writing it here would overwrite the reader's newer
    // work there. The stale tab's own state is still saved, to its recovery
    // copy, so nothing typed after the banner is lost either.
    const result = this._stale
      ? saveRecovery(this._tabId, pickPersisted(this.state))
      : saveState(pickPersisted(this.state));
    if (!result.success && !this._persistFailed) {
      this._persistFailed = true;
      // The caller needs to know WHICH promise broke: a failed recovery copy
      // while stale means nothing is being saved anywhere, and the banner
      // must stop promising a copy.
      this.onPersistError?.(result.error, { stale: this._stale });
    }
    if (result.success) {
      // A write that works again must unstick anything that reported the
      // failure (the stale strip stops saying nothing is saved anywhere).
      // The flag is cleared BEFORE the callback so a listener that asks
      // isPersistFailed() sees the recovered truth, not the old failure.
      const wasFailed = this._persistFailed;
      this._persistFailed = false;
      if (wasFailed) this.onPersistRecovered?.({ stale: this._stale });
    }
    return result.success === true;
  }

  /**
   * True when a raw snapshot on disk holds anything this tab's own state does
   * not. Used only for the window between hydrate and the cross-tab listener
   * being attached: boot dispatches its own changes in that window (library
   * index, dangling-ref prune, load errors), and those are not another tab.
   */
  isForeignSnapshot(raw) {
    if (raw == null) return true; // the snapshot was removed under this tab
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return true;
    }
    if (!parsed || typeof parsed !== 'object') return true;
    return snapshotsDiffer(parsed, this.state);
  }

  /** True while writes are failing (storage full, storage blocked). */
  isPersistFailed() {
    return this._persistFailed === true;
  }

  /* ---------------------------------------------------------------- */
  /* (v5.17.226, C41) another tab wrote the shared snapshot            */
  /* ---------------------------------------------------------------- */

  /** This tab is stale from now on. True only on the first call. */
  markStale() {
    if (this._stale) return false;
    this._stale = true;
    // Anything already dirty lands in the recovery copy rather than being
    // dropped, then subscribers re-render so the banner can appear.
    this.flushPersist();
    this._notifyAll({ type: 'STALE_TAB' });
    return true;
  }

  isStale() {
    return this._stale;
  }

  /** Every live recovery copy, newest first: [{ id, at, state }]. */
  recoveryCopies() {
    return loadRecoveryCopies();
  }

  /**
   * Adopt one recovery copy as this tab's state and write it to the shared
   * snapshot. The reader asked for it explicitly; nothing is merged.
   *
   * The shared snapshot holds the OTHER tab's work, and it is in no copy of
   * its own. So a restore keeps it first, as a copy of its own, whenever it
   * holds anything this copy lacks. Content decides that, not time: a stale
   * tab's copy is written AFTER the foreign write that made it stale, so the
   * copy is normally newer than the snapshot it must not destroy, and a
   * timestamp can never answer "does the snapshot contain work this copy
   * lacks" — a stale tab's state is never derived from the newer snapshot.
   *
   * If that keep write fails, the restore does not happen at all: going
   * ahead would delete saved work while telling the reader nothing was lost.
   */
  restoreRecovery(id) {
    const copy = loadRecoveryCopies().find((c) => c.id === id);
    if (!copy) return { restored: false, replaced: false, reason: 'missing' };
    const live = loadState();
    const liveState = live.success && live.value ? live.value : null;
    const replaced = liveState ? snapshotsDiffer(liveState, copy.state) : false;
    if (replaced) {
      // Two restores can land in the same millisecond; the random tail keeps
      // the second one from overwriting the first one's kept copy.
      const keepId = `keep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const kept = saveRecovery(keepId, liveState);
      if (!kept.success) return { restored: false, replaced: true, reason: 'keep-failed' };
    }
    if (!this._applySnapshot(copy.state)) return { restored: false, replaced, reason: 'future' };
    this._stale = false;
    this._notifyAll({ type: 'RESTORE_RECOVERY' });
    this._persistPending = true;
    // The copy is the only record of this work until the write lands. A
    // failed write (storage full) must leave it in place, or restoring would
    // destroy the very thing it was rescuing.
    const saved = this._persistNow();
    if (saved) clearRecoveryCopy(id);
    return { restored: true, replaced, saved };
  }

  /** Throw one copy away (the reader confirmed it). */
  discardRecovery(id) {
    return clearRecoveryCopy(id).success;
  }

  /** A reset means reset: no copy may survive to be offered on next boot. */
  clearAllRecoveries() {
    return clearAllRecoveryCopies().success;
  }

  getState() {
    return this.state;
  }

  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  dispatch(action) {
    const prev = this.state;
    const next = reduce(prev, action);
    // (2026-12-31, Main) BEFORE THE NO-OP RETURN, because an in-place mutation often leaves the
    // reducer returning the same state object - which is exactly the case this has to see. The
    // dispatch is the only place that holds the action, so it is the only place that can say which
    // one carried the mutation; the guard itself has no way to name it.
    checkSlices(next, action?.type);
    if (next === prev) return; // no-op action, skip render + persist churn
    const persistedChanged = this._persistedChanged(prev, next);
    this.state = next;
    if (this._batchDepth > 0) {
      // Inside a batch: hold notifications until the outermost batch exits.
      this._batchDirty = true;
      this._batchLastAction = action;
      this._persistDirty = this._persistDirty || persistedChanged;
      return;
    }
    this._notifyAll(action);
    if (persistedChanged) {
      this._persistPending = true;
      this._persist();
    }
  }

  /** True when any PERSISTED slice's reference changed between two states
   *  — the honest signal that localStorage is now out of date. Reference
   *  equality is safe: the reducer never mutates, so a changed persisted
   * slice ALWAYS arrives as a new object. */
  _persistedChanged(prev, next) {
    for (const k of PERSISTED_KEYS) if (prev[k] !== next[k]) return true;
    return false;
  }

  /**
   * Run a multi-action mutation as ONE logical update: subscribers fire
   * (and the app re-renders) exactly once after the whole mutator has run,
   * instead of once per dispatch. Nesting is supported; state reads inside
   * the batch always see the latest composed state immediately.
   */
  batch(mutator) {
    this._batchDepth++;
    try {
      mutator();
    } finally {
      this._batchDepth--;
      if (this._batchDepth === 0 && this._batchDirty) {
        this._batchDirty = false;
        // Subscribers see the LAST action of the batch (the app only ever
        // inspects action.type, e.g. its NAVIGATE modal-close safety net).
        const lastAction = this._batchLastAction;
        this._batchLastAction = null;
        const dirty = this._persistDirty;
        this._persistDirty = false;
        this._notifyAll(lastAction);
        if (dirty) {
          this._persistPending = true;
          this._persist();
        }
      }
    }
  }

  _notifyAll(action) {
    this._listeners.forEach((fn) => {
      try {
        fn(this.state, action);
      } catch (err) {
        console.error('[state] subscriber error', err);
      }
    });
  }
}

/* ---------------------------------------------------------------- */
/* Reducer                                                           */
/* ---------------------------------------------------------------- */

export const store = new Store();
