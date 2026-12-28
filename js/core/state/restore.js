/**
 * core/state — package root docs live in core/state.js (the facade).
 */

import { MUSHAF_PAGE_COUNT, SCHEMA_VERSION } from '../config.js';
import { RETIRED_ITEM_IDS, RETIRED_CATEGORY_IDS } from '../retiredIds.js';
import {
  cleanObject,
  clone,
  isSafeKey,
  MAX_COMPLETED_CYCLES,
  MAX_TOTAL_RECITATIONS,
} from '../utils.js';
import { isReturningUser, CONFIRM_STEPS, LEGACY_CONFIRM_STEPS } from '../../domain/onboarding.js';
import { defaultTajweedPracticeStats } from '../../domain/tajweedPractice.js';
import { sanitizeAyahRecords, sanitizeHifzRecords, sanitizeMemRecords } from '../../domain/hifz.js';
import { sanitizeFastingPrefs } from '../../domain/fasting.js';
import { sanitizeSadaqahLog } from '../../domain/worship.js';
import { sanitizeSunnahLog } from '../../domain/sunnah.js';
import { sanitizeQadaLog } from '../../domain/qada.js';
import { sanitizeLocationProfiles } from '../../domain/locations.js';
import { sanitizeDuaJournal, sanitizeReflections } from '../../domain/duaJournal.js';
import { sanitizeQuizMissRecords } from '../../domain/quiz.js';
import { sanitizeTajweedCourseProgress } from '../../domain/tajweedCourse.js';
import { sanitizeHijriDayLog } from '../../domain/ramadanPlanner.js';
import { sanitizeNudgeState } from '../../domain/nudge.js';
import { sanitizeLastPosition } from '../../domain/lastPosition.js';
import { PERSISTED_KEYS, pickPersisted, withoutZakatPrices } from './initial.js';
/**
 * Defensively coerce every array/object-shaped field of an imported (or
 * otherwise externally-supplied) payload to its expected type, dropping
 * anything that doesn't match rather than letting one bad field crash a
 * render somewhere downstream. Unlike normalizeCustomContentMap (which
 * repairs content item-by-item), this operates on the coarse top-level
 * shape — good enough to prevent crashes, not a full schema pass.
 */
// (review v3.21): the continue-reading bookmark is rendered into HTML
// attributes and hrefs — a canonical surah-number string (1..114) or nothing.
function validSurahBookmarkId(value) {
  const s = String(value ?? '').trim();
  const n = /^\d{1,3}$/.test(s) ? Number(s) : 0;
  return n >= 1 && n <= 114 ? String(n) : null;
}

// (review v3.21): session slices must never ride in through a backup —
// they are runtime-only state (caches, modals, player, arm status).
// (v4.2) enforcement moved from a delete-after-spread blacklist to the
// PERSISTED_KEYS ALLOWLIST at the top of sanitizeRestoredPayload: only
// persisted keys may ever enter live state, so ephemeral slices (player,
// install, hifzSession, hadith/quran caches, …) are dropped by omission.

/**
 * Personal hadith notes from a backup: same "<bookId>:<n>" key shape as
 * bookmarks (S3: the book half must pass isSafeKey — the regex alone still
 * matches `__proto__`), plain text values capped at 2000 chars, blank
 * texts dropped, whole map capped at 1000 entries.
 */
function cleanHadithNotes(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const k of Object.keys(src)) {
    if (Object.keys(out).length >= 1000) break;
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const parts = String(k).split(':');
    if (parts.length !== 2 || !isSafeKey(parts[0]) || !/^[A-Za-z0-9_-]{1,40}:\d{1,6}$/.test(k))
      continue;
    const v = src[k];
    if (typeof v !== 'string' || !v.trim()) continue;
    out[k] = v.slice(0, 2000);
  }
  return cleanObject(out);
}

/**
 * (v5.17.192, C23) Personal ayah notes from a backup: "<surah>:<ayah>"
 * keys with both halves in the real corpus ranges (surah 1-114, ayah
 * 1-286), plain text values capped at 2000 chars, blank texts dropped,
 * whole map capped at 1000 entries. Numeric keys make prototype-pollution
 * names impossible by shape; cleanObject is defense in depth.
 */
function cleanAyahNotes(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const k of Object.keys(src)) {
    if (Object.keys(out).length >= 1000) break;
    const m = /^(\d{1,3}):(\d{1,3})$/.exec(String(k));
    if (!m) continue;
    const s = Number(m[1]);
    const a = Number(m[2]);
    if (!(s >= 1 && s <= 114 && a >= 1 && a <= 286)) continue;
    const v = src[k];
    if (typeof v !== 'string' || !v.trim()) continue;
    out[`${s}:${a}`] = v.slice(0, 2000);
  }
  return cleanObject(out);
}

/**
 * Recitation queues from a backup: at most 50 lists, safe-key ids,
 * trimmed names, at most 200 range items each with surah 1–114 and
 * positive from/to ints. Anything else drops silently.
 */
function cleanPlaylists(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const p of raw.slice(0, 50)) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) continue;
    if (typeof p.id !== 'string' || !isSafeKey(p.id)) continue;
    if (out.some((q) => q.id === p.id)) continue;
    const items = [];
    if (Array.isArray(p.items)) {
      for (const it of p.items.slice(0, 200)) {
        if (!it || typeof it !== 'object' || Array.isArray(it)) continue;
        const surah = Math.floor(Number(it.surah));
        if (!Number.isFinite(surah) || surah < 1 || surah > 114) continue;
        const from = Math.floor(Number(it.from));
        const to = it.to == null ? null : Math.floor(Number(it.to));
        items.push({
          surah,
          from: Number.isFinite(from) && from >= 1 ? from : 1,
          to: Number.isFinite(to) && to >= 1 ? to : null,
        });
      }
    }
    out.push({
      id: p.id,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 80) : 'Queue',
      items,
      createdAt: Number.isFinite(p.createdAt) ? p.createdAt : null,
    });
  }
  return out;
}

/**
 * Progress profiles from a backup: at most 8 named profiles (main is
 * implicit), each stash holding array/object progress slices only.
 */
function cleanProfiles(rawProfiles, rawStore, rawActive) {
  const profiles = [];
  if (Array.isArray(rawProfiles)) {
    for (const p of rawProfiles.slice(0, 8)) {
      if (!p || typeof p !== 'object' || Array.isArray(p)) continue;
      if (typeof p.id !== 'string' || !isSafeKey(p.id) || p.id === 'main') continue;
      if (profiles.some((q) => q.id === p.id)) continue;
      profiles.push({
        id: p.id,
        name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 40) : p.id,
        createdAt: Number.isFinite(p.createdAt) ? p.createdAt : null,
      });
    }
  }
  const ids = new Set([...profiles.map((p) => p.id), 'main']);
  const store = {};
  const src = rawStore && typeof rawStore === 'object' && !Array.isArray(rawStore) ? rawStore : {};
  for (const [id, snap] of Object.entries(src)) {
    if (!ids.has(id)) continue;
    if (id === '__proto__' || id === 'constructor' || id === 'prototype') continue;
    if (!snap || typeof snap !== 'object') continue;
    store[id] = {
      favorites: Array.isArray(snap.favorites)
        ? snap.favorites.filter((x) => typeof x === 'string').slice(0, 5000)
        : [],
      counters: snap.counters && typeof snap.counters === 'object' ? snap.counters : {},
      statistics: snap.statistics && typeof snap.statistics === 'object' ? snap.statistics : {},
      history: Array.isArray(snap.history) ? snap.history.slice(0, 50) : [],
    };
  }
  const active = typeof rawActive === 'string' && ids.has(rawActive) ? rawActive : 'main';
  return { profiles, profileStore: cleanObject(store), activeProfile: active };
}

/** Defensively coerce a restored/imported backup marker (v3.26). A future
 *  timestamp is junk — a backup cannot happen ahead of the device — and
 *  would make "days since backup" go negative forever. (v5.2.53) the
 *  on-device auto-snapshot stamp rides the same rule beside the manual one. */
function sanitizeBackupMeta(raw, now = Date.now()) {
  const cleanTs = (v) => {
    const ts = Number(v);
    if (!Number.isFinite(ts) || ts <= 0 || ts > now) return null;
    return Math.floor(ts);
  };
  const d = { lastBackupAt: null, lastAutoBackupAt: null, lastAutoBackupBytes: null };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
  d.lastBackupAt = cleanTs(raw.lastBackupAt);
  d.lastAutoBackupAt = cleanTs(raw.lastAutoBackupAt);
  // (v5.17.59, merged-plan item 12) the snapshot byte count the shared
  // summary card states: a finite count above zero only, junk → null.
  const rawBytes = raw.lastAutoBackupBytes;
  const bytes = rawBytes == null || rawBytes === '' ? NaN : Number(rawBytes);
  d.lastAutoBackupBytes =
    Number.isFinite(bytes) && bytes > 0 && bytes <= 1073741824 ? Math.floor(bytes) : null;
  return d;
}

/** User-authored tasbih phrases (v5.2.46): text + named goal only, capped;
 *  hostile entries drop silently rather than poison the dial. */
function sanitizeTasbihCustom(raw, cap = 50) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const e of raw) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) continue;
    // (S3+v5.12.0) ids become map keys AND land in HTML attrs: isSafeKey
    // alone still passes quote-breaking display strings, so enforce the
    // slug shape too (legit ids are uid('custom') → custom-<b36>-<b36>).
    if (typeof e.id !== 'string' || !e.id || e.id.length > 80 || !isSafeKey(e.id)) continue;
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(e.id)) continue;
    const text = typeof e.text === 'string' ? e.text.trim().slice(0, 500) : '';
    if (!text) continue;
    const t = Math.floor(Number(e.target));
    if (out.some((q) => q.id === e.id)) continue;
    out.push({
      id: e.id,
      text,
      target: Number.isFinite(t) ? Math.min(100000, Math.max(1, t)) : 33,
      ts: Number.isFinite(Number(e.ts)) ? Math.floor(Number(e.ts)) : null,
    });
  }
  return out.slice(-cap);
}

export function sanitizeRestoredPayload(payload) {
  const p = payload || {};
  const asArray = (v, fallback = []) => (Array.isArray(v) ? v : fallback);
  const asObject = (v, fallback = {}) =>
    v && typeof v === 'object' && !Array.isArray(v) ? v : fallback;
  // FIX (walkthrough v3.4 W-4): strict 24-hour HH:MM clock. Shared by the
  // reminder and calendar-note sanitizers below.
  const CLOCK_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  const stats = asObject(p.statistics);
  const qb = asObject(p.quranBookmark);
  const mb = asObject(p.mushafBookmark);
  const quizStats = asObject(p.quizStats);
  const ob = asObject(p.onboarding);
  const kp = asObject(p.khatmaPlan);
  const tps = asObject(p.tajweedPracticeStats, defaultTajweedPracticeStats());
  const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
  const zakatObj = asObject(p.zakat);
  const zakatPrefs = asObject(zakatObj.prefs);
  const zakatInputs = asObject(zakatObj.inputs);
  const asStr = (v, fallback = '') => (typeof v === 'string' ? v : fallback);
  const asNumStr = (v) =>
    typeof v === 'number' && Number.isFinite(v) ? String(v) : typeof v === 'string' ? v : '';
  // (v4.2) per-value coercers for the slices whose VALUES are interpolated
  // into view HTML (counter pills, heatmap titles, bookmark attributes). A
  // coarse object shape-guard let a crafted backup store hostile strings in
  // numeric slots — stored XSS on the next render. Everything rendered must
  // arrive here already typed.
  const asCount = (v, fallback = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.min(1e9, Math.floor(n))) : fallback;
  };
  const asId = (v) => {
    const s = String(v ?? '');
    return /^[A-Za-z0-9_-]{1,64}$/.test(s) ? s : null;
  };

  // (v4.2) ALLOWLIST, not blacklist: the previous `...p` spread let a
  // hostile backup carry ANY extra key (hadith.docs, quran.surahs,
  // editor: {undoStack: 5}, loadErrors, …) straight into live state,
  // defeating the "ephemeral slices never restore" guarantee. Only
  // PERSISTED_KEYS can pass; settings/customContent are sanitized
  // separately downstream (reducer RESTORE_STATE / hydrate).
  const out = {};
  for (const k of PERSISTED_KEYS) if (k in p) out[k] = p[k];
  const overrides = {
    tajweedPracticeStats: {
      totalCorrect: Number.isFinite(tps.totalCorrect) ? tps.totalCorrect : 0,
      totalAttempts: Number.isFinite(tps.totalAttempts) ? tps.totalAttempts : 0,
      currentStreak: Number.isFinite(tps.currentStreak) ? tps.currentStreak : 0,
      bestStreak: Number.isFinite(tps.bestStreak) ? tps.bestStreak : 0,
      // (S3) cleanObject, not bare asObject: an own `__proto__` key from a
      // crafted backup must not ride into live state.
      byRule: cleanObject(tps.byRule),
    },
    // Hifz records (v3.17): only well-formed per-surah entries survive —
    // hostile shapes drop silently rather than poison a later render.
    hifzRecords: sanitizeHifzRecords(p.hifzRecords),
    // (v5.2.64) per-ayah records ("s:a" keys, same shape, own map).
    hifzAyahRecords: sanitizeAyahRecords(p.hifzAyahRecords),
    // Fasting prefs (v3.18): enum-guarded categories + a strict HH:MM clock.
    fastingPrefs: sanitizeFastingPrefs(p.fastingPrefs),
    // Sadaqah quick-log (v3.19): timestamped entries only.
    sadaqahLog: sanitizeSadaqahLog(p.sadaqahLog),
    // (v4.4) Sunnah prayer tracker — date-keyed boolean day maps only.
    sunnahLog: sanitizeSunnahLog(p.sunnahLog),
    // (v4.4) Qada' log — well-formed entries with a valid prayer key.
    qadaLog: sanitizeQadaLog(p.qadaLog),
    // (v4.4) Location profiles — capped, coordinate-checked.
    locationProfiles: sanitizeLocationProfiles(p.locationProfiles),
    // (v4.4) Dua journal + reflections — text entries only.
    duaJournal: sanitizeDuaJournal(p.duaJournal),
    reflections: sanitizeReflections(p.reflections),
    // (v5.2.46) user-authored tasbih phrases — text + named goal only.
    tasbihCustom: sanitizeTasbihCustom(p.tasbihCustom),
    // (v4.4) Ramadan planner logs — hijri-keyed day-boolean maps.
    taraweehLog: sanitizeHijriDayLog(p.taraweehLog),
    itikafLog: sanitizeHijriDayLog(p.itikafLog),
    lastTenLog: sanitizeHijriDayLog(p.lastTenLog),
    // (v4.4) Multi-profile hifz: the non-active profile store gets the
    // same per-profile scrutiny as the active records.
    hifzProfileStore: (() => {
      const raw = p.hifzProfileStore;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
      const out = {};
      for (const [id, records] of Object.entries(raw)) {
        // (S3) isSafeKey: `__proto__` passes the length check below.
        if (typeof id === 'string' && id.length <= 40 && isSafeKey(id))
          out[id] = sanitizeHifzRecords(records);
      }
      return out;
    })(),
    hifzActiveProfile:
      typeof p.hifzActiveProfile === 'string' && p.hifzActiveProfile.length <= 40
        ? p.hifzActiveProfile
        : 'main',
    // Gentle-nudge marker (v3.25): only a real, past-or-today day survives.
    nudge: sanitizeNudgeState(p.nudge),
    // (merged-plan item 2) unified last-position memory: well-shaped ids
    // or null per slot; hostile shapes degrade to honest absence.
    lastPosition: sanitizeLastPosition(p.lastPosition),
    // Backup marker (v3.26): a finite, past-or-now timestamp survives.
    backupMeta: sanitizeBackupMeta(p.backupMeta),
    // Onboarding: honor an explicit flag from the payload; when absent
    // (pre-onboarding versions, fresh imports), returning users are
    // auto-dismissed so upgrades never meet a first-run wizard, while
    // genuinely new users still get the guided panel.
    onboarding: {
      dismissed: typeof ob.dismissed === 'boolean' ? ob.dismissed : isReturningUser(p),
      settingsVisited: typeof ob.settingsVisited === 'boolean' ? ob.settingsVisited : false,
      // (v5.17.48) wizard confirms — booleans for known steps only. The
      // reciter never had a wizard step before: anyone who finished the
      // old setup (all four legacy confirms) keeps the default voice
      // without being asked — re-asking would be an auto-reshow.
      stepsSeen: (() => {
        const raw = ob.stepsSeen;
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
        const out = {};
        for (const id of CONFIRM_STEPS) if (raw[id] === true) out[id] = true;
        if (out.reciter !== true && LEGACY_CONFIRM_STEPS.every((id) => raw[id] === true))
          out.reciter = true;
        return out;
      })(),
    },
    // Khatma plan: a schedule layered over reading progress — never trust
    // imported shapes. Requires a valid startDate AND at least one of a
    // valid targetDate or a sane dailyTarget; anything else drops to null.
    khatmaPlan: (() => {
      const startDate = ISO_DATE.test(kp.startDate) ? kp.startDate : null;
      const targetDate = ISO_DATE.test(kp.targetDate) ? kp.targetDate : null;
      const dailyRaw = Number(kp.dailyTarget);
      const dailyTarget =
        Number.isFinite(dailyRaw) && dailyRaw >= 1
          ? Math.min(MUSHAF_PAGE_COUNT, Math.round(dailyRaw))
          : null;
      if (!startDate || (!targetDate && !dailyTarget)) return null;
      return { startDate, targetDate, dailyTarget };
    })(),
    // FIX (review v3.1 A3/B2): the audioDownloads registry is a mirror of
    // the audio IndexedDB — and the blobs do NOT travel inside a backup.
    // Honoring an imported registry had the download grid, offline badges,
    // and "Download All" all lying on the new device. It always starts
    // empty after a restore; re-download what you want offline there.
    audioDownloads: {},
    khatmaHistory: asArray(p.khatmaHistory)
      .filter((h) => h && typeof h === 'object' && Number.isFinite(h.completedAt))
      .map((h) => ({
        id: typeof h.id === 'string' ? h.id : `khatma-${h.completedAt}`,
        completedAt: h.completedAt,
        days: Number.isFinite(h.days) ? h.days : null,
        pages: Number.isFinite(h.pages) ? h.pages : MUSHAF_PAGE_COUNT,
      }))
      .slice(0, 20),
    // (v5.6.0, B-4) juz milestone stamps: {[1..30]: ISO day}; junk keys,
    // out-of-range juz and malformed days degrade to {}.
    khatmaJuzDone: (() => {
      const raw = asObject(p.khatmaJuzDone);
      const clean = {};
      for (const [k, v] of Object.entries(raw)) {
        const j = Math.floor(Number(k));
        if (!(j >= 1 && j <= 30)) continue;
        if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) continue;
        clean[j] = v;
      }
      return clean;
    })(),
    // (v5.18) ids retired by the dua-library rebuild are dropped here rather than
    // left dangling: a bookmark to a card that no longer exists disappears.
    favorites: asArray(p.favorites).filter(
      (id) => typeof id === 'string' && !RETIRED_ITEM_IDS.has(id)
    ), // (v5.2.0) hadith bookmark keys are "<bookId>:<n>" slugs, capped so a
    // hostile backup cannot bloat the persisted blob.
    hadithBookmarks: asArray(p.hadithBookmarks)
      .filter((k) => typeof k === 'string' && /^[A-Za-z0-9_-]{1,40}:\d{1,6}$/.test(k))
      .slice(0, 1000),
    // Personal hadith notes: same key shape, plain capped text values.
    hadithNotes: cleanHadithNotes(p.hadithNotes),
    // (v5.17.192, C23) Personal ayah notes: "<surah>:<ayah>" keys,
    // corpus-ranged, plain capped text values.
    ayahNotes: cleanAyahNotes(p.ayahNotes),
    // Hadith memorization SRS records (same ladder math as hifz).
    hadithMemRecords: sanitizeMemRecords(p.hadithMemRecords, 'hadith'),
    // By-heart dhikr SRS records over library item ids.
    byHeartRecords: sanitizeMemRecords(p.byHeartRecords, 'item'),
    // App-wide profiles: safe ids, trimmed names, stashed progress slices
    // in the same shapes the live reducer writes (capped so a hostile
    // backup can't bloat the blob; unknown active profile falls to main).
    ...cleanProfiles(p.profiles, p.profileStore, p.activeProfile),
    // Kids plain count (v5.17.58, merged-plan item 11): lifetime total
    // only. Migrates the pre-degamification kidsStars.total once, then
    // drops its days/bySurah gamification payload — hostile shapes clamp
    // to zero, never in.
    kidsHeard: (() => {
      const k = p.kidsHeard && typeof p.kidsHeard === 'object' ? p.kidsHeard : {};
      const legacy = p.kidsStars && typeof p.kidsStars === 'object' ? p.kidsStars : {};
      const raw = Number.isFinite(Math.floor(Number(k.total))) ? k.total : legacy.total;
      const total = Math.floor(Number(raw));
      return {
        total: Number.isFinite(total) && total > 0 ? Math.min(total, 1000000) : 0,
      };
    })(),
    // Recitation queues: capped counts, safe ids, clamped range ints.
    playlists: cleanPlaylists(p.playlists),
    // (v4.2) surah/ayah/page are typed now: they render into data-*
    // attributes and "surah:ayah" labels in the mushaf bookmark list.
    ayahBookmarks: asArray(p.ayahBookmarks)
      .filter((b) => b && typeof b === 'object' && typeof b.key === 'string')
      .map((b) => {
        const surah = asCount(b.surah, 0);
        const ayah = asCount(b.ayah, 0);
        return {
          key: b.key,
          surah,
          ayah,
          page: Math.max(1, Math.min(MUSHAF_PAGE_COUNT, asCount(b.page, 1) || 1)),
          ts: Number.isFinite(b.ts) ? b.ts : null,
          note: typeof b.note === 'string' ? b.note : '',
          folderId: asId(b.folderId),
        };
      })
      .filter((b) => b.surah >= 1 && b.surah <= 114 && b.ayah >= 1),
    ayahBookmarkFolders: asArray(p.ayahBookmarkFolders)
      .filter((f) => f && typeof f === 'object' && asId(f.id))
      .map((f) => ({
        id: asId(f.id),
        name: typeof f.name === 'string' && f.name.trim() ? f.name.trim().slice(0, 80) : f.id,
        createdAt: Number.isFinite(f.createdAt) ? f.createdAt : null,
      }))
      .slice(0, 50),
    // (v5.2.75, UP-01) per-word bookmarks: "surah:ayah:i" keys only,
    // true values only, capped — hostile shapes drop silently.
    wordBookmarks: (() => {
      const raw = p.wordBookmarks;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
      const out = {};
      for (const [k, v] of Object.entries(raw)) {
        if (Object.keys(out).length >= 2000) break;
        if (!/^\d{1,3}:\d{1,3}:\d{1,4}$/.test(k)) continue;
        const [s, a] = k.split(':').map(Number);
        if (!(s >= 1 && s <= 114 && a >= 1)) continue;
        if (v === true) out[k] = true;
      }
      return out;
    })(),
    // (review v3.21): keys are mushaf pages — anything else (junk keys from
    // a corrupt/hostile backup) previously counted toward forged khatma
    // completions, since completion is keyed on the map's key count.
    mushafPagesRead: (() => {
      const raw = asObject(p.mushafPagesRead);
      const clean = {};
      for (const [k, v] of Object.entries(raw)) {
        if (!/^\d{1,3}$/.test(k)) continue;
        const n = Number(k);
        if (n >= 1 && n <= MUSHAF_PAGE_COUNT && v) clean[String(n)] = true;
      }
      return clean;
    })(),
    // (review v3.21): the word-by-word slice was the one persisted map that
    // passed through the ...p spread uncoerced — a null from a tampered
    // payload crashed renderQuran on every loaded surah.
    quranWords: cleanObject(p.quranWords),
    // Coarse shape guard for the tasbih counters (same class as the rest).
    tasbih: cleanObject(p.tasbih),
    // (audioDownloads intentionally omitted here — see the note above: the
    // registry is always cleared on restore because the IndexedDB blobs
    // never travel inside a backup.)
    ramadanLog: cleanObject(p.ramadanLog),
    // (v5.17.378, C105) Wrapped in withoutZakatPrices() so a price already in
    // a reader's storage or in an imported backup cannot become today's price.
    // The three literals below are what a payload may carry; the wrapper is
    // what guarantees the screen never shows them.
    zakat: withoutZakatPrices({
      prefs: {
        basis: zakatPrefs.basis === 'silver' ? 'silver' : 'gold',
        goldPricePerGram: '',
        silverPricePerGram: '',
        currency: asStr(zakatPrefs.currency),
        fitrPer: '',
        fitrPeople: asNumStr(zakatPrefs.fitrPeople),
      },
      inputs: {
        cash: asNumStr(zakatInputs.cash),
        goldGrams: asNumStr(zakatInputs.goldGrams),
        silverGrams: asNumStr(zakatInputs.silverGrams),
        investments: asNumStr(zakatInputs.investments),
        businessGoods: asNumStr(zakatInputs.businessGoods),
        receivables: asNumStr(zakatInputs.receivables),
        otherAssets: asNumStr(zakatInputs.otherAssets),
        liabilities: asNumStr(zakatInputs.liabilities),
      },
    }),
    zakatHistory: asArray(p.zakatHistory)
      .filter((s) => s && typeof s === 'object' && typeof s.id === 'string')
      .slice(0, 30),
    collections: asArray(p.collections)
      .filter((c) => c && typeof c === 'object' && asId(c.id))
      .map((c) => ({
        ...c,
        // (v5.2.50) names are {en,ar} objects in live state (create/rename
        // store the user's words in both slots); legacy string names still
        // restore. Either way each side caps at 120 chars.
        name:
          c.name && typeof c.name === 'object' && !Array.isArray(c.name)
            ? {
                en: typeof c.name.en === 'string' ? c.name.en.slice(0, 120) : '',
                ar: typeof c.name.ar === 'string' ? c.name.ar.slice(0, 120) : '',
              }
            : typeof c.name === 'string'
              ? c.name.slice(0, 120)
              : '',
        sessionItemId:
          typeof c.sessionItemId === 'string' && asArray(c.items).includes(c.sessionItemId)
            ? c.sessionItemId.slice(0, 128)
            : null,
        items: asArray(c.items)
          .filter((id) => typeof id === 'string')
          .slice(0, 500),
      }))
      .slice(0, 100),
    // (v4.2) per-value counters: count/target/completedCycles render into
    // the tasbih dial, focus view, and every card's counter pill — a
    // crafted backup previously stored "<img src=x onerror=…>" in `count`
    // and it executed on the next render (stored XSS).
    // (v5.2.25) `lastCompletedDay` rides along (strict YYYY-MM-DD) — the
    // "done today" signal for the home feed and list indicators. Counts
    // are restored FAITHFULLY here (security tests pin this); the fresh-
    // session zeroing lives in freshSessionCounters, applied at boot.
    counters: (() => {
      const raw = asObject(p.counters);
      const clean = {};
      for (const [id, v] of Object.entries(raw).slice(0, 2000)) {
        // (S3) isSafeKey: counter ids copy verbatim as keys below.
        if (!isSafeKey(id)) continue;
        if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
        const day = typeof v.lastCompletedDay === 'string' ? v.lastCompletedDay : null;
        clean[id] = {
          count: asCount(v.count),
          target: Math.max(1, Math.min(100000, asCount(v.target, 33) || 33)),
          // (OPEN-ISSUES #19) asCount already ceilings at 1e9; cycles clamp
          // further to the display-bounded lifetime cap the live increment
          // saturates at, so restored state and live state agree.
          completedCycles: Math.min(MAX_COMPLETED_CYCLES, asCount(v.completedCycles)),
          lastCompletedDay: /^\d{4}-\d{2}-\d{2}$/.test(day || '') ? day : null,
        };
      }
      return clean;
    })(),
    reminders: asArray(p.reminders)
      .filter((r) => r && typeof r === 'object' && typeof r.id === 'string')
      // FIX (walkthrough v3.4 W-4): a reminder whose time can never parse
      // ("25:99", "9am", NaN …) showed up as a live, enabled reminder in
      // Settings but was silently skipped by the scheduler forever — the
      // worst kind of failure for something that promises to wake you for
      // fajr. Drop anything that isn't a strict 24-hour HH:MM at restore.
      .filter((r) => CLOCK_RE.test(String(r.time)))
      // (v5.0.0) the scheduled-content deep link: strict in-app hash or
      // nothing (a crafted backup can't redirect a notification click).
      .map((r) => ({
        ...r,
        targetView:
          typeof r.targetView === 'string' && /^#\/[A-Za-z0-9/_-]*$/.test(r.targetView)
            ? r.targetView
            : '',
      })),
    calendarNotes: asArray(p.calendarNotes)
      .filter((n) => n && typeof n === 'object' && asId(n.id))
      .map((n) => ({
        ...n,
        title: typeof n.title === 'string' ? n.title.slice(0, 200) : '',
        body: typeof n.body === 'string' ? n.body.slice(0, 4000) : '',
        // (v4.2) these two render into <input value="…"> in the edit form.
        endDate: ISO_DATE.test(String(n.endDate)) ? n.endDate : null,
        intervalDays: Math.max(1, Math.min(365, asCount(n.intervalDays, 3) || 3)),
        // An unparseable reminderTime on a note is a dead reminder —
        // normalize it away rather than keep a silently-broken alert.
        reminderTime: CLOCK_RE.test(String(n.reminderTime)) ? n.reminderTime : null,
      }))
      .slice(0, 500),
    history: asArray(p.history)
      // v4.1: the ONLY array slice that had no per-item validation — one
      // `null` entry (a hostile/corrupt backup) would throw inside
      // home.js's render on EVERY boot and brick the app until storage
      // was cleared. Also capped like the reducer caps it (50).
      .filter((h) => h && typeof h === 'object' && typeof h.itemId === 'string' && h.itemId)
      .slice(0, 50),
    search: {
      historyList: asArray(asObject(p.search).historyList).filter((q) => typeof q === 'string'),
    },
    // (v5.2.54) quick-tile tap counts — safe keys with finite non-negative
    // counts only (drives the default tile order, never rendered raw).
    tileVisits: (() => {
      const raw = p.tileVisits;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
      const out = {};
      for (const [k, v] of Object.entries(raw).slice(0, 50)) {
        if (typeof k !== 'string' || !isSafeKey(k)) continue;
        const n = Math.floor(Number(v));
        if (Number.isFinite(n) && n > 0) out[k] = n;
      }
      return out;
    })(),
    quranBookmark: {
      surah: validSurahBookmarkId(qb.surah),
      ts: Number.isFinite(qb.ts) ? qb.ts : null,
    },
    mushafBookmark: {
      // Clamped 1..604 like the quranBookmark validator above — a crafted
      // backup's page 0/99999 used to ride in unclamped (consumers clamp
      // at render, but the stored lie also fed jump inputs + khatma math).
      page:
        Number.isFinite(mb.page) && mb.page >= 1 && mb.page <= MUSHAF_PAGE_COUNT
          ? Math.floor(mb.page)
          : null,
      // (2026-12-26) the ayah anchor: both halves or neither, ranges as the
      // reducer enforces them, so a crafted backup cannot inject a pair that
      // resolves to some other page.
      ...(Number.isFinite(mb.surah) &&
      mb.surah >= 1 &&
      mb.surah <= 114 &&
      Number.isFinite(mb.ayah) &&
      mb.ayah >= 1 &&
      mb.ayah <= 286
        ? { surah: Math.floor(mb.surah), ayah: Math.floor(mb.ayah) }
        : { surah: null, ayah: null }),
      ts: Number.isFinite(mb.ts) ? mb.ts : null,
    },
    dailyChecklist: cleanObject(p.dailyChecklist),
    quizStats: {
      bestScore: Number.isFinite(quizStats.bestScore) ? quizStats.bestScore : 0,
      totalAttempts: Number.isFinite(quizStats.totalAttempts) ? quizStats.totalAttempts : 0,
      totalCorrect: Number.isFinite(quizStats.totalCorrect) ? quizStats.totalCorrect : 0,
    },
    // (v5.2.85, UP-08) cross-session weak-item memory — hostile-shape
    // sanitized, capped; junk degrades to {}.
    quizMissRecords: sanitizeQuizMissRecords(p.quizMissRecords),
    // (v5.4.0, P0-5b) the tajweed drill's weak-rule memory rides the same
    // {m,l} shape, id-grammar, cap and sanitizer as the 99-names quiz.
    tajweedMissRecords: sanitizeQuizMissRecords(p.tajweedMissRecords),
    tajweedCourseProgress: sanitizeTajweedCourseProgress(p.tajweedCourseProgress),
    statistics: {
      // (v4.2) per-day entries: keys must be local dateKeys, counts must be
      // numbers — `${d.count}` renders straight into the heatmap and week
      // chart. Capped at 731 entries (2 years + today); the oldest are
      // dropped, newest kept (keys sort lexicographically as dates).
      //
      // (B165) a day entry has THREE writers, and this whitelist used to know
      // only the first: STATISTICS_RECORD (recitations/sessions/itemIds),
      // READING_ADD_SECONDS (readingSec) and MUSHAF_PAGE_VISITED
      // (pages/pagesVisited). Written from the shape comment alone, it dropped
      // the last two, so a backup round trip lost the reading time and page
      // totals recorded for every day and forgot which pages had already
      // counted, so re-opening one on the same day counted it again. readingSec
      // and pages are set only when the source carries a usable value, so an
      // entry from a backup older than these fields restores unchanged.
      dailyHistory: (() => {
        const raw = asObject(stats.dailyHistory);
        const keys = Object.keys(raw)
          .filter((k) => ISO_DATE.test(k))
          .sort()
          .slice(-731);
        const clean = {};
        for (const k of keys) {
          const d = raw[k];
          if (!d || typeof d !== 'object' || Array.isArray(d)) continue;
          const entry = {
            recitations: asCount(d.recitations),
            sessions: asCount(d.sessions),
            itemIds: Array.isArray(d.itemIds)
              ? d.itemIds.filter((x) => typeof x === 'string').slice(0, 200)
              : [],
          };
          const secs = Number(d.readingSec);
          if (Number.isFinite(secs) && secs >= 0) entry.readingSec = asCount(secs);
          const pages = Number(d.pages);
          if (Number.isFinite(pages) && pages >= 0) entry.pages = asCount(pages);
          // pagesVisited is the per-day dedup the reader consults before it
          // counts a page, so it must arrive with the same grammar the
          // mushafPagesRead map above enforces: page keys 1..604, value true.
          if (
            d.pagesVisited &&
            typeof d.pagesVisited === 'object' &&
            !Array.isArray(d.pagesVisited)
          ) {
            const visited = {};
            for (const [pk, pv] of Object.entries(d.pagesVisited)) {
              if (!/^\d{1,3}$/.test(pk)) continue;
              const n = Number(pk);
              if (n >= 1 && n <= MUSHAF_PAGE_COUNT && pv === true) visited[String(n)] = true;
            }
            if (Object.keys(visited).length) entry.pagesVisited = visited;
          }
          clean[k] = entry;
        }
        return clean;
      })(),
      totalRecitations: Math.min(MAX_TOTAL_RECITATIONS, asCount(stats.totalRecitations)),
      totalSessions: asCount(stats.totalSessions),
      longestStreak: asCount(stats.longestStreak),
      currentStreak: asCount(stats.currentStreak),
      lastActiveDate: ISO_DATE.test(String(stats.lastActiveDate)) ? stats.lastActiveDate : null,
      // (v4.2) values render in the ranked-categories list.
      // (S3) isSafeKey: arbitrary category keys copy verbatim here.
      favoriteCategories: (() => {
        const raw = asObject(stats.favoriteCategories);
        const clean = {};
        for (const [k, v] of Object.entries(raw).slice(0, 100))
          if (isSafeKey(k) && !RETIRED_CATEGORY_IDS.has(k)) clean[k] = asCount(v);
        return clean;
      })(),
    },
  };
  // Apply the typed overrides over the allowlisted payload. Session-only
  // slices can no longer arrive at all (allowlist), so no delete pass is
  // needed — absent keys simply fall back to initialState defaults.
  return { ...out, ...overrides };
}

export function persistedSnapshot(state) {
  return pickPersisted(state);
}

/**
 * (v5.2.74, BUG-03) version gate: a payload stamped with a NEWER schema
 * than this build understands must be refused, never mangled through the
 * sanitizer allowlist. Version-less legacy blobs return false (they still
 * hydrate); only a provably-future stamp refuses.
 */
export function isFuturePayload(payload) {
  const v = Number(payload?.schemaVersion);
  return Number.isFinite(v) && v > SCHEMA_VERSION;
}

/**
 * (v5.2.25) Fresh-session counters, applied at BOOT (Store.hydrate) —
 * never in sanitizeRestoredPayload, which restores faithfully (security
 * tests pin that). A reload restarts every target-bound routine at
 * 0/target while lifetime cycles and the completion day survive. Free
 * tasbih-dial keys (`tasbih:*`) keep their live count: the dial's
 * "burst survives reload" gate depends on it, and a free counter has no
 * target-completion semantics. Profile switches are untouched (a switch
 * is a continuation, not a fresh session).
 */
export function freshSessionCounters(counters) {
  const out = {};
  for (const [id, v] of Object.entries(counters || {})) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    out[id] = { ...v, count: id.startsWith('tasbih:') ? v.count || 0 : 0 };
  }
  return out;
}

/**
 * The data-health restore DRY RUN (v3.26): push the exact bytes an export
 * would produce through the same sanitizer a real restore applies — in a
 * pure read (the payload is cloned; the store is never touched) — and
 * count what would survive, slice by slice. "Backups people never test
 * are hopes, not backups." Lives here so it can never drift from the
 * sanitizer it exercises.
 */
export function dryRunRestore(payload) {
  let raw;
  try {
    raw = payload && typeof payload === 'object' ? clone(payload) : {};
  } catch {
    return { ok: false, total: 0, kept: 0, slices: {} };
  }
  const countOf = (v) =>
    Array.isArray(v)
      ? v.length
      : v && typeof v === 'object'
        ? Object.keys(v).length
        : typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
          ? 1
          : 0;
  try {
    const cleaned = sanitizeRestoredPayload(raw);
    const slices = {};
    let total = 0;
    let kept = 0;
    for (const key of PERSISTED_KEYS) {
      const t = countOf(raw[key]);
      if (t === 0) continue; // nothing carried in the snapshot -> nothing to survive
      // The sanitizer fills defaults for absent slices; kept must count only
      // what the snapshot CARRIED, so absent-in-raw slices never contribute.
      const k = countOf(cleaned[key]);
      slices[key] = { total: t, kept: k };
      total += t;
      kept += k;
    }
    return { ok: true, total, kept, slices };
  } catch {
    return { ok: false, total: 0, kept: 0, slices: {} };
  }
}
