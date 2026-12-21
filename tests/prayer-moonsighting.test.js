/**
 * prayer-moonsighting.test.js — (v5.17.322, C98) the Moonsighting Committee
 * method, asserted against the method's own authority.
 *
 * Every expected value below was read from moonsighting.com/praytable.php, the
 * site's own annual timetable generator, on 2026-12-21:
 *
 *   https://www.moonsighting.com/praytable.php?year=2026&tz=<zone>&lat=<lat>&lon=<lon>&method=0&both=false&time=0
 *
 * `method` there is the shafaq choice: 0 General, 1 Abyad, 2 Ahmer.
 *
 * This matters more than the fixture being green: the repository's previous
 * prayer expectations all came from the app or from a third-party API. Aladhan's
 * method 15 returns Fajr 01:47 at Oslo on 21 June where the authority prints
 * 03:10, so a fixture built on it would have pinned an 83-minute error and called
 * it verification. A method gets asserted against whoever defines it.
 *
 * The two structural assertions at the end need no network and catch the mistakes
 * a copy of the numbers cannot: a wrong day-of-year conversion breaks the equator
 * case, and a build that still returns plain 18/18 breaks the Oslo-in-December
 * case by an hour.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { calculateTimes, seasonalMinutes } from '../js/domain/prayer.js';

const TOLERANCE_MIN = 2;

/** Decimal hours -> minutes since midnight, for a comparable difference. */
const minutesOf = (hours) => Math.round(hours * 60);

const at = (latitude, longitude, timezoneOffsetHours, date, extra = {}) =>
  calculateTimes({
    date,
    latitude,
    longitude,
    timezoneOffsetHours,
    method: 'MoonsightingCommittee',
    ...extra,
  });

const near = (actual, expectedMinutes, label) =>
  assert.ok(
    Math.abs(minutesOf(actual) - expectedMinutes) <= TOLERANCE_MIN,
    `${label}: computed ${Math.floor(minutesOf(actual) / 60)}:${String(minutesOf(actual) % 60).padStart(2, '0')}, authority prints ${Math.floor(expectedMinutes / 60)}:${String(expectedMinutes % 60).padStart(2, '0')} (tolerance ${TOLERANCE_MIN} min)`
  );

const LONDON = [51.5074, -0.1278];
const OSLO = [59.9139, 10.7522];
const CAIRO = [30.0444, 31.2357];
const JUNE = new Date(2026, 5, 21);
const DECEMBER = new Date(2026, 11, 21);

test('the authority’s own timetable, five cities and two seasons', () => {
  const cases = [
    { name: 'London 21 June', place: LONDON, tz: 1, date: JUNE, fajr: [2, 43], isha: [22, 42] },
    { name: 'Oslo 21 June', place: OSLO, tz: 2, date: JUNE, fajr: [3, 10], isha: [23, 28] },
    {
      name: 'London 21 December',
      place: LONDON,
      tz: 0,
      date: DECEMBER,
      fajr: [6, 22],
      isha: [17, 32],
    },
    { name: 'Oslo 21 December', place: OSLO, tz: 1, date: DECEMBER, fajr: [7, 32], isha: [16, 55] },
    // The regression guard: this one already matched before the rule existed,
    // because at 30°N in December the 18° time and the seasonal value land on
    // the same minute. It must not start failing.
    {
      name: 'Cairo 21 December',
      place: CAIRO,
      tz: 2,
      date: DECEMBER,
      fajr: [5, 21],
      isha: [18, 25],
    },
  ];
  for (const c of cases) {
    const r = at(c.place[0], c.place[1], c.tz, c.date);
    near(r.fajr, c.fajr[0] * 60 + c.fajr[1], `${c.name} Fajr`);
    near(r.isha, c.isha[0] * 60 + c.isha[1], `${c.name} Isha`);
  }
});

test('the latitude sweep, 21 June, across both band edges', () => {
  // Fajr at 10.75°E, Europe/Oslo. 50 and 54 are below the first band edge, 55 and
  // 56 are inside the one-seventh band, 58 and 60 up to its top, 62 and 65 above
  // it - where the authority's table is reproduced by the one-seventh comparison
  // at the real latitude rather than by sliding to 60°.
  const cases = [
    [50, 3, 9],
    [54, 2, 43],
    [55, 3, 41],
    [56, 3, 36],
    [58, 3, 23],
    [60, 3, 9],
    [62, 2, 50],
    [65, 2, 1],
  ];
  for (const [latitude, h, m] of cases) {
    const r = at(latitude, 10.75, 2, JUNE);
    near(r.fajr, h * 60 + m, `Fajr at ${latitude}°`);
  }
});

test('Isha’s shafaq: General is the default, Abyad and Ahmer reproduce too', () => {
  // Only General is exposed to a reader; the other two exist because the
  // authority publishes them and this is what proves the curves are its curves.
  const general = at(LONDON[0], LONDON[1], 1, JUNE);
  near(general.isha, 22 * 60 + 42, 'London 21 June Isha, General (the default)');
  const abyad = at(LONDON[0], LONDON[1], 1, JUNE, { shafaq: 'abyad' });
  near(abyad.isha, 23 * 60 + 52, 'London 21 June Isha, Abyad');
  const ahmer = at(LONDON[0], LONDON[1], 1, JUNE, { shafaq: 'ahmer' });
  near(ahmer.isha, 22 * 60 + 41, 'London 21 June Isha, Ahmer');
});

test('the seasonal value at the equator is 75 minutes all year, for both quantities', () => {
  // The authority states it: "for areas at or near equator ... 18° every day of
  // the year, and it translates into 75 minutes in all seasons". Every seasonal
  // anchor is 75 + k·L with L = 0, so this holds only if the day-of-year
  // conversion and the interpolation are both right - a wrong dyy moves the
  // anchors apart even at L = 0.
  for (let month = 0; month < 12; month += 1) {
    for (const day of [1, 15, 28]) {
      const date = new Date(2026, month, day);
      assert.equal(seasonalMinutes(0, date, 'fajr'), 75, `equator Fajr on ${month + 1}/${day}`);
      assert.equal(seasonalMinutes(0, date, 'general'), 75, `equator Isha on ${month + 1}/${day}`);
    }
  }
});

test('the method is not plain 18/18: Oslo in December is about an hour away from it', () => {
  // A build that still returns the 18/18 row has not implemented the rule, and
  // this says so without a network call. Measured: the authority prints 07:32 /
  // 16:55 at Oslo on 21 December against 06:32 / 17:57 for plain 18/18.
  const moonsighting = at(OSLO[0], OSLO[1], 1, DECEMBER);
  const plain = calculateTimes({
    date: DECEMBER,
    latitude: OSLO[0],
    longitude: OSLO[1],
    timezoneOffsetHours: 1,
    method: 'MWL',
  });
  const fajrGap = Math.abs(minutesOf(moonsighting.fajr) - minutesOf(plain.fajr));
  const ishaGap = Math.abs(minutesOf(moonsighting.isha) - minutesOf(plain.isha));
  assert.ok(fajrGap > 45, `Fajr differs from plain 18/18 by ${fajrGap} minutes, expected about 60`);
  assert.ok(ishaGap > 45, `Isha differs from plain 18/18 by ${ishaGap} minutes, expected about 60`);
});

test('the method says where its numbers came from', async () => {
  const { METHODS } = await import('../js/domain/prayer.js');
  const cfg = METHODS.MoonsightingCommittee;
  assert.equal(cfg.source.verified, true, 'this method is verified against its authority');
  // Both sources live in the documented `document` string and the rule page in
  // `url`, because tests/prayer-methods.test.js pins the source shape and a
  // second ad-hoc key would be an unpinned one. What matters is that both are
  // named: the rule and the values are different documents.
  assert.match(cfg.source.document, /how-we\.html/, 'the rule has a named source');
  assert.match(cfg.source.document, /praytable\.php/, 'the values have a named source');
  assert.match(cfg.source.url, /moonsighting\.com/, 'the source page is linkable');
});
