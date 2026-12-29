/**
 * tests/intl-formatter-reuse.test.js — (5.17.385, permanent)
 *
 * `date.toLocaleDateString(locale, options)` builds a fresh
 * Intl.DateTimeFormat on every call, and that object is one of the most
 * expensive the platform makes. The Prayer view called it once per month-grid
 * cell (up to 31 per render) and once per day of its week strip - measured at
 * 198.6ms in `plogGridCells` and 102.8ms in the week cells across one run's
 * renders, on the surface whose job is a table of dates. `zoneLocalHours` did
 * the same twice per Home render and once a second from the clock ticker, and
 * `detectDeviceHour12` built two formatters per call on every prayer row.
 *
 * The fix is one formatter per (locale, options) and per zone, kept. This spec
 * pins the property that matters: a second render constructs nothing.
 *
 * One honest limit, measured: `Date#toLocaleDateString` does NOT route through
 * the `Intl.DateTimeFormat` global binding - thirty-one calls through it
 * construct zero as far as any wrapper on that binding can see - so the
 * counting cases below can prove the `detectDeviceHour12` and `zoneLocalHours`
 * fixes but not the call-site ones. IFR-6 covers those the only way a unit test
 * can: the view must not call the per-call formatter at all.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../js/core/state/initial.js';
import { renderPrayer } from '../js/views/prayer.js';
import { zoneLocalHours } from '../js/domain/timezone.js';
import { detectDeviceHour12 } from '../js/domain/prayer.js';
import { formatDate, dateFormatter } from '../js/core/i18n.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Count Intl.DateTimeFormat constructions while fn() runs. */
function counting(fn) {
  const Real = Intl.DateTimeFormat;
  let built = 0;
  // A Proxy, not a subclass: the platform's formatter is called both ways
  // (`new Intl.DateTimeFormat(...)` and `Intl.DateTimeFormat(...)`), and a
  // class can only be constructed. Counting one style would have hidden the
  // other - which is how the first version of this instrument passed while
  // detecting nothing.
  Intl.DateTimeFormat = new Proxy(Real, {
    construct(target, args) {
      built += 1;
      return Reflect.construct(target, args);
    },
    apply(target, _thisArg, args) {
      built += 1;
      return Reflect.apply(target, undefined, args);
    },
  });
  try {
    const out = fn();
    return { out, built };
  } finally {
    Intl.DateTimeFormat = Real;
  }
}

function prayerState(lang = 'en') {
  const base = initialState();
  const map = {};
  for (let d = 1; d <= 28; d += 1) {
    map[`2026-11-${String(d).padStart(2, '0')}`] = { fajr: 'prayed', dhuhr: 'jamaah' };
  }
  return {
    ...base,
    settings: {
      ...base.settings,
      language: lang,
      prayer: {
        method: 'MWL',
        asr: 'Standard',
        latitude: 30.0444,
        longitude: 31.2357,
        timezone: 'Africa/Cairo',
        locationName: 'Cairo',
      },
    },
    dailyChecklist: map,
    prayerLogMonthRef: '2026-11',
  };
}

describe('Intl formatters are built once and kept', () => {
  test('IFR-1 a second Prayer render constructs no formatter at all', () => {
    const state = prayerState();
    const first = counting(() => renderPrayer(state));
    assert.ok(first.out.includes('role="img"'), 'the month grid rendered');
    const second = counting(() => renderPrayer(state));
    assert.equal(
      second.built,
      0,
      `the second render built ${second.built} formatter(s) - a render must not build any`
    );
    assert.equal(second.out.length, first.out.length, 'and it renders the same page');
  });

  test('IFR-2 the same holds in Arabic, where the locale is not the device default', () => {
    const state = prayerState('ar');
    counting(() => renderPrayer(state));
    const again = counting(() => renderPrayer(state));
    assert.equal(again.built, 0, 'no formatter per render in Arabic either');
  });

  test('IFR-3 zoneLocalHours builds one formatter per zone, not one per call', () => {
    const d = new Date('2026-11-15T09:30:00Z');
    const first = counting(() => zoneLocalHours('Europe/London', d));
    assert.equal(first.built, 1, 'the first call builds the formatter');
    const many = counting(() => {
      for (let i = 0; i < 50; i += 1) zoneLocalHours('Europe/London', d);
    });
    assert.equal(many.built, 0, 'fifty more calls build nothing');
    // a different zone is a different formatter, and still just one
    const other = counting(() => {
      zoneLocalHours('Asia/Tokyo', d);
      zoneLocalHours('Asia/Tokyo', d);
    });
    assert.equal(other.built, 1, 'one per zone');
  });

  test('IFR-4 detectDeviceHour12 answers once per locale', () => {
    const first = counting(() => detectDeviceHour12('en-GB'));
    assert.ok(first.built >= 1, 'the first ask probes the platform');
    const again = counting(() => {
      for (let i = 0; i < 20; i += 1) detectDeviceHour12('en-GB');
    });
    assert.equal(again.built, 0, 'twenty more asks build nothing');
  });

  test('IFR-6 the Prayer view formats dates through the kept formatter, never per call', () => {
    const src = readFileSync(join(import.meta.dirname, '..', 'js', 'views', 'prayer.js'), 'utf8');
    assert.equal(
      (src.match(/toLocaleDateString|toLocaleTimeString/g) || []).length,
      0,
      'prayer.js builds a formatter per call again'
    );
    assert.match(src, /import \{[^}]*formatDate[^}]*\} from '\.\.\/core\/i18n\.js'/);
    assert.ok(
      (src.match(/formatDate\(/g) || []).length >= 6,
      'every date on the Prayer surface goes through formatDate'
    );
  });

  test('IFR-5 formatDate and dateFormatter agree, and options are part of the key', () => {
    const d = new Date(2026, 10, 15);
    assert.equal(formatDate(d, 'en-US', { month: 'long' }), 'November');
    assert.equal(dateFormatter('en-US', { month: 'long' }).format(d), 'November');
    assert.equal(formatDate(d, 'en-US', { month: 'short' }), 'Nov');
    assert.equal(formatDate(d, 'en-US', { weekday: 'long' }), 'Sunday');
  });
});
