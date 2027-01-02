/**
 * core/state/slices/shell.js — app-shell slice of the store reducer.
 *
 * Owns navigation, settings, boot/restore/reset, history, reminders,
 * calendar notes, nudge, data-health, alert-trigger status, playback/view
 * transients and the dangling-ref prune. Pure (state, action) => state;
 * returns undefined when the action belongs to another slice (the
 * dispatcher in ../reducer.js tries each slice in turn).
 */

import { resolveFocusQueue } from '../../../services/focusQueue.js';
import { VIEWS, isKidsActive, resolveKidsView, sanitizeSettings } from '../../config.js';
import { dateKey, isSafeKey } from '../../utils.js';
import { normalizeCustomContentMap } from '../../schema.js';
import { defaultNudgeState } from '../../../domain/nudge.js';
import { CONFIRM_STEPS } from '../../../domain/onboarding.js';
import { initialState } from '../initial.js';
import { sanitizeRestoredPayload } from '../restore.js';
import { lensLibrary, prefsOf } from '../../../domain/contentLens.js';

export function reduceShell(state, action) {
  switch (action.type) {
    case 'FOCUS_WAKE_STATUS': {
      const value = action.value || {};
      if (
        !['off', 'waiting', 'requesting', 'active', 'released', 'denied', 'unsupported'].includes(
          value.status
        )
      )
        return state;
      return { ...state, focusWake: { enabled: value.enabled === true, status: value.status } };
    }
    case 'TASBIH_WAKE_STATUS': {
      const value = action.value || {};
      if (
        !['off', 'waiting', 'requesting', 'active', 'released', 'denied', 'unsupported'].includes(
          value.status
        )
      )
        return state;
      return { ...state, tasbihWake: { enabled: value.enabled === true, status: value.status } };
    }
    case 'WHATS_NEW_READY':
      return {
        ...state,
        whatsNew: { releases: action.releases ?? null, failed: action.releases == null },
      };
    case 'OCCASION_CONTENT_READY':
      return {
        ...state,
        occasionContent: { entries: action.entries ?? null, failed: action.entries == null },
      };
    case 'BOOT_COMPLETE': {
      // (v5.0.0) The library slice keeps BOTH shapes: `raw` = the immutable
      // bundled documents as fetched (the restore-to-default source of
      // truth), `documents`/`order` = the lensed view the whole app reads.
      // Every contentPrefs change re-derives documents from raw — the
      // book on disk never changes.
      const raw = {
        documents: action.library.documents,
        order: action.library.order,
      };
      const lensed = lensLibrary(raw.documents, raw.order, prefsOf(state));
      return { ...state, booted: true, library: { raw, ...lensed, itemIndex: {} } };
    }

    case 'NAVIGATE': {
      // (v5.2.65, item 22) kids-mode scope: outside the allowlist every
      // route — taps, deep links, palette picks, history traversals —
      // lands on the Kids home. Tap paths toast via handlers/navigation.js;
      // the reducer stays pure and silent.
      /**
       * (2027-01-02, Main) THE MODE IS ARMED BY THE ROUTE, ON ENTRY.
       *
       * Reaching #/kids by a typed or pasted address, a history traversal or a
       * deep link used to render the whole Kids screen with kidsMode false:
       * every guard is gated on the mode being true, so none armed, the full
       * bar and the drawer stayed up, and the screen still offered its
       * hold-to-exit button - an adult arriving by an ordinary door was asked
       * to prove they were a grown-up to leave a mode that was never on.
       *
       * Arming here fixes both halves at the one place every door passes
       * through, so a door added later is safe by construction. Refusing the
       * route would be safer in the abstract and worse in practice: a link to
       * the Kids screen should open the Kids screen, and the hold-to-exit is
       * what makes arriving safe - there is now a mode to leave.
       */
      const enteringKids = action.view === VIEWS.KIDS;
      // A door arms, a URL does not: a deliberate in-app navigation clears the
      // session's exit memory, so a parent who exits and then taps the Kids door
      // goes back in, while Back, a typed hash or a deep link does not undo it.
      const byDoor = action.door === true;
      const kidsArmed =
        isKidsActive(state) || (enteringKids && (byDoor || state.kidsExited !== true));
      const view = resolveKidsView(action.view, kidsArmed);
      const params =
        action.params && typeof action.params === 'object' && !Array.isArray(action.params)
          ? action.params
          : {};
      // (merged-plan item 2) navigation stamps the last-position slots it
      // can honestly witness. A hadith book opening records book+number;
      // a tajweed-course visit records the session/rule it names. Junk
      // params stamp nothing — absence stays absence.
      const lastPosition = { ...(state.lastPosition || {}) };
      if (view === VIEWS.HADITH && typeof params.id === 'string' && isSafeKey(params.id)) {
        if (/^[A-Za-z0-9_-]{1,40}$/.test(params.id)) {
          const prev = lastPosition.hadith;
          const rawN = params.n == null || params.n === '' ? null : Math.floor(Number(params.n));
          const n =
            rawN != null && Number.isFinite(rawN) && rawN >= 1 ? Math.min(999999, rawN) : null;
          if (prev?.bookId !== params.id || (n != null && n !== prev?.n)) {
            // A new book always stamps (at its start when no number is
            // named); the same book re-stamps only on an explicit number,
            // so pager moves never rewrite a lived position with a guess.
            lastPosition.hadith = { bookId: params.id, n: n ?? 1, ts: Date.now() };
          }
        }
      }
      if (view === VIEWS.TAJWEED_COURSE) {
        if (typeof params.session === 'string' && isSafeKey(params.session)) {
          if (/^[A-Za-z0-9_-]{1,64}$/.test(params.session)) {
            if (lastPosition.tajweedLesson?.sessionId !== params.session) {
              lastPosition.tajweedLesson = { sessionId: params.session, ts: Date.now() };
            }
          }
        }
        if (typeof params.rule === 'string' && isSafeKey(params.rule)) {
          if (/^[A-Za-z0-9_-]{1,64}$/.test(params.rule)) {
            if (lastPosition.tajweedRule?.ruleId !== params.rule) {
              lastPosition.tajweedRule = { ruleId: params.rule, ts: Date.now() };
            }
          }
        }
      }
      const lastChanged =
        lastPosition !== state.lastPosition &&
        Object.keys(lastPosition).some((k) => lastPosition[k] !== state.lastPosition?.[k]);
      const queue =
        view === VIEWS.FOCUS && params.collection
          ? resolveFocusQueue({ ...state, activeParams: params })
          : null;
      const collections =
        queue?.item && queue.collection
          ? state.collections.map((col) =>
              col.id === queue.collectionId ? { ...col, sessionItemId: queue.item.id } : col
            )
          : state.collections;
      const base = {
        ...state,
        // The arm lives in this session only: entering sets it, leaving clears
        // it, and nothing here touches settings, which are persisted.
        kidsSession: enteringKids && (byDoor || state.kidsExited !== true),
        // ONLY A DOOR INTO KIDS CLEARS THE EXIT MEMORY. The exit's own
        // navigation home is a door too - go() sets the flag - so clearing on
        // any door erased the memory with the very navigation the exit performs,
        // and the next Back onto #/kids re-armed.
        ...(byDoor && enteringKids ? { kidsExited: false } : null),
        collections,
        moodSelection: null,
        activeView: view,
        activeParams: action.params || {},
        ...(lastChanged ? { lastPosition } : null),
        // (v4.4) fullscreen Mushaf is a reading gesture tied to THIS view —
        // leaving the Mushaf (to any other view, incl. back/forward history)
        // must restore the normal shell, exactly like focus-mode does.
        // (2026-12-28) AND ARRIVING LANDS IN THE PAGE. The reader's words: the
        // mushaf "does not use the whole screen", and the measurement agreed -
        // landing in the windowed reader put 175.2px of shell above the sheet and
        // drew the type at 10.7548px, with the whole screen one button-press away.
        // A reading surface that opens at 60% of itself is not a reading surface,
        // so the page IS the landing state. Only an ARRIVAL changes the mode: a
        // page turn or a parameter change while the reader is already here keeps
        // whatever they chose, including leaving fullscreen.
        mushafFullscreen:
          view === VIEWS.MUSHAF
            ? state.activeView === VIEWS.MUSHAF
              ? !!state.mushafFullscreen
              : true
            : false,
        // (v4.5) reader immersive is likewise a reading gesture tied to
        // THIS view — leaving the classic reader restores the shell.
        readerImmersive: view === VIEWS.QURAN ? !!state.readerImmersive : false,
        // (v5.17.54, merged-plan item 7) the inline study tray is a reading
        // gesture tied to its ayah row — navigation anywhere closes it,
        // exactly like the reading modes above.
        studyTray: null,
        // (v4.5.2) manage mode is a per-surface editing gesture — it never
        // survives navigation onto a different surface (same DFA hygiene
        // as the modes above).
        // (v5.17.202+, C29b) ...but the mute chip mirrors an AUDIO-ENGINE flag
        // that navigation never touches. Resetting it here left the audio
        // muted while the chip read "unmuted" whenever a NAVIGATE (a mushaf
        // page-turn bookmark sync, a hash change) landed after the M key.
        // (v5.17.209) playerMin is the same kind of mirror: minimizing the
        // player collapses chrome around audio that KEEPS PLAYING across
        // page turns, so the minimized pill must survive NAVIGATE too —
        // a page turn that restored the full bar would un-minimize a player
        // the person deliberately collapsed. (Ephemeral stays ephemeral: a
        // reload still restores the full bar, since no audio is playing.)
        ui: {
          contentManage: false,
          ...(state.ui?.audioMuted === true ? { audioMuted: true } : {}),
          ...(state.ui?.playerMin === true ? { playerMin: true } : {}),
          // (C70) the Journal filter is session state: it survives a page turn
          // or a tab switch inside the Journal, and it ends when the person
          // leaves the view. It is never written to the address or to storage.
          ...(view === VIEWS.JOURNAL && state.ui?.journalQuery
            ? { journalQuery: state.ui.journalQuery }
            : {}),
        },
      };
      // The onboarding "Personalize" step completes the first time the
      // person actually opens Settings. Tracked here (not in a view) to
      // keep views pure and the fact observable from state alone.
      if (view === VIEWS.SETTINGS && state.onboarding && !state.onboarding.settingsVisited) {
        return { ...base, onboarding: { ...state.onboarding, settingsVisited: true } };
      }
      return base;
    }

    case 'NOTES_QUERY_SET': {
      // (C61) the My-notes search, transient by construction: it lives in
      // `ui`, which is not a persisted key and which NAVIGATE rebuilds, so a
      // query cannot outlive the visit or be restored from a backup.
      const q = typeof action.q === 'string' ? action.q : '';
      if ((state.ui?.notesQuery || '') === q) return state;
      return { ...state, ui: { ...state.ui, notesQuery: q } };
    }

    case 'JOURNAL_QUERY_SET': {
      // (C70) the Journal search, transient like the My-notes one: it lives in
      // `ui`, which is not a persisted key and which NAVIGATE rebuilds, so a
      // query cannot reach the address, the history state, a saved payload or
      // a backup, and it cannot outlive the visit.
      const q = typeof action.q === 'string' ? action.q : '';
      if ((state.ui?.journalQuery || '') === q) return state;
      return { ...state, ui: { ...state.ui, journalQuery: q } };
    }

    case 'SETTINGS_UPDATE': {
      const next = { ...state, settings: { ...state.settings, ...action.patch } };
      // (v5.0.0) contentPrefs changed → re-derive the lensed library from
      // the immutable raw documents (four-level content authority).
      if (action.patch && action.patch.contentPrefs && state.library.raw) {
        const lensed = lensLibrary(
          state.library.raw.documents,
          state.library.raw.order,
          action.patch.contentPrefs
        );
        next.library = { ...state.library, ...lensed };
      }
      return next;
    }

    case 'SETTINGS_UPDATE_PRAYER':
      return {
        ...state,
        settings: { ...state.settings, prayer: { ...state.settings.prayer, ...action.patch } },
      };

    case 'SETTINGS_UPDATE_MUSHAF_PREFS':
      return {
        ...state,
        settings: {
          ...state.settings,
          mushafPrefs: { ...state.settings.mushafPrefs, ...action.patch },
        },
      };

    case 'HISTORY_PUSH': {
      const entry = { itemId: action.itemId, categoryId: action.categoryId, ts: Date.now() };
      const filtered = state.history.filter((h) => h.itemId !== action.itemId);
      // (merged-plan item 2) the same tap stamps the adhkar last-position
      // slot — the set (category+item) the reader actually opened. Shaped
      // ids only; junk stamps nothing and history still records the tap.
      const itemId = typeof action.itemId === 'string' ? action.itemId : '';
      const categoryId = typeof action.categoryId === 'string' ? action.categoryId : '';
      const adhkar =
        itemId && itemId.length <= 128 && categoryId && categoryId.length <= 64
          ? { categoryId, itemId, ts: entry.ts }
          : (state.lastPosition?.adhkar ?? null);
      const lastPosition = { ...(state.lastPosition || {}), adhkar };
      return {
        ...state,
        history: [entry, ...filtered].slice(0, 50),
        lastPosition,
      };
    }

    case 'SEARCH_HISTORY_ADD': {
      const q = action.query.trim();
      if (!q) return state;
      const filtered = state.search.historyList.filter((s) => s !== q);
      return { ...state, search: { historyList: [q, ...filtered].slice(0, 10) } };
    }

    case 'SEARCH_HISTORY_CLEAR':
      return { ...state, search: { historyList: [] } };

    // (v4.5.2) The in-place content-manage mode (Library / Category):
    // enter to reorder, hide, re-target or edit items directly on the
    // surface that shows them. Transient by design (see initial state).
    case 'CONTENT_MANAGE_TOGGLE':
      return { ...state, ui: { ...state.ui, contentManage: !state.ui?.contentManage } };

    // (v5.10.6) recitation console overflow panel. Ephemeral like manage
    // mode (per-visit, never restored, never persisted).
    case 'RECITE_MORE_TOGGLE':
      return { ...state, ui: { ...state.ui, reciteMore: !state.ui?.reciteMore } };

    // (v5.12.0) player minimize. Ephemeral like manage mode — a reload
    // restores the full bar, which is the honest default.
    case 'PLAYER_MIN_TOGGLE':
      return { ...state, ui: { ...state.ui, playerMin: !state.ui?.playerMin } };

    case 'PLAYER_MIN_SET':
      if ((state.ui?.playerMin ?? false) === (action.on === true)) return state;
      return { ...state, ui: { ...state.ui, playerMin: action.on === true } };

    // (v5.17.15) floating counter window state (ephemeral, like minimize).
    case 'TASBIH_FLOAT_SET':
      // (C29e) deliberately NO same-value early return: the button's pressed
      // state is read from the live window (floatingCounter.isOpen()), which
      // can differ from this flag after a navigation reset it. The dispatch
      // after a tap must still produce a new state so the view repaints.
      return { ...state, ui: { ...state.ui, tasbihFloat: action.on === true } };

    // (v5.17.183, C15) the Meaning card's open flag (ephemeral ui, like
    // the float window) — the card is dismissible, never persisted.
    case 'TASBIH_MEANING_SET':
      if ((state.ui?.tasbihMeaningOpen ?? false) === (action.on === true)) return state;
      return { ...state, ui: { ...state.ui, tasbihMeaningOpen: action.on === true } };

    // (v5.12.0) mute mirror for the player chips (ephemeral, like minimize).
    case 'AUDIO_MUTED_SET':
      if ((state.ui?.audioMuted ?? false) === (action.on === true)) return state;
      return { ...state, ui: { ...state.ui, audioMuted: action.on === true } };

    case 'ONBOARDING_DISMISS':
      if (state.onboarding?.dismissed) return state;
      return { ...state, onboarding: { ...state.onboarding, dismissed: true } };

    // (v5.17.48) re-open the introduction from Settings: undismiss, clear
    // the seen-flags (a restart, not a resume) and release the position so
    // the wizard follows the first incomplete step again.
    case 'ONBOARDING_RESHOW': {
      const onboarding =
        state.onboarding && typeof state.onboarding === 'object' ? state.onboarding : {};
      if (onboarding.dismissed === false && state.ui?.onboardingStep == null) {
        const seen = onboarding.stepsSeen;
        if (!seen || (typeof seen === 'object' && Object.keys(seen).length === 0)) return state;
      }
      return {
        ...state,
        onboarding: { ...onboarding, dismissed: false, stepsSeen: {} },
        ui: { ...state.ui, onboardingStep: null },
      };
    }

    // (v5.17.48) wizard confirms (language, location-or-defaults, reciter)
    // + ephemeral position.
    case 'ONBOARDING_STEP_SEEN': {
      if (!CONFIRM_STEPS.includes(action.stepId)) return state;
      const seen = state.onboarding?.stepsSeen;
      const stepsSeen = seen && typeof seen === 'object' && !Array.isArray(seen) ? { ...seen } : {};
      if (stepsSeen[action.stepId] === true) return state;
      stepsSeen[action.stepId] = true;
      return { ...state, onboarding: { ...state.onboarding, stepsSeen } };
    }

    case 'ONBOARDING_STEP_SET': {
      const idx = action.index == null ? null : Math.floor(Number(action.index));
      const next = idx == null || !Number.isFinite(idx) || idx < 0 ? null : idx;
      if ((state.ui?.onboardingStep ?? null) === next) return state;
      return { ...state, ui: { ...state.ui, onboardingStep: next } };
    }

    case 'INSTALL_PROMPT_READY':
      if (state.install?.promptReady) return state;
      return { ...state, install: { ...state.install, promptReady: true } };

    case 'INSTALL_PROMPT_CLEAR':
      if (!state.install?.promptReady) return state;
      return { ...state, install: { ...state.install, promptReady: false } };

    // (v5.17.31) deferral: the offer hides but the stashed browser event
    // survives in rt (see app/installPrompt.js) for the re-offer path.
    case 'INSTALL_PROMPT_DEFER':
      if (!state.install?.promptReady) return state;
      return { ...state, install: { ...state.install, promptReady: false } };

    // (v5.17.31) re-offer after the deferral cooldown — a no-op when
    // already installed or already offering (idempotent like the rest).
    case 'INSTALL_PROMPT_REOFFER':
      if (state.install?.installed || state.install?.promptReady) return state;
      return { ...state, install: { ...state.install, promptReady: true } };

    // (v5.17.31) the dialog's own answer: accepted vs dismissed are
    // different facts (a dismissal stamps deferral memory in settings via
    // the handler; the reducer only records which one happened).
    case 'INSTALL_PROMPT_DONE': {
      const outcome =
        action.outcome === 'accepted' || action.outcome === 'dismissed' ? action.outcome : null;
      if (!outcome) return state;
      if (state.install?.outcome === outcome && !state.install?.promptReady) return state;
      return { ...state, install: { ...state.install, promptReady: false, outcome } };
    }

    // (v5.17.31) shell precache-complete signal from the service worker
    // (see app/triggers.js): the app shell is on-device. Ephemeral — it
    // describes this session's worker, re-announced every boot.
    case 'SHELL_OFFLINE_READY':
      if (state.install?.shellReady) return state;
      return { ...state, install: { ...state.install, shellReady: true } };

    case 'INSTALL_DONE':
      if (state.install?.installed) return state;
      return { ...state, install: { ...state.install, installed: true, promptReady: false } };

    case 'STATS_HEATMAP_MONTH_SHIFT': {
      // Keep the ref inside [current month - 11, current month] so the
      // heatmap browse back through a year of history but never into the
      // (empty) future.
      const base = action.baseRef; // 'YYYY-MM' of the current month
      const [by, bm] = base.split('-').map(Number);
      const [ry, rm] = (state.statsHeatmapRef || base).split('-').map(Number);
      // Work in 0-based months for the arithmetic, then back to 1-based.
      const shifted = ry * 12 + (rm - 1) + action.delta;
      const minY = by * 12 + (bm - 1) - 11;
      const maxY = by * 12 + (bm - 1);
      const clamped = Math.min(maxY, Math.max(minY, shifted));
      const ref = `${Math.floor(clamped / 12)}-${String((clamped % 12) + 1).padStart(2, '0')}`;
      if (ref === state.statsHeatmapRef) return state;
      return { ...state, statsHeatmapRef: ref };
    }

    case 'PRAYER_LOG_MONTH_SET': {
      // (v5.17.184, C16) same window rule as the stats heatmap: the ref
      // stays inside [current month - 11, current month]; null lands back
      // on the current month (Today); a malformed ref or base changes
      // nothing.
      const base = typeof action.baseRef === 'string' ? action.baseRef : '';
      if (!/^\d{4}-\d{2}$/.test(base)) return state;
      const [by, bm] = base.split('-').map(Number);
      if (!(by >= 2000 && by <= 2100 && bm >= 1 && bm <= 12)) return state;
      if (action.ref === null) {
        if (state.prayerLogMonthRef === null) return state;
        return { ...state, prayerLogMonthRef: null };
      }
      const raw = typeof action.ref === 'string' ? action.ref : '';
      if (!/^\d{4}-\d{2}$/.test(raw)) return state;
      const [ry, rm] = raw.split('-').map(Number);
      if (!(ry >= 2000 && ry <= 2100 && rm >= 1 && rm <= 12)) return state;
      const target = ry * 12 + (rm - 1);
      const minY = by * 12 + (bm - 1) - 11;
      const maxY = by * 12 + (bm - 1);
      const clamped = Math.min(maxY, Math.max(minY, target));
      const ref = `${Math.floor(clamped / 12)}-${String((clamped % 12) + 1).padStart(2, '0')}`;
      if (ref === state.prayerLogMonthRef) return state;
      return { ...state, prayerLogMonthRef: ref };
    }

    case 'RECITATION_SET_ACTIVE':
      // (v5.10.6) same-key writes are no-ops: the batched session mirror
      // re-sets an identical key every advance, and a redundant object
      // would force a render that changes nothing.
      if (state.recitingAyahKey === action.key) return state;
      return { ...state, recitingAyahKey: action.key };

    case 'LIBRARY_SET_INDEX':
      return { ...state, library: { ...state.library, itemIndex: action.itemIndex } };

    case 'LOAD_ERROR_SET': {
      // Immutable set/clear of one flag; a no-op when unchanged so repeated
      // success paths never spam re-renders.
      const was = !!state.loadErrors[action.key];
      if (was === !!action.failed) return state;
      const next = { ...state.loadErrors };
      if (action.failed) next[action.key] = true;
      else delete next[action.key];
      return { ...state, loadErrors: next };
    }

    case 'DATA_LOAD_RETRY': {
      // Clear the flag and ALWAYS bump a counter — the bump is what makes
      // the retry dispatch notify subscribers even when the flag was the
      // only change, which re-runs the ensure* fetch in stateSub.
      const next = { ...state.loadErrors };
      delete next[action.key];
      return { ...state, loadErrors: next, loadRetryCount: state.loadRetryCount + 1 };
    }

    case 'TICKER_NUDGE': {
      // (v5.2.77, BUG-01) ephemeral notify-only bump. New root reference
      // forces store notify + re-render; no persisted slice changes, so
      // _persistedChanged stays false and localStorage is never touched.
      // Never writes speech/player — tickers must not steal TTS state.
      return { ...state, tickerSeq: (state.tickerSeq || 0) + 1 };
    }

    // Gentle nudge (v3.25) — both actions write the DEVICE's own today and
    // ignore any action payload, so a forged dispatch cannot schedule,
    // rewind, or suppress future nudges. 'shown' is recorded by the app.js
    // effect the moment the card actually paints; dismiss also hides it
    // for the session (ephemeral, never persisted).
    case 'NUDGE_SHOWN': {
      const todayKey = dateKey(new Date());
      return {
        ...state,
        nudge: { ...(state.nudge || defaultNudgeState()), lastShownKey: todayKey },
      };
    }
    case 'NUDGE_DISMISS': {
      const todayKey = dateKey(new Date());
      return {
        ...state,
        nudge: {
          ...(state.nudge || defaultNudgeState()),
          lastShownKey: todayKey,
          // The persisted dismissed-day: "I said no today" is honored for
          // the whole day, reloads included — the ephemeral session flag
          // alone dies with the session and would re-show the card.
          lastDismissedKey: todayKey,
        },
        nudgeDismissed: true,
      };
    }

    // Data health (v3.26) — the export action stamps the DEVICE's own
    // Date.now() and ignores any payload, so a forged dispatch cannot
    // fake an older (or future) backup. The dry-run/storage reports are
    // session readouts: enum-guarded shapes, junk degrades to null.
    case 'BACKUP_EXPORTED': {
      return { ...state, backupMeta: { ...state.backupMeta, lastBackupAt: Date.now() } };
    }
    // (v5.2.53) rolling auto-snapshot stamp (keeps the manual stamp intact).
    // (v5.17.59, merged-plan item 12) the snapshot byte count rides along
    // for the shared summary card; junk degrades to null, never a throw.
    case 'BACKUP_AUTO_SAVED': {
      const n = Number(action.value);
      const bytes =
        action.value != null &&
        action.value !== '' &&
        Number.isFinite(n) &&
        n > 0 &&
        n <= 1073741824
          ? Math.floor(n)
          : null;
      return {
        ...state,
        backupMeta: {
          ...state.backupMeta,
          lastAutoBackupAt: Date.now(),
          lastAutoBackupBytes: bytes,
        },
      };
    }
    case 'DATA_HEALTH_STORAGE': {
      const s = action.value;
      const value =
        s && typeof s === 'object' && !Array.isArray(s)
          ? {
              unsupported: s.unsupported === true,
              usage: Number.isFinite(s.usage) && s.usage >= 0 ? s.usage : 0,
              quota: Number.isFinite(s.quota) && s.quota >= 0 ? s.quota : 0,
            }
          : null;
      return { ...state, dataHealth: { ...(state.dataHealth || {}), storage: value } };
    }
    case 'DATA_HEALTH_DRYRUN': {
      const r = action.value;
      const value =
        r && typeof r === 'object' && !Array.isArray(r) && typeof r.ok === 'boolean'
          ? {
              ok: r.ok,
              total: Number.isFinite(r.total) && r.total >= 0 ? r.total : 0,
              kept: Number.isFinite(r.kept) && r.kept >= 0 ? r.kept : 0,
              slices: r.slices && typeof r.slices === 'object' ? r.slices : {},
              at: Date.now(),
            }
          : null;
      return { ...state, dataHealth: { ...(state.dataHealth || {}), dryRun: value } };
    }

    // Prayer-alert reliability status (v3.20) — ephemeral, enum-guarded.
    // Dispatched by app.js's armPrayerTriggers() after it measures what the
    // current browser can actually do.
    case 'ALERT_TRIGGER_STATUS': {
      const modes = ['unknown', 'off', 'permission', 'tab', 'triggers'];
      const raw = action.status && typeof action.status === 'object' ? action.status : {};
      const mode = modes.includes(raw.mode) ? raw.mode : 'unknown';
      const countNum = Number(raw.count);
      const count =
        Number.isFinite(countNum) && countNum > 0 ? Math.min(64, Math.floor(countNum)) : 0;
      // (review v3.21): idempotent — arm passes run on every visibilitychange;
      // a fresh object for an unchanged status re-rendered the app for nothing.
      if (state.alertTriggerStatus.mode === mode && state.alertTriggerStatus.count === count) {
        return state;
      }
      return { ...state, alertTriggerStatus: { mode, count } };
    }

    case 'PRUNE_DANGLING_REFS': {
      // Remove favorites / collection entries whose item no longer exists in
      // the built index (e.g. after the v2.5 data dedupe removed double-
      // entries). Without this, collection counts keep counting dead ids and
      // backups carry them forever. No-ops when nothing dangles.
      // `favorites` holds custom-library ITEM IDS (toggleFavorite is dispatched
      // with an itemId); ayah references live in `ayahBookmarks` and are never
      // pruned here, so a seeded ayah ref in `favorites` dangles by definition.
      const valid = action.validIds;
      const favorites = state.favorites.filter((id) => valid.has(id));
      let collectionsChanged = false;
      const collections = state.collections.map((c) => {
        const items = c.items.filter((id) => valid.has(id));
        if (items.length !== c.items.length) {
          collectionsChanged = true;
          return { ...c, items };
        }
        return c;
      });
      if (favorites.length === state.favorites.length && !collectionsChanged) return state;
      return { ...state, favorites, collections };
    }

    case 'RESTORE_STATE': {
      const restored = {
        ...initialState(),
        ...sanitizeRestoredPayload(action.payload),
        // sanitizeSettings blocks the crafted-mushafPrefs XSS chain and keeps
        // partial/legacy backups from silently switching features off.
        settings: sanitizeSettings(action.payload?.settings),
        // Same defense as hydrate(): an imported backup is user-supplied
        // (or hand-editable) data and must never be trusted as pre-validated.
        customContent: normalizeCustomContentMap(action.payload.customContent),
        library: state.library,
        booted: true,
      };
      // (v5.0.0) a restored backup carries its own contentPrefs — re-apply
      // the lens over this session's raw documents so the restored
      // customizations render immediately.
      if (state.library.raw) {
        const lensed = lensLibrary(
          state.library.raw.documents,
          state.library.raw.order,
          prefsOf(restored)
        );
        restored.library = { ...state.library, ...lensed };
      }
      return restored;
    }

    case 'KIDS_EXIT': {
      // The hold and the parent gate both land here: the session arm goes and
      // the deliberate setting goes with it, so the next route is a normal one.
      return {
        ...state,
        kidsSession: false,
        kidsExited: true,
        settings: { ...state.settings, kidsMode: false },
      };
    }

    case 'RESET_ALL': {
      // (v5.0.0) reset wipes prefs — the lensed library returns to the
      // book exactly as bundled.
      const fresh = { ...initialState(), booted: true, library: state.library };
      if (state.library.raw) {
        const lensed = lensLibrary(state.library.raw.documents, state.library.raw.order, {});
        fresh.library = { ...state.library, ...lensed };
      }
      return fresh;
    }

    default:
      return undefined;
  }
}
