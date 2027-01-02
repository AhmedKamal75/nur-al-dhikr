import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { prayerMonthCells } from '../js/domain/prayerLog.js';

/**
 * THREE STATES, NOT ONE FALLBACK.
 *
 * The month grid had two states - prayed and in congregation - and a day with
 * no entry fell back to zero. Every cell in every month therefore announced
 * "0/5", including days that had not happened and months from before the app
 * was installed. For a Muslim that is the app saying he missed prayers he has
 * not yet reached, and it was invisible to a sighted reader because the cell
 * itself looked neutral.
 *
 * 'future'     - not yet asked of him; no count at all.
 * 'recorded'   - there is an entry; the count is his.
 * 'unrecorded' - the day passed with no entry; the app does not know, and zero
 *                would be a claim about his worship it cannot support.
 */
const TODAY = new Date(2027, 0, 10); // 10 January 2027
const REF = new Date(2027, 0, 1);

describe('the month grid', () => {
  const cells = prayerMonthCells(
    { '2027-01-05': { fajr: 'prayed', dhuhr: 'jamaah' } },
    REF,
    TODAY
  ).filter(Boolean);
  const byKey = new Map(cells.map((c) => [c.key, c]));

  test('a day that has not happened gets no state and no count', () => {
    const future = byKey.get('2027-01-15');
    assert.equal(future.state, 'future');
    assert.equal(future.count, 0, 'the count exists but nothing claims it');
  });

  test('today counts as arrived, not as future', () => {
    assert.equal(byKey.get('2027-01-10').state, 'unrecorded');
  });

  test('a past day with no entry is unrecorded, not zero', () => {
    assert.equal(byKey.get('2027-01-03').state, 'unrecorded');
  });

  test('a day with an entry carries his count', () => {
    const recorded = byKey.get('2027-01-05');
    assert.equal(recorded.state, 'recorded');
    assert.equal(recorded.count, 2);
  });

  test('the leading blanks are still blanks', () => {
    const all = prayerMonthCells({}, REF, TODAY);
    assert.equal(all[0], null, 'January 2027 starts on a Friday, so Sunday-Thursday are null');
  });

  test('a month entirely before the install is unrecorded, never zero', () => {
    const december = prayerMonthCells({}, new Date(2026, 11, 1), TODAY).filter(Boolean);
    assert.ok(december.length > 0);
    assert.ok(december.every((c) => c.state === 'unrecorded'));
  });
});
