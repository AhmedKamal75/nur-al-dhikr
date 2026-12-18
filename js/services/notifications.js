/**
 * notifications.js
 * Schedules local (client-side only) reminders using the Notification API and
 * setTimeout chains re-armed on each check. No server, no push service —
 * reminders only fire while the app/tab is open or via the service worker's
 * periodic sync where supported.
 */

import { t } from '../core/i18n.js';
import { appliesToDate } from './calendarNotes.js';
import { dateKey } from '../core/utils.js';
import { calculateTimes, formatClock, resolveHour12 } from '../domain/prayer.js';
import { playAlert, isQuietNow, refreshCustomAdhanFlags } from './prayerSound.js';
import { toHijri } from '../domain/calendar.js';
import { ramadanAlertTimes } from '../domain/ramadan.js';
import { daysUntilHawl } from '../domain/zakat.js';
import { remindCategoriesFor, FASTING_CATEGORIES } from '../domain/fasting.js';
import { adhkarReminderState } from '../domain/adhkarTiming.js';
import { digits } from '../core/i18n/plural.js';

let checkTimer = null;
const firedToday = new Set();

// (review v3.21): the in-memory dedup dies with the page — and the
// day-granular blocks below (voluntary-fasting day-before, zakat hawl)
// fire across a WIDE evening window with no 2-minute catch-up bound, so
// every app open during the evening re-fired the same notification. A
// tiny localStorage-backed set keyed by fireKey survives reloads; entries
// are kept only for the day they belong to, so it self-prunes daily.
const DAY_DEDUP_STORAGE_KEY = 'nurAlDhikr:v2:notifDayFired';
/** Exported for tests (cross-tab simulation needs the storage key). */
export const DAY_DEDUP_KEY_FOR_TESTS = DAY_DEDUP_STORAGE_KEY;
let dayFiredCache = null;
let dayFiredDay = null;

function loadDayFired(todayKey) {
  if (dayFiredCache && dayFiredDay === todayKey) return dayFiredCache;
  dayFiredCache = freshDayFired(todayKey);
  dayFiredDay = todayKey;
  return dayFiredCache;
}

/** Parse today's persisted dedup straight from storage (no cache). */
function freshDayFired(todayKey) {
  const out = {};
  try {
    const raw =
      typeof localStorage !== 'undefined' ? localStorage.getItem(DAY_DEDUP_STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [k, day] of Object.entries(parsed)) {
          if (day === todayKey) out[k] = day;
        }
      }
    }
  } catch {
    /* private mode / corrupt value — session dedup still applies */
  }
  return out;
}

/**
 * (F-007) cross-tab invalidation: the persisted dedup is shared storage,
 * but each tab cached it once per day — a second open tab never saw the
 * first tab's adhan and re-fired it. The storage event drops our cache
 * the moment any tab writes, so the next tick re-reads.
 */
export function handleDayFiredStorageEvent(event) {
  if (event && event.key === DAY_DEDUP_STORAGE_KEY) {
    dayFiredCache = null;
  }
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('storage', handleDayFiredStorageEvent);
}

/** True when this fireKey already fired today, across reloads too. */
export function wasDayFired(fireKey, todayKey) {
  if (firedToday.has(fireKey)) return true;
  return Object.prototype.hasOwnProperty.call(loadDayFired(todayKey), fireKey);
}

/** Record a day-granular fire (in-memory + persisted for the day). */
export function markDayFired(fireKey, todayKey) {
  firedToday.add(fireKey);
  const store = loadDayFired(todayKey);
  store[fireKey] = todayKey;
  try {
    if (typeof localStorage !== 'undefined') {
      // Merge with whatever sibling tabs wrote since our last read —
      // a blind overwrite would drop their keys (read-modify-write race).
      const merged = { ...freshDayFired(todayKey), ...store };
      localStorage.setItem(DAY_DEDUP_STORAGE_KEY, JSON.stringify(merged));
      dayFiredCache = merged;
      dayFiredDay = todayKey;
    }
  } catch {
    /* best effort — the in-memory set still covers this session */
  }
}
// FIX (review v3.3 B6): the dedup set is keyed per-day but was never
// cleared, so it grew for the life of the tab (a small leak and a small
// lie about its own name). Track the day it belongs to and reset it when
// the date rolls over — dedup still holds within a day, which is all the
// catch-up logic ever promised.
let firedTodayKey = null;

export function permissionState() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

export async function requestPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

function notify(title, body, tag, targetView) {
  if (permissionState() !== 'granted') return;
  try {
    const n = new Notification(title, {
      body,
      tag,
      icon: 'assets/icons/icon-192.png',
      silent: false,
    });
    n.onclick = () => {
      // Most platforms don't auto-focus the originating tab/window on
      // notification click — do it explicitly so tapping the reminder
      // actually brings the app forward instead of doing nothing.
      window.focus();
      // (v5.0.0) scheduled azkar/section/banner reminders deep-link back
      // to what they schedule (a strict in-app hash; anything else is
      // ignored so a crafted backup can't redirect the click).
      if (targetView && typeof targetView === 'string' && /^#\/[A-Za-z0-9/_-]*$/.test(targetView)) {
        window.location.hash = targetView.slice(1);
      }
      n.close();
    };
  } catch (err) {
    console.warn('[notifications] failed to show notification', err);
  }
}

/**
 * Start the reminder scheduler. Call once at boot with accessor functions
 * for reminders, calendar notes, and prayer settings (so we always read
 * fresh state, never a stale snapshot from boot time). `lang` may be a
 * plain string or — better — an accessor function, so notification copy
 * follows a language switch without a reload (review v3.21).
 */
let adhanFlagsWarmed = false;

export function startScheduler(
  getReminders,
  lang = 'en',
  getCalendarNotes = () => [],
  getPrayerSettings = () => null,
  getZakatHistory = () => [],
  getFastingPrefs = () => null,
  // (v5.2.28) first-class clock settings with their own scheduler blocks
  // below (Jumu'ah, daily verse, Zakat al-Fitr) — persisted since v4.4 but
  // unread until this wave. Accessor, like every other getter here.
  getAppSettings = () => null
) {
  stopScheduler();
  // v3.8: warm the "does the user have custom adhan recordings?" cache once
  // per session (async, best-effort — the fire path reads the cached flags).
  if (!adhanFlagsWarmed) {
    adhanFlagsWarmed = true;
    refreshCustomAdhanFlags();
  }
  // (review v3.21): resolve the language per tick — a frozen string kept
  // notifications in the boot language for the whole session.
  const getLang = typeof lang === 'function' ? lang : () => lang;
  const tickFn = () =>
    tick(
      getReminders(),
      getLang(),
      getCalendarNotes(),
      getPrayerSettings(),
      getZakatHistory(),
      getFastingPrefs(),
      getAppSettings()
    );
  checkTimer = setInterval(tickFn, 30 * 1000);
  tickFn();
}

export function stopScheduler() {
  if (checkTimer) clearInterval(checkTimer);
  checkTimer = null;
}

const PRAYER_ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

/** FIX (walkthrough v3.4 W-4): defense in depth for the reminder time.
 * The form's <input type="time"> + native validation covers real users,
 * but programmatic paths (older backups, extensions, future callers) can
 * hand in garbage — a reminder whose time can't parse never fires and
 * fails silently. Invalid input falls back to the default time. */
const CLOCK_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Minutes since a "HH:MM" clock time, negative if it hasn't come yet. */
function minutesSince(hhmm, now) {
  if (typeof hhmm !== 'string' || !CLOCK_RE.test(hhmm)) return NaN;
  const [h, m] = hhmm.split(':').map(Number);
  return now.getHours() * 60 + now.getMinutes() - (h * 60 + m);
}

/**
 * FIX (review v3.1 A5): the scheduler used to match the exact wall-clock
 * minute on a 30s tick — a throttled or briefly suspended tab could skip
 * the minute entirely and the reminder never fired. A catch-up window of
 * 2 minutes now delivers late instead of never (dedup stays keyed per
 * reminder per day, so nothing double-fires).
 */
const CATCHUP_MINUTES = 2;

export function shouldFire(hhmm, now) {
  // A corrupt/clockless time (old backup, hand edit) must NEVER throw
  // inside the 30s tick — one bad reminder used to abort the whole pass
  // and kill every prayer/Ramadan/zakat/fasting alert with it.
  const since = minutesSince(hhmm, now);
  return Number.isFinite(since) && since >= 0 && since <= CATCHUP_MINUTES;
}

function tick(
  reminders,
  lang,
  calendarNotes,
  prayerSettings,
  zakatHistory,
  fastingPrefs,
  appSettings = null,
  now = new Date()
) {
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const dayKey = `${now.toDateString()}|${hhmm.slice(0, 5)}`;
  const todayKey = dateKey(now);

  // Day rollover: drop the previous day's dedup keys (see firedTodayKey
  // note above) so the set never outlives the day it describes.
  if (firedTodayKey !== todayKey) {
    firedTodayKey = todayKey;
    firedToday.clear();
  }

  for (const r of reminders || []) {
    if (!r.enabled) continue;
    if (!shouldFire(r.time, now)) continue;
    const fireKey = `${r.id}|${dayKey.slice(0, dayKey.indexOf('|') + 1)}${r.time}`;
    // Persisted dedup: a reload inside the catch-up window used to refire.
    if (wasDayFired(fireKey, todayKey)) continue;
    markDayFired(fireKey, todayKey);
    notify(
      r.label || t('app.name', lang),
      r.body || t('home.dailyProgress', lang),
      `reminder-${r.id}`,
      r.targetView
    );
  }

  for (const note of calendarNotes || []) {
    if (!note.reminder || !note.reminderTime) continue;
    if (!shouldFire(note.reminderTime, now)) continue;
    if (!appliesToDate(note, todayKey)) continue;
    const fireKey = `note-${note.id}|${todayKey}`;
    if (wasDayFired(fireKey, todayKey)) continue;
    markDayFired(fireKey, todayKey);
    notify(note.title || t('app.name', lang), note.body || '', `calendar-note-${note.id}`);
  }

  // Smart Prayer Alerts: computed against today's *actual* solar prayer
  // times, not a fixed clock time, so they stay correct through the year.
  if (
    prayerSettings?.latitude != null &&
    prayerSettings?.longitude != null &&
    prayerSettings.alerts
  ) {
    const anyEnabled = PRAYER_ORDER.some((n) => prayerSettings.alerts[n]);
    if (anyEnabled) {
      const tzOffsetHours = -now.getTimezoneOffset() / 60;
      const times = calculateTimes({
        date: now,
        latitude: prayerSettings.latitude,
        longitude: prayerSettings.longitude,
        timezoneOffsetHours: tzOffsetHours,
        method: prayerSettings.method,
        asr: prayerSettings.asr,
        offsets: prayerSettings.offsets,
      });
      for (const name of PRAYER_ORDER) {
        if (!prayerSettings.alerts[name]) continue;
        // Polar-fallback entries (day-relative <0h/≥24h) belong to another
        // calendar day — the SW trigger path already skips them via
        // decimalHoursToDate; the in-tab path must not arm a folded clock.
        if (times?.unreachable?.[name]) continue;
        // (v5.2.75, UP-04) quiet hours cancel (not just soften) alerts
        // when opted in — off by default, current behavior preserved.
        if (prayerSettings.quietCancels === true && isQuietNow(prayerSettings, now)) continue;
        if (!shouldFire(formatClock(times[name], false), now)) continue;
        const fireKey = `prayer-${name}|${todayKey}`;
        // A reload inside the 2-minute catch-up window used to fire a
        // second full-volume adhan — the day-persisted dedup survives it.
        if (wasDayFired(fireKey, todayKey)) continue;
        markDayFired(fireKey, todayKey);
        notify(
          t('prayer.' + name, lang),
          t('prayer.timeFor', lang, { name: t('prayer.' + name, lang) }),
          `prayer-${name}`
        );
        if (document.visibilityState === 'visible')
          playAlert(prayerSettings, { fajr: name === 'fajr' });
      }
    }
  }

  // Ramadan Suhoor/Iftar alerts — same solar engine as prayer alerts, but
  // gated on the day actually being in Ramadan (tabular Hijri check), so
  // the toggles can stay on year-round without firing outside the month.
  const rAlerts = prayerSettings?.ramadanAlerts;
  if (
    rAlerts &&
    (rAlerts.suhoor || rAlerts.iftar) &&
    prayerSettings?.latitude != null &&
    prayerSettings?.longitude != null
  ) {
    if (toHijri(now).month === 9) {
      const tzOffsetHours = -now.getTimezoneOffset() / 60;
      const times = calculateTimes({
        date: now,
        latitude: prayerSettings.latitude,
        longitude: prayerSettings.longitude,
        timezoneOffsetHours: tzOffsetHours,
        method: prayerSettings.method,
        asr: prayerSettings.asr,
        offsets: prayerSettings.offsets,
      });
      const alertTimes = ramadanAlertTimes(times, rAlerts.suhoorOffset);
      if (
        rAlerts.suhoor &&
        !times?.unreachable?.fajr &&
        shouldFire(formatClock(alertTimes.suhoor, false), now)
      ) {
        const fireKey = `ramadan-suhoor|${todayKey}`;
        // (B5) day-persisted dedup like the prayer block above: the
        // in-memory Set alone re-fired a full-volume adhan on reload
        // inside the catch-up window.
        if (!wasDayFired(fireKey, todayKey)) {
          markDayFired(fireKey, todayKey);
          notify(
            t('ramadan.alertSuhoorTitle', lang),
            t('ramadan.alertSuhoorBody', lang, {
              n: digits(rAlerts.suhoorOffset || 30, lang),
              fajr:
                // (v5.17.212, C31b) honor the 12/24-hour clock setting and
                // the language's own AM/PM markers; scheduling above still
                // compares raw "HH:MM" and is untouched.
                formatClock(times.fajr, resolveHour12(appSettings?.clockFormat), {
                  am: t('common.am', lang),
                  pm: t('common.pm', lang),
                }),
            }),
            'ramadan-suhoor'
          );
          if (document.visibilityState === 'visible') playAlert(prayerSettings, { fajr: true });
        }
      }
      if (
        rAlerts.iftar &&
        !times?.unreachable?.maghrib &&
        shouldFire(formatClock(alertTimes.iftar, false), now)
      ) {
        const fireKey = `ramadan-iftar|${todayKey}`;
        if (!wasDayFired(fireKey, todayKey)) {
          markDayFired(fireKey, todayKey);
          notify(
            t('ramadan.alertIftarTitle', lang),
            t('ramadan.alertIftarBody', lang),
            'ramadan-iftar'
          );
          if (document.visibilityState === 'visible') playAlert(prayerSettings, { fajr: false });
        }
      }
    }
  }

  // Zakat hawl reminders: once per day (first scheduler pass after
  // midnight) for every saved assessment whose lunar-year anniversary is
  // reached and whose reminder bell is on. Day-granular via daysUntilHawl.
  for (const snap of zakatHistory || []) {
    if (!snap || snap.remind === false || !Number.isFinite(snap.hawlDue)) continue;
    const days = daysUntilHawl(snap.hawlDue, now.getTime());
    if (days !== 0) continue;
    const fireKey = `zakat-hawl-${snap.id}|${todayKey}`;
    if (wasDayFired(fireKey, todayKey)) continue;
    markDayFired(fireKey, todayKey);
    notify(
      t('zakat.hawlAlertTitle', lang),
      t('zakat.hawlAlertBody', lang),
      `zakat-hawl-${snap.id}`
    );
  }

  // Voluntary fasting day-before reminders (v3.18): opt-in per category.
  // Day-granular like the zakat hawl block — after the configured remind
  // time has passed TODAY (wide window, not the 2-minute catch-up), fire
  // once when TOMORROW matches an enabled, reminder-armed category.
  if (fastingPrefs && FASTING_CATEGORIES.some((c) => fastingPrefs[c]?.remind)) {
    const since = minutesSince(
      /^([01]\d|2[0-3]):[0-5]\d$/.test(fastingPrefs.remindTime) ? fastingPrefs.remindTime : '18:00',
      now
    );
    if (since >= 0) {
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);
      const cats = remindCategoriesFor(fastingPrefs, toHijri(tomorrow), tomorrow);
      if (cats.length) {
        const fireKey = `fasting-day-before|${todayKey}`;
        if (!wasDayFired(fireKey, todayKey)) {
          markDayFired(fireKey, todayKey);
          notify(
            t('fasting.remindTitle', lang),
            t('fasting.remindBody', lang, {
              cats: cats.map((c) => t(`fasting.cat.${c}`, lang)).join(' · '),
            }),
            'fasting-day-before'
          );
        }
      }
    }
  }

  // (v5.2.28) First-class clock settings (persisted since v4.4, unread
  // until now — the one-tap presets cover the same ground through generic
  // reminders/notes, but these toggles are the discoverable Settings path).
  // Silent notifications only (no adhan audio): the generic reminder path
  // they parallel never plays sound either.
  const jumuah = appSettings?.jumuahReminder;
  if (jumuah?.enabled === true && now.getDay() === 5 && shouldFire(jumuah.time, now)) {
    const fireKey = `jumuah|${todayKey}`;
    if (!wasDayFired(fireKey, todayKey)) {
      markDayFired(fireKey, todayKey);
      notify(t('preset.jumuahTitle', lang), t('preset.jumuahBody', lang), 'jumuah');
    }
  }

  const dailyVerse = appSettings?.dailyVerseNotification;
  if (dailyVerse?.enabled === true && shouldFire(dailyVerse.time, now)) {
    const fireKey = `dailyVerse|${todayKey}`;
    if (!wasDayFired(fireKey, todayKey)) {
      markDayFired(fireKey, todayKey);
      notify(
        t('preset.dailyVerseLabel', lang),
        t('preset.dailyVerseBody', lang),
        'daily-verse',
        '#/'
      );
    }
  }

  // (v5.17.188, C18) Adhkar window reminders: opt-in per window, firing
  // once per day per window at window start + lead (default 30 min
  // after). Window bounds come from the same helper the Home badge uses
  // (real sun times with a location, fixed clock windows without), so
  // the reminder and the badge never disagree. Silent rather than late:
  // a closed window or uncomputable times never fire, and the opt-in
  // quiet-hours cancel mirrors the prayer-alert path (skip WITHOUT
  // marking fired — a window still open when quiet ends can still fire).
  const adhkar = appSettings?.adhkarReminders;
  if (adhkar && (adhkar.morning === true || adhkar.evening === true)) {
    const hasLoc = prayerSettings?.latitude != null && prayerSettings?.longitude != null;
    let sunTimes = null;
    if (hasLoc) {
      const tzOffsetHours = -now.getTimezoneOffset() / 60;
      sunTimes = calculateTimes({
        date: now,
        latitude: prayerSettings.latitude,
        longitude: prayerSettings.longitude,
        timezoneOffsetHours: tzOffsetHours,
        method: prayerSettings.method,
        asr: prayerSettings.asr,
        offsets: prayerSettings.offsets,
      });
    }
    for (const w of ['morning', 'evening']) {
      if (adhkar[w] !== true) continue;
      // A boundary folded onto another calendar day (polar fallback —
      // same unreachable flag the prayer-alert path honors) makes the
      // window uncomputable here: stay silent, never fall back to the
      // clock windows behind a configured location's back.
      if (hasLoc) {
        if (w === 'morning' && (sunTimes?.unreachable?.fajr || sunTimes?.unreachable?.dhuhr))
          continue;
        if (w === 'evening' && (sunTimes?.unreachable?.asr || sunTimes?.unreachable?.isha))
          continue;
      }
      const state = adhkarReminderState(w, now, hasLoc ? sunTimes : null, adhkar.lead);
      if (state !== 'due') continue;
      if (prayerSettings?.quietCancels === true && isQuietNow(prayerSettings, now)) continue;
      const fireKey = `adhkar-${w}|${todayKey}`;
      if (wasDayFired(fireKey, todayKey)) continue;
      markDayFired(fireKey, todayKey);
      notify(
        t('adhkar.remindTitle', lang),
        t(`adhkar.remindBody.${w}`, lang),
        `adhkar-${w}`,
        `#/category/${w}`
      );
    }
  }

  // Zakat al-Fitr: once on the morning of 28 Ramadan (day-granular like
  // the fasting day-before block — after 08:00 local, first pass wins).
  if (appSettings?.zakatFitrReminder === true) {
    const hijriNow = toHijri(now);
    if (hijriNow.month === 9 && hijriNow.day === 28 && minutesSince('08:00', now) >= 0) {
      const fireKey = `zakat-fitr|${todayKey}`;
      if (!wasDayFired(fireKey, todayKey)) {
        markDayFired(fireKey, todayKey);
        notify(t('zakat.fitrReminderTitle', lang), t('zakat.fitrReminderBody', lang), 'zakat-fitr');
      }
    }
  }

  // prevent unbounded growth of the fired-set across a long-running tab.
  // (review v3.21): clear() re-fired every reminder still inside its
  // catch-up window 30s later — drop the oldest half instead (a Set
  // iterates in insertion order, so this evicts the oldest keys).
  if (firedToday.size > 500) {
    let dropped = 0;
    for (const k of firedToday) {
      if (dropped++ >= 250) break;
      firedToday.delete(k);
    }
  }
}

/** Test seam: run one scheduler pass without arming the 30s interval. */
export function tickForTests(
  reminders,
  lang,
  calendarNotes,
  prayerSettings,
  zakatHistory,
  fastingPrefs,
  appSettings = null,
  now = new Date()
) {
  return tick(
    reminders,
    lang,
    calendarNotes,
    prayerSettings,
    zakatHistory,
    fastingPrefs,
    appSettings,
    now
  );
}

/** Build a default reminder object for the editor UI.
 * FIX (walkthrough v3.4 W-4): defense in depth for the reminder time —
 * programmatic paths (older backups, extensions, future callers) can hand
 * in garbage; invalid input falls back to the default 06:00 rather than
 * becoming a silently-dead reminder. */
export function makeReminder({
  id,
  time = '06:00',
  label = '',
  body = '',
  section = null,
  targetView = '',
}) {
  return {
    id,
    time: CLOCK_RE.test(String(time)) ? time : '06:00',
    label,
    body,
    section,
    // (v5.0.0) the in-app deep link opened when the notification is
    // tapped — scheduling a section lands you on that section.
    targetView:
      typeof targetView === 'string' && /^#\/[A-Za-z0-9/_-]*$/.test(targetView) ? targetView : '',
    enabled: true,
  };
}
