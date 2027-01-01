/**
 * core/state/slices/quran.js — Qur'an-study slice of the store reducer.
 *
 * Owns the classic reader, Mushaf progress/bookmarks, tafsir, word study,
 * roots, tajweed pool/practice stats, ayah bookmarks + folders, hifz
 * sessions/records/profiles and mutashabihat. Returns undefined when the action
 * belongs to another slice (the dispatcher in ../reducer.js tries each in turn).
 *
 * (2027-01-01) IT IS NOT PURE, AND IT IS THE ONLY SLICE HERE THAT IS NOT.
 * QURAN_META_LOADED also writes the module-level surah-name list in
 * domain/surahMeta.js, because that list is what renderers with no state read
 * (the share card draws a citation onto a canvas) and a subscriber that filled
 * it would run AFTER the render - _notifyAll iterates listeners in registration
 * order and the app's render subscriber is registered at startup. The invariant
 * it leans on is narrow: the write is idempotent and derived only from the
 * action payload, so reducing the same action twice leaves the same list.
 *
 * WHAT DOES NOT PROTECT IT: checkSlices in store.dispatch sees only the returned
 * state, so the guard that catches an in-place mutation in every other slice
 * cannot see this write. If this file grows a second module-level write, it
 * needs a test of its own, because nothing else will notice it.
 */

import { MUSHAF_PAGE_COUNT } from '../../config.js';
import { setSurahMetaList } from '../../../domain/surahMeta.js';
import { dateKey, isSafeKey, uid } from '../../utils.js';
import { juzProgress } from '../../../domain/khatma.js';
import { sanitizeWindow, expandWindow } from '../../../domain/readerWindow.js';
import {
  nextStats as nextTajweedPracticeStats,
  tajweedMissRecord,
  tajweedMissClear,
  isTajweedRuleId,
} from '../../../domain/tajweedPractice.js';
import {
  normalizeHifzLevel,
  normalizeHifzTest,
  normalizeHifzGrade,
  markMemorized,
  logReview,
  markAyahMemorized,
  logAyahReview,
} from '../../../domain/hifz.js';

export function reduceQuran(state, action) {
  switch (action.type) {
    case 'QURAN_META_LOADED':
      // (2027-01-01) The surah names for renderers that have no state (the
      // share card draws a citation onto a canvas) are filled HERE, at the one
      // choke point every quran-meta path goes through. They used to be filled
      // only by the lazy loader, and only AFTER the dispatch that triggers the
      // re-render - so an Arabic card drawn on a slow phone named no surah, and
      // a meta that arrived through search or the audio paths filled no list at
      // all. A renderer with state reads state; this is for the one that cannot.
      setSurahMetaList(action.meta?.surahs);
      return { ...state, quran: { ...state.quran, meta: action.meta } };

    case 'QURAN_SURAH_LOADED':
      return {
        ...state,
        quran: { ...state.quran, surahs: { ...state.quran.surahs, [action.number]: action.surah } },
      };

    // v3.6: full-text search bulk-warms the whole corpus. ONE dispatch (not
    // 114) so the view re-renders exactly once after the batch lands.
    case 'QURAN_SURAHS_BULK_LOADED': {
      const docs =
        action.docs && typeof action.docs === 'object' && !Array.isArray(action.docs)
          ? action.docs
          : {};
      if (!Object.keys(docs).length) return state;
      const merged = { ...state.quran.surahs };
      for (const [k, doc] of Object.entries(docs)) merged[k] = doc;
      return { ...state, quran: { ...state.quran, surahs: merged } };
    }

    // (v5.2.0) Translation-compare second-edition texts. Ephemeral like
    // quran.surahs (overlay files are SW-cached, never persisted). Shape:
    // { [surahNumber]: { edKey, byAyah: { [ayahNumber]: text } } }.
    case 'QURAN_TRANSLATION_B_LOADED': {
      const key = String(action.number);
      const prev = state.quran.translationB || {};
      if (!action.doc || typeof action.doc !== 'object') return state;
      return {
        ...state,
        quran: { ...state.quran, translationB: { ...prev, [key]: action.doc } },
      };
    }

    // (v5.2.78, UP-06) third-edition texts — mirrors translationB exactly.
    case 'QURAN_TRANSLATION_C_LOADED': {
      const key = String(action.number);
      const prev = state.quran.translationC || {};
      if (!action.doc || typeof action.doc !== 'object') return state;
      return {
        ...state,
        quran: { ...state.quran, translationC: { ...prev, [key]: action.doc } },
      };
    }

    case 'QURAN_BOOKMARK_SET': {
      // (review v3.21): the bookmark id flows in from the raw URL hash and
      // out into HTML attributes + hrefs on Home — only a canonical surah
      // number string (1..114) is ever stored; anything else is not a
      // bookmarkable surah and degrades to null.
      const s = String(action.surah ?? '').trim();
      const n = /^\d{1,3}$/.test(s) ? Number(s) : 0;
      const surah = n >= 1 && n <= 114 ? String(n) : null;
      if (surah === state.quranBookmark.surah) return state;
      return { ...state, quranBookmark: { surah, ts: Date.now() } };
    }

    // (v5.17.192, C23) Personal ayah notes: { "<surah>:<ayah>": text },
    // local only, never shared. Keys must carry both halves inside the
    // real corpus ranges (the numeric shape makes prototype-polluting
    // keys impossible); text capped at 2000 chars; blank text deletes;
    // the map caps at 1000 entries so a hostile dispatch cannot bloat
    // the persisted blob. Same contract as HADITH_NOTE_SET.
    case 'AYAH_NOTE_SET': {
      const key = typeof action.key === 'string' ? action.key : '';
      const m = /^(\d{1,3}):(\d{1,3})$/.exec(key);
      const s = m ? Number(m[1]) : 0;
      const a = m ? Number(m[2]) : 0;
      if (!(s >= 1 && s <= 114 && a >= 1 && a <= 286)) return state;
      const canonical = `${s}:${a}`;
      const text = typeof action.text === 'string' ? action.text.slice(0, 2000) : '';
      const notes = { ...(state.ayahNotes || {}) };
      if (!text.trim()) {
        if (!(canonical in notes)) return state;
        delete notes[canonical];
        return { ...state, ayahNotes: notes };
      }
      if (!(canonical in notes) && Object.keys(notes).length >= 1000) return state;
      if (notes[canonical] === text) return state;
      notes[canonical] = text;
      return { ...state, ayahNotes: notes };
    }

    case 'MUSHAF_META_LOADED':
      // (2026-12-26, corrected 2026-12-31) the line grid arrives with the index. There is NO reflow
      // fallback: v5.17.347 deleted it on the owner's evidence (page 534, right words on the wrong
      // lines, unnumbered roundels, two thirds of the page blank - a plausible page lies, a skeleton
      // says wait). So a missing grid means the page cannot draw its rows yet: it waits, and a grid
      // that FAILED draws the retry control instead of waiting forever.
      return {
        ...state,
        mushaf: {
          ...state.mushaf,
          meta: action.meta,
          ...(action.lines ? { lines: action.lines } : {}),
        },
      };

    case 'MUSHAF_PAGE_LOADED': {
      // (v5.9.0) bounded page cache: the DOM only ever holds 1 spread, but
      // the store accumulated all 604 page docs on a cover-to-cover read.
      // pageOrder keeps the 48 most-recently-loaded (re-setting a page
      // refreshes its recency); anything older is dropped and re-fetches
      // through the SW cache — a cache hit, never a network loss.
      const pages = { ...state.mushaf.pages, [action.page]: action.doc };
      const prev = Array.isArray(state.mushaf.pageOrder)
        ? state.mushaf.pageOrder
        : Object.keys(state.mushaf.pages);
      const order = [...prev.filter((k) => k !== action.page), action.page].slice(-48);
      const keep = new Set(order);
      for (const k of Object.keys(pages)) {
        if (!keep.has(k)) delete pages[k];
      }
      return { ...state, mushaf: { ...state.mushaf, pages, pageOrder: order } };
    }

    case 'MUSHAF_GLYPHS_LOADED': {
      return { ...state, mushaf: { ...state.mushaf, glyphs: action.glyphs } };
    }

    case 'MUSHAF_BOOKMARK_SET': {
      // (2026-12-26) The bookmark carries the ayah as well as the page: the
      // page is how the reader was shown their place, the ayah is the place.
      // Both halves or neither — half a pair resolves nowhere.
      const surah =
        Number.isInteger(action.surah) && action.surah >= 1 && action.surah <= 114
          ? action.surah
          : null;
      const ayah =
        surah != null && Number.isInteger(action.ayah) && action.ayah >= 1 && action.ayah <= 286
          ? action.ayah
          : null;
      return {
        ...state,
        mushafBookmark: { page: action.page, surah: ayah ? surah : null, ayah, ts: Date.now() },
      };
    }

    // (v4.4) TRUE fullscreen Mushaf. Plain boolean — the renderer maps it
    // to body.is-mushaf-fullscreen and the handler owns the native
    // Fullscreen-API + wake-lock side effects (views stay pure).
    case 'MUSHAF_FULLSCREEN_SET':
      return state.mushafFullscreen === action.on
        ? state
        : { ...state, mushafFullscreen: action.on === true };

    // (v4.5) Classic-reader immersive mode. Plain boolean — the renderer
    // maps it to body.is-reader-immersive; the handler owns nothing else
    // (no native fullscreen, no wake lock: this is a chrome-free reading
    // column, and the browser itself owns the tab).
    case 'READER_IMMERSIVE_SET':
      return state.readerImmersive === action.on
        ? state
        : { ...state, readerImmersive: action.on === true };

    // (v5.2.9) Mushaf session transients (bookmark folder filter, study
    // tab). Hostile-payload rules: ids are short strings, tab nullable —
    // anything else coerces to the default. Returns state on no-op so a
    // redundant set never notifies or persists.
    case 'MUSHAF_SESSION_SET': {
      const patch =
        action.patch && typeof action.patch === 'object' && !Array.isArray(action.patch)
          ? action.patch
          : {};
      const prev = state.mushafSession || {};
      const next = { ...prev };
      let changed = false;
      if ('bookmarkFilter' in patch) {
        const v =
          typeof patch.bookmarkFilter === 'string' && patch.bookmarkFilter.length <= 64
            ? patch.bookmarkFilter
            : '__all__';
        if (v !== next.bookmarkFilter) {
          next.bookmarkFilter = v;
          changed = true;
        }
      }
      if ('tafsirTab' in patch) {
        const v =
          typeof patch.tafsirTab === 'string' && patch.tafsirTab.length <= 64
            ? patch.tafsirTab
            : null;
        if (v !== next.tafsirTab) {
          next.tafsirTab = v;
          changed = true;
        }
      }
      return changed ? { ...state, mushafSession: next } : state;
    }

    // (v5.2.17) Reader-window memory (B12 — the last module-scoped view
    // state). Hostile-payload rules: finite ints, from ≥ 1, to ≥ from,
    // magnitudes capped; surah/ayParam short and numeric. Returns state
    // on no-op so quiet recitation ticks never notify or persist.
    case 'READER_WINDOW_SET': {
      const next = sanitizeWindow(action.window);
      next.to = Math.min(next.to, 10000);
      const prev = state.readerWindow || {};
      if (
        prev.surah === next.surah &&
        prev.from === next.from &&
        prev.to === next.to &&
        prev.ayParam === next.ayParam
      )
        return state;
      return { ...state, readerWindow: next };
    }

    case 'READER_WINDOW_EXPAND': {
      // Strict enum: anything but up/down is a no-op (the old module
      // mutator defaulted to down — the store validates enums instead).
      if (action.dir !== 'up' && action.dir !== 'down') return state;
      const prev = sanitizeWindow(state.readerWindow);
      const next = expandWindow(prev, action.dir);
      next.to = Math.min(next.to, 10000);
      if (next.from === prev.from && next.to === prev.to) return state;
      return { ...state, readerWindow: next };
    }

    case 'QURAN_WORDS_LOADED':
      return {
        ...state,
        quranWords: { ...state.quranWords, [action.number]: action.words },
      };

    case 'QURAN_ROOTS_LOADED':
      return { ...state, quranRoots: action.roots };
    case 'QURAN_ROOTS_FULL_LOADED':
      return { ...state, quranRootsFull: action.roots };

    case 'TAFSIR_EDITIONS_LOADED':
      return { ...state, tafsirEditions: action.editions };

    case 'TAFSIR_TEXT_LOADED':
      return {
        ...state,
        tafsir: {
          ...state.tafsir,
          [action.editionId]: { ...state.tafsir[action.editionId], [action.number]: action.text },
        },
      };

    case 'WORD_STUDY_OPEN':
      return {
        ...state,
        activeWordStudy: {
          surah: action.surah,
          ayah: action.ayah,
          i: action.i,
          surface:
            typeof action.surface === 'string' && action.surface
              ? action.surface.slice(0, 140)
              : null,
        },
      };

    case 'WORD_STUDY_CLOSE':
      return { ...state, activeWordStudy: null };

    // (v5.17.54, merged-plan item 7) the inline study tray: which ayah row
    // carries the study panel. Hostile-payload rules mirror WORD_STUDY_OPEN
    // (canonical surah/ayah ints, word ≥ 1 or null, short surface); a fully
    // hostile action no-ops and an identical set returns state (no notify).
    case 'STUDY_TRAY_SET': {
      const s = Math.floor(Number(action.surah));
      const a = Math.floor(Number(action.ayah));
      if (!(s >= 1 && s <= 114 && a >= 1 && a <= 286)) return state;
      const w = action.word == null || action.word === '' ? null : Math.floor(Number(action.word));
      if (w != null && !(w >= 1)) return state;
      const surface =
        typeof action.surface === 'string' && action.surface ? action.surface.slice(0, 140) : null;
      const prev = state.studyTray || {};
      if (
        String(prev.surah) === String(s) &&
        String(prev.ayah) === String(a) &&
        (prev.word ?? null) === w &&
        (prev.surface || null) === surface
      )
        return state;
      return { ...state, studyTray: { surah: String(s), ayah: String(a), word: w, surface } };
    }

    case 'STUDY_TRAY_CLOSE':
      return state.studyTray ? { ...state, studyTray: null } : state;

    // (v5.2.75, UP-01) lemma dictionary readiness (ephemeral) + per-word
    // bookmarks (persisted; hostile keys/caps enforced like all toggles).
    case 'WORD_STUDY_DICT_READY':
      return { ...state, wordDict: { index: action.index, failed: action.index == null } };

    case 'ROOTS_MEANING_READY':
      return { ...state, rootsMeaning: { index: action.index, failed: action.index == null } };

    case 'WORD_BOOKMARK_TOGGLE': {
      const key =
        typeof action.key === 'string' && /^\d{1,3}:\d{1,3}:\d{1,4}$/.test(action.key)
          ? action.key
          : null;
      if (!key) return state;
      const marks = { ...(state.wordBookmarks || {}) };
      if (marks[key]) delete marks[key];
      else {
        if (Object.keys(marks).length >= 2000) return state;
        marks[key] = true;
      }
      return { ...state, wordBookmarks: marks };
    }

    case 'WORD_BOOKMARK_REMOVE': {
      const key =
        typeof action.key === 'string' && /^\d{1,3}:\d{1,3}:\d{1,4}$/.test(action.key)
          ? action.key
          : null;
      const marks = state.wordBookmarks;
      if (!key || !marks || marks[key] !== true) return state;
      const next = { ...marks };
      delete next[key];
      return { ...state, wordBookmarks: next };
    }

    case 'TAJWEED_POOL_LOADED':
      return { ...state, tajweedPool: action.pool };

    case 'TAJWEED_COURSE_PROGRESS':
      // Progress is a lens over the course spine, never an edit to it.
      return { ...state, tajweedCourseProgress: action.progress || {} };

    // (merged-plan item 2) explicit tajweed last-position stamp: the
    // lesson opened/studied and/or the rule drilled. Either half may ride
    // alone; junk halves stamp nothing and a fully-junk action no-ops.
    case 'TAJWEED_LAST_SET': {
      const sessionId = typeof action.sessionId === 'string' ? action.sessionId : null;
      const ruleId = typeof action.ruleId === 'string' ? action.ruleId : null;
      const okSession =
        sessionId && isSafeKey(sessionId) && /^[A-Za-z0-9_-]{1,64}$/.test(sessionId)
          ? sessionId
          : null;
      const okRule =
        ruleId && isSafeKey(ruleId) && /^[A-Za-z0-9_-]{1,64}$/.test(ruleId) ? ruleId : null;
      if (!okSession && !okRule) return state;
      const prev = state.lastPosition || {};
      if (
        (okSession == null || prev.tajweedLesson?.sessionId === okSession) &&
        (okRule == null || prev.tajweedRule?.ruleId === okRule)
      )
        return state;
      return {
        ...state,
        lastPosition: {
          ...prev,
          ...(okSession ? { tajweedLesson: { sessionId: okSession, ts: Date.now() } } : null),
          ...(okRule ? { tajweedRule: { ruleId: okRule, ts: Date.now() } } : null),
        },
      };
    }

    case 'TAJWEED_PRACTICE_RESULT':
      // (v5.4.0, P0-5b) one dispatch, two memories: stats (streak/accuracy)
      // and the weak-rule map — a miss upserts {m,l}, a clean question
      // clears the rule (re-learned). Same bounded {m,l} grammar as the
      // 99-names quiz. 'mixed'/'review'/single-context sessions are NOT
      // rule ids: stats still accrue (existing semantics) but the weak
      // map stays clean of pseudo-keys.
      // (merged-plan item 2) a real rule id also stamps the tajweed-rule
      // last-position slot — the rule just worked on.
      return {
        ...state,
        tajweedPracticeStats: nextTajweedPracticeStats(
          state.tajweedPracticeStats,
          action.ruleId,
          action.perfect
        ),
        tajweedMissRecords: isTajweedRuleId(action.ruleId)
          ? action.perfect
            ? tajweedMissClear(state.tajweedMissRecords, action.ruleId)
            : tajweedMissRecord(state.tajweedMissRecords, action.ruleId, dateKey(new Date()))
          : state.tajweedMissRecords,
        lastPosition:
          isTajweedRuleId(action.ruleId) &&
          state.lastPosition?.tajweedRule?.ruleId !== action.ruleId
            ? {
                ...(state.lastPosition || {}),
                tajweedRule: { ruleId: action.ruleId, ts: Date.now() },
              }
            : state.lastPosition,
      };

    case 'AYAH_BOOKMARK_TOGGLE': {
      const exists = state.ayahBookmarks.some((b) => b.key === action.key);
      const next = exists
        ? state.ayahBookmarks.filter((b) => b.key !== action.key)
        : [
            ...state.ayahBookmarks,
            {
              key: action.key,
              surah: action.surah,
              ayah: action.ayah,
              page: action.page,
              ts: Date.now(),
              note: '',
              folderId: null,
            },
          ];
      return { ...state, ayahBookmarks: next };
    }

    case 'AYAH_BOOKMARK_UPDATE':
      return {
        ...state,
        ayahBookmarks: state.ayahBookmarks.map((b) =>
          b.key === action.key ? { ...b, ...action.patch } : b
        ),
      };

    case 'BOOKMARK_FOLDER_CREATE':
      return {
        ...state,
        ayahBookmarkFolders: [
          ...state.ayahBookmarkFolders,
          { id: action.id, name: action.name, createdAt: Date.now() },
        ],
      };

    case 'BOOKMARK_FOLDER_RENAME':
      return {
        ...state,
        ayahBookmarkFolders: state.ayahBookmarkFolders.map((f) =>
          f.id === action.id ? { ...f, name: action.name } : f
        ),
      };

    case 'BOOKMARK_FOLDER_DELETE':
      return {
        ...state,
        ayahBookmarkFolders: state.ayahBookmarkFolders.filter((f) => f.id !== action.id),
        // Orphaned bookmarks are kept, just unfiled.
        ayahBookmarks: state.ayahBookmarks.map((b) =>
          b.folderId === action.id ? { ...b, folderId: null } : b
        ),
      };

    case 'AYAH_BOOKMARK_REMOVE':
      return { ...state, ayahBookmarks: state.ayahBookmarks.filter((b) => b.key !== action.key) };

    case 'MUSHAF_PAGE_VISITED': {
      const key = String(action.page);
      const todayKey = dateKey(new Date());
      const todayStats = state.statistics.dailyHistory[todayKey] || {
        recitations: 0,
        sessions: 0,
        itemIds: [],
      };
      // v3.19: pages-per-day for the combined worship card — bumped in the
      // SAME dispatch that feeds the khatma. (review v3.21): idempotency is
      // now PER DAY, not once-ever — re-reading an already-read page still
      // counts toward today's pages and today's streak, exactly once per
      // page per day (pagesVisited is the per-day dedup that also keeps the
      // render→dispatch loop bounded).
      const visitedToday =
        todayStats.pagesVisited && typeof todayStats.pagesVisited === 'object'
          ? todayStats.pagesVisited
          : {};
      if (state.mushafPagesRead[key] && visitedToday[key]) return state; // fully idempotent
      const isNewEverPage = !state.mushafPagesRead[key];
      const pagesRead = isNewEverPage
        ? { ...state.mushafPagesRead, [key]: true }
        : state.mushafPagesRead;
      const nextStats = {
        ...state.statistics,
        dailyHistory: {
          ...state.statistics.dailyHistory,
          [todayKey]: {
            ...todayStats,
            pages: (todayStats.pages || 0) + 1,
            pagesVisited: { ...visitedToday, [key]: true },
          },
        },
      };
      const next = { ...state, mushafPagesRead: pagesRead, statistics: nextStats };
      // (v5.6.0, B-4) Juz milestones: stamp the juz' this dispatch newly
      // completes. Deterministic and idempotent — recomputed from the full
      // maps, so only genuinely-new completions stamp; re-reads and
      // restores never re-stamp.
      try {
        const metaPages = state.mushaf?.meta?.pages;
        if (isNewEverPage && Array.isArray(metaPages)) {
          const before = new Set(juzProgress(metaPages, state.mushafPagesRead).done);
          const after = juzProgress(metaPages, pagesRead).done;
          const fresh = after.filter((j) => !before.has(j));
          if (fresh.length) {
            const day = dateKey(new Date());
            const stamped = { ...(state.khatmaJuzDone || {}) };
            for (const j of fresh) stamped[j] = day;
            next.khatmaJuzDone = stamped;
          }
        }
      } catch {
        /* milestone stamping never breaks page tracking */
      }
      // Khatma completion: recorded exactly once — only the dispatch that
      // ADDS A NEW ever-read page can push the count across 604; per-day
      // re-visits no-op above or re-use the same pagesRead map, and after
      // an explicit progress reset the count restarts at 0.
      if (isNewEverPage && Object.keys(pagesRead).length >= MUSHAF_PAGE_COUNT) {
        const startISO =
          typeof state.khatmaPlan?.startDate === 'string' ? state.khatmaPlan.startDate : null;
        // (v4.3) calendar days via LOCAL DATE COMPONENTS, not millisecond
        // division: even the v4.2 noon-anchor diff is 23h/25h across a DST
        // transition, and floor() loses a whole day over spring-forward
        // (noon Mar 8 → noon Mar 10 in America/New_York is 47h → "2 days"
        // for a khatma that touched 3 calendar dates). Date.UTC over local
        // Y/M/D components counts pure calendar days in every timezone.
        // Floor, not round: completing 18 hours into the start date is a
        // 1-day khatma (that day), not 2 — the +1 counts the start day itself.
        let days = null;
        if (startISO) {
          const start = new Date(`${startISO}T12:00:00`);
          const now = new Date();
          const calendarDiff =
            (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
              Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) /
            86400000;
          days = Math.max(1, Math.floor(calendarDiff) + 1);
        }
        next.khatmaHistory = [
          { id: uid('khatma'), completedAt: Date.now(), days, pages: MUSHAF_PAGE_COUNT },
          ...(Array.isArray(state.khatmaHistory) ? state.khatmaHistory : []),
        ].slice(0, 20);
      }
      return next;
    }

    case 'KHATMA_PLAN_SET':
      return { ...state, khatmaPlan: action.plan };

    case 'KHATMA_PLAN_CLEAR':
      return state.khatmaPlan ? { ...state, khatmaPlan: null } : state;

    case 'MUSHAF_PROGRESS_RESET':
      return { ...state, mushafPagesRead: {}, khatmaJuzDone: {} };

    // Hifz (memorization, v3.17) — session cases are guards around the
    // ephemeral slice; record cases delegate to the pure js/hifz.js rules.
    case 'HIFZ_SESSION_START': {
      const s = Math.floor(Number(action.surah));
      if (!(s >= 1 && s <= 114)) return state;
      return {
        ...state,
        hifzSession: {
          mode: true,
          surah: s,
          level: normalizeHifzLevel(action.level),
          revealed: {},
          test: null,
          mcq: null,
        },
      };
    }
    case 'HIFZ_SESSION_END':
      if (!state.hifzSession.mode) return state;
      // keep the last-used level — the next session starts where you left off
      return {
        ...state,
        hifzSession: { ...state.hifzSession, mode: false, revealed: {}, test: null, mcq: null },
      };
    // Recall checks on top of memorize mode (first-word prompt / MCQ).
    // Switching tests clears the live question; grading needs a reveal.
    case 'HIFZ_TEST': {
      if (!state.hifzSession.mode) return state;
      const test = normalizeHifzTest(action.test);
      if (test === (state.hifzSession.test || null)) return state;
      return { ...state, hifzSession: { ...state.hifzSession, test, mcq: null } };
    }
    case 'HIFZ_MCQ_NEW': {
      if (!state.hifzSession.mode) return state;
      const m = action.mcq && typeof action.mcq === 'object' ? action.mcq : null;
      const ayah = Math.floor(Number(m?.ayah));
      const options = Array.isArray(m?.options)
        ? m.options
            .filter((o) => o && Number.isFinite(Number(o.ayah)) && typeof o.text === 'string')
            .slice(0, 4)
        : [];
      if (!Number.isFinite(ayah) || !options.some((o) => Number(o.ayah) === ayah)) return state;
      const prev = state.hifzSession.mcq;
      return {
        ...state,
        hifzSession: {
          ...state.hifzSession,
          test: 'mcq',
          mcq: {
            ayah,
            options,
            picked: null,
            right: Number(prev?.right) || 0,
            wrong: Number(prev?.wrong) || 0,
          },
        },
      };
    }
    case 'HIFZ_MCQ_PICK': {
      const d = state.hifzSession;
      if (!d.mode || !d.mcq || d.mcq.picked != null) return state;
      const ayah = Math.floor(Number(action.ayah));
      if (!d.mcq.options.some((o) => Number(o.ayah) === ayah)) return state;
      const right = ayah === d.mcq.ayah;
      return {
        ...state,
        hifzSession: {
          ...d,
          mcq: {
            ...d.mcq,
            picked: ayah,
            right: d.mcq.right + (right ? 1 : 0),
            wrong: d.mcq.wrong + (right ? 0 : 1),
          },
        },
      };
    }
    case 'HIFZ_LEVEL': {
      if (!state.hifzSession.mode) return state;
      const level = normalizeHifzLevel(action.level);
      if (level === state.hifzSession.level) return state;
      // switching levels re-hides — a fresh pass, never a half-revealed mix
      return { ...state, hifzSession: { ...state.hifzSession, level, revealed: {} } };
    }
    case 'HIFZ_REVEAL': {
      const sess = state.hifzSession;
      if (!sess.mode) return state;
      const a = Math.floor(Number(action.ayah));
      if (!(a >= 1)) return state;
      const cur = sess.revealed[a] ?? {};
      let next;
      if (action.word == null) {
        next = { ...cur, all: true };
      } else {
        const w = Math.floor(Number(action.word));
        if (!(w >= 0)) return state;
        next = { ...cur, words: { ...(cur.words ?? {}), [w]: true } };
      }
      return { ...state, hifzSession: { ...sess, revealed: { ...sess.revealed, [a]: next } } };
    }
    case 'HIFZ_REHIDE':
      if (!state.hifzSession.mode) return state;
      return { ...state, hifzSession: { ...state.hifzSession, revealed: {} } };
    case 'HIFZ_MARK_MEMORIZED':
      return { ...state, hifzRecords: markMemorized(state.hifzRecords, action.surah, dateKey()) };
    case 'HIFZ_REVIEW': {
      const grade = normalizeHifzGrade(action.grade);
      if (!grade) return state;
      // An ayah id rides the same action (per-ayah track); without one
      // the review lands on the surah record, exactly as before.
      if (action.ayah != null) {
        return {
          ...state,
          hifzAyahRecords: logAyahReview(
            state.hifzAyahRecords,
            action.surah,
            action.ayah,
            grade,
            dateKey()
          ),
        };
      }
      return {
        ...state,
        hifzRecords: logReview(state.hifzRecords, action.surah, grade, dateKey()),
      };
    }
    case 'HIFZ_AYAH_MARK': {
      const next = markAyahMemorized(state.hifzAyahRecords, action.surah, action.ayah, dateKey());
      if (next === state.hifzAyahRecords) return state;
      return { ...state, hifzAyahRecords: next };
    }

    case 'HIFZ_PROFILE_SWITCH': {
      const target = String(action.id || 'main');
      if (target === state.hifzActiveProfile) return state;
      const store = { ...state.hifzProfileStore };
      store[state.hifzActiveProfile] = state.hifzRecords;
      const nextRecords = store[target] || {};
      delete store[target];
      return {
        ...state,
        hifzRecords: nextRecords,
        hifzProfileStore: store,
        hifzActiveProfile: target,
      };
    }

    case 'MUTASHABIHAT_SESSION_UPDATE':
      return { ...state, mutashabihat: { ...state.mutashabihat, ...action.patch } };

    // Grammar-flashcard drill (ephemeral): prebuilt card decks only — the
    // reducer never fetches or shuffles, it just walks the session.
    case 'GRAMMAR_DRILL_START': {
      const cards = Array.isArray(action.cards)
        ? action.cards.filter((c) => c && typeof c.id === 'string').slice(0, 50)
        : [];
      if (!cards.length) return state;
      return {
        ...state,
        grammarDrill: { cards, index: 0, revealed: false, right: 0, wrong: 0 },
      };
    }
    case 'GRAMMAR_DRILL_REVEAL':
      if (!state.grammarDrill || state.grammarDrill.revealed) return state;
      return { ...state, grammarDrill: { ...state.grammarDrill, revealed: true } };
    case 'GRAMMAR_DRILL_GRADE': {
      const d = state.grammarDrill;
      if (!d || !d.revealed || d.index >= d.cards.length) return state;
      const right = action.right === true;
      return {
        ...state,
        grammarDrill: {
          ...d,
          index: d.index + 1,
          revealed: false,
          right: d.right + (right ? 1 : 0),
          wrong: d.wrong + (right ? 0 : 1),
        },
      };
    }
    case 'GRAMMAR_DRILL_EXIT':
      if (!state.grammarDrill) return state;
      return { ...state, grammarDrill: null };

    default:
      return undefined;
  }
}
