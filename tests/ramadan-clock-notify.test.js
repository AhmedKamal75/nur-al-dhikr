/**
 * tests/ramadan-clock-notify.test.js — C31b (v5.17.212): the Ramadan
 * Suhoor notification body honors the 12/24-hour clock setting and the
 * language's own AM/PM markers (display only — scheduling still compares
 * raw "HH:MM"). Covers Suhoor AND Iftar firing so a mutation in this
 * block (planner M9: the body clock ignoring the setting) cannot pass
 * silently.
 *
 * TZ pinned to UTC (CI's zone): the scheduler derives its offset from
 * the tick dates, and the expected strings below are computed with the
 * same engine the scheduler runs.
 */
process.env.TZ = 'UTC';

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { tickForTests } from '../js/services/notifications.js';
import { calculateTimes, formatClock } from '../js/domain/prayer.js';
import { ramadanAlertTimes } from '../js/domain/ramadan.js';

const shown = [];

class FakeNotification {
  static permission = 'granted';
  constructor(title, opts) {
    shown.push({ title, ...opts });
    this.onclick = null;
  }
  close() {}
}

function installFakes(storage = {}) {
  shown.length = 0;
  globalThis.Notification = FakeNotification;
  globalThis.window = { Notification: FakeNotification, focus: () => {} };
  globalThis.document = { visibilityState: 'hidden' };
  const mem = { ...storage };
  globalThis.localStorage = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => {
      mem[k] = String(v);
    },
    removeItem: (k) => {
      delete mem[k];
    },
  };
  return mem;
}

function removeFakes() {
  delete globalThis.Notification;
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.localStorage;
}

// Ramadan 1447 (tabular Hijri month 9): 2026-02-18 .. 2026-03-19. Days
// 10-14 sit safely inside for any process timezone.
const PRAYER = {
  latitude: 30.04,
  longitude: 31.24,
  method: 'MWL',
  asr: 'Standard',
  alerts: {},
  ramadanAlerts: { suhoor: true, iftar: true, suhoorOffset: 30 },
};

/** The scheduler's own math for this date: alert clocks + the Fajr time. */
function schedulerTimes(now) {
  const times = calculateTimes({
    date: now,
    latitude: PRAYER.latitude,
    longitude: PRAYER.longitude,
    timezoneOffsetHours: -now.getTimezoneOffset() / 60,
    method: PRAYER.method,
    asr: PRAYER.asr,
    offsets: undefined,
  });
  return { times, alerts: ramadanAlertTimes(times, PRAYER.ramadanAlerts.suhoorOffset) };
}

// The dedup Set is module-level across tests in this file, so each firing
// tick needs its own Ramadan day (10th-14th are all safely inside).
const atClock = (decimalHours, day = 10) => {
  const h = Math.floor(decimalHours);
  const m = Math.round((decimalHours - h) * 60);
  return new Date(2026, 2, day, h, m, 0);
};

const ramadanDay = (day) => new Date(2026, 2, day, 12, 0, 0);

describe('Suhoor body clock follows the setting (M9)', () => {
  test("'24h' renders zero-padded HH:MM with no marker", () => {
    installFakes();
    try {
      const { times, alerts } = schedulerTimes(ramadanDay(10));
      const now = atClock(alerts.suhoor, 10);
      tickForTests([], 'en', [], PRAYER, [], null, { clockFormat: '24h' }, now);
      assert.equal(shown.length, 1, 'suhoor fires');
      const expected = formatClock(times.fajr, false);
      assert.ok(shown[0].body.includes(expected), `body carries ${expected}`);
      assert.ok(!/AM|PM/.test(shown[0].body), 'no 12-hour marker');
    } finally {
      removeFakes();
    }
  });

  test("'12h' renders the language's marker (EN and AR)", () => {
    installFakes();
    try {
      const { times, alerts } = schedulerTimes(ramadanDay(11));
      const now = atClock(alerts.suhoor, 11);
      tickForTests([], 'en', [], PRAYER, [], null, { clockFormat: '12h' }, now);
      assert.equal(shown.length, 1);
      const expectedEn = formatClock(times.fajr, true, { am: 'AM', pm: 'PM' });
      assert.ok(shown[0].body.includes(expectedEn), `body carries ${expectedEn}`);
    } finally {
      removeFakes();
    }
    installFakes();
    try {
      const { times, alerts } = schedulerTimes(ramadanDay(12));
      const now = atClock(alerts.suhoor, 12);
      tickForTests([], 'ar', [], PRAYER, [], null, { clockFormat: '12h' }, now);
      assert.equal(shown.length, 1);
      const expectedAr = formatClock(times.fajr, true, { am: 'ص', pm: 'م' });
      assert.ok(shown[0].body.includes(expectedAr), `body carries ${expectedAr}`);
      assert.ok(!/AM|PM/.test(shown[0].body), 'no English marker in Arabic');
    } finally {
      removeFakes();
    }
  });

  test('the Iftar alert still fires beside Suhoor', () => {
    installFakes();
    try {
      const { alerts } = schedulerTimes(ramadanDay(13));
      const now = atClock(alerts.iftar, 13);
      tickForTests([], 'en', [], PRAYER, [], null, { clockFormat: '24h' }, now);
      assert.equal(shown.length, 1, 'iftar fires');
      assert.equal(shown[0].title, 'Iftar time');
    } finally {
      removeFakes();
    }
  });

  test('scheduling is untouched: a tick before the alert clock stays silent', () => {
    installFakes();
    try {
      const { alerts } = schedulerTimes(ramadanDay(14));
      const before = new Date(atClock(alerts.suhoor, 14).getTime() - 5 * 60 * 1000);
      tickForTests([], 'en', [], PRAYER, [], null, { clockFormat: '24h' }, before);
      assert.equal(shown.length, 0, 'nothing fires early');
    } finally {
      removeFakes();
    }
  });
});
