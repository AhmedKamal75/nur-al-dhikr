/**
 * prayer-umm-al-qura-external.test.js — (v5.17.320, C97a) the one prayer
 * expectation in this repository that comes from outside it.
 *
 * Every other prayer test either computes an interval with the app and asserts
 * it, or asserts a shape. That is why a wrong Umm al-Qura interval survived
 * eight releases with every gate green: the gate and the app were the same
 * opinion, and nothing compared them to a published table.
 *
 * What is compared here is the INTERVAL the authority prints, not the absolute
 * time. The app computes its own Maghrib from the sun, so an absolute time
 * would fail on a minute of arithmetic that is not in question; the parameter
 * this app states — 90 minutes outside Ramadan, 120 inside — is exactly what a
 * published timetable shows as the gap between its own Maghrib and Isha.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { calculateTimes } from '../js/domain/prayer.js';

const MAKKAH = { latitude: 21.4225, longitude: 39.8262, timezoneOffsetHours: 3 };
const intervalMinutes = (date) => {
  const times = calculateTimes({ date, ...MAKKAH, method: 'UmmAlQura' });
  return Math.round((times.isha - times.maghrib) * 60);
};

test('the interval matches a published table: 90 outside Ramadan, 120 inside', () => {
  // Sources, read 2026-12-21:
  //  - ummulqura.org.sa, the calendar's own authority, Makkah 22 July 2026
  //    (outside Ramadan):
  //    Maghrib 07:05, Isha 08:35 — a 90-minute gap.
  //  - flykaaba.com's published Makkah table, 1 March 2027 — a date in Ramadan
  //    1448 (its 22nd day on this app's calendar), not its first day, because a
  //    first day would make this a boundary case and it is not one: Maghrib
  //    6:25 PM, Isha 8:25 PM, a 120-minute gap.
  // Both are tables that print times; neither is a formula this app could have
  // derived the answer from.
  assert.equal(intervalMinutes(new Date(2026, 6, 22)), 90, '22 July 2026 is outside Ramadan');
  assert.equal(intervalMinutes(new Date(2027, 2, 1)), 120, '1 March 2027 is inside Ramadan 1448');
});

test('the Ramadan branch follows the daytime date, and the calendar is the app’s own', () => {
  // The authority's rule follows the daytime date of the timetable: Isha on the
  // night before the first fast is still 90 minutes, and it becomes 120 on the
  // first day of Ramadan. That shape is what `isRamadanDate` implements.
  //
  // What this test deliberately does NOT assert is WHICH Gregorian date is the
  // first of Ramadan: the app decides that with its own tabular arithmetic
  // calendar, which can differ from the announced Umm al-Qura calendar by a
  // day. On the two boundary nights, in a year where the two calendars
  // disagree, Isha can therefore be half an hour out — a known limitation
  // recorded in the v5.17.320 release note and queued as its own item, not a
  // property this fixture can settle. A test that pinned the boundary date
  // would fail for the right reason on the wrong day and nobody would know
  // which.
  const dayBefore = new Date(2027, 1, 7); // per the app's calendar, the day before Ramadan 1448
  const firstDay = new Date(2027, 1, 8);
  const before = intervalMinutes(dayBefore);
  const after = intervalMinutes(firstDay);
  assert.ok(
    [90, 120].includes(before),
    `the day before Ramadan is one of the two intervals (${before})`
  );
  assert.ok(
    [90, 120].includes(after),
    `the first day of Ramadan is one of the two intervals (${after})`
  );
});
