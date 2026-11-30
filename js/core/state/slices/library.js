/**
 * core/state/slices/library.js — library slice of the store reducer.
 *
 * Owns favorites, hadith bookmarks, collections, counters, reminders,
 * calendar notes, statistics, custom content, tasbih/speech transients.
 * Pure (state, action) => state; returns undefined when the action belongs
 * to another slice (the dispatcher in ../reducer.js tries each in turn).
 */

import {
  dateKey,
  isSafeKey,
  uid,
  MAX_COMPLETED_CYCLES,
  MAX_TOTAL_RECITATIONS,
} from '../../utils.js';
import { markMemorizedKey, logReviewKey, normalizeHifzGrade } from '../../../domain/hifz.js';
import { initialState } from '../initial.js';
import { computeStreak } from '../streak.js';
import { moodEntries, selectedMoodIds } from '../../../services/moodSelection.js';
import { VIEWS } from '../../config.js';

/** One playlist range item, or null when unusable. Surah is strictly
 *  1–114; from/to are positive ints (upper bounds clamp against live
 *  meta at play time, since the corpus index is ephemeral). */
function sanitizePlaylistItem(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const surah = Math.floor(Number(raw.surah));
  if (!Number.isFinite(surah) || surah < 1 || surah > 114) return null;
  const from = Math.floor(Number(raw.from));
  const to = raw.to == null ? null : Math.floor(Number(raw.to));
  return {
    surah,
    from: Number.isFinite(from) && from >= 1 ? from : 1,
    to: Number.isFinite(to) && to >= 1 ? to : null,
  };
}

/** "<bookId>:<n>" — shared by hadith bookmarks + notes. The regex alone
 *  still matches `__proto__:1` (S3), so the book half must also pass
 *  isSafeKey; the `:n` suffix keeps exact-`__proto__` assignment off the
 *  table for the notes map either way (defense in depth). */
const HADITH_KEY_RE = /^[A-Za-z0-9_-]{1,40}:\d{1,6}$/;

function isHadithKey(key) {
  if (typeof key !== 'string' || !HADITH_KEY_RE.test(key)) return false;
  return isSafeKey(key.split(':')[0]);
}

export function reduceLibrary(state, action) {
  switch (action.type) {
    case 'FAVORITE_TOGGLE': {
      const has = state.favorites.includes(action.itemId);
      return {
        ...state,
        favorites: has
          ? state.favorites.filter((id) => id !== action.itemId)
          : [...state.favorites, action.itemId],
      };
    }

    // (v5.2.51) unfavorite-all (confirmed in the UI before dispatch).
    case 'FAVORITE_CLEAR':
      return { ...state, favorites: [] };

    // (v5.2.54) quick-tile tap counts (usage order until customized).
    case 'TILE_VISITED': {
      if (typeof action.tileId !== 'string' || !action.tileId) return state;
      const visits =
        state.tileVisits && typeof state.tileVisits === 'object' ? state.tileVisits : {};
      return {
        ...state,
        tileVisits: {
          ...visits,
          [action.tileId]: (Math.floor(Number(visits[action.tileId])) || 0) + 1,
        },
      };
    }

    // (v5.2.0) Hadith bookmarks. The key is validated to "<bookId>:<n>"
    // shape — anything else is dropped, never stored.
    case 'HADITH_BOOKMARK_TOGGLE': {
      const key = typeof action.key === 'string' ? action.key : '';
      if (!isHadithKey(key)) return state;
      const has = (state.hadithBookmarks || []).includes(key);
      return {
        ...state,
        hadithBookmarks: has
          ? state.hadithBookmarks.filter((k) => k !== key)
          : [...(state.hadithBookmarks || []), key],
      };
    }

    // Personal hadith notes: { "<bookId>:<n>": text }. Malformed keys and
    // non-string texts are dropped; blank text deletes; capped at 1000 so
    // a hostile dispatch cannot bloat the persisted blob.
    case 'HADITH_NOTE_SET': {
      const key = typeof action.key === 'string' ? action.key : '';
      if (!isHadithKey(key)) return state;
      const text = typeof action.text === 'string' ? action.text.slice(0, 2000) : '';
      const notes = { ...(state.hadithNotes || {}) };
      if (!text.trim()) {
        if (!(key in notes)) return state;
        delete notes[key];
        return { ...state, hadithNotes: notes };
      }
      if (!(key in notes) && Object.keys(notes).length >= 1000) return state;
      if (notes[key] === text) return state;
      notes[key] = text;
      return { ...state, hadithNotes: notes };
    }

    // Recitation queues: named lists of { surah, from, to } ranges played
    // in order by the verse engine. Ids are safe-key slugs; surah/ayah
    // ints are clamped (surah 1–114, ayahs ≥ 1 — upper-clamped against
    // live meta at play time, not here, since meta is ephemeral).
    case 'PLAYLIST_CREATE': {
      const id = typeof action.id === 'string' && isSafeKey(action.id) ? action.id : null;
      if (!id || (state.playlists || []).some((p) => p.id === id)) return state;
      if ((state.playlists || []).length >= 50) return state;
      const name =
        typeof action.name === 'string' && action.name.trim()
          ? action.name.trim().slice(0, 80)
          : 'Queue';
      return {
        ...state,
        playlists: [...(state.playlists || []), { id, name, items: [], createdAt: Date.now() }],
      };
    }

    case 'PLAYLIST_RENAME': {
      const name =
        typeof action.name === 'string' && action.name.trim()
          ? action.name.trim().slice(0, 80)
          : null;
      if (!name) return state;
      if (!(state.playlists || []).some((p) => p.id === action.id)) return state;
      return {
        ...state,
        playlists: state.playlists.map((p) => (p.id === action.id ? { ...p, name } : p)),
      };
    }

    case 'PLAYLIST_DELETE': {
      if (!(state.playlists || []).some((p) => p.id === action.id)) return state;
      return { ...state, playlists: state.playlists.filter((p) => p.id !== action.id) };
    }

    case 'PLAYLIST_ADD_ITEM': {
      const item = sanitizePlaylistItem(action.item);
      if (!item) return state;
      const pl = (state.playlists || []).find((p) => p.id === action.id);
      if (!pl || pl.items.length >= 200) return state;
      return {
        ...state,
        playlists: state.playlists.map((p) =>
          p.id === action.id ? { ...p, items: [...p.items, item] } : p
        ),
      };
    }

    case 'PLAYLIST_REMOVE_ITEM': {
      const pl = (state.playlists || []).find((p) => p.id === action.id);
      const idx = Math.floor(Number(action.index));
      if (!pl || !Number.isFinite(idx) || idx < 0 || idx >= pl.items.length) return state;
      return {
        ...state,
        playlists: state.playlists.map((p) =>
          p.id === action.id ? { ...p, items: p.items.filter((_, i) => i !== idx) } : p
        ),
      };
    }

    // (v5.2.75, UP-11) move one range up/down inside its queue (no-ops at
    // the ends and on hostile indexes — same discipline as REMOVE_ITEM).
    case 'PLAYLIST_MOVE_ITEM': {
      const pl = (state.playlists || []).find((p) => p.id === action.id);
      const idx = Math.floor(Number(action.index));
      const dir = Number(action.dir) >= 0 ? 1 : -1;
      if (!pl || !Number.isFinite(idx) || idx < 0 || idx >= pl.items.length) return state;
      const next = idx + dir;
      if (next < 0 || next >= pl.items.length) return state;
      const items = [...pl.items];
      [items[idx], items[next]] = [items[next], items[idx]];
      return {
        ...state,
        playlists: state.playlists.map((p) => (p.id === action.id ? { ...p, items } : p)),
      };
    }

    // Hadith memorization records — the hifz SRS ladder over hadith
    // keys (domain/hifz.js key-agnostic twins). Grades/keys validated in
    // the domain; unknown grade/key is a pure no-op.
    case 'HADITH_MEM_MARK': {
      if (
        !(state.hadithMemRecords || {})[action.key] &&
        Object.keys(state.hadithMemRecords || {}).length >= 1000
      )
        return state;
      return {
        ...state,
        hadithMemRecords: markMemorizedKey(
          state.hadithMemRecords,
          action.key,
          'hadith',
          dateKey(new Date())
        ),
      };
    }

    case 'HADITH_MEM_REVIEW': {
      // (v5.2.64) all four grades — the two-grade clamp was item-21 fallout.
      const grade = normalizeHifzGrade(action.grade);
      if (!grade) return state;
      return {
        ...state,
        hadithMemRecords: logReviewKey(
          state.hadithMemRecords,
          action.key,
          grade,
          dateKey(new Date())
        ),
      };
    }

    // By-heart dhikr mode: category-scoped hide-and-recall over the same
    // SRS ladder (item-id keys). Grades validated; unknown = no-op.
    case 'BYHEART_START': {
      const id =
        typeof action.categoryId === 'string' && action.categoryId ? action.categoryId : null;
      if (!id) return state;
      return { ...state, byHeart: { categoryId: id, revealed: {} } };
    }
    case 'BYHEART_EXIT':
      if (!state.byHeart) return state;
      return { ...state, byHeart: null };
    case 'BYHEART_REVEAL': {
      const b = state.byHeart;
      if (!b || typeof action.itemId !== 'string' || b.revealed[action.itemId]) return state;
      return { ...state, byHeart: { ...b, revealed: { ...b.revealed, [action.itemId]: true } } };
    }
    case 'BYHEART_MARK': {
      if ((state.byHeartRecords || {})[action.key]) return state;
      if (Object.keys(state.byHeartRecords || {}).length >= 2000) return state;
      return {
        ...state,
        byHeartRecords: markMemorizedKey(
          state.byHeartRecords,
          action.key,
          'item',
          dateKey(new Date())
        ),
      };
    }
    case 'BYHEART_REVIEW': {
      // (v5.2.64) all four grades — the two-grade clamp was item-21 fallout.
      const grade = normalizeHifzGrade(action.grade);
      if (!grade) return state;
      return {
        ...state,
        byHeartRecords: logReviewKey(state.byHeartRecords, action.key, grade, dateKey(new Date())),
      };
    }

    // Kids-mode plain count: one per naturally finished recitation.
    // Degamified (v5.17.58, merged-plan item 11) — a lifetime total only,
    // no days, no per-surah breakdown, no erase path. Hostile shapes clamp
    // to zero so a forged blob can never crash the panel.
    case 'KIDS_HEARD': {
      const cur = state.kidsHeard && typeof state.kidsHeard === 'object' ? state.kidsHeard : {};
      const total = Math.floor(Number(cur.total));
      return {
        ...state,
        kidsHeard: {
          total: Number.isFinite(total) && total > 0 ? Math.min(total + 1, 1000000) : 1,
        },
      };
    }

    // Kids memory-quiz session (ephemeral): prebuilt round only — the
    // reducer validates shape and walks the session, never shuffles.
    case 'KIDS_QUIZ_START': {
      const r = action.round && typeof action.round === 'object' ? action.round : null;
      const target = Math.floor(Number(r?.target?.n));
      const options = Array.isArray(r?.options)
        ? r.options
            .filter((o) => o && Number.isFinite(Math.floor(Number(o?.n))))
            .slice(0, 4)
            .map((o) => ({ n: Math.floor(Number(o.n)), nameAr: String(o.nameAr || '') }))
        : [];
      if (!Number.isFinite(target) || options.length < 2) return state;
      if (!options.some((o) => o.n === target)) return state;
      return { ...state, kidsQuiz: { target, options, answered: null } };
    }
    case 'KIDS_QUIZ_ANSWER': {
      const q = state.kidsQuiz;
      if (!q || q.answered != null) return state;
      const sn = Math.floor(Number(action.surah));
      if (!Number.isFinite(sn)) return state;
      if (!q.options.some((o) => o.n === sn)) return state;
      return { ...state, kidsQuiz: { ...q, answered: sn } };
    }
    case 'KIDS_QUIZ_EXIT': {
      if (!state.kidsQuiz) return state;
      return { ...state, kidsQuiz: null };
    }

    // App-wide progress profiles: favorites/counters/statistics/history
    // travel per profile (settings stay device-global). Same stash pattern
    // as HIFZ_PROFILE_SWITCH: the outgoing slices park in the store under
    // the old id, the incoming ones load (or start empty). 'main' needs no
    // list entry — its data is the top-level slices themselves.
    case 'PROFILE_CREATE': {
      const id = typeof action.id === 'string' && isSafeKey(action.id) ? action.id : null;
      if (!id || id === 'main') return state;
      if ((state.profiles || []).some((p) => p.id === id)) return state;
      if ((state.profiles || []).length >= 8) return state;
      const name =
        typeof action.name === 'string' && action.name.trim()
          ? action.name.trim().slice(0, 40)
          : id;
      return {
        ...state,
        profiles: [...(state.profiles || []), { id, name, createdAt: Date.now() }],
      };
    }

    case 'PROFILE_SWITCH': {
      const target = String(action.id || 'main');
      if (target === state.activeProfile) return state;
      if (target !== 'main' && !(state.profiles || []).some((p) => p.id === target)) return state;
      const store = { ...(state.profileStore || {}) };
      store[state.activeProfile] = {
        favorites: state.favorites,
        counters: state.counters,
        statistics: state.statistics,
        history: state.history,
      };
      const next = store[target] || {};
      delete store[target];
      // A never-visited profile starts from EMPTY progress — falling back
      // to the outgoing slices here would leak one person's streaks into
      // another's (the whole point of profiles).
      const emptyStats = initialState().statistics;
      return {
        ...state,
        favorites: Array.isArray(next.favorites) ? next.favorites : [],
        counters: next.counters && typeof next.counters === 'object' ? next.counters : {},
        statistics:
          next.statistics && typeof next.statistics === 'object' ? next.statistics : emptyStats,
        history: Array.isArray(next.history) ? next.history : [],
        profileStore: store,
        activeProfile: target,
      };
    }

    case 'PROFILE_DELETE': {
      const id = String(action.id || '');
      // 'main' is structural (never deletable); the active profile must be
      // left first — deleting it would strand its unsaved slices.
      if (!id || id === 'main' || id === state.activeProfile) return state;
      if (!(state.profiles || []).some((p) => p.id === id)) return state;
      const store = { ...(state.profileStore || {}) };
      delete store[id];
      return {
        ...state,
        profiles: state.profiles.filter((p) => p.id !== id),
        profileStore: store,
      };
    }

    case 'MOOD_SELECT_START': {
      if (state.activeView !== VIEWS.MOOD || !moodEntries(state).length) return state;
      return { ...state, moodSelection: { moodId: state.activeParams.id, ids: [] } };
    }
    case 'MOOD_SELECT_CLEAR':
      return { ...state, moodSelection: null };
    case 'MOOD_SELECT_TOGGLE': {
      if (!state.moodSelection || !moodEntries(state).some((e) => e.item.id === action.id))
        return state;
      const ids = selectedMoodIds(state);
      return {
        ...state,
        moodSelection: {
          ...state.moodSelection,
          ids: ids.includes(action.id) ? ids.filter((id) => id !== action.id) : [...ids, action.id],
        },
      };
    }
    case 'MOOD_SELECT_ALL':
      return state.moodSelection
        ? {
            ...state,
            moodSelection: {
              ...state.moodSelection,
              ids: moodEntries(state).map((e) => e.item.id),
            },
          }
        : state;
    case 'MOOD_SELECTION_COMMIT': {
      const ids = selectedMoodIds(state);
      if (!ids.length || !isSafeKey(action.id)) return state;
      if (action.name != null) {
        const name = typeof action.name === 'string' ? action.name.trim() : '';
        if (!name || state.collections.some((c) => c.id === action.id)) return state;
        return {
          ...state,
          moodSelection: null,
          collections: [
            ...state.collections,
            { id: action.id, name: { en: name, ar: name }, items: ids, createdAt: Date.now() },
          ],
        };
      }
      if (!state.collections.some((c) => c.id === action.id)) return state;
      return {
        ...state,
        moodSelection: null,
        collections: state.collections.map((c) =>
          c.id === action.id
            ? { ...c, items: [...c.items, ...ids.filter((id) => !c.items.includes(id))] }
            : c
        ),
      };
    }

    case 'COLLECTION_CREATE': {
      const col = { id: action.id, name: action.name, items: [], createdAt: Date.now() };
      return { ...state, collections: [...state.collections, col] };
    }

    case 'COLLECTION_DELETE':
      return { ...state, collections: state.collections.filter((c) => c.id !== action.id) };

    case 'COLLECTION_RENAME':
      return {
        ...state,
        collections: state.collections.map((c) =>
          c.id === action.id ? { ...c, name: action.name } : c
        ),
      };

    case 'COLLECTION_ADD_ITEM':
      return {
        ...state,
        collections: state.collections.map((c) => {
          if (c.id !== action.collectionId) return c;
          if (c.items.includes(action.itemId)) return c;
          return { ...c, items: [...c.items, action.itemId] };
        }),
      };

    case 'COLLECTION_REMOVE_ITEM':
      return {
        ...state,
        collections: state.collections.map((c) =>
          c.id === action.collectionId
            ? { ...c, items: c.items.filter((id) => id !== action.itemId) }
            : c
        ),
      };

    // (v5.2.50) reorder: swap with the neighbor in `dir` (-1/+1); edges,
    // unknown ids/collections and hostile dirs no-op.
    case 'COLLECTION_MOVE_ITEM': {
      const dir = Number(action.dir);
      if (!Number.isFinite(dir) || dir === 0) return state;
      const step = dir > 0 ? 1 : -1;
      return {
        ...state,
        collections: state.collections.map((c) => {
          if (c.id !== action.collectionId) return c;
          const i = c.items.indexOf(action.itemId);
          const j = i + step;
          if (i < 0 || j < 0 || j >= c.items.length) return c;
          const items = [...c.items];
          [items[i], items[j]] = [items[j], items[i]];
          return { ...c, items };
        }),
      };
    }

    // (v5.2.50) bulk add: append missing ids in order (favorites import);
    // nothing new no-ops.
    case 'COLLECTION_ADD_ITEMS': {
      const ids = Array.isArray(action.itemIds)
        ? action.itemIds.filter((id) => typeof id === 'string' && id)
        : [];
      if (!ids.length) return state;
      return {
        ...state,
        collections: state.collections.map((c) => {
          if (c.id !== action.collectionId) return c;
          const have = new Set(c.items);
          const fresh = [];
          for (const id of ids) {
            if (!have.has(id)) {
              have.add(id);
              fresh.push(id);
            }
          }
          if (!fresh.length) return c;
          return { ...c, items: [...c.items, ...fresh] };
        }),
      };
    }

    case 'COUNTER_SET': {
      const existing = state.counters[action.itemId] || {
        count: 0,
        target: action.target || 1,
        completedCycles: 0,
      };
      // (OPEN-ISSUES #19) a crafted/forged patch must not lodge an unbounded
      // completedCycles in live state — clamp it here (the write path's twin
      // is the restore clamp in core/state/restore.js). Values under the cap
      // pass through untouched, so every legit caller is unaffected.
      const patch = { ...action.patch };
      if (patch.completedCycles != null) {
        const n = Math.floor(Number(patch.completedCycles));
        patch.completedCycles = Number.isFinite(n)
          ? Math.min(MAX_COMPLETED_CYCLES, Math.max(0, n))
          : (existing.completedCycles ?? 0);
      }
      return {
        ...state,
        counters: {
          ...state.counters,
          [action.itemId]: { ...existing, ...patch, lastUpdated: Date.now() },
        },
      };
    }

    case 'COUNTER_RESET':
      return {
        ...state,
        // A reset retires a pending undo ticket for the same counter: the
        // count it would restore no longer exists.
        lastCountTap:
          state.lastCountTap && state.lastCountTap.itemId === action.itemId
            ? null
            : state.lastCountTap,
        counters: {
          ...state.counters,
          [action.itemId]: {
            count: 0,
            target: action.target || 1,
            completedCycles: 0,
            lastUpdated: Date.now(),
          },
        },
      };

    // (v5.17.182, C14) one-level "undo last tap" ticket. Recorded by
    // services/tasbih.js increment() with the EXACT applied amounts, so a
    // saturated tap rewinds only what it added. Reducer-level sanitize:
    // anything hostile leaves state alone.
    case 'COUNT_TAP_RECORD': {
      const tap = action.tap;
      if (!tap || typeof tap !== 'object' || Array.isArray(tap)) return state;
      if (typeof tap.itemId !== 'string' || !isSafeKey(tap.itemId)) return state;
      if (typeof tap.surface !== 'string' || !tap.surface) return state;
      if (typeof tap.dayKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(tap.dayKey)) {
        return state;
      }
      const ts = Number(tap.ts);
      if (!Number.isFinite(ts) || ts <= 0) return state;
      const clampInt = (v, max) => {
        const n = Math.floor(Number(v));
        return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
      };
      return {
        ...state,
        lastCountTap: {
          itemId: tap.itemId,
          categoryId: typeof tap.categoryId === 'string' ? tap.categoryId : null,
          step: Math.max(1, clampInt(tap.step, MAX_TOTAL_RECITATIONS) || 1),
          target: Math.max(1, clampInt(tap.target, MAX_TOTAL_RECITATIONS) || 1),
          cycleCompleted: tap.cycleCompleted === true,
          dayKey: tap.dayKey,
          appliedRecitations: clampInt(tap.appliedRecitations, MAX_TOTAL_RECITATIONS),
          appliedDayRecitations: clampInt(tap.appliedDayRecitations, MAX_TOTAL_RECITATIONS),
          appliedCycles: clampInt(tap.appliedCycles, MAX_COMPLETED_CYCLES),
          favCatApplied: clampInt(tap.favCatApplied, 1),
          prevLastCompletedDay:
            typeof tap.prevLastCompletedDay === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(tap.prevLastCompletedDay)
              ? tap.prevLastCompletedDay
              : null,
          surface: tap.surface,
          ts,
        },
      };
    }

    case 'COUNT_TAP_CLEAR': {
      if (!state.lastCountTap) return state;
      // A stale timer clears only the ticket it armed for.
      if (action.ts != null && state.lastCountTap.ts !== action.ts) return state;
      return { ...state, lastCountTap: null };
    }

    case 'COUNT_TAP_UNDO': {
      const tap = state.lastCountTap;
      if (!tap) return state;
      // Counter: a completed cycle restores count to target-1 (clamped to
      // the counter's CURRENT target should it have changed since) and
      // completedCycles-1; an ordinary tap rewinds its step. Saturation
      // caps are honoured via the recorded applied amounts.
      let counters = state.counters;
      const existing = state.counters[tap.itemId];
      if (existing) {
        const curTarget = Math.max(1, Math.floor(Number(existing.target)) || tap.target);
        const count = tap.cycleCompleted
          ? Math.max(0, Math.min(tap.target, curTarget) - 1)
          : Math.max(0, (existing.count || 0) - tap.step);
        const completedCycles = Math.max(0, (existing.completedCycles || 0) - tap.appliedCycles);
        counters = {
          ...state.counters,
          [tap.itemId]: {
            ...existing,
            count,
            completedCycles,
            // A completed cycle's day stamp rewinds to whatever it
            // overwrote — else the item stays "done today" forever.
            ...(tap.cycleCompleted ? { lastCompletedDay: tap.prevLastCompletedDay } : null),
            lastUpdated: Date.now(),
          },
        };
      }
      // Statistics: rewind the tap's OWN day (cross-midnight safe — the
      // ticket carries the dayKey the increment wrote to). itemIds and
      // sessions stay; history and reading positions stay — see C14 notes.
      const stats = state.statistics;
      const day = stats.dailyHistory[tap.dayKey];
      const nextHistory = { ...stats.dailyHistory };
      if (day) {
        nextHistory[tap.dayKey] = {
          ...day,
          recitations: Math.max(0, (day.recitations || 0) - tap.appliedDayRecitations),
        };
      }
      const favCat = { ...stats.favoriteCategories };
      if (tap.categoryId && tap.favCatApplied) {
        favCat[tap.categoryId] = Math.max(0, (favCat[tap.categoryId] || 0) - tap.favCatApplied);
      }
      // Same post-write streak discipline as STATISTICS_RECORD, anchored on
      // TODAY: rewinding yesterday's entry can correctly drop a streak that
      // no longer meets the goal.
      const { currentStreak, longestStreak } = computeStreak(
        { ...stats, dailyHistory: nextHistory },
        dateKey(new Date()),
        state.settings.dailyGoal
      );
      return {
        ...state,
        counters,
        lastCountTap: null,
        statistics: {
          ...stats,
          dailyHistory: nextHistory,
          totalRecitations: Math.max(0, stats.totalRecitations - tap.appliedRecitations),
          favoriteCategories: favCat,
          currentStreak,
          longestStreak: Math.max(longestStreak, stats.longestStreak),
        },
      };
    }

    case 'REMINDER_ADD':
      return { ...state, reminders: [...state.reminders, action.reminder] };

    case 'REMINDER_UPDATE':
      return {
        ...state,
        reminders: state.reminders.map((r) => (r.id === action.id ? { ...r, ...action.patch } : r)),
      };

    case 'REMINDER_DELETE':
      return { ...state, reminders: state.reminders.filter((r) => r.id !== action.id) };

    case 'CALENDAR_NOTE_ADD':
      return { ...state, calendarNotes: [...state.calendarNotes, action.note] };

    case 'CALENDAR_NOTE_UPDATE':
      return {
        ...state,
        calendarNotes: state.calendarNotes.map((n) =>
          n.id === action.id ? { ...n, ...action.patch } : n
        ),
      };

    case 'CALENDAR_NOTE_DELETE':
      return { ...state, calendarNotes: state.calendarNotes.filter((n) => n.id !== action.id) };

    case 'STATISTICS_RECORD': {
      const key = dateKey(new Date());
      const today = state.statistics.dailyHistory[key] || {
        recitations: 0,
        sessions: 0,
        itemIds: [],
      };
      // Spread first: sibling writers (khatma pages, reading seconds) add
      // their own keys to the same day entry — rebuilding it from scratch
      // used to wipe them on every dhikr count.
      // (OPEN-ISSUES #19) lifetime and day recitation totals saturate at
      // MAX_TOTAL_RECITATIONS instead of growing unbounded.
      const nextToday = {
        ...today,
        recitations: Math.min(
          MAX_TOTAL_RECITATIONS,
          (today.recitations || 0) + (action.count || 1)
        ),
        sessions: (today.sessions || 0) + (action.newSession ? 1 : 0),
        itemIds: (today.itemIds || []).includes(action.itemId)
          ? today.itemIds
          : [...(today.itemIds || []), action.itemId],
      };
      const favCat = { ...state.statistics.favoriteCategories };
      if (action.categoryId) favCat[action.categoryId] = (favCat[action.categoryId] || 0) + 1;

      const nextHistory = { ...state.statistics.dailyHistory, [key]: nextToday };
      // (v5.2.45) a streak day meets the daily dhikr goal (or carries
      // Qur'an activity) — one isolated miss per run is frozen, an idle
      // today anchors the walk on yesterday (see core/state/streak.js).
      // Computed from the POST-write history: the just-recorded activity
      // belongs to today, so the persisted streak reflects it in the same
      // dispatch instead of lagging one tap behind.
      const { currentStreak, longestStreak } = computeStreak(
        { ...state.statistics, dailyHistory: nextHistory },
        key,
        state.settings.dailyGoal
      );

      return {
        ...state,
        statistics: {
          ...state.statistics,
          dailyHistory: nextHistory,
          totalRecitations: Math.min(
            MAX_TOTAL_RECITATIONS,
            state.statistics.totalRecitations + (action.count || 1)
          ),
          totalSessions: state.statistics.totalSessions + (action.newSession ? 1 : 0),
          favoriteCategories: favCat,
          lastActiveDate: key,
          currentStreak,
          longestStreak: Math.max(longestStreak, state.statistics.longestStreak),
        },
      };
    }

    // Reading-timer accumulation: adds seconds spent in the Qur'an/Mushaf
    // readers to today's entry (created when missing). Hostile/negative
    // payloads clamp to a no-op so a forged dispatch can't rewrite history.
    case 'READING_ADD_SECONDS': {
      const secs = Math.floor(Number(action.seconds));
      if (!Number.isFinite(secs) || secs <= 0) return state;
      const key = dateKey(new Date());
      const today = state.statistics.dailyHistory[key] || {
        recitations: 0,
        sessions: 0,
        itemIds: [],
      };
      return {
        ...state,
        statistics: {
          ...state.statistics,
          dailyHistory: {
            ...state.statistics.dailyHistory,
            [key]: { ...today, readingSec: (today.readingSec || 0) + Math.min(secs, 86400) },
          },
          lastActiveDate: key,
        },
      };
    }

    case 'CUSTOM_LIBRARY_UPSERT':
      return {
        ...state,
        customContent: { ...state.customContent, [action.library.metadata.id]: action.library },
      };

    case 'CUSTOM_LIBRARY_DELETE': {
      const next = { ...state.customContent };
      delete next[action.libraryId];
      return { ...state, customContent: next };
    }

    case 'TASBIH_SET_ACTIVE': {
      // (merged-plan item 2) choosing a phrase also stamps the tasbih
      // last-position slot — the dial the reader actually picked. A repeat
      // select keeps its first stamp (the position did not move); junk
      // selects nothing and stamps nothing.
      const phraseId =
        typeof action.itemId === 'string' && action.itemId && action.itemId.length <= 80
          ? action.itemId
          : null;
      const prevTasbih = state.lastPosition?.tasbih ?? null;
      const tasbih =
        !phraseId || prevTasbih?.phraseId === phraseId ? prevTasbih : { phraseId, ts: Date.now() };
      return {
        ...state,
        tasbih: { activeItemId: action.itemId, activePhrase: action.phrase || null },
        lastPosition: { ...(state.lastPosition || {}), tasbih },
      };
    }

    // (v5.2.46) user-authored tasbih phrases: free text (trimmed, capped —
    // user content, stored verbatim and escaped at render) each with its
    // own named goal. Counter keys ride the generic 'tasbih:'+id path.
    case 'TASBIH_CUSTOM_ADD': {
      const text = String(action.text || '')
        .trim()
        .slice(0, 500);
      if (!text) return state;
      const rawTarget = Math.floor(Number(action.target));
      const target = Number.isFinite(rawTarget) ? Math.min(100000, Math.max(1, rawTarget)) : 33;
      const list = Array.isArray(state.tasbihCustom) ? state.tasbihCustom : [];
      return {
        ...state,
        tasbihCustom: [...list, { id: uid('custom'), ts: Date.now(), text, target }].slice(-50),
      };
    }

    case 'TASBIH_CUSTOM_REMOVE': {
      if (!action.id) return state;
      const list = Array.isArray(state.tasbihCustom) ? state.tasbihCustom : [];
      const next = list.filter((c) => c && c.id !== action.id);
      if (next.length === list.length) return state;
      // Dropping the active phrase must not strand the dial on a ghost id
      // (the view falls back to the first preset on null).
      const tasbih =
        state.tasbih && state.tasbih.activeItemId === action.id
          ? { activeItemId: null, activePhrase: null }
          : state.tasbih;
      return { ...state, tasbihCustom: next, tasbih };
    }

    case 'SPEECH_SET_ACTIVE':
      return { ...state, speakingItemId: action.itemId };

    // (v5.17.30) per-dhikr recitation highlight — ephemeral like speech.
    case 'DHIKR_AUDIO_SET_ACTIVE':
      return { ...state, dhikrAudioItemId: action.itemId };

    // (v5.17.193, C25) the device's live voice list — ephemeral, reducer-
    // sanitized (plain counts, never anything renderable as markup). The
    // Settings row reads it so a late `voiceschanged` re-renders the row
    // instead of leaving "checking installed voices" on screen (B60).
    case 'SPEECH_VOICES_SET': {
      const v = action.value;
      if (!v || typeof v !== 'object') return state;
      const count = (n) => Math.max(0, Math.min(999, Math.floor(Number(n)) || 0));
      const next = {
        supported: v.supported !== false,
        ready: v.ready === true,
        all: count(v.all),
        arabic: count(v.arabic),
      };
      const prev = state.speechVoices || {};
      if (
        prev.supported === next.supported &&
        prev.ready === next.ready &&
        prev.all === next.all &&
        prev.arabic === next.arabic
      ) {
        return state;
      }
      return { ...state, speechVoices: next };
    }

    // (v5.17.179, C18) category "Listen to all" session — ephemeral like
    // speech. Reducer-level sanitize: the queue is plain string ids, the
    // index is clamped into it, and anything hostile leaves state alone.
    case 'LISTEN_ALL_SET': {
      if (action.session === null) return { ...state, listenAll: null };
      const s = action.session;
      if (!s || typeof s !== 'object' || Array.isArray(s) || !Array.isArray(s.itemIds)) {
        return state;
      }
      const itemIds = s.itemIds.filter((id) => typeof id === 'string' && isSafeKey(id));
      if (!itemIds.length) return state;
      const index = Math.min(Math.max(0, Math.floor(Number(s.index)) || 0), itemIds.length - 1);
      return {
        ...state,
        listenAll: {
          categoryId: typeof s.categoryId === 'string' ? s.categoryId : '',
          itemIds,
          index,
          paused: s.paused === true,
        },
      };
    }

    default:
      return undefined;
  }
}
