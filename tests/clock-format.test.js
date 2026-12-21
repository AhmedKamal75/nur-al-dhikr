/**
 * tests/clock-format.test.js — C31 (v5.17.211): the 12/24-hour clock
 * setting ('device' | '12h' | '24h'), read at the prayer view, the Home
 * ribbon, the Ramadan panels, the month timetable and (B74) the reminder
 * rows. Display-only: alert scheduling compares raw "HH:MM" strings in
 * services/notifications.js and never reads this setting.
 *
 * Run under TZ=UTC like every time-touching suite (CI is UTC).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../js/core/state/initial.js';
import { sanitizeSettings } from '../js/core/config/sanitize.js';
import {
  formatClock,
  resolveHour12,
  detectDeviceHour12,
  formatClockHHMM,
} from '../js/domain/prayer.js';
import { timetableCell } from '../js/domain/prayerExport.js';
import { prayerRibbonHTML } from '../js/views/home.js';
import { renderPrayer, buildMonthModal } from '../js/views/prayer.js';
import { renderSettings } from '../js/views/settings.js';

const AM_PM_EN = { am: 'AM', pm: 'PM' };
const AM_PM_AR = { am: 'ص', pm: 'م' };

/** Boot-shaped state with a saved location and an optional clockFormat. */
function clockState({ lang = 'en', clockFormat = 'device', reminders = [] } = {}) {
  const base = initialState();
  return {
    ...base,
    reminders,
    settings: {
      ...base.settings,
      language: lang,
      clockFormat,
      prayer: { ...base.settings.prayer, latitude: 30.0444, longitude: 31.2357 },
    },
  };
}

const TIMES = { fajr: 5, sunrise: 6.5, dhuhr: 12, asr: 15.5, maghrib: 18, isha: 19.5 };
const at = (hour, minute = 0) => new Date(2026, 7, 24, hour, minute, 0, 0);

describe('resolveHour12: the setting as the boolean formatClock takes', () => {
  test("'12h' pins 12-hour even on a 24-hour device", () => {
    assert.equal(resolveHour12('12h', false), true);
  });
  test("'24h' pins 24-hour even on a 12-hour device", () => {
    assert.equal(resolveHour12('24h', true), false);
  });
  test("'device' follows the injected device answer, both ways", () => {
    assert.equal(resolveHour12('device', true), true);
    assert.equal(resolveHour12('device', false), false);
  });
});

describe('detectDeviceHour12: the runtime locale answers (locale injected)', () => {
  test('en-US is a 12-hour locale, en-GB is a 24-hour locale', () => {
    assert.equal(detectDeviceHour12('en-US'), true);
    assert.equal(detectDeviceHour12('en-GB'), false);
  });
});

describe('formatClock under the resolved boolean', () => {
  test('24-hour output is zero-padded "HH:MM" with no marker', () => {
    assert.equal(formatClock(5.2, false), '05:12');
    assert.equal(formatClock(18, false), '18:00');
  });
  test('12-hour output carries the localized marker', () => {
    assert.equal(formatClock(18, true, AM_PM_EN), '6:00 PM');
    assert.equal(formatClock(18, true, AM_PM_AR), '6:00 م');
  });
});

describe('formatClockHHMM (B74): stored "HH:MM" reminder times', () => {
  test('12-hour renders the marker, EN and AR', () => {
    assert.equal(formatClockHHMM('13:05', true, AM_PM_EN), '1:05 PM');
    assert.equal(formatClockHHMM('13:05', true, AM_PM_AR), '1:05 م');
    assert.equal(formatClockHHMM('06:00', true, AM_PM_EN), '6:00 AM');
  });
  test('24-hour renders the stored shape', () => {
    assert.equal(formatClockHHMM('13:05', false), '13:05');
    assert.equal(formatClockHHMM('06:00', false), '06:00');
  });
  test('a non-clock string is returned verbatim, never mangled', () => {
    assert.equal(formatClockHHMM('soon', true, AM_PM_EN), 'soon');
    assert.equal(formatClockHHMM('25:99', true, AM_PM_EN), '25:99');
    assert.equal(formatClockHHMM('', true, AM_PM_EN), '');
  });
});

describe('sanitizeSettings: the new enum is allowlisted', () => {
  test("a saved '24h' survives; garbage falls back to 'device'", () => {
    assert.equal(sanitizeSettings({ clockFormat: '24h' }).clockFormat, '24h');
    assert.equal(sanitizeSettings({ clockFormat: '12h' }).clockFormat, '12h');
    assert.equal(sanitizeSettings({ clockFormat: 'junk' }).clockFormat, 'device');
    assert.equal(sanitizeSettings({}).clockFormat, 'device');
  });
});

describe('timetableCell: the month cell threads the preference', () => {
  test('24-hour cells carry no marker; 12-hour keeps the historical shape', () => {
    assert.equal(timetableCell(TIMES, 'maghrib', false), '18:00');
    assert.equal(timetableCell(TIMES, 'maghrib', true), '6:00 PM');
    assert.equal(timetableCell(TIMES, 'maghrib'), '6:00 PM', 'default unchanged');
  });
});

describe('Home ribbon follows the setting', () => {
  test("'24h' shows 18:00 and no marker; '12h' shows the localized marker (EN + AR)", () => {
    const h24 = prayerRibbonHTML(clockState({ clockFormat: '24h' }), 'en', TIMES, at(10));
    assert.ok(h24.includes('18:00'), 'maghrib in 24-hour form');
    assert.ok(!h24.includes('6:00 PM'), 'no 12-hour marker anywhere');
    const h12en = prayerRibbonHTML(clockState({ clockFormat: '12h' }), 'en', TIMES, at(10));
    assert.ok(h12en.includes('6:00 PM'), 'maghrib in 12-hour form');
    const h12ar = prayerRibbonHTML(
      clockState({ clockFormat: '12h', lang: 'ar' }),
      'ar',
      TIMES,
      at(10)
    );
    // (B170) A time is a value, not a key: the reader's numerals, on every
    // surface at once. This assertion used to pin '6:00 م' — Latin digits in
    // the Arabic ribbon — which is exactly the defect the sweep found on 30
    // surfaces and the formatClock change fixes. The marker assertion stays,
    // and the Latin form is now asserted absent so the two cannot drift apart.
    assert.ok(h12ar.includes('٦:٠٠ م'), 'Arabic numerals and the Arabic marker');
    assert.ok(!h12ar.includes('6:00'), 'no Latin digits in the Arabic ribbon');
  });
});

describe('Prayer view rows follow the setting', () => {
  const rowTimes = (html) =>
    [...html.matchAll(/prayer-row__time[^>]*>([^<]+)</g)].map((m) => m[1].trim());
  test("'24h' renders every adhan row as HH:MM with no AM/PM", () => {
    const html = renderPrayer(clockState({ clockFormat: '24h' }));
    const cells = rowTimes(html);
    assert.ok(cells.length >= 6, 'all prayer rows rendered');
    for (const cell of cells) assert.match(cell, /^\d{2}:\d{2}$/, `24-hour cell: ${cell}`);
  });
  test("'12h' renders markers, localized in Arabic", () => {
    const en = rowTimes(renderPrayer(clockState({ clockFormat: '12h' })));
    assert.ok(
      en.some((c) => /[AP]M$/.test(c)),
      'EN 12-hour rows carry AM/PM'
    );
    const ar = rowTimes(renderPrayer(clockState({ clockFormat: '12h', lang: 'ar' })));
    assert.ok(
      ar.some((c) => /[صم]$/.test(c)),
      'AR 12-hour rows carry ص/م'
    );
    assert.ok(!ar.some((c) => /[AP]M$/.test(c)), 'no English marker leaks into Arabic');
  });
});

describe('Month timetable modal follows the setting', () => {
  test("'24h' cells are HH:MM; '12h' cells carry markers", () => {
    const m24 = buildMonthModal(clockState({ clockFormat: '24h' }), 2026, 3);
    assert.ok(!m24.includes(' AM') && !m24.includes(' PM'), 'no marker in 24-hour month');
    const m12 = buildMonthModal(clockState({ clockFormat: '12h' }), 2026, 3);
    assert.ok(m12.includes(' AM') || m12.includes(' PM'), '12-hour month carries markers');
  });
});

describe('Settings: the control renders and reminder rows follow it (B74)', () => {
  const reminders = [{ id: 'r1', label: 'Evening walk', time: '13:05', enabled: true }];
  test('the segmented control renders all three choices with the active one pressed', () => {
    const html = renderSettings(clockState({ clockFormat: '24h' }));
    for (const v of ['device', '12h', '24h'])
      assert.ok(html.includes(`data-key="clockFormat" data-value="${v}"`), `choice ${v}`);
    assert.ok(
      html.includes('segmented__btn--active') &&
        /segmented__btn--active[^>]*data-key="clockFormat" data-value="24h"|data-key="clockFormat" data-value="24h"[^>]*aria-pressed="true"/.test(
          html
        ),
      'the saved choice is the active one'
    );
  });
  test("reminder rows render '13:05' under '24h' and '1:05 PM' under '12h' (EN), '1:05 م' (AR)", () => {
    const h24 = renderSettings(clockState({ clockFormat: '24h', reminders }));
    assert.ok(h24.includes('reminder-row__time">13:05<'), '24-hour row');
    const h12 = renderSettings(clockState({ clockFormat: '12h', reminders }));
    assert.ok(h12.includes('reminder-row__time">1:05 PM<'), '12-hour row, EN');
    const h12ar = renderSettings(clockState({ clockFormat: '12h', lang: 'ar', reminders }));
    assert.ok(h12ar.includes('reminder-row__time">1:05 م<'), '12-hour row, AR');
  });
});
