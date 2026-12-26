/**
 * core/config/app.js — app identity, storage keys and small global lists.
 * (Split from core/config.js; re-exported by that facade so every existing
 * `.../config.js` import keeps working.)
 */

export const APP_NAME = 'Nūr al-Dhikr';
export const APP_NAME_AR = 'نور الذكر';
/**
 * The schema stamp. One number covers two things: the persisted state payload
 * (`state.schemaVersion`, refused when newer - see isFuturePayload in
 * core/state/restore.js) and the library-document schema `migrate()` writes.
 *
 * v5.17.242 moved it 2 -> 3. What that buys: a payload this build writes is
 * stamped one version past what v5.17.241 and earlier read, so an older build
 * meeting it refuses the bytes and keeps a rescue copy instead of sanitizing
 * them down to an empty library. That refusal is the whole point - the guard
 * landed in v5.17.239 (B127, PR #165); before it, the same encounter
 * overwrote the notes.
 *
 * What it deliberately does NOT do: STORAGE_KEY stays `nurAlDhikr:v2:state`.
 * The key is an address, not the stamp. Changing it would orphan every
 * existing reader's state, which is a worse outcome than an old build
 * refusing a new payload. A payload stamped 2 still hydrates here (2 > 3 is
 * false), so the upgrade is a no-op for anyone already using the app, and the
 * shipped data/*.json documents (still schema_version 2) are re-stamped in
 * memory by migrate() when they load.
 *
 * The cost, stated plainly: a backup exported from this build carries
 * schemaVersion 3, and v5.17.241 and earlier refuse it as future rather than
 * half-restore it.
 */
export const SCHEMA_VERSION = 3;
export const STORAGE_KEY = 'nurAlDhikr:v2:state';
export const DB_NAME = 'nurAlDhikrDB';
export const DB_VERSION = 1;

export const CATALOG_URL = 'data/catalog.json';
/** The citation map: one file, read by the web app and by the native app. */
export const REFERENCE_LOCALISATION_URL = 'data/reference-localisation.json';
/** (v5.17.224, C40) the last few release notes, generated from docs/RELEASES.md. */
export const WHATS_NEW_URL = 'data/whats-new.json';
// (2026-12-26) what the app says about the days the calendar computes.
export const OCCASION_CONTENT_URL = 'data/occasion-content.json';

/** (v4.4) Legal tasbih milestone pings (counts between pings). */
export const TASBIH_MILESTONES = new Set([0, 10, 25, 33, 50, 100]);

export const ICON_SIZES = Object.freeze([24, 32, 48, 64]);

export const COLLECTION_SUGGESTIONS = Object.freeze([
  { id: 'morning-routine', name: { en: 'Morning Routine', ar: 'روتين الصباح' } },
  { id: 'ramadan', name: { en: 'Ramadan', ar: 'رمضان' } },
  { id: 'travel-kit', name: { en: 'Travel', ar: 'السفر' } },
  { id: 'healing', name: { en: 'Healing', ar: 'الشفاء' } },
]);

/**
 * The daily habit checklist: five prayers + morning/evening adhkar + a
 * Qur'an-reading check-in. Purely a local, private tracker — it does not
 * feed the existing recitation-based streak in statistics.js, and it is
 * not a substitute for actually praying on time; it's a gentle personal
 * reminder, nothing more.
 */
export const CHECKLIST_ITEMS = Object.freeze([
  { id: 'fajr', group: 'prayer', icon: 'sunrise', label: 'checklist.fajr' },
  { id: 'dhuhr', group: 'prayer', icon: 'sun', label: 'checklist.dhuhr' },
  { id: 'asr', group: 'prayer', icon: 'sun', label: 'checklist.asr' },
  { id: 'maghrib', group: 'prayer', icon: 'sunset', label: 'checklist.maghrib' },
  { id: 'isha', group: 'prayer', icon: 'star', label: 'checklist.isha' },
  { id: 'morningAdhkar', group: 'adhkar', icon: 'sunrise', label: 'checklist.morningAdhkar' },
  { id: 'eveningAdhkar', group: 'adhkar', icon: 'sunset', label: 'checklist.eveningAdhkar' },
  { id: 'quran', group: 'adhkar', icon: 'quran', label: 'checklist.quran' },
]);

/** Number of multiple-choice rounds in one 99-Names quiz session. */
export const QUIZ_LENGTH = 10;
/** Number of answer options shown per question (1 correct + distractors). */
export const QUIZ_CHOICE_COUNT = 4;
/** The bundled library id that the quiz mode is scoped to. */
export const QUIZ_LIBRARY_ID = 'asma';

/** Offsets offered for the Suhoor pre-alert (minutes before Fajr). */
export const SUHOOR_OFFSETS = Object.freeze([10, 15, 20, 30, 45, 60]);
