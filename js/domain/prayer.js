/**
 * prayer.js
 * Fully offline prayer time calculation from latitude/longitude/date using
 * standard low-precision solar position astronomy (no network calls, no UI).
 *
 * (v4.3) DAY-RELATIVE HOURS: calculateTimes returns each time as hours since
 * midnight of the COMPUTATION DATE, unwrapped into [−24, 48). At high
 * latitudes Maghrib/Isha can legitimately fall after midnight (raw value
 * ≥ 24) and Fajr before it (raw value < 0). The old per-time `fixHour`
 * collapsed 00:04-tomorrow onto 00:04-today, which broke nextPrayer, the
 * fasting phase, the adhkar windows, and fired SW alert triggers 24h early
 * (all of Iceland in summer). Consumers should either compare directly
 * against "hours since midnight of the same date" or format through
 * hoursToClock/formatClock, which normalize for display.
 *
 * Fajr/Isha angles and Maghrib/Isha offsets follow the commonly published
 * conventions used by most calculation authorities. Results are estimates —
 * always corroborate against a local moon-sighting authority for worship.
 */

import { toHijri } from './calendar.js';
import { t } from '../core/i18n.js';
import { digits } from '../core/i18n/plural.js';

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

export const METHODS = Object.freeze({
  MWL: {
    name: 'Muslim World League',
    fajr: 18,
    isha: 17,
    // (v5.17.40) provenance mirrors data/prayer-methods.json `source`.
    // verified:false throughout: SOURCES.md prayer section cites only
    // secondary corroboration, so no method claims official status.
    source: {
      body: 'Muslim World League',
      document: 'Fajr 18°, Isha 17° convention',
      verified: false,
    },
  },
  ISNA: {
    name: 'Islamic Society of North America',
    fajr: 15,
    isha: 15,
    source: {
      body: 'Islamic Society of North America',
      document: 'Fajr 15°, Isha 15° convention',
      verified: false,
    },
  },
  Egyptian: {
    name: 'Egyptian General Authority of Survey',
    fajr: 19.5,
    isha: 17.5,
    source: {
      body: 'Egyptian General Authority of Survey',
      document: 'Fajr 19.5°, Isha 17.5° convention',
      verified: false,
    },
  },
  Karachi: {
    name: 'University of Islamic Sciences, Karachi',
    fajr: 18,
    isha: 18,
    source: {
      body: 'University of Islamic Sciences, Karachi',
      document: 'Fajr 18°, Isha 18° convention',
      verified: false,
    },
  },
  // (v5.17.320, C97) Isha is 90 minutes after Maghrib, and 120 during Ramadan.
  // v4.3 had these two the other way round, and the comment that stood here
  // defended the inversion as the fix — so the code, the release note of that
  // version, and the test that exercised the Ramadan branch all said the same
  // wrong thing, and none of them traced to a source. Eight published tables
  // were checked in December 2026 and every one of them says 90 outside Ramadan
  // and 120 inside it. KACST, the calendar's own authority, publishes no
  // methodology document at all — no angles, no intervals — only a prayer
  // service that returns times, which is how a number with no provenance
  // survived here for eight releases.
  UmmAlQura: {
    name: 'Umm al-Qura, Makkah',
    fajr: 18.5,
    isha: null,
    ishaMinutesAfterMaghrib: 90,
    ishaMinutesAfterMaghribRamadan: 120,
    source: {
      body: 'Umm al-Qura Calendar, Makkah',
      document: 'Fajr 18.5°; Isha 90 minutes after Maghrib (120 in Ramadan)',
      verified: false,
    },
  },
  // (v4.3) Tehran computes Maghrib at 4.5° below the horizon (its own
  // convention), not the generic 0.833° sunset.
  Tehran: {
    name: 'Institute of Geophysics, University of Tehran',
    fajr: 17.7,
    isha: 14,
    maghribAngle: 4.5,
    source: {
      body: 'Institute of Geophysics, University of Tehran',
      document: 'Fajr 17.7°, Isha 14°, Maghrib 4.5° convention',
      verified: false,
    },
  },
  // (v5.17.322, C98) The real rule, not the 18/18 approximation it was labelled
  // as. Khalid Shaukat's method (moonsighting.com/how-we.html) computes the 18°
  // time AND a seasonal value, and takes the later for Fajr and the earlier for
  // Isha below 55° of latitude; between 55° and 60° the comparison partner is
  // one seventh of the night; above 60° the same comparison holds, measured
  // against the authority's own table at 62° and 65°. `shafaq` picks which
  // seasonal curve Isha uses - General is the default and the only one exposed
  // to a reader today; Abyad and Ahmer are implemented because the authority
  // publishes all three and a fixture asserts them.
  MoonsightingCommittee: {
    name: 'Moonsighting Committee',
    fajr: 18,
    isha: 18,
    moonsighting: true,
    shafaq: 'general',
    // how-we.html: Maghrib is sunset plus three minutes (refraction, terrain,
    // city radius) and Dhuhr is transit plus five (a safety margin past zawaal).
    dhuhrMinutes: 5,
    maghribMinutes: 3,
    source: {
      body: 'Moonsighting Committee, Khalid Shaukat',
      document:
        'Fajr 18° and Isha 18° compared against a latitude- and season-dependent value: later Fajr, earlier Isha; one seventh of the night between 55° and 60°; Maghrib +3, Dhuhr +5. Rule: moonsighting.com/how-we.html. Values: moonsighting.com/praytable.php',
      url: 'https://www.moonsighting.com/how-we.html',
      verified: true,
    },
  },
});

export const ASR_FACTORS = Object.freeze({ Standard: 1, Hanafi: 2 });

/** Canonical prayer order, sun-up to night. Views render from this
 *  single list instead of pinning their own copy (rule 6). */
export const PRAYER_ORDER = Object.freeze(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']);

/** Prayers carrying a manual minute offset (sunrise too — mosques shift it). */
export const OFFSET_PRAYERS = Object.freeze(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']);

/**
 * The five fard. Sunrise is in PRAYER_ORDER because the day has six times a
 * reader reads off the page, but it is not a prayer: it is the end of Fajr.
 * prayerLog.js has always excluded it from what can be logged, so anything
 * that says "next prayer" has to use this list — otherwise the screen where a
 * reader logs the five tells them the next one is a time they cannot log.
 * (Found 2026-12-26: the next-prayer card counted down to sunrise between Fajr
 * and sunrise and highlighted that row like a fard.)
 */
export const FARD_PRAYERS = Object.freeze(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);

/**
 * (v5.2.75, UP-06) apply manual minute offsets ({ name: −60..60 }) onto
 * computed times. Out-of-range/hostile entries are ignored, never
 * clamped into surprise — clamping lives in the settings handler and
 * the restore sanitizer. Returns a new object; unreachable rides along.
 */
export function applyPrayerOffsets(times, offsets) {
  if (!times || typeof times !== 'object') return times;
  if (!offsets || typeof offsets !== 'object' || Array.isArray(offsets)) return times;
  let touched = false;
  const out = { ...times };
  for (const name of OFFSET_PRAYERS) {
    const m = Math.floor(Number(offsets[name]));
    if (!Number.isFinite(m) || m === 0) continue;
    if (!Number.isFinite(out[name])) continue;
    if (m < -60 || m > 60) continue;
    out[name] = out[name] + m / 60;
    touched = true;
  }
  return touched ? out : times;
}

function sin(d) {
  return Math.sin(d * D2R);
}
function cos(d) {
  return Math.cos(d * D2R);
}
function tan(d) {
  return Math.tan(d * D2R);
}
function arcsin(x) {
  return Math.asin(x) * R2D;
}
function arccos(x) {
  return Math.acos(x) * R2D;
}
function arctan2(y, x) {
  return Math.atan2(y, x) * R2D;
}
function arccot(x) {
  return arctan2(1, x);
}
function fixHour(h) {
  const x = h % 24;
  return x < 0 ? x + 24 : x;
}

/** Julian Day Number at Greenwich noon for a given Gregorian date. */
function julianDay(year, month, day) {
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
}

function fixMod(val, mod) {
  const x = val % mod;
  return x < 0 ? x + mod : x;
}
function fixHour360(v) {
  return fixMod(v, 360);
}

/** Sun's declination (deg) and the equation of time (hours) for a given Julian day. */
function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = fixHour360(357.529 + 0.98560028 * D);
  const q = fixHour360(280.459 + 0.98564736 * D);
  const L = fixHour360(q + 1.915 * sin(g) + 0.02 * sin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = fixHour(arctan2(cos(e) * sin(L), cos(L)) / 15);
  const eqt = q / 15 - RA;
  const decl = arcsin(sin(e) * sin(L));
  return { declination: decl, equation: eqt };
}

/** Compute the time (in decimal hours, local solar time) the sun reaches `angle` degrees below horizon.
 *  Returns { time, unreachable } — unreachable is true at high latitudes/seasons where the sun never
 *  reaches that depression angle (e.g. summer twilight); callers should apply a fallback rule.
 */
function sunAngleTime(angle, jd, lat, dir /* -1 before noon, 1 after noon */, transit) {
  const { declination } = sunPosition(jd);
  const num = -sin(angle) - sin(declination) * sin(lat);
  const den = cos(declination) * cos(lat);
  const rawRatio = num / den;
  const unreachable = rawRatio < -1 || rawRatio > 1 || !Number.isFinite(rawRatio);
  const ratio = Math.max(-1, Math.min(1, rawRatio));
  const t = (1 / 15) * arccos(ratio);
  return { time: transit + dir * t, unreachable };
}

function asrTime(factor, jd, lat, transit) {
  const { declination } = sunPosition(jd);
  const angle = -arccot(factor + tan(Math.abs(lat - declination)));
  return sunAngleTime(angle, jd, lat, 1, transit);
}

/** Tabular Hijri month == Ramadan? (Used only by the Umm al-Qura Isha rule;
 *  ±1 day of tabular drift at the month boundary is immaterial there.) */
function isRamadanDate(date) {
  try {
    return toHijri(date).month === 9;
  } catch {
    return false;
  }
}

/**
 * (v5.17.322, C98) The Moonsighting Committee's seasonal term, in minutes.
 *
 * The authority describes this only as "a function of latitude and seasons" and
 * publishes no table. The coefficients below are adhan-js's, and they are not a
 * guess at the function: they reproduce the authority's own published
 * observations to the minute at both ends of its stated range - the equator at
 * 75 minutes in all seasons, and Blackburn's Subh-Sadiq at 94 to 122 minutes -
 * and its own timetable at fourteen points across five latitudes (see
 * tests/prayer-moonsighting.test.js, whose expected values are read from
 * moonsighting.com/praytable.php). The authority could change them without
 * telling anyone, which is why the fixture is the guard rather than this file.
 *
 * @param {number} latitude degrees, signed
 * @param {Date} date
 * @param {'fajr'|'general'|'abyad'|'ahmer'} quantity
 * @returns {number} whole minutes before sunrise (Fajr) or after sunset (Isha)
 */
export function seasonalMinutes(latitude, date, quantity = 'general') {
  const L = Math.abs(latitude) / 55;
  const anchors = {
    fajr: [75 + 28.65 * L, 75 + 19.44 * L, 75 + 32.74 * L, 75 + 48.1 * L],
    general: [75 + 25.6 * L, 75 + 2.05 * L, 75 - 9.21 * L, 75 + 6.14 * L],
    abyad: [75 + 25.6 * L, 75 + 7.16 * L, 75 + 36.84 * L, 75 + 81.84 * L],
    ahmer: [62 + 17.4 * L, 62 - 7.16 * L, 62 + 5.12 * L, 62 + 19.44 * L],
  };
  const [a, b, c, d] = anchors[quantity] || anchors.general;
  const year = date.getFullYear();
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInYear = leap ? 366 : 365;
  const start = Date.UTC(year, 0, 1);
  const dayOfYear =
    Math.floor((Date.UTC(year, date.getMonth(), date.getDate()) - start) / (24 * 60 * 60 * 1000)) +
    1;
  let north = dayOfYear + 10;
  if (north >= daysInYear) north -= daysInYear;
  let south = dayOfYear - (leap ? 173 : 172);
  if (south < 0) south += daysInYear;
  const dyy = latitude >= 0 ? north : south;
  let minutes;
  if (dyy < 91) minutes = a + ((b - a) / 91) * dyy;
  else if (dyy < 137) minutes = b + ((c - b) / 46) * (dyy - 91);
  else if (dyy < 183) minutes = c + ((d - c) / 46) * (dyy - 137);
  else if (dyy < 229) minutes = d + ((c - d) / 46) * (dyy - 183);
  else if (dyy < 275) minutes = c + ((b - c) / 46) * (dyy - 229);
  else minutes = b + ((a - b) / 91) * (dyy - 275);
  return Math.round(minutes);
}

/**
 * Compute prayer times for a given date/location/settings.
 *
 * @returns {{fajr,sunrise,dhuhr,asr,maghrib,isha,unreachable}}
 *   Decimal hours since MIDNIGHT OF THE COMPUTATION DATE (day-relative,
 *   unwrapped — see the file header). `unreachable` is a per-name map that is
 *   true when the sun never reaches that time's defining angle today (polar
 *   day/night, white nights): those entries are best-effort fallbacks and
 *   views should say so instead of presenting them as measured times.
 */
export function calculateTimes({
  date = new Date(),
  latitude,
  longitude,
  timezoneOffsetHours,
  method = 'MWL',
  asr = 'Standard',
  offsets = null,
  // (v5.17.322, C98) Only the Moonsighting Committee reads this, and only the
  // General curve is exposed to a reader today. It is a parameter rather than a
  // constant because the authority publishes three variants and the fixture
  // asserts all three; a picker is a separate row.
  shafaq = null,
}) {
  if (latitude == null || longitude == null) return null;
  const jd =
    julianDay(date.getFullYear(), date.getMonth() + 1, date.getDate()) - longitude / (15 * 24);
  const { equation } = sunPosition(jd);
  const transit = 12 + timezoneOffsetHours - longitude / 15 - equation;

  // (v5.17.14) A hostile `method` in a crafted backup used to resolve through
  // the prototype chain: METHODS['__proto__'] is Object.prototype (truthy), so
  // `|| METHODS.MWL` never fired and every angle came back undefined, yielding
  // plausible-looking but meaningless times. Own-property lookup only.
  const cfg = Object.hasOwn(METHODS, method) ? METHODS[method] : METHODS.MWL;
  const lat = latitude;

  const fajrR = sunAngleTime(cfg.fajr, jd, lat, -1, transit);
  const sunriseR = sunAngleTime(0.833, jd, lat, -1, transit);
  // (v5.17.322, C98) how-we.html states a five-minute margin past zawaal for
  // this method; every other method keeps the half-minute convention.
  const dhuhr = transit + (cfg.dhuhrMinutes != null ? cfg.dhuhrMinutes / 60 : 1 / 120);
  const asrT = asrTime(ASR_FACTORS[asr] ?? 1, jd, lat, transit);
  const maghribBase = sunAngleTime(cfg.maghribAngle ?? 0.833, jd, lat, 1, transit);
  // (v5.17.322, C98) how-we.html adds three minutes to sunset for refraction,
  // terrain and city radius, so every downstream surface - timetable, countdown,
  // Ramadan panels - inherits one Maghrib.
  const maghribR =
    cfg.maghribMinutes != null
      ? { time: maghribBase.time + cfg.maghribMinutes / 60, unreachable: maghribBase.unreachable }
      : maghribBase;

  let ishaMinutes = cfg.ishaMinutesAfterMaghrib;
  if (cfg.ishaMinutesAfterMaghribRamadan != null && isRamadanDate(date)) {
    ishaMinutes = cfg.ishaMinutesAfterMaghribRamadan;
  }
  let ishaR;
  if (cfg.isha == null && ishaMinutes != null) {
    ishaR = {
      time: maghribR.time + ishaMinutes / 60,
      unreachable: maghribR.unreachable,
    };
  } else {
    ishaR = sunAngleTime(cfg.isha, jd, lat, 1, transit);
  }

  // High-latitude fallback: when twilight angle is never reached (e.g. summer white nights),
  // use the "one-seventh of the night" rule instead of an out-of-range clamp.
  // (v4.3) nightLength is derived from the RAW day-relative span, so a
  // Maghrib past midnight (>= 24h) yields the true night length instead of a
  // wrapped-negative garbage value; clamped at 0 for the polar day.
  const nightLength = Math.max(0, 24 - (maghribBase.time - sunriseR.time));
  const seventh = nightLength / 7;
  let fajr = fajrR.unreachable ? sunriseR.time - seventh : fajrR.time;
  let isha = ishaR.unreachable ? maghribR.time + seventh : ishaR.time;

  // (v5.17.322, C98) The Moonsighting Committee's rule, in the three bands the
  // authority states. Below 55° the 18° time is compared with the seasonal
  // value - later for Fajr, earlier for Isha. Between 55° and 60° the comparison
  // partner is one seventh of the night. Above 60° the text says to slide the
  // latitude to 60°, and the authority's own table at 62° and 65° in June is
  // reproduced by the one-seventh comparison computed at the REAL latitude, so
  // that is what this does; the slide is a no-op in every case measured.
  //
  // Where the angle is unreachable there is nothing to compare: the authority's
  // table returns the seasonal value alone, which is what the infinities below
  // make max() and min() do.
  if (cfg.moonsighting === true) {
    const seasonalFajr = seasonalMinutes(lat, date, 'fajr') / 60;
    const seasonalIsha = seasonalMinutes(lat, date, shafaq || cfg.shafaq || 'general') / 60;
    const absLat = Math.abs(lat);
    const fajrAngle = fajrR.unreachable ? -Infinity : fajrR.time;
    const ishaAngle = ishaR.unreachable ? Infinity : ishaR.time;
    // The seasonal Isha is minutes after SUNSET, not after the adjusted
    // Maghrib: the authority's +3 applies to the printed Maghrib, and adding it
    // here as well put every seasonal Isha three minutes late (measured against
    // praytable.php: London in June 22:45 for a table that prints 22:42).
    if (absLat < 55) {
      fajr = Math.max(fajrAngle, sunriseR.time - seasonalFajr);
      isha = Math.min(ishaAngle, maghribBase.time + seasonalIsha);
    } else {
      fajr = Math.max(sunriseR.time - seasonalFajr, sunriseR.time - seventh);
      isha = Math.min(maghribBase.time + seasonalIsha, maghribBase.time + seventh);
    }
  }

  // (v5.2.75, UP-06) manual minute offsets land here — the single choke
  // point, so the timetable, notifications, triggers, fasting and Ramadan
  // all inherit them together. Applied AFTER the polar fallback so an
  // offset shifts the displayed fallback, never the raw astronomy.
  return applyPrayerOffsets(
    {
      fajr,
      sunrise: sunriseR.time,
      dhuhr,
      asr: asrT.time,
      maghrib: maghribR.time,
      isha,
      // (v4.3) honesty surface for polar latitudes: which entries are
      // fallbacks rather than measured positions. Sunrise/Maghrib/Asr are
      // clamped transits; Fajr/Isha use the one-seventh-night convention.
      unreachable: Object.freeze({
        fajr: fajrR.unreachable,
        sunrise: sunriseR.unreachable,
        asr: asrT.unreachable,
        maghrib: maghribR.unreachable,
        isha: ishaR.unreachable,
      }),
    },
    offsets
  );
}

/** Convert decimal hours -> { h, m } for display. Normalizes day-relative
 *  values (may be negative or >= 24) into the 0–24 clock. */
export function hoursToClock(decimalHours) {
  const total = Math.round(decimalHours * 60);
  let h = Math.floor(total / 60) % 24;
  if (h < 0) h += 24; // (v4.3) raw hours can be negative (twilight before midnight)
  const m = ((total % 60) + 60) % 60;
  return { h, m };
}

/**
 * (v5.17.211, C31) Does THIS device/browser show clocks in 12-hour form by
 * default? Resolved from the runtime locale: explicit hour12/hourCycle
 * first, then a probe of how 13:00 prints. Defaults to true when Intl
 * cannot answer (the historical app default). `locale` is injectable for
 * tests; production callers pass nothing and get the device locale.
 */
export function detectDeviceHour12(locale) {
  try {
    const ro = Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions();
    if (typeof ro.hour12 === 'boolean') return ro.hour12;
    if (ro.hourCycle === 'h23' || ro.hourCycle === 'h24') return false;
    if (ro.hourCycle === 'h11' || ro.hourCycle === 'h12') return true;
  } catch {
    // fall through to the probe
  }
  try {
    return !Intl.DateTimeFormat(locale, { hour: 'numeric' })
      .format(new Date(2020, 0, 1, 13, 0))
      .includes('13');
  } catch {
    return true;
  }
}

/**
 * (v5.17.211, C31) The clock-format setting ('device' | '12h' | '24h',
 * see CLOCK_FORMATS) as the boolean formatClock takes. 'device' asks the
 * runtime (injectable for tests). Display-only: alert scheduling compares
 * raw "HH:MM" strings and never reads this.
 */
export function resolveHour12(clockFormat, deviceHour12 = detectDeviceHour12()) {
  if (clockFormat === '12h') return true;
  if (clockFormat === '24h') return false;
  return deviceHour12 === true;
}

/**
 * (v5.17.211, C31/B74) Format a stored "HH:MM" clock string (reminder
 * rows) under the resolved preference. Anything that is not a plain clock
 * string is returned verbatim — a stored label is never mangled.
 */
export function formatClockHHMM(timeStr, hour12 = true, amPm = null) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(timeStr || '').trim());
  if (!m) return String(timeStr ?? '');
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return String(timeStr ?? '');
  return formatClock(h + min / 60, hour12, amPm);
}

/**
 * Format decimal hours as a clock string. In 12-hour mode the AM/PM
 * marker follows the app language ("ص/م" in Arabic) — the marker is part
 * of the localized string table, passed in by the caller as 'am'/'pm'.
 * Day-relative inputs (negative or >= 24) are normalized for display.
 */
export function formatClock(decimalHours, hour12 = true, amPm = null, lang = null) {
  const { h, m } = hoursToClock(decimalHours);
  const mm = String(m).padStart(2, '0');
  // (B170) a prayer time is a value a reader acts on, so it reads in the
  // reader's numerals: «٥:٢٠ ص». `lang` is optional on purpose — the alert
  // scheduler formats a clock to COMPARE it with a stored string, and a
  // comparison key must not change script, so a caller that passes no
  // language keeps Western digits and every display surface passes one.
  const num = (text) => (lang ? digits(text, lang) : text);
  if (!hour12) return `${num(String(h).padStart(2, '0'))}:${num(mm)}`;
  const isPM = h >= 12;
  const period = amPm ? (isPM ? amPm.pm : amPm.am) : isPM ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${num(String(h12))}:${num(mm)} ${period}`;
}

/**
 * Find the next upcoming prayer name + its day-relative hours, given the
 * times computed for NOW'S calendar date (see the file header: comparing
 * hours from any other date is a caller bug, not handled here).
 * The returned `hours` may be >= 24 (the event falls after midnight) —
 * countdown arithmetic `(hours - nowHours + 24) % 24` keeps working.
 */
export function nextPrayer(times, now = new Date()) {
  const nowHours = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  // FARD_PRAYERS, not PRAYER_ORDER: sunrise is a time of day, not a prayer, and
  // a countdown that lands on it promises something the reader cannot log.
  for (const name of FARD_PRAYERS) {
    if (Number.isFinite(times[name]) && times[name] > nowHours) {
      return { name, hours: times[name] };
    }
  }
  return { name: 'fajr', hours: times.fajr, tomorrow: true };
}

/**
 * (v5.17.50) The prayer in effect right now: the most recent of today's
 * computed times at or before now. Before today's Fajr the answer is
 * yesterday's Isha — reported in today's day-relative frame (times.isha
 * minus 24) so countdown arithmetic keeps working. Only the name drives
 * the Home ribbon highlight; hours ride along for symmetry with
 * nextPrayer. Pure — exported for tests.
 */
export function currentPrayer(times, now = new Date()) {
  const nowHours = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  let current = null;
  for (const name of PRAYER_ORDER) {
    if (Number.isFinite(times[name]) && times[name] <= nowHours) {
      current = { name, hours: times[name] };
    }
  }
  if (current) return current;
  return { name: 'isha', hours: times.isha - 24, yesterday: true };
}

/** Convert day-relative decimal hours into a concrete Date. The minutes are
 *  applied from midnight of `baseDate` so the Date rolls across day
 *  boundaries in either direction — a Maghrib of 24.07h (00:04 the NEXT
 *  calendar day) used to collapse onto the same day and schedule alerts
 *  24 hours early. */
export function decimalHoursToDate(baseDate, decimalHours) {
  const d = new Date(baseDate);
  d.setHours(0, 0, 0, 0);
  d.setMinutes(Math.round(decimalHours * 60));
  return d;
}

/**
 * (v5.17.51, merged-plan item 4) the active-method line: one plain-text
 * summary of the calculation prefs the times on screen were computed with —
 * method · region · Asr convention · offsets · source. The prayer hero and
 * the home ribbon both render it; the calc sheet keeps the long explainer.
 *
 * Single source of truth (rule 6): both views call this, so the tree
 * cannot drift from itself. Reuses the existing localized method/region
 * names and the prayer.methodSource (unverified) qualifier — the source
 * body is an institution proper noun rendered verbatim in both languages
 * (the deliberate MEMORY.md §4 exception, as in the calc sheet). The Asr
 * token renders raw ('Standard'/'Hanafi'), exactly as the existing Asr
 * select does — transliterating a school label would invent a translation.
 * Offsets render per prayer with the localized minute unit; all-zero
 * reads as absence via prayer.offsetsNone, never as "+0".
 *
 * Hostile prefs degrade like the engine: unknown method → MWL, unknown
 * Asr → Standard, out-of-range/non-numeric offsets ignored. Pure
 * (prefs/lang → string); t() escapes the interpolated body centrally.
 */
/**
 * Compact method summary for focal prayer surfaces. Keep provenance and
 * adjustment detail out of the next-prayer hero; the full calculation sheet
 * remains the deliberate place for that information.
 */
/**
 * The defining angles of a method as parts: Fajr below the horizon, Isha below
 * the horizon or as a fixed interval where the method gives minutes, and
 * Maghrib's angle where one is published.
 *
 * Shared by the next-prayer card and the calculation sheet so the two cannot
 * print different numbers for the same method. Arabic sentences read
 * Arabic-Indic digits and U+066B as the decimal separator, like every other
 * quantity in the interface; the degree sign and the plus sign are notation
 * and stay.
 */
export function methodAngleBits(methodId, lang) {
  const m = Object.hasOwn(METHODS, methodId) ? METHODS[methodId] : METHODS.MWL;
  const num = (value) =>
    lang === 'ar' ? digits(String(value), lang).replace('.', '\u066b') : String(value);
  const bits = [];
  if (Number.isFinite(m.fajr)) bits.push(`${t('prayer.fajr', lang)} ${num(m.fajr)}°`);
  if (Number.isFinite(m.isha)) bits.push(`${t('prayer.isha', lang)} ${num(m.isha)}°`);
  else if (m.ishaMinutesAfterMaghrib)
    bits.push(
      `${t('prayer.isha', lang)} +${t('units.m', lang, { n: digits(m.ishaMinutesAfterMaghrib, lang) })}`
    );
  if (m.maghribAngle) bits.push(`${t('prayer.maghrib', lang)} ${num(m.maghribAngle)}°`);
  return bits;
}

/**
 * Compact method summary for focal prayer surfaces: the method's name, the
 * angles that define it, and the Asr juristic method in its short form.
 *
 * (2026-12-26) This used to end with "Source (unverified): {body}" - the word
 * "unverified" was the first thing a reader met on a prayer time, before the
 * time itself, and the citation repeated the method's own name. The caveat is
 * not dropped: it moves to the calculation sheet, where prayer.methodDetail
 * says what was checked, against what, and what was not. The Asr label is the
 * short form (Standard / المعتاد) because the settings label
 * "Standard (Shafi'i / Maliki / Hanbali)" alone made the line wrap at 360dp.
 *
 * Hostile prefs degrade like the engine: unknown method → MWL, unknown Asr →
 * Standard. Pure (prefs/lang → string).
 */
export function compactPrayerMethodLine(prefs, lang) {
  const p = prefs && typeof prefs === 'object' ? prefs : {};
  const methodId =
    typeof p.method === 'string' && Object.hasOwn(METHODS, p.method) ? p.method : 'MWL';
  const asrId = typeof p.asr === 'string' && Object.hasOwn(ASR_FACTORS, p.asr) ? p.asr : 'Standard';
  const methodKey = `prayer.method.${methodId}`;
  const named = t(methodKey, lang);
  // (B170) the dictionary carries each institution's name in both languages;
  // the English body in METHODS is the fallback, not the source of truth.
  const methodName = named === methodKey ? METHODS[methodId].name : named;
  // The short Asr label exists only where the settings label is long (Standard);
  // Hanafi is already one word in both languages, so it falls through to it.
  const shortKey = `prayer.asrShort.${asrId}`;
  const shortNamed = t(shortKey, lang);
  const asrShort = shortNamed === shortKey ? t(`prayer.asr.${asrId}`, lang) : shortNamed;
  // (2026-12-26) The angles are NOT on the card. Measured on the real element
  // at 360dp the card's inner width is 304px, and the line with the angles needs
  // 304-360px in English - every method but one would wrap. Without them the
  // longest English form is ~250px and the longest Arabic ~200px, which fits
  // with room. The angles are one tap away in the calculation sheet, which
  // renders the same methodAngleBits() this file exports.
  return [methodName, `${t('prayer.asr', lang)} ${asrShort}`].filter(Boolean).join(' · ');
}

/**
 * (B170) The zone beside the place, and in the mismatch note, is the IANA id
 * itself ("Africa/Cairo"). It is a KEY, not prose: the reader matches it
 * against the zone their own device or system settings show, and it has no
 * Arabic form. An earlier version of this function asked Intl for the zone's
 * long name in the reader's language, which reads better in isolation and was
 * wrong twice: the name changes with daylight saving ("Central European
 * Standard Time" in December, "...Summer Time" in July), so the same zone
 * printed two different labels across the year, and the note beside it still
 * carried the id, so one card named one zone two ways. The function stays as
 * the single place that decides this, and it still guards a malformed zone
 * rather than throwing inside a render.
 */
export function prayerZoneName(zone) {
  return typeof zone === 'string' ? zone.trim() : '';
}

export function prayerMethodLine(prefs, lang) {
  const p = prefs && typeof prefs === 'object' ? prefs : {};
  const methodId =
    typeof p.method === 'string' && Object.hasOwn(METHODS, p.method) ? p.method : 'MWL';
  const asrId = typeof p.asr === 'string' && Object.hasOwn(ASR_FACTORS, p.asr) ? p.asr : 'Standard';
  const m = METHODS[methodId];
  const nameKey = `prayer.method.${methodId}`;
  const named = t(nameKey, lang);
  const methodName = named === nameKey ? m.name : named;
  const region = t(`prayer.methodRegion.${methodId}`, lang);
  const offsets =
    p.offsets && typeof p.offsets === 'object' && !Array.isArray(p.offsets) ? p.offsets : {};
  const bits = [];
  for (const name of OFFSET_PRAYERS) {
    const minutes = Math.floor(Number(offsets[name]));
    if (!Number.isFinite(minutes) || minutes === 0 || minutes < -60 || minutes > 60) continue;
    const signed = minutes > 0 ? `+${minutes}` : `${minutes}`;
    bits.push(`${t(`prayer.${name}`, lang)} ${t('units.m', lang, { n: digits(signed, lang) })}`);
  }
  const offsetsBit = bits.length
    ? bits.join(lang === 'ar' ? '، ' : ', ')
    : t('prayer.offsetsNone', lang);
  // (B170) the Asr juristic method printed the raw enum ("Standard") inside an
  // Arabic sentence, two lines below a method name that is translated. The
  // dictionary has carried prayer.asr.Standard and prayer.asr.Hanafi all along.
  const asrKey = `prayer.asr.${asrId}`;
  const asrNamed = t(asrKey, lang);
  const asrName = asrNamed === asrKey ? asrId : asrNamed;
  const segments = [methodName, region, `${t('prayer.asrMethod', lang)}: ${asrName}`, offsetsBit];
  // (B170) same defect as compactPrayerMethodLine: the body is the English
  // institution name. Reuse the resolved, localized name.
  const body = named === nameKey ? '' : named;
  if (body) segments.push(t('prayer.methodSource', lang, { body }));
  return segments.join(' · ');
}
