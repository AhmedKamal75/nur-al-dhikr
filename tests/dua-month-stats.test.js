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
import { hasBackup, verifyBackupFlow } from '../js/services/dataHealth.js';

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

test('with no backup the check refuses, and the dry run is never reached', () => {
  let runs = 0;
  const out = verifyBackupFlow({
    meta: { lastBackupAt: null, lastAutoBackupAt: null },
    dryRun: () => {
      runs += 1;
      return { kept: 1, total: 1 };
    },
  });
  assert.equal(out.ran, false, 'the check must refuse when there is nothing to verify');
  assert.equal(runs, 0, 'the dry run must not run for a reader with no backup');
});

test('an auto snapshot alone is a backup: the check runs', () => {
  let runs = 0;
  const out = verifyBackupFlow({
    meta: { lastBackupAt: null, lastAutoBackupAt: at(2026, 12, 30) },
    dryRun: () => {
      runs += 1;
      return { ok: true, kept: 4, total: 4 };
    },
  });
  assert.equal(out.ran, true, 'an auto snapshot is restorable, so it must not be refused');
  assert.equal(runs, 1);
  assert.equal(out.verdict, 'clean');
});

test('the handler delegates the decision, so it cannot be disabled in place', async () => {
  // A source pin for the delegation only: the FIRING is proven by the two tests above, which fail
  // if the guard is disabled with `&& false`. What this pins is that the handler has no refusal of
  // its own to get out of step with the tested one.
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../js/app/handlers/system.js', import.meta.url), 'utf8');
  const start = src.indexOf("'verify-backup': () => {");
  assert.ok(start > 0, 'the verify-backup handler must exist');
  const block = src.slice(start, src.indexOf("'import-backup': () => {", start));
  assert.ok(block.includes('verifyBackupFlow('), 'the handler must ask the tested flow');
  assert.ok(block.includes('!out.ran'), 'and refuse on its answer');
  assert.ok(!block.includes('hasBackup('), 'with no second copy of the rule to drift');
});
