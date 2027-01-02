/**
 * tests/dataHealth.test.js — v3.26.0, the Settings data health check.
 *
 * "Backups people never test are hopes, not backups." The dry run's whole
 * contract: the exact bytes an export would produce go through the SAME
 * sanitizer a real restore applies, in a sandboxed read that never
 * touches the store, and the report counts what would survive. Also
 * pinned: the days-since-backup math (a clock set backwards is "today",
 * never negative), byte formatting, the verdict labels, the reducer
 * guards (a forged BACKUP_EXPORTED payload cannot fake timestamps, a
 * future backupMeta is junk), and the Settings panel render in both
 * languages.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  appStoredBytes,
  daysSinceBackup,
  formatBytes,
  dryRunVerdict,
} from '../js/services/dataHealth.js';
import { dryRunRestore, store, actions } from '../js/core/state.js';
import { renderSettings } from '../js/views/settings.js';
import { t } from '../js/core/i18n.js';

const NOW = new Date(2025, 5, 15, 12, 0);

/* ------------------------------------------------------------------ */
/* pure helpers                                                        */
/* ------------------------------------------------------------------ */

test('daysSinceBackup: never/junk -> null; whole days; backwards clock is today', () => {
  assert.equal(daysSinceBackup(null, NOW), null);
  assert.equal(daysSinceBackup(undefined, NOW), null);
  assert.equal(daysSinceBackup('x', NOW), null);
  assert.equal(daysSinceBackup(0, NOW), null);
  assert.equal(daysSinceBackup(-5, NOW), null);
  assert.equal(daysSinceBackup(NOW.getTime(), NOW), 0);
  assert.equal(daysSinceBackup(NOW.getTime() - 86400000, NOW), 1);
  assert.equal(daysSinceBackup(NOW.getTime() - 30 * 86400000, NOW), 30);
  // a clock set backwards: the marker is "in the future" -> clamp to 0, never -3
  assert.equal(daysSinceBackup(NOW.getTime() + 3 * 86400000, NOW), 0);
  assert.equal(daysSinceBackup(NaN, NOW), null);
});

test('formatBytes: B / KB / MB, junk -> null', () => {
  assert.equal(formatBytes(0, 'en'), '0 B');
  assert.equal(formatBytes(812, 'en'), '812 B');
  assert.equal(formatBytes(1024, 'en'), '1 KB');
  assert.equal(formatBytes(14520, 'en'), '14.2 KB');
  assert.equal(formatBytes(3.4 * 1024 * 1024, 'en'), '3.4 MB');
  assert.equal(formatBytes(-1, 'en'), null);
  assert.equal(formatBytes('x', 'en'), null);
  assert.equal(formatBytes(Infinity, 'en'), null);
  // (v5.17.299) the language is required: a missing one throws rather than
  // quietly rendering Latin digits into an Arabic screen.
  assert.throws(() => formatBytes(1024), TypeError);
});

test('dryRunVerdict: the four honest labels', () => {
  assert.equal(dryRunVerdict({ ok: true, total: 10, kept: 10 }), 'clean');
  assert.equal(dryRunVerdict({ ok: true, total: 10, kept: 7 }), 'lossy');
  assert.equal(dryRunVerdict({ ok: true, total: 0, kept: 0 }), 'empty');
  assert.equal(dryRunVerdict({ ok: false, total: 0, kept: 0 }), 'failed');
  assert.equal(dryRunVerdict(null), 'failed');
  assert.equal(dryRunVerdict('x'), 'failed');
});

/* ------------------------------------------------------------------ */
/* the dry run (sandboxed restore cleaning)                            */
/* ------------------------------------------------------------------ */

test('dryRunRestore: a healthy payload reports kept == total, store untouched', () => {
  const payload = {
    settings: { language: 'en' },
    reminders: [
      { id: 'r1', time: '06:00', label: 'a' },
      { id: 'r2', time: '18:30', label: 'b' },
    ],
    favorites: ['a', 'b', 'c'],
    calendarNotes: [],
  };
  const before = store.getState();
  const report = dryRunRestore(payload);
  assert.equal(report.ok, true);
  // settings counts its keys (1: language) + reminders 2 + favorites 3
  assert.equal(report.total, 6, 'counts entries across slices');
  assert.equal(report.kept, report.total, 'a healthy payload survives intact');
  assert.ok(report.slices.reminders && report.slices.reminders.kept === 2);
  // sandboxed: the store must not have moved
  assert.equal(store.getState(), before);
});

test('dryRunRestore: junk entries are counted as what a real restore would drop', () => {
  const payload = {
    reminders: [
      { id: 'good', time: '07:00' },
      { id: 'bad-hours', time: '25:99' },
      { id: 'bad-empty', time: '' },
      { id: 'bad-garbage', time: 'nope' },
    ],
    mushafPagesRead: { 1: true, 2: true, 99999: true, notapage: true },
  };
  const report = dryRunRestore(payload);
  assert.equal(report.ok, true);
  assert.equal(report.slices.reminders.total, 4);
  assert.equal(report.slices.reminders.kept, 1, 'only the valid reminder survives');
  assert.equal(report.slices.mushafPagesRead.total, 4);
  assert.equal(report.slices.mushafPagesRead.kept, 2, 'only real mushaf pages survive');
  assert.ok(report.kept < report.total);
  assert.equal(dryRunVerdict(report), 'lossy');
});

test('dryRunRestore: null/hostile payloads never throw', () => {
  assert.equal(dryRunRestore(null).ok, true);
  assert.equal(dryRunRestore(null).total, 0);
  assert.equal(dryRunRestore('x').ok, true);
  assert.equal(dryRunRestore(42).ok, true);
  const cyclic = {};
  cyclic.self = cyclic; // clone must survive a cyclic shape via try/catch
  const r = dryRunRestore(cyclic);
  assert.ok(r && typeof r.ok === 'boolean');
});

/* ------------------------------------------------------------------ */
/* the store boundary                                                  */
/* ------------------------------------------------------------------ */

test('BACKUP_EXPORTED ignores the payload and stamps the device clock', () => {
  store.dispatch({ type: 'BACKUP_EXPORTED', ts: 1 });
  const stamped = store.getState().backupMeta.lastBackupAt;
  assert.ok(Number.isFinite(stamped) && stamped > 1e12, 'device-now stamped');
  assert.ok(Math.abs(Date.now() - stamped) < 60000);
});

test('RESTORE_STATE: a forged future backupMeta and junk shapes drop', () => {
  store.dispatch({
    type: 'RESTORE_STATE',
    payload: {
      settings: {},
      backupMeta: { lastBackupAt: Date.now() + 365 * 86400000 },
    },
  });
  assert.equal(store.getState().backupMeta.lastBackupAt, null, 'future backup is junk');
  store.dispatch({
    type: 'RESTORE_STATE',
    payload: { settings: {}, backupMeta: 'junk' },
  });
  assert.equal(store.getState().backupMeta.lastBackupAt, null);
});

test('DATA_HEALTH reducers: hostile values degrade to the guarded shape', () => {
  store.dispatch({ type: 'DATA_HEALTH_STORAGE', value: { usage: -5, quota: 'x', junk: 1 } });
  const s = store.getState().dataHealth.storage;
  assert.equal(s.usage, 0);
  assert.equal(s.quota, 0);
  assert.equal(s.unsupported, false);
  store.dispatch({ type: 'DATA_HEALTH_DRYRUN', value: { ok: 'yes', total: -3, kept: 'x' } });
  const r = store.getState().dataHealth.dryRun;
  assert.equal(r, null, 'ok must be a boolean, not a string');
  store.dispatch({ type: 'DATA_HEALTH_STORAGE', value: 'junk' });
  assert.equal(store.getState().dataHealth.storage, null);
  store.dispatch(actions.setDataHealthStorage({ usage: 100, quota: 1000 }));
  assert.equal(store.getState().dataHealth.storage.quota, 1000);
});

/* ------------------------------------------------------------------ */
/* the Settings panel (both languages)                                 */
/* ------------------------------------------------------------------ */

const KEY_DATA = [
  'settings.dataStorage',
  'settings.dataStoragePending',
  'settings.dataStorageUnsupported',
  'settings.dataLastBackupNever',
  'settings.dataLastBackupDays',
  'settings.dataVerify',
  'settings.dataVerifyClean',
  'settings.dataVerifyLossy',
  'settings.dataVerifyFailed',
  'settings.dataAppVersion',
];

// (2 Jan 2027, Main) "App storage" is the app's own bytes. The numbers are the
// ones measured on a fresh profile at 390x844: estimate().usage 6,557,213 with a
// breakdown of caches 6,426,558, indexedDB 73,728 and serviceWorkerRegistrations
// 56,927. The figure the panel shows must be the first two, not all three.
test("app storage counts the app, not the browser's own worker bookkeeping", () => {
  assert.equal(
    appStoredBytes({
      usage: 6557213,
      usageDetails: { caches: 6426558, indexedDB: 73728, serviceWorkerRegistrations: 56927 },
    }),
    6500286
  );
  // An absent key in usageDetails means zero usage, not "no breakdown": the
  // browser omits a storage system that holds nothing. 400 here, never the
  // origin's 1000.
  assert.equal(appStoredBytes({ usage: 1000, usageDetails: { caches: 400 } }), 400);
  assert.equal(appStoredBytes({ usage: 1000, usageDetails: { indexedDB: 300 } }), 300);
  assert.equal(appStoredBytes({ usage: 1000, usageDetails: {} }), 0);
  // Where the browser does not report usageDetails at all, the origin figure is
  // the only number there is, and it is never smaller than the app's own.
  assert.equal(appStoredBytes({ usage: 1000 }), 1000);
  assert.equal(appStoredBytes(null), 0);
});

test('CONTRACT: every data-health key exists in BOTH languages', () => {
  for (const k of KEY_DATA) {
    const en = t(k, 'en');
    const ar = t(k, 'ar');
    assert.notEqual(en, k, `missing EN: ${k}`);
    assert.notEqual(ar, k, `missing AR: ${k}`);
    assert.notEqual(ar, en, `AR fell back to EN for ${k}`);
  }
});

test('Settings panel renders the health lines (EN + AR smoke)', () => {
  const base = {
    settings: {
      language: 'en',
      palette: 'emerald',
      shape: 'round',
      themeMode: 'light',
      reciter: 'x',
      quranTranslation: 'en-sahih',
      reminders: [],
      fontScale: 1,
      arabicFontScale: 1,
      dailyGoal: 100,
    },
    reminders: [],
    backupMeta: { lastBackupAt: Date.now() - 3 * 86400000 },
    dataHealth: { storage: { usage: 14 * 1024, quota: 1024 * 1024 }, dryRun: null },
  };
  const html = renderSettings(base);
  assert.ok(html.includes('data-action="verify-backup"'));
  assert.ok(html.includes('Last backup: 3 days ago'));
  // (2 Jan 2027, Main) This asserted the literal sentence '14 KB of 1 MB' and
  // went red when the copy dropped the quota - a test pinned to a sentence
  // rather than to the behaviour its message names. It asserts the number now,
  // in both languages: whole values carry no decimal, and the Arabic leg prints
  // Arabic-Indic digits.
  // The panel's copy separates the number from its unit with a no-break space.
  assert.ok(
    html.includes('14\u00a0KB'),
    'whole values carry no decimal, and the unit is joined by U+00A0'
  );
  assert.ok(!html.includes('14.0 KB'), 'a whole KB value carries no decimal point');
  assert.ok(html.includes('App version:'));
  assert.ok(!html.includes('undefined'), 'no unformatted fallback leaks');
  const ar = renderSettings({ ...base, settings: { ...base.settings, language: 'ar' } });
  assert.ok(ar.includes('آخر نسخة احتياطية'));
  // (2 Jan 2027, Main) The Arabic digits are asserted as codepoints, not as a
  // second call to formatBytes: an expectation computed by the formatter the
  // panel calls breaks with it, so making formatBytes emit Latin digits for
  // Arabic would have left this green. U+0661 U+0664 are 14.
  const arabicAt = ar.indexOf('\u0661\u0664\u00a0');
  assert.ok(arabicAt > 0, 'the Arabic leg prints the size in Arabic-Indic digits');
  const near = ar.slice(Math.max(0, arabicAt - 40), arabicAt + 40);
  assert.ok(!/[0-9]/.test(near), 'no Latin digits beside the Arabic size');
});

test('Settings panel: the dry-run verdict line renders after a verify', () => {
  const base = {
    settings: { language: 'en', reminders: [] },
    reminders: [],
    backupMeta: { lastBackupAt: null },
    dataHealth: {
      storage: null,
      dryRun: { ok: true, total: 12, kept: 12, slices: {} },
    },
  };
  const html = renderSettings(base);
  assert.ok(html.includes('Restore check passed'));
  assert.ok(html.includes('12 of 12'));
  assert.ok(html.includes('Last backup: never'));
});
