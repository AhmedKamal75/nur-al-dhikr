/**
 * dataHealth.js — the Settings "data health check" (v3.26.0). Pure,
 * DOM-free helpers.
 *
 * The TODO's framing is the spec: "Backups people never test are hopes,
 * not backups; this closes the loop without any server." So the panel
 * reports three honest facts:
 *   - storage footprint (navigator.storage.estimate, formatted here);
 *   - days since the last backup export (from the persisted marker the
 *     export action writes);
 *   - a one-tap RESTORE DRY RUN: the exact bytes an export would produce
 *     are pushed through the same sanitizer a real restore applies — in a
 *     sandboxed read (never dispatching into the store) — and the report
 *     says how many entries would survive, slice by slice.
 *
 * This module holds only the shape-free math and formatting; the dry run
 * itself lives next to the sanitizer it exercises (dryRunRestore in
 * state.js) so the two can never drift.
 */

import { formatBytes as canonicalFormatBytes } from '../core/utils.js';

const DAY_MS = 86400000;

/** Whole days since `ts`, or null when never backed up / junk input. */
/**
 * (2027-01-01) IS THERE A BACKUP TO VERIFY? The restore check measures the live state and used to
 * answer "your backup would restore cleanly" on a device where the same screen said "Last backup:
 * never" - a reader pressed Verify, read "passed" and never exported. This is the one fact the
 * check has to look at, kept pure so the refusal is testable without a DOM.
 */
export function hasBackup(meta) {
  // (2027-01-01, the reviewer) AN AUTO SNAPSHOT IS A BACKUP TOO. lastAutoBackupAt is written
  // separately and deliberately does not touch lastBackupAt, and settings.js offers
  // restore-auto-backup whenever that stamp exists - so a reader whose only restorable copy is an
  // auto snapshot was told "no export yet" by the check while the button that restores it sat on
  // the same screen. Reading only the manual stamp replaced one wrong answer with another.
  return !!meta && (Number.isFinite(meta.lastBackupAt) || Number.isFinite(meta.lastAutoBackupAt));
}

/**
 * (2027-01-01, the reviewer) THE REFUSAL HAS TO BE PROVABLE. A pin that reads the source can be
 * defeated by `if (!hasBackup(meta) && false)`: the order survives, the tokens are all there, and
 * nobody is refused. So the decision lives here, where a test can hand it a dry run it can spy on
 * and prove that the dry run is not reached when there is no backup.
 */
export function verifyBackupFlow({ meta, dryRun }) {
  if (!hasBackup(meta)) return { ran: false };
  const report = dryRun();
  return { ran: true, report, verdict: dryRunVerdict(report) };
}

export function daysSinceBackup(ts, now = new Date()) {
  if (typeof ts !== 'number' || !Number.isFinite(ts) || ts <= 0) return null;
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) return null;
  const days = Math.floor((now.getTime() - ts) / DAY_MS);
  return days >= 0 ? days : 0; // a clock set backwards is "today", not negative
}

/** Human byte size: '812 B', '14.2 KB', '3.4 MB' (never a bare number). */
// (v4.1) display format for the storage-estimate line (one decimal KB,
// null for unknown) — delegates to the shared formatter in core/utils.js.
/**
 * (2 Jan 2027, Main) WHAT "APP STORAGE" MEANS: the app's own bytes, not the
 * origin's. navigator.storage.estimate().usage counts everything the origin
 * holds - including the service worker's own registration and bookkeeping, which
 * the reader did not ask the app to store and cannot see. Measured on a fresh
 * profile at 390x844: usage 6,557,213 B against a breakdown of caches 6,426,558,
 * indexedDB 73,728, serviceWorkerRegistrations 56,927 - so the panel's number
 * was 56,927 B larger than anything the app had stored. Where the browser
 * reports usageDetails, the app's own figure is caches + indexedDB, with an
 * absent key counted as zero; where the browser does not report usageDetails at
 * all, fall back to usage, which is the whole origin and at least never smaller.
 */
export function appStoredBytes(estimate) {
  const details = estimate && estimate.usageDetails;
  // An absent key means ZERO, not "cannot tell": the browser omits a storage
  // system whose usage is zero, so a profile with no IndexedDB yet reports
  // { caches: 400 } and nothing else. Only an absent usageDetails means the
  // browser does not report a breakdown at all.
  if (details && typeof details === 'object') {
    const caches = Number.isFinite(details.caches) ? details.caches : 0;
    const indexedDB = Number.isFinite(details.indexedDB) ? details.indexedDB : 0;
    return caches + indexedDB;
  }
  return estimate && Number.isFinite(estimate.usage) ? estimate.usage : 0;
}

export function formatBytes(n, lang) {
  return canonicalFormatBytes(n, lang, { kbPrec: 1, nullish: true });
}

/**
 * The honest verdict label for a dry run: 'clean' when everything the
 * snapshot carried survived, 'lossy' when the sanitizer had to drop
 * something (that is exactly what a real restore would drop too), 'empty'
 * when there was nothing to check, 'failed' when the sanitizer threw.
 */
export function dryRunVerdict(report) {
  if (!report || typeof report !== 'object') return 'failed';
  if (report.ok !== true) return 'failed';
  if (!Number.isFinite(report.total) || report.total <= 0) return 'empty';
  return report.kept >= report.total ? 'clean' : 'lossy';
}
