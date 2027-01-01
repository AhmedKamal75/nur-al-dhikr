/**
 * tests/dua-month-stats.test.js - the two numbers count the two events their labels name.
 *
 * The fault (competitive watch, pass 33, 5.17.413): a dua written on 15 November and answered on
 * 1 January was shown with an "Answered" badge and the line under it read "Entries: 0 - answered: 0
 * this month". Both counts were filtered by the day the dua was WRITTEN, so a dua answered in a
 * later month was never counted as answered, and a December answer counted as January.
 */
process.env.TZ = 'Africa/Cairo';
import test from 'node:test';
import assert from 'node:assert/strict';
import { duaMonthStats } from '../js/domain/duaJournal.js';
import { hasBackup } from '../js/services/dataHealth.js';

const at = (y, m, d, hh = 12) => new Date(y, m - 1, d, hh, 0, 0).getTime();
const NOW = new Date(2027, 0, 1, 9, 0); // 1 January 2027, Cairo

test('a dua written in November and answered today is counted as answered', () => {
  const entries = [{ id: 'a', date: '2026-11-15', answered: true, answeredTs: at(2027, 1, 1) }];
  assert.deepEqual(duaMonthStats(entries, NOW), { total: 0, answered: 1 });
});

test('a dua written today and answered in December is not counted as answered this month', () => {
  const entries = [
    { id: 'b', date: '2027-01-01', answered: true, answeredTs: at(2026, 12, 31, 23) },
  ];
  assert.deepEqual(duaMonthStats(entries, NOW), { total: 1, answered: 0 });
});

test('a dua written and answered in November counts as neither this month', () => {
  const entries = [{ id: 'c', date: '2026-11-15', answered: true, answeredTs: at(2026, 11, 15) }];
  assert.deepEqual(duaMonthStats(entries, NOW), { total: 0, answered: 0 });
});

test('the entry count still counts entries WRITTEN this month', () => {
  const entries = [
    { id: 'd', date: '2027-01-01', answered: false },
    { id: 'e', date: '2027-01-02', answered: true, answeredTs: at(2027, 1, 2) },
  ];
  assert.deepEqual(duaMonthStats(entries, NOW), { total: 2, answered: 1 });
});

test('a row that predates answeredTs is counted in the month it was written, not dropped', () => {
  const entries = [{ id: 'f', date: '2027-01-01', answered: true }];
  assert.deepEqual(duaMonthStats(entries, NOW), { total: 1, answered: 1 });
});

test('a row with no backup on the device is not a backup to verify', () => {
  assert.equal(hasBackup({ lastBackupAt: null }), false);
  assert.equal(hasBackup({}), false);
  assert.equal(hasBackup(undefined), false);
  assert.equal(hasBackup({ lastBackupAt: at(2026, 12, 30) }), true);
});

test('the verify handler refuses before it runs the dry run', async () => {
  // A source pin: the refusal has to happen BEFORE the dry run, so a reader with no backup never
  // reaches the sentence that says his backup would restore cleanly. Invoking the handler needs a
  // live store and a DOM toast, which is why this is pinned at the source rather than called.
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/app/handlers/system.js', import.meta.url), 'utf8');
  const start = src.indexOf("'verify-backup': () => {");
  assert.ok(start > 0, 'the verify-backup handler must exist');
  const block = src.slice(start, src.indexOf("'import-backup': () => {", start));
  const guard = block.indexOf('hasBackup(');
  const dryRun = block.indexOf('dryRunRestore(');
  assert.ok(guard > 0, 'the handler must ask whether a backup exists');
  assert.ok(dryRun > 0, 'the handler still runs the dry run');
  assert.ok(guard < dryRun, 'the refusal must come before the dry run');
});
