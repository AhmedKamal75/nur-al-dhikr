/**
 * core/config/sanitize.js — settings sanitization (the stored-XSS boundary).
 * (Split from core/config.js; re-exported by that facade so every existing
 * `.../config.js` import keeps working.)
 *
 * Persisted/imported settings are UNTRUSTED input. A backup file (or
 * hand-edited localStorage) could carry anything in any field — and several
 * settings are interpolated into HTML attributes by the views, which made a
 * crafted backup a stored-XSS vector. Every field here is validated: enums
 * against their legal values, numbers coerced and clamped, booleans
 * coerced, nested objects merged key-by-key over their defaults. Pure
 * functions — safe to run on both hydrate() and RESTORE_STATE.
 */

import {
  ARABIC_TEXT_FONTS,
  QURAN_TEXT_FONTS,
  DEFAULT_SETTINGS,
  GRADES,
  MUSHAF_FONTS,
  MUSHAF_PAPERS,
  PALETTES,
  SHAPES,
  SPEECH_RATES,
  CLOCK_FORMATS,
  THEME_MODES,
} from './views.js';
import { TASBIH_MILESTONES } from './app.js';
import {
  TAJWEED_FAMILY_ID_SET,
  TAJWEED_RULE_ID_SET,
  asTranslationEdition,
  QURAN_RECITER_IDS,
  DEFAULT_RECITER,
} from './quran.js';
import { isSafeKey } from '../utils.js';

const CLOCK_SETTING_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** (v4.4) Sanitize a { enabled, time } notification setting. */
function sanitizeClockSetting(raw, dflt) {
  const d = dflt || { enabled: false, time: '08:00' };
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const time = CLOCK_SETTING_RE.test(p.time) ? p.time : d.time;
  return { enabled: p.enabled === true, time };
}

const ADHKAR_LEAD_VALUES = [0, 15, 30, 60];

/** (v5.17.188) Sanitize the adhkar window reminder setting. */
function sanitizeAdhkarReminders(raw, dflt) {
  const d = dflt || { morning: false, evening: false, lead: 30 };
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    morning: asBool(p.morning, d.morning),
    evening: asBool(p.evening, d.evening),
    lead: ADHKAR_LEAD_VALUES.includes(p.lead) ? p.lead : d.lead,
  };
}

const MUSHAF_FONT_IDS = new Set(MUSHAF_FONTS.map((f) => f.id));
const ARABIC_TEXT_FONT_IDS = new Set(ARABIC_TEXT_FONTS.map((f) => f.id));
// The Qur'an row offers only faces we ship and measured, so its stored value is a
// narrower set than the general row's: a pre-split 'system' or 'amiriQuran' must
// land on the default rather than carry an unchecked face into Qur'an text.
const QURAN_TEXT_FONT_IDS = new Set(QURAN_TEXT_FONTS.map((f) => f.id));
// Kept here rather than imported from domain/tajweedCourse.js because config
// loads before domain — the same lockstep reason TAJWEED_RULE_ID_SET is
// duplicated in core/config/quran.js.
const TAJWEED_PATH_MODES = ['guided', 'open'];
/** (v5.0.0) Module-level id pattern shared by the contentPrefs sanitizers. */
const SAFE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
export const BISMILLAH_STYLES = new Set(['auto', 'gold', 'accent']);
const MUSHAF_PAPER_IDS = new Set(MUSHAF_PAPERS.map((p) => p.id));
const ADHAN_MODE_IDS = new Set(['adhan', 'tone', 'off']);
/** (v5.10.1) nightstand display modes — mirror of config/views.js AMBIENT_MODES. (v5.17.55, item 8) + lamp. */
const AMBIENT_MODE_IDS = new Set(['countdown', 'verse', 'dhikr', 'lamp']);
/** (v4.4) Verse-of-the-day themes — mirror of domain/dailyAyah.js. */
const DAILY_AYAH_THEME_IDS = new Set([
  'any',
  'mercy',
  'patience',
  'gratitude',
  'guidance',
  'paradise',
]);
/** (v5.2.48) Settings accordion slugs — mirror of settingsSectionIds() in
 * views/settings.js (kept inline so config never imports views); the two
 * lists are pinned equal by tests/settingsSection.test.js. */
export const SETTINGS_SECTION_SLUGS = new Set([
  'language',
  'appearance',
  'content',
  'cardfields',
  'reciter',
  'translation',
  'compare',
  'feedback',
  'voice',
  'notifications',
  'developer',
  'accessibility',
  'profiles',
  'data',
]);
const PALETTE_IDS = new Set(PALETTES.map((p) => p.id));
const SHAPE_IDS = new Set(SHAPES.map((s) => s.id));

function asBool(v, fallback) {
  return typeof v === 'boolean' ? v : fallback;
}
function asNumber(v, fallback, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
function asEnum(v, legal, fallback) {
  return typeof v === 'string' && legal.has(v) ? v : fallback;
}
function asShortStr(v, fallback, maxLen = 40) {
  return typeof v === 'string' && v.length <= maxLen ? v : fallback;
}
/**
 * (C90a) The bound is per-axis. Longitude really does run to ±180; latitude
 * stops at ±90, and accepting 120 here let a hand-edited or imported state
 * keep a latitude that cannot exist. It survived sanitizing and the prayer
 * engine happily produced six confident-looking times from it: a reader
 * prays at the wrong time and nothing on screen looks wrong. Null is the
 * honest answer, and null renders the no-location card.
 */
function asCoords(v, fallback, max = 180) {
  const n = Number(v);
  return Number.isFinite(n) && Math.abs(n) <= max ? n : fallback;
}

export function sanitizeMushafPrefs(raw) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    font: asEnum(p.font, MUSHAF_FONT_IDS, DEFAULT_SETTINGS.mushafPrefs.font),
    bismillahStyle: asEnum(p.bismillahStyle, BISMILLAH_STYLES, 'auto'),
    paper: asEnum(p.paper, MUSHAF_PAPER_IDS, DEFAULT_SETTINGS.mushafPrefs.paper),
    // (v4.5) range widened 0.8–1.6 → 0.6–2.2: pinch-zoom / ctrl+wheel now
    // drive this same slider value live, and a zoom-in reading session
    // legitimately wants more headroom than the fine-tune range did.
    fontScale: asNumber(p.fontScale, 1, 0.6, 2.2),
    // (v5.9.0) fit-mode switch for fullscreen (auto fill vs manual zoom).
    autoFit: asBool(p.autoFit, true),
    lineSpacing: asNumber(p.lineSpacing, 1, 0.85, 1.3),
    pageFlipAnimation: asBool(p.pageFlipAnimation, true),
    // (5.17.377) kashida justification — a stored choice is kept.
    kashida: asBool(p.kashida, true),
    // (2026-12-27) The facsimile mode, off unless a reader asks for it.
    wordByWordStudy: asBool(p.wordByWordStudy, true),
    // (v5.17.347) Off for a new install. This is the tap-a-word study cue, and
    // on the reader it drew a coloured dotted line under every word of every
    // ayah - 376 of 376 on the first screen - which is the opposite of a printed
    // page and the loudest thing on the reading surface. A stored choice is
    // kept, so a reader who turned it on still has it.
    wordUnderline: asBool(p.wordUnderline, false),
    tajweedColoring: asBool(p.tajweedColoring, false),
    // (v5.9.0) tajweed underline cue toggle — hostile values coerce to on.
    tajweedUnderlines: asBool(p.tajweedUnderlines, true),
    defaultTafsir: asShortStr(p.defaultTafsir, 'muyassar', 40),
    translationPanel: asBool(p.translationPanel, false),
    // (v4.5) two-page spread: only ever takes effect on wide viewports
    // (see mushafSpreadActive in services/mushaf.js), so defaulting TRUE
    // never affects a phone — it gives the desktop/tablet the printed
    // book's facing-pages reading the moment it opens.
    spread: asBool(p.spread, true),
  };
}

/** Manual prayer minute offsets: per-prayer ints clamped to ±60, zeros dropped. */
function sanitizePrayerOffsets(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) {
    const n = Math.floor(Number(raw[k]));
    if (!Number.isFinite(n) || n === 0) continue;
    out[k] = Math.max(-60, Math.min(60, n));
  }
  return out;
}

/**
 * (v5.10.1) Iqama waits: per-FARD-prayer ints clamped to 0..60, zeros
 * dropped. Sunrise is deliberately excluded (no iqama); hostile keys and
 * negatives fall off, never in.
 */
function sanitizePrayerIqama(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const k of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) {
    const n = Math.floor(Number(raw[k]));
    if (!Number.isFinite(n) || n <= 0) continue;
    out[k] = Math.max(0, Math.min(60, n));
  }
  return out;
}

function sanitizePrayer(raw) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const d = DEFAULT_SETTINGS.prayer;
  const alerts =
    p.alerts && typeof p.alerts === 'object' && !Array.isArray(p.alerts) ? p.alerts : {};
  const ra =
    p.ramadanAlerts && typeof p.ramadanAlerts === 'object' && !Array.isArray(p.ramadanAlerts)
      ? p.ramadanAlerts
      : {};
  return {
    method: asShortStr(p.method, d.method, 24),
    asr: asShortStr(p.asr, d.asr, 24),
    latitude: p.latitude == null ? null : asCoords(p.latitude, null, 90),
    longitude: p.longitude == null ? null : asCoords(p.longitude, null),
    timezone: asShortStr(p.timezone, d.timezone, 64),
    locationName: asShortStr(p.locationName, d.locationName, 80),
    // (v5.17.144) optional link to the CITY_PRESETS entry the location came
    // from; unknown ids are inert (render falls back to locationName).
    cityId: asShortStr(p.cityId, null, 64),
    // (v5.2.77, UP-03) GPS fix accuracy in meters (null = manual/unknown).
    // Finite, clamped 0–100000; junk degrades to null, never a crash.
    locationAccuracy:
      p.locationAccuracy == null || !Number.isFinite(Number(p.locationAccuracy))
        ? null
        : Math.max(0, Math.min(100000, Math.round(Number(p.locationAccuracy)))),
    travelerMode: p.travelerMode === true,
    alerts: {
      fajr: asBool(alerts.fajr, false),
      sunrise: asBool(alerts.sunrise, false),
      dhuhr: asBool(alerts.dhuhr, false),
      asr: asBool(alerts.asr, false),
      maghrib: asBool(alerts.maghrib, false),
      isha: asBool(alerts.isha, false),
    },
    alertSound: asShortStr(p.alertSound, d.alertSound, 24),
    adhanMode: asEnum(p.adhanMode, ADHAN_MODE_IDS, d.adhanMode),
    // (v5.10.1) nightstand display mode. Unknown → countdown (current
    // behavior preserved for old backups that predate the switcher).
    ambientMode: asEnum(p.ambientMode, AMBIENT_MODE_IDS, d.ambientMode),
    // Loudness schedule: volumes clamp 0–100, quiet times must be HH:MM.
    adhanVolume: Math.round(asNumber(p.adhanVolume, d.adhanVolume ?? 80, 0, 100)),
    quietEnabled: p.quietEnabled === true,
    quietStart: CLOCK_SETTING_RE.test(p.quietStart) ? p.quietStart : '22:00',
    quietEnd: CLOCK_SETTING_RE.test(p.quietEnd) ? p.quietEnd : '06:00',
    quietVolume: Math.round(asNumber(p.quietVolume, d.quietVolume ?? 30, 0, 100)),
    // (v5.2.75, UP-04) quiet hours cancel (not just soften) alerts. Off by
    // default — current behavior preserved unless explicitly opted in.
    quietCancels: p.quietCancels === true,
    // (v5.2.75, UP-06) manual minute offsets per prayer (−60..60, zeros
    // dropped). Sanitized alongside method/asr; applied inside
    // calculateTimes so every consumer inherits them together.
    offsets: sanitizePrayerOffsets(p.offsets),
    // (v5.10.1) iqama waits (display-only, see sanitizePrayerIqama).
    iqama: sanitizePrayerIqama(p.iqama),
    ramadanAlerts: {
      suhoor: asBool(ra.suhoor, false),
      iftar: asBool(ra.iftar, false),
      suhoorOffset: asNumber(ra.suhoorOffset, d.ramadanAlerts.suhoorOffset, 5, 120),
    },
  };
}

function sanitizeAudio(raw) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const d = DEFAULT_SETTINGS.audio;
  return {
    moshafId: p.moshafId == null ? null : asShortStr(p.moshafId, null, 80),
    rate: asNumber(p.rate, d.rate, 0.5, 2),
    // (v5.12.0) 'all' survives restore — the file bar renders a third
    // repeat-all mode the old allowlist silently coerced to 'off'.
    repeat: p.repeat === 'one' ? 'one' : p.repeat === 'all' ? 'all' : 'off',
    ayahFollow: asBool(p.ayahFollow, d.ayahFollow ?? true),
    // Hifz repeat budget (v3.17): per-ayah loop count for the recitation
    // session — 1/3/5/10 plays, or -1 = loop until skipped.
    ayahRepeat: [1, 3, 5, 10, -1].includes(p.ayahRepeat) ? p.ayahRepeat : 1,
    // Verse-by-verse playback speed (the full-surah player's `rate` twin).
    verseRate: asNumber(p.verseRate, d.verseRate ?? 1, 0.5, 2),
    // (v5.12.0) echo pause + file volume (player console upgrades).
    echoPauseMs: [3000, 8000, 15000].includes(p.echoPauseMs) ? p.echoPauseMs : 8000,
    fileVolume: asNumber(p.fileVolume, d.fileVolume ?? 1, 0, 1),
    // (v5.15.0, V5) verse-session base loudness 0..1 (sleep fade multiplies).
    verseVolume: asNumber(p.verseVolume, d.verseVolume ?? 1, 0, 1),
    // (2026-12-31, Main) the last verse-voice notice the reader was shown. A restored string keeps
    // the pair quiet; anything else is null, which says nothing has been shown and is the safe side.
    verseVoiceNoticeSeen:
      p.verseVoiceNoticeSeen == null ? null : asShortStr(p.verseVoiceNoticeSeen, null, 200),
    // (v5.14.0) audio IDB budget MiB — hostile numbers clamp, never 0/NaN.
    audioCacheMB: Math.round(asNumber(p.audioCacheMB, d.audioCacheMB ?? 200, 50, 500)),
  };
}

function sanitizeCustomReciters(raw) {
  if (!Array.isArray(raw)) return [];
  return (
    raw
      .filter((r) => r && typeof r === 'object' && !Array.isArray(r))
      .map((r) => ({
        id: asShortStr(r.id, `custom-${Math.random().toString(36).slice(2, 8)}`, 80),
        nameEn: asShortStr(r.nameEn, '', 80),
        nameAr: asShortStr(r.nameAr, '', 80),
        rewaya: asShortStr(r.rewaya, '', 40),
        server: asShortStr(r.server, '', 300),
      }))
      .filter((r) => r.nameEn || r.nameAr)
      // (v4.2) a restored server must be a real http(s) URL — the form path
      // already ran validateCustomServer, but the restore path skipped it, so
      // a crafted backup could point audio fetches at an attacker's host.
      // Mirrors services/audioCatalog.validateCustomServer (core may not
      // import services — layer rule), without the trailing-slash rewrite.
      // (v5.13.0, V3) http:// WAN rejected — MITM swap + cleartext IP leak.
      .filter((r) => {
        if (!r.server) return true;
        if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(r.server)) return false;
        if (/^http:\/\//i.test(r.server)) {
          return /^(http:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.))/i.test(
            r.server
          );
        }
        return true;
      })
  );
}

/** Validate/normalize an untrusted settings object (backup import or
 *  localStorage) against DEFAULT_SETTINGS. Returns a fully-typed settings
 *  object with every known key present — hostile strings in numeric or
 *  enum slots are replaced by their defaults, never rendered downstream. */
export function sanitizeSettings(raw) {
  const s = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const d = DEFAULT_SETTINGS;
  return {
    language: s.language === 'ar' ? 'ar' : 'en',
    themeMode: asEnum(s.themeMode, new Set(THEME_MODES), d.themeMode),
    clockFormat: asEnum(s.clockFormat, new Set(CLOCK_FORMATS), d.clockFormat),
    palette: asEnum(s.palette, PALETTE_IDS, d.palette),
    shape: asEnum(s.shape, SHAPE_IDS, d.shape),
    searchScope: asEnum(s.searchScope, new Set(['all', 'saved']), d.searchScope),
    // WCAG 1.4.4 asks for text resizable to 200% without loss of content. The
    // slider used to stop at 1.4, which put a low-vision reader's only full
    // path behind browser zoom — a real accessibility failure, not a
    // preference. The mushaf has its own, wider scale (0.6..2.2).
    fontScale: asNumber(s.fontScale, d.fontScale, 0.85, 2),
    arabicFontScale: asNumber(s.arabicFontScale, d.arabicFontScale, 0.85, 1.6),
    // (v5.17.16) Arabic reading-text typeface: an enum, never a raw family
    // string — a crafted settings blob must not be able to inject an
    // arbitrary font stack into the stylesheet.
    arabicFont: asEnum(s.arabicFont, ARABIC_TEXT_FONT_IDS, d.arabicFont),
    quranFont: asEnum(s.quranFont, QURAN_TEXT_FONT_IDS, d.quranFont),
    reduceMotion: asBool(s.reduceMotion, d.reduceMotion),
    highContrast: asBool(s.highContrast, d.highContrast),
    dyslexiaFriendly: asBool(s.dyslexiaFriendly, d.dyslexiaFriendly),
    roomySpacing: asBool(s.roomySpacing, d.roomySpacing),
    elderMode: asBool(s.elderMode, d.elderMode),
    // (v5.11.0 C) gap-telemetry opt-in — strict boolean, default off.
    gapTelemetry: asBool(s.gapTelemetry, d.gapTelemetry),
    kidsMode: asBool(s.kidsMode, d.kidsMode),
    homeOrder: sanitizeHomeOrder(s.homeOrder),
    hiddenHome: sanitizeHiddenHome(s.hiddenHome),
    dismissedInvites: sanitizeDismissedInvites(s.dismissedInvites),
    persistAsked: asBool(s.persistAsked, d.persistAsked),
    quickOrder: sanitizeQuickOrder(s.quickOrder),
    hiddenQuick: sanitizeHiddenQuick(s.hiddenQuick),
    offline: sanitizeOfflineStatus(s.offline),
    // (v5.17.31) install deferral memory — PERSISTED on purpose (see
    // domain/install.js): the re-offer cooldown must survive reloads.
    installDeferral: sanitizeInstallDeferral(s.installDeferral),
    soundEnabled: asBool(s.soundEnabled, d.soundEnabled),
    compressedDownloads: asBool(s.compressedDownloads, d.compressedDownloads),
    // (v5.17.17) The About copy promises "works offline", so the essential
    // corpus (Qur'an + Mushaf, ~2.7 MB gzipped) downloads by default instead
    // of waiting to be discovered on the Offline screen. Opt-out, not
    // opt-in: an unset key must not read as "no".
    offlineEssentialsAuto: asBool(s.offlineEssentialsAuto, d.offlineEssentialsAuto),
    hapticsEnabled: asBool(s.hapticsEnabled, d.hapticsEnabled),
    pageTurnSound: asBool(s.pageTurnSound, d.pageTurnSound),
    khatmaChimeSound: asBool(s.khatmaChimeSound, d.khatmaChimeSound),
    showTransliteration: asBool(s.showTransliteration, d.showTransliteration),
    showTranslation: asBool(s.showTranslation, d.showTranslation),
    showHadithArabic: asBool(s.showHadithArabic, d.showHadithArabic),
    tajweedPrefs: sanitizeTajweedPrefs(s.tajweedPrefs),
    tajweedConvention: ['lpmq', 'dar-al-maarifah'].includes(s.tajweedConvention)
      ? s.tajweedConvention
      : d.tajweedConvention,
    // Enum, not a boolean: 'open' and 'guided' are both first-class and a
    // junk value must fall back to the plan rather than to "no restrictions".
    tajweedPathMode: TAJWEED_PATH_MODES.includes(s.tajweedPathMode)
      ? s.tajweedPathMode
      : d.tajweedPathMode,
    quranTranslation: asTranslationEdition(s.quranTranslation, d.quranTranslation),
    // (v4.4) Compare view — null (off) or an allowlisted edition id.
    quranTranslationB:
      s.quranTranslationB == null ? null : asTranslationEdition(s.quranTranslationB, null),
    // (v5.2.78, UP-06) third compare edition — same allowlist, null = off.
    quranTranslationC:
      s.quranTranslationC == null ? null : asTranslationEdition(s.quranTranslationC, null),
    // Second tafsir source id (null/'' = off); render-time checks the id
    // against the loaded catalog, so any string here is display-safe.
    tafsirCompareB:
      s.tafsirCompareB == null || s.tafsirCompareB === ''
        ? null
        : asShortStr(s.tafsirCompareB, null, 40),
    // (v5.2.78, UP-06) third tafsir source — same 40-char guard.
    tafsirCompareC:
      s.tafsirCompareC == null || s.tafsirCompareC === ''
        ? null
        : asShortStr(s.tafsirCompareC, null, 40),
    tasbihMilestone: TASBIH_MILESTONES.has(Number(s.tasbihMilestone))
      ? Number(s.tasbihMilestone)
      : d.tasbihMilestone,
    // (v4.4, restored v5.2.30) Mirror of domain/dailyAyah.js DAILY_THEMES —
    // kept inline so config never imports domain (layer rule); the two
    // lists are pinned equal by tests/dailyAyah.test.js.
    dailyAyahTheme: DAILY_AYAH_THEME_IDS.has(s.dailyAyahTheme)
      ? s.dailyAyahTheme
      : d.dailyAyahTheme,
    profileName: asShortStr(s.profileName, d.profileName, 60),
    autoAdvanceFocus: asBool(s.autoAdvanceFocus, d.autoAdvanceFocus),
    autoAdvanceFocusExplicit: asBool(s.autoAdvanceFocusExplicit, d.autoAdvanceFocusExplicit),
    // (v5.17.4xx) A goal nobody set stays unset. A fresh install used to open
    // at 100, so a reader who had typed nothing was told he was 0% of the way
    // through a goal he never chose - the app measuring him against a number
    // it invented. null is "no goal", and the surfaces that measure against one
    // do not render until he sets it.
    dailyGoal:
      s.dailyGoal == null || s.dailyGoal === ''
        ? null
        : Math.round(asNumber(s.dailyGoal, d.dailyGoal, 1, 10000)),
    // (v5.2.48) accordion memory — a section slug or null (default section
    // renders on null); unknown slugs drop to null, never a broken pin.
    settingsSection:
      typeof s.settingsSection === 'string' && SETTINGS_SECTION_SLUGS.has(s.settingsSection)
        ? s.settingsSection
        : null,
    // Verse voices live in a fixed 5-id CDN namespace — a stale/typo id
    // would 404 at play time, so coerce unknown values to the default.
    // (Moshaf ids stay free-form: 314 catalog + user customs, validated live.)
    // (v5.17.193, C25) Listen voice + speed. The URI is opaque platform
    // text (compared, never rendered as markup), so a short string cap is
    // enough; the rate is a four-rung allowlist shared with the view.
    voiceURI: asShortStr(s.voiceURI, d.voiceURI, 200),
    voiceRate: SPEECH_RATES.includes(Number(s.voiceRate)) ? Number(s.voiceRate) : d.voiceRate,
    reciter: QURAN_RECITER_IDS.has(s.reciter) ? s.reciter : DEFAULT_RECITER,
    // (v5.10.5) playback mode: strict two-value allowlist.
    // (v5.10.7) unknown → 'surah' (the default, including pre-pref backups).
    reciteMode: s.reciteMode === 'ayah' ? 'ayah' : 'surah',
    reciterB:
      s.reciterB == null || s.reciterB === ''
        ? null
        : QURAN_RECITER_IDS.has(s.reciterB)
          ? s.reciterB
          : null,
    reciterCompare: s.reciterCompare === true,
    navCollapsed: asBool(s.navCollapsed, d.navCollapsed),
    tapRipple: asBool(s.tapRipple, d.tapRipple),
    cardFields: sanitizeCardFields(s.cardFields, d.cardFields),
    jumuahReminder: sanitizeClockSetting(s.jumuahReminder, d.jumuahReminder),
    dailyVerseNotification: sanitizeClockSetting(
      s.dailyVerseNotification,
      d.dailyVerseNotification
    ),
    zakatFitrReminder: asBool(s.zakatFitrReminder, d.zakatFitrReminder),
    adhkarReminders: sanitizeAdhkarReminders(s.adhkarReminders, d.adhkarReminders),
    audio: sanitizeAudio(s.audio),
    customReciters: sanitizeCustomReciters(s.customReciters),
    prayer: sanitizePrayer(s.prayer),
    mushafPrefs: sanitizeMushafPrefs(s.mushafPrefs),
    contentPrefs: sanitizeContentPrefs(s.contentPrefs),
  };
}

// (v5.17.216, B82) kept in lock-step with domain/homePanels.js
// HOME_PANEL_IDS by the set-equality gate in tests/homePanels.test.js —
// 'review' drifted out of this list at v5.6.0 and its Settings toggle
// could never persist until now.
export const HOME_PANEL_ID_SET = new Set([
  'ramadan',
  'checklist',
  'continue',
  'progress',
  'verse',
  'hadith',
  'hifz',
  'hadithreview',
  'review',
  'worship',
  'recent',
  'favorites',
  'collections',
]);

/** Home panel order: known ids, deduped, or null (= book order). */
function sanitizeHomeOrder(raw) {
  if (raw == null) return null;
  if (!Array.isArray(raw)) return null;
  const out = [];
  for (const id of raw) {
    if (typeof id === 'string' && HOME_PANEL_ID_SET.has(id) && !out.includes(id)) out.push(id);
  }
  return out.length ? out : null;
}

/** Home panel hides: literal-true flags on known ids only. */
function sanitizeHiddenHome(raw) {
  const out = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw)) {
      if (HOME_PANEL_ID_SET.has(k) && isSafeKey(k) && v === true) out[k] = true;
    }
  }
  return out;
}

/**
 * (v5.17.56, merged-plan item 9) invitation ids — mirror of INVITE_IDS in
 * domain/homeInvitations.js (kept inline so config never imports domain).
 * Values are YYYY-MM-DD dismissal stamps: well-shaped day keys only, so a
 * crafted backup can at most hide a card for a day, never inject markup
 * (stamps are compared, never rendered).
 */
const HOME_INVITE_ID_SET = new Set(['hijri', 'friday', 'ramadan', 'install', 'backup']);
const DAY_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Strict calendar day: the components must round-trip (2025-02-30 rolls
 *  over in Date and is therefore rejected, like sanitizeNudgeState). */
function isStrictDayKey(v) {
  const m = DAY_KEY_RE.exec(v);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return (
    d.getFullYear() === Number(m[1]) &&
    d.getMonth() === Number(m[2]) - 1 &&
    d.getDate() === Number(m[3])
  );
}
function sanitizeDismissedInvites(raw) {
  const out = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw)) {
      if (!HOME_INVITE_ID_SET.has(k) || !isSafeKey(k)) continue;
      if (typeof v !== 'string' || !isStrictDayKey(v)) continue;
      out[k] = v;
    }
  }
  return out;
}

/**
 * (v5.2.54) quick-tile ids — mirror of QUICK_TILE_IDS in
 * domain/quickTiles.js (kept inline so config never imports domain);
 * pinned behaviorally by tests/quickTiles.test.js.
 */
const QUICK_TILE_ID_SET = new Set([
  'mushaf',
  'morning',
  'evening',
  'tasbih',
  'prayer',
  'qibla',
  'ramadan',
  'zakat',
]);

/** Quick-tile order: known ids, deduped, or null (= usage-driven). */
function sanitizeQuickOrder(raw) {
  if (raw == null) return null;
  if (!Array.isArray(raw)) return null;
  const out = [];
  for (const id of raw) {
    if (typeof id === 'string' && QUICK_TILE_ID_SET.has(id) && !out.includes(id)) out.push(id);
  }
  return out.length ? out : null;
}

/** Quick-tile hides: literal-true flags on known ids only. */
function sanitizeHiddenQuick(raw) {
  const out = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw)) {
      if (QUICK_TILE_ID_SET.has(k) && isSafeKey(k) && v === true) out[k] = true;
    }
  }
  return out;
}

/** Offline-library group ids (mirrors domain/offline.js GROUPS — kept
 *  literal here so core/config never imports app/domain layers). */
const OFFLINE_GROUP_IDS = new Set(['quran', 'translations', 'mushaf', 'hadith', 'tafsir', 'words']);
/** (v5.17.221, C38) one-hadith-book rows `hadith:<id>`: same { done, total, at }
 *  row as a group (mirrors HADITH_BOOK_ROW_RE in domain/offline.js). */
const HADITH_BOOK_ROW_RE = /^hadith:[a-z0-9-]{1,40}$/;
/** (v5.17.31) Install-prompt deferral memory { at, count }: mirror of
 *  sanitizeInstallDeferral in domain/install.js — kept inline so config
 *  never imports domain (layer rule). `at` is the last "not now" stamp
 *  (never the future); `count` accumulates dismissals up to the cap. */
function sanitizeInstallDeferral(raw) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const now = Date.now();
  const at = Math.floor(Number(p.at) || 0);
  const count = Math.floor(Number(p.count) || 0);
  return {
    at: at > 0 && at <= now ? at : null,
    count: Number.isFinite(count) ? Math.max(0, Math.min(1000, count)) : 0,
  };
}

/** Offline completion registry: per-group { done, total, at }, all
 *  clamped numbers — a crafted backup can only fake a status row, and
 *  re-running the job overwrites it with measured truth. */
function sanitizeOfflineStatus(raw) {
  const out = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw)) {
      if (!(OFFLINE_GROUP_IDS.has(k) || HADITH_BOOK_ROW_RE.test(k)) || !isSafeKey(k)) continue;
      if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
      const done = Math.max(0, Math.min(100000, Math.floor(Number(v.done) || 0)));
      const total = Math.max(0, Math.min(100000, Math.floor(Number(v.total) || 0)));
      const at = Math.max(0, Math.min(Date.now(), Math.floor(Number(v.at) || 0)));
      out[k] = { done, total, at };
    }
  }
  return out;
}

/**
 * (v4.6.0) Tajweed rule/color preferences. Persisted under
 * settings.tajweedPrefs and interpolated into view HTML (colors land in
 * inline style attributes), so every slot is strictly validated: rule ids
 * come from the domain table, family ids likewise, colors are 6-digit hex,
 * and the only accepted rule value is literal false (= switched off; the
 * all-on default is an absent key). A crafted backup drops hostile
 * values silently, exactly like contentPrefs.
 */
function sanitizeTajweedPrefs(raw) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const HEX = /^#[0-9a-fA-F]{6}$/;
  const out = {};
  if (p.rules && typeof p.rules === 'object' && !Array.isArray(p.rules)) {
    const rules = {};
    for (const [k, v] of Object.entries(p.rules)) {
      if (TAJWEED_RULE_ID_SET.has(k) && v === false) rules[k] = false;
    }
    if (Object.keys(rules).length) out.rules = rules;
  }
  if (p.colors && typeof p.colors === 'object' && !Array.isArray(p.colors)) {
    const colors = {};
    for (const [k, v] of Object.entries(p.colors)) {
      if (
        (TAJWEED_FAMILY_ID_SET.has(k) || TAJWEED_RULE_ID_SET.has(k)) &&
        typeof v === 'string' &&
        HEX.test(v)
      )
        colors[k] = v;
    }
    if (Object.keys(colors).length) out.colors = colors;
  }
  return out;
}

/**
 * (v5.0.0) Global card-field visibility. Only known field keys, only
 * booleans — a crafted backup can't smuggle extra keys in.
 */
const CARD_FIELD_IDS = new Set([
  'transliteration',
  'translation',
  'virtues',
  'reference',
  'grade',
  'notes',
]);
function sanitizeCardFields(raw, fallback) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const k of CARD_FIELD_IDS)
    out[k] = k in p ? asBool(p[k], true) : fallback ? fallback[k] : true;
  return out;
}

/** Long user text (item fields can be paragraphs) — plain string, capped. */
function asText(v, fallback, maxLen = 6000) {
  return typeof v === 'string' && v.length <= maxLen ? v : fallback;
}
function asStrMap(v) {
  // { en, ar } locale map — strings only, capped.
  const out = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const k of ['en', 'ar']) {
      if (typeof v[k] === 'string' && v[k].length <= 6000) out[k] = v[k];
    }
  }
  return out;
}
function asTagList(v) {
  if (!Array.isArray(v)) return [];
  return v.filter((x) => typeof x === 'string' && x.length <= 40).slice(0, 12);
}
function asIdList(v) {
  if (!Array.isArray(v)) return [];
  return v.filter((x) => typeof x === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(x)).slice(0, 5000);
}

/**
 * (v5.17.30, OPEN-ISSUES #15 infra only) Per-dhikr recitation audio on a
 * user-added item: optional { url, reciter?, source?, license? } | null.
 * Mirrors normalizeDhikrAudio in core/schema.js — config may not import
 * schema (that import would cycle through config.js) — so the gate is
 * duplicated here, exactly like the validateCustomServer mirror below.
 * https-only per the OPEN-ISSUES #1 gate (http localhost/LAN excepted);
 * anything else drops to undefined so the restore boundary, not the
 * renderer, refuses it.
 */
function sanitizeDhikrAudio(raw) {
  if (raw == null) return undefined;
  if (typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const url = typeof raw.url === 'string' ? raw.url.trim() : '';
  if (!url || url.length > 500 || /\s/.test(url)) return undefined;
  const isHttps = /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(url);
  const isLocalHttp =
    /^http:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(url) &&
    /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(url);
  if (!isHttps && !isLocalHttp) return undefined;
  const cap = (v, max) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : '');
  return {
    url,
    reciter: cap(raw.reciter, 120),
    source: cap(raw.source, 120),
    license: cap(raw.license, 120),
  };
}

/**
 * (v5.0.0) One user-added or user-edited item stored inside prefs. These
 * values render as card HTML, so every field is strictly typed here:
 * strings capped, numbers clamped, ids regex-checked. The write path
 * ALSO runs schema.normalizeItem; this is the restore-time twin.
 */
function sanitizeUserItem(raw) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
  if (!p) return null;
  const id =
    typeof p.id === 'string' && isSafeKey(p.id) && /^[A-Za-z0-9_-]{1,64}$/.test(p.id) ? p.id : null;
  if (!id) return null;
  const grade = typeof p.grade === 'string' && GRADES.includes(p.grade) ? p.grade : 'unknown';
  const reps = Math.round(asNumber(p.repetitions, 1, 1, 10000));
  // (v5.17.30) per-dhikr audio survives restore only through the https
  // gate above; absent/invalid degrades to "no audio key", never null —
  // the renderer treats a missing key and null identically (no button).
  const audio = sanitizeDhikrAudio(p.audio);
  const item = {
    id,
    category_id:
      typeof p.category_id === 'string' && p.category_id.length <= 64 ? p.category_id : '',
    title: asStrMap(p.title),
    arabic: asText(p.arabic, '', 12000),
    transliteration: asText(p.transliteration, '', 12000),
    translation: asStrMap(p.translation),
    reference:
      p.reference && typeof p.reference === 'object' && !Array.isArray(p.reference)
        ? {
            collection: asText(p.reference.collection, '', 200),
            book: asText(p.reference.book, '', 200),
            chapter: asText(p.reference.chapter, '', 200),
            hadith: asText(p.reference.hadith, '', 40),
            narrator: asText(p.reference.narrator, '', 200),
            grading: asText(p.reference.grading, '', 200),
            notes: asText(p.reference.notes, '', 2000),
            citation_note: asText(p.reference.citation_note, '', 200),
            ...(p.reference.reference_ar && typeof p.reference.reference_ar === 'object'
              ? {
                  reference_ar: {
                    collection: asText(p.reference.reference_ar.collection, '', 200),
                    narrator: asText(p.reference.reference_ar.narrator, '', 200),
                    grading: asText(p.reference.reference_ar.grading, '', 200),
                    notes: asText(p.reference.reference_ar.notes, '', 2000),
                    citation_note: asText(p.reference.reference_ar.citation_note, '', 200),
                  },
                }
              : {}),
          }
        : undefined,
    grade,
    custom_grade: asStrMap(p.custom_grade),
    repetitions: reps,
    virtues: asStrMap(p.virtues),
    ...(audio ? { audio } : {}),
    tags: asTagList(p.tags),
    related: asIdList(p.related),
    notes: asText(p.notes, '', 2000),
    review: asText(p.review, '', 500),
    order: Math.round(asNumber(p.order, 9999, 0, 999999)),
  };
  if (!item.reference || Object.values(item.reference).every((v) => !v)) delete item.reference;
  return item;
}

/** A user-added category stored inside prefs. */
function sanitizeUserCategory(raw) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
  if (!p) return null;
  const id =
    typeof p.id === 'string' && isSafeKey(p.id) && /^[A-Za-z0-9_-]{1,64}$/.test(p.id) ? p.id : null;
  if (!id) return null;
  const name = asStrMap(p.name);
  if (!name.en && !name.ar) return null;
  return {
    id,
    name,
    description: asStrMap(p.description),
    icon: typeof p.icon === 'string' && p.icon.length <= 32 ? p.icon : 'book',
    color: typeof p.color === 'string' && p.color.length <= 24 ? p.color : 'slate',
    order: Math.round(asNumber(p.order, 9999, 0, 999999)),
    items: Array.isArray(p.items) ? p.items.map(sanitizeUserItem).filter(Boolean) : [],
  };
}

function cleanItemOverrides(obj) {
  const out = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [id, ov] of Object.entries(obj)) {
      // (S3) isSafeKey: SAFE_ID_RE alone still matches `__proto__`.
      if (
        !isSafeKey(id) ||
        !SAFE_ID_RE.test(id) ||
        !ov ||
        typeof ov !== 'object' ||
        Array.isArray(ov)
      )
        continue;
      const fields = {};
      const title = asStrMap(ov.title);
      if (title.en || title.ar) fields.title = title;
      const translation = asStrMap(ov.translation);
      if (translation.en || translation.ar) fields.translation = translation;
      const virtues = asStrMap(ov.virtues);
      if (virtues.en || virtues.ar) fields.virtues = virtues;
      const custom = asStrMap(ov.custom_grade);
      if (custom.en || custom.ar) fields.custom_grade = custom;
      for (const k of ['arabic', 'transliteration', 'notes']) {
        const v = asText(ov[k], '', 12000);
        if (v) fields[k] = v;
      }
      if (ov.reference && typeof ov.reference === 'object' && !Array.isArray(ov.reference)) {
        fields.reference = {
          collection: asText(ov.reference.collection, '', 200),
          book: asText(ov.reference.book, '', 200),
          chapter: asText(ov.reference.chapter, '', 200),
          hadith: asText(ov.reference.hadith, '', 40),
          narrator: asText(ov.reference.narrator, '', 200),
          grading: asText(ov.reference.grading, '', 200),
          notes: asText(ov.reference.notes, '', 2000),
        };
        if (ov.reference.reference_ar && typeof ov.reference.reference_ar === 'object') {
          fields.reference.reference_ar = {
            collection: asText(ov.reference.reference_ar.collection, '', 200),
            narrator: asText(ov.reference.reference_ar.narrator, '', 200),
            grading: asText(ov.reference.reference_ar.grading, '', 200),
            notes: asText(ov.reference.reference_ar.notes, '', 2000),
          };
        }
      }
      if (typeof ov.grade === 'string' && GRADES.includes(ov.grade)) fields.grade = ov.grade;
      const reviewText = asText(ov.review, '', 500);
      if (reviewText) fields.review = reviewText;
      const reps = Math.round(asNumber(ov.repetitions, NaN, 1, 10000));
      if (Number.isFinite(reps)) fields.repetitions = reps;
      if (Array.isArray(ov.tags)) fields.tags = asTagList(ov.tags);
      if (Array.isArray(ov.related)) fields.related = asIdList(ov.related);
      if (Object.keys(fields).length) out[id] = fields;
    }
  }
  return out;
}

function cleanMetaOverrides(obj, { withIconColor = false } = {}) {
  const out = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [id, ov] of Object.entries(obj)) {
      // (S3) isSafeKey: SAFE_ID_RE alone still matches `__proto__`.
      if (
        !isSafeKey(id) ||
        !SAFE_ID_RE.test(id) ||
        !ov ||
        typeof ov !== 'object' ||
        Array.isArray(ov)
      )
        continue;
      const fields = {};
      const name = asStrMap(ov.name);
      if (name.en || name.ar) fields.name = name;
      const description = asStrMap(ov.description);
      if (description.en || description.ar) fields.description = description;
      if (withIconColor) {
        if (typeof ov.icon === 'string' && ov.icon.length <= 32) fields.icon = ov.icon;
        if (
          typeof ov.color === 'string' &&
          /slate|emerald|amber|rose|sky|violet|teal|indigo/.test(ov.color)
        )
          fields.color = ov.color;
      }
      if (Object.keys(fields).length) out[id] = fields;
    }
  }
  return out;
}

function cleanAddedItems(obj) {
  const out = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [catId, list] of Object.entries(obj)) {
      // (S3) isSafeKey: category ids become map keys.
      if (!isSafeKey(catId) || !SAFE_ID_RE.test(catId) || !Array.isArray(list)) continue;
      const items = list.map(sanitizeUserItem).filter(Boolean);
      if (items.length) out[catId] = items;
    }
  }
  return out;
}

function cleanAddedCategories(obj) {
  const out = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [libId, list] of Object.entries(obj)) {
      // (S3) isSafeKey: library ids become map keys.
      if (!isSafeKey(libId) || !SAFE_ID_RE.test(libId) || !Array.isArray(list)) continue;
      const cats = list.map(sanitizeUserCategory).filter(Boolean);
      if (cats.length) out[libId] = cats;
    }
  }
  return out;
}

function cleanFieldToggles(obj) {
  const out = {};
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [libId, toggles] of Object.entries(obj)) {
      // (S3) isSafeKey: library ids become map keys.
      if (!isSafeKey(libId) || !SAFE_ID_RE.test(libId) || !toggles || typeof toggles !== 'object')
        continue;
      const clean = {};
      let any = false;
      for (const k of CARD_FIELD_IDS) {
        if (k in toggles) {
          clean[k] = asBool(toggles[k], true);
          any = true;
        }
      }
      if (any) out[libId] = clean;
    }
  }
  return out;
}

/**
 * (v4.5.2) The content-management preferences — the user's own hide/
 * reorder/target layer over the immutable bundled libraries. Every key
 * and value here is interpolated into view HTML (ids land in
 * data-attributes, targets in counter pills), so each slot is strictly
 * validated: ids match the safe id pattern, flags are literal true,
 * targets are 1..10000 integers, and order arrays hold only known-good
 * id strings. A crafted backup drops hostile values silently.
 */
function sanitizeContentPrefs(raw) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
  const cleanFlags = (obj) => {
    const out = {};
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [k, v] of Object.entries(obj)) {
        // (S3) isSafeKey: SAFE_ID alone still matches `__proto__`.
        if (isSafeKey(k) && SAFE_ID.test(k) && v === true) out[k] = true;
      }
    }
    return out;
  };
  const cleanTargets = (obj) => {
    const out = {};
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [k, v] of Object.entries(obj)) {
        if (!isSafeKey(k) || !SAFE_ID.test(k)) continue;
        const n = Number(v);
        if (Number.isFinite(n) && n >= 1 && n <= 10000) out[k] = Math.floor(n);
      }
    }
    return out;
  };
  const cleanOrders = (obj) => {
    const out = {};
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [k, v] of Object.entries(obj)) {
        if (!isSafeKey(k) || !SAFE_ID.test(k) || !Array.isArray(v)) continue;
        const ids = v.filter((id) => typeof id === 'string' && SAFE_ID.test(id));
        if (ids.length) out[k] = ids;
      }
    }
    return out;
  };
  return {
    hiddenItems: cleanFlags(p.hiddenItems),
    hiddenCategories: cleanFlags(p.hiddenCategories),
    hiddenLibraries: cleanFlags(p.hiddenLibraries),
    targetOverrides: cleanTargets(p.targetOverrides),
    orderOverrides: cleanOrders(p.orderOverrides),
    categoryOrderOverrides: cleanOrders(p.categoryOrderOverrides),
    libraryOrderOverrides: Array.isArray(p.libraryOrderOverrides)
      ? p.libraryOrderOverrides.filter(
          (id) => typeof id === 'string' && isSafeKey(id) && SAFE_ID.test(id)
        )
      : null,
    deletedItems: cleanFlags(p.deletedItems),
    deletedCategories: cleanFlags(p.deletedCategories),
    deletedLibraries: cleanFlags(p.deletedLibraries),
    itemOverrides: cleanItemOverrides(p.itemOverrides),
    categoryOverrides: cleanMetaOverrides(p.categoryOverrides, { withIconColor: true }),
    libraryOverrides: cleanMetaOverrides(p.libraryOverrides),
    addedItems: cleanAddedItems(p.addedItems),
    addedCategories: cleanAddedCategories(p.addedCategories),
    libraryFieldToggles: cleanFieldToggles(p.libraryFieldToggles),
    hadithPrefs: cleanHadithPrefs(p.hadithPrefs),
  };
}

/** (v5.0.0) The Ahadeeth manage lens — book hide/delete/order plus
 *  per-hadith hides. Ids are regex-checked; hadith keys are
 *  'bookId:nnn' (bookId is a SAFE_ID, nnn a positive integer). */
function cleanHadithPrefs(raw) {
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const cleanFlagMap = (obj, keyFn) => {
    const out = {};
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [k, v] of Object.entries(obj)) {
        // (S3) isSafeKey first: SAFE_ID_RE still matches `__proto__`.
        if (isSafeKey(k) && keyFn(k) && v === true) out[k] = true;
      }
    }
    return out;
  };
  const order = Array.isArray(p.orderBooks)
    ? p.orderBooks.filter((id) => typeof id === 'string' && isSafeKey(id) && SAFE_ID_RE.test(id))
    : [];
  return {
    hiddenBooks: cleanFlagMap(p.hiddenBooks, (k) => SAFE_ID_RE.test(k)),
    deletedBooks: cleanFlagMap(p.deletedBooks, (k) => SAFE_ID_RE.test(k)),
    orderBooks: order,
    hiddenHadiths: cleanFlagMap(p.hiddenHadiths, (k) =>
      /^[A-Za-z0-9_-]{1,64}:[1-9][0-9]{0,6}$/.test(k)
    ),
  };
}
