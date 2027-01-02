/**
 * app/handlers — feature-scoped controller modules. Each exports a
 * partial click-handler map (pure (dataset, element, event) functions);
 * app/events.js merges them into the single delegation table.
 */

import { rt } from '../../app/rt.js';
import { discardConfirmed, hideStaleBanner } from '../staleTab.js';
import { reminderFormHTML } from '../forms.js';
import { retryLibraryLoad } from '../net.js';
import { takeoverManualZoom } from '../autoFit.js';
import { clearTierCooldown, ensureQuranData, retryQuranMeta } from '../lazyData.js';
import { VIEWS } from '../../core/config.js';
import { t } from '../../core/i18n.js';
import { go } from '../../core/router.js';
import {
  DAILY_VERSE_PRESET_ID,
  JUMUAH_PRESET_ID,
  dailyVerseReminder,
  dayKey,
  hasPreset,
  jumuahNote,
} from '../../domain/reminderPresets.js';
import { actions, dryRunRestore, persistedSnapshot, store } from '../../core/state.js';
import { clampSliderNum } from '../inputs.js';
import { buildMushafSettingsPanel } from '../../views/tafsirPanel.js';
import { buildReciterPick } from './quranAudio.js';
import { verifyBackupFlow } from '../../services/dataHealth.js';
import * as surahPlayback from '../../services/surahPlayback.js';
import { setAudioMuted } from '../audioEngine.js';
import { moveHomePanel } from '../../domain/homePanels.js';
import { moveQuickTile } from '../../domain/quickTiles.js';
import { buildConfirm, buildTextPrompt } from '../../ui/menus.js';
import { closeModal, openModal } from '../../ui/modal.js';
import { showToast } from '../../ui/toast.js';
import * as backup from '../../services/backup.js';

export const clickHandlers = {
  'set-setting': (ds) => {
    // (v5.10.8) picking an ayah-by-ayah voice also selects its engine:
    // with the whole-surah default, a bare voice pick would otherwise
    // seem to do nothing on the next tap. Announced only on change.
    const flipMode =
      (ds.key === 'reciter' || ds.key === 'reciterB') &&
      store.getState().settings.reciteMode !== 'ayah';
    const explicitFocusChoice =
      ds.key === 'autoAdvanceFocus' ? { autoAdvanceFocusExplicit: true } : {};
    store.dispatch(
      actions.updateSettings({
        [ds.key]: ds.value,
        ...explicitFocusChoice,
        ...(flipMode ? { reciteMode: 'ayah' } : {}),
      })
    );
    if (flipMode) showToast(t('audio.voiceModeAyah', store.getState().settings.language));
    // Live-apply reciter voices to a running recitation session — otherwise
    // picking a new reciter mid-listen does nothing until the next manual
    // play (the "always the same reciter" complaint).
    if (surahPlayback.isActive()) {
      if (ds.key === 'reciter') {
        store.dispatch(actions.setSurahPlayback(surahPlayback.setReciter(ds.value)));
      } else if (ds.key === 'reciterB') {
        store.dispatch(actions.setSurahPlayback(surahPlayback.setReciterB(ds.value)));
      } else if (ds.key === 'reciterCompare') {
        const on = ds.value === true || ds.value === 'true';
        store.dispatch(actions.setSurahPlayback(surahPlayback.setCompare(on)));
      }
    }
    // Picks made inside the in-player voice picker re-render the picker in
    // place so the check marks follow the choice (the main view re-renders
    // behind the modal, never the modal itself).
    if (ds.refresh === 'recite-voice-open') {
      openModal(buildReciterPick(store.getState()), { labelledBy: 'modal-title-reciter' });
    }
  },

  // switching the mode off returns home with the full app restored.
  // Kids mode exit (fired by the 2s hold timer in events.js, never by tap):
  // switching the mode off returns home with the full app restored.
  'kids-exit': () => {
    store.dispatch(actions.kidsExit());
    showToast(t('kids.exitDone', store.getState().settings.language));
    go(VIEWS.HOME);
  },

  // (v5.14.0, V12b) parent-gate answer: the hold proved a press, this
  // proves a grown-up. Right → exit; wrong → stay (warm, never shaming).
  'kids-gate-answer': (ds) => {
    const lang = store.getState().settings.language;
    if (ds.correct === '1') {
      closeModal();
      store.dispatch(actions.kidsExit());
      showToast(t('kids.exitDone', lang));
      go(VIEWS.HOME);
    } else {
      showToast(t('kids.gateWrong', lang));
    }
  },

  // Home panel reorder: move one panel up/down in the saved order (the
  // domain starts from the book order when nothing is saved yet).
  'home-panel-move': (ds) => {
    if (!ds.id) return;
    const dir = Number(ds.dir) >= 0 ? 1 : -1;
    const next = moveHomePanel(store.getState().settings.homeOrder, ds.id, dir);
    store.dispatch(actions.updateSettings({ homeOrder: next }));
  },

  // (v5.2.54) quick-tile reorder/visibility: same pattern over the
  // effective tile order (usage-driven until customized). Moving writes
  // the explicit order, so the first manual move freezes the current
  // favorite-driven arrangement.
  'quick-tile-move': (ds) => {
    if (!ds.id) return;
    const dir = Number(ds.dir) >= 0 ? 1 : -1;
    const s = store.getState();
    const next = moveQuickTile(s.settings.quickOrder, s.tileVisits, ds.id, dir);
    store.dispatch(actions.updateSettings({ quickOrder: next }));
  },

  // App-wide progress profiles (family sharing): create via text prompt,
  // switch swaps the progress slices, delete needs confirm (and never the
  // active profile — the handler says so instead of stranding slices).
  'profile-create': () => {
    const lang = store.getState().settings.language;
    openModal(
      buildTextPrompt({
        title: t('settings.profileNewTitle', lang),
        placeholder: t('settings.profileNamePh', lang),
        confirmAction: 'submit-new-profile',
        lang,
      }),
      { labelledBy: 'modal-title-prompt' }
    );
  },

  'profile-switch': (ds) => {
    if (!ds.id) return;
    store.dispatch(actions.switchProfile(ds.id));
    showToast(t('settings.profileSwitched', store.getState().settings.language));
  },

  'profile-delete': (ds) => {
    if (!ds.id) return;
    const lang = store.getState().settings.language;
    if (ds.id === store.getState().activeProfile) {
      showToast(t('settings.profileDeleteActive', lang));
      return;
    }
    openModal(
      buildConfirm({
        message: t('settings.profileDeleteConfirm', lang),
        confirmAction: 'profile-delete-confirmed',
        confirmData: { id: ds.id },
        lang,
      })
    );
  },

  'profile-delete-confirmed': (ds) => {
    if (!ds.id) return;
    closeModal();
    store.dispatch(actions.deleteProfile(ds.id));
    showToast(t('settings.profileDeleted', store.getState().settings.language));
  },

  // (v5.17.226, C41) discarding a stale tab's kept work deletes the only
  // copy, so it is confirmed first and acknowledged after.
  'stale-discard-confirmed': (ds) => {
    if (!ds.id) return;
    discardConfirmed(ds.id);
  },

  /**
   * v4.1 — Retry a failed lazy-data tier. The reducer clears the failure
   * flag AND bumps a counter (guaranteeing a notify), so stateSub re-runs
   * the ensure* pass for the active view; the fetch guards were reset when
   * the tier failed, so the fetch actually re-fires. See
   * ui/emptyState.js#loadErrorStateHTML.
   *
   * (v4.3) the boot-time library tier has no ensure* pass in stateSub —
   * its retry re-runs the load pipeline directly instead.
   */
  'retry-load': (ds) => {
    if (ds.key === 'library') {
      retryLibraryLoad();
      return;
    }
    // (v5.4.0) the mutashabihat view's corpus tier: clear the flag AND
    // re-kick the lazy corpus loaders, or the retry button is a no-op.
    if (ds.key === 'quran-corpus') {
      retryQuranMeta();
      store.dispatch(actions.retryDataLoad('quran-corpus'));
      store.dispatch(actions.retryDataLoad('quran-surah'));
      ensureQuranData(store.getState());
      return;
    }
    // (2026-12-31) the grid's retry re-enters the one door: the index is already here, so
    // ensureMushafMeta fetches the grid and nothing else.
    if (ds.key === 'mushaf-lines') {
      clearTierCooldown(ds.key);
      store.dispatch(actions.retryDataLoad(ds.key));
      import('../lazyData.js').then(({ ensureMushafMeta }) => ensureMushafMeta());
      return;
    }
    clearTierCooldown(ds.key);
    if (typeof ds.key === 'string' && ds.key) store.dispatch(actions.retryDataLoad(ds.key));
  },

  'add-reminder': () => {
    const lang = store.getState().settings.language;
    openModal(reminderFormHTML(lang), { labelledBy: 'modal-title-reminder' });
  },

  // (v5.2.28) First-class clock settings behind the Settings toggles —
  // the scheduler reads them directly (services/notifications.js). The
  // one-tap presets above cover the same ground through generic
  // reminders/notes; these are the discoverable always-there path.
  'toggle-jumuah-reminder': () => {
    const cur = store.getState().settings.jumuahReminder || { enabled: false, time: '09:00' };
    store.dispatch(actions.updateSettings({ jumuahReminder: { ...cur, enabled: !cur.enabled } }));
  },

  'toggle-dailyverse-reminder': () => {
    const cur = store.getState().settings.dailyVerseNotification || {
      enabled: false,
      time: '08:00',
    };
    store.dispatch(
      actions.updateSettings({ dailyVerseNotification: { ...cur, enabled: !cur.enabled } })
    );
  },

  'toggle-zakatfitr-reminder': () => {
    const cur = store.getState().settings.zakatFitrReminder === true;
    store.dispatch(actions.updateSettings({ zakatFitrReminder: !cur }));
  },

  // (v5.17.188, C18) Adhkar window reminders — one toggle per window;
  // the lead select below is shared. The scheduler block lives in
  // services/notifications.js next to the other first-class settings.
  'toggle-adhkar-morning-reminder': () => {
    const cur = store.getState().settings.adhkarReminders || {
      morning: false,
      evening: false,
      lead: 30,
    };
    store.dispatch(actions.updateSettings({ adhkarReminders: { ...cur, morning: !cur.morning } }));
  },

  'toggle-adhkar-evening-reminder': () => {
    const cur = store.getState().settings.adhkarReminders || {
      morning: false,
      evening: false,
      lead: 30,
    };
    store.dispatch(actions.updateSettings({ adhkarReminders: { ...cur, evening: !cur.evening } }));
  },

  // (v5.2.0) One-tap notification presets on the existing scheduler —
  // Jumu'ah (recurring Friday calendar note) and daily verse (morning
  // reminder deep-linking home). Idempotent: re-tapping reports "already".
  'add-preset': (ds) => {
    const state = store.getState();
    const lang = state.settings.language;
    if (ds.preset === 'jumuah') {
      if (hasPreset(state.calendarNotes, JUMUAH_PRESET_ID)) {
        showToast(t('preset.exists', lang));
        return;
      }
      const note = jumuahNote(dayKey(new Date()), {
        title: t('preset.jumuahTitle', lang),
        body: t('preset.jumuahBody', lang),
      });
      if (!note) return;
      store.dispatch(actions.addCalendarNote(note));
      showToast(t('preset.added', lang));
      return;
    }
    if (ds.preset === 'dailyVerse') {
      if (hasPreset(state.reminders, DAILY_VERSE_PRESET_ID)) {
        showToast(t('preset.exists', lang));
        return;
      }
      const reminder = dailyVerseReminder({
        label: t('preset.dailyVerseLabel', lang),
        body: t('preset.dailyVerseBody', lang),
      });
      if (!reminder) return;
      store.dispatch(actions.addReminder(reminder));
      showToast(t('preset.added', lang));
    }
  },

  'delete-reminder': (ds) => {
    // (v4.2) a deleted fajr reminder is the exact failure mode the v3.4
    // walkthrough called "the worst kind of failure" — confirm destructive
    // deletes everywhere, not just collections.
    const lang = store.getState().settings.language;
    openModal(
      buildConfirm({
        message: t('reminder.deleteConfirm', lang),
        confirmAction: 'delete-reminder-confirmed',
        confirmData: { id: ds.id },
        lang,
      })
    );
  },

  'delete-reminder-confirmed': (ds) => {
    closeModal();
    store.dispatch(actions.deleteReminder(ds.id));
  },

  'import-backup-confirmed': () => {
    if (!rt.pendingImportPayload) {
      closeModal();
      return;
    }
    const payload = rt.pendingImportPayload;
    rt.pendingImportPayload = null;
    store.dispatch(actions.restoreState(payload));
    closeModal();
    showToast(t('backup.importDone', store.getState().settings.language));
    go(VIEWS.HOME);
  },

  'export-backup': async () => {
    const lang = store.getState().settings.language;
    const text = backup.backupFileText(persistedSnapshot(store.getState()));
    // (v5.2.53) save-back: a linked File System Access file wins (no more
    // duplicate downloads); a dead handle self-heals to the download path.
    try {
      const handle = await backup.loadBackupHandle();
      if (handle) {
        if (await backup.writeBackupToHandle(handle, text)) {
          store.dispatch(actions.markBackupExported());
          showToast(t('settings.backupFileSaved', lang));
          return;
        }
        await backup.clearBackupHandle();
      }
    } catch {
      /* fall through to the download path */
    }
    backup.downloadBackup(persistedSnapshot(store.getState()));
    // FIX (review v3.3 A10): the browser's download bar was the only
    // acknowledgment — an in-app toast matching every other action here.
    showToast(t('settings.backupExported', lang));
    // v3.26 data health: stamp the export (the reducer writes its own
    // device clock, ignoring any payload).
    store.dispatch(actions.markBackupExported());
  },

  // (v5.2.53) link a file for direct saves (Chromium File System Access).
  // The button only renders where supported, so this is picker-or-abort.
  'backup-link-file': async () => {
    const lang = store.getState().settings.language;
    const stamp = new Date().toISOString().slice(0, 10);
    const handle = await backup.pickBackupFile(`nur-al-dhikr-backup-${stamp}.json`);
    if (!handle) return;
    if (!(await backup.saveBackupHandle(handle))) return;
    const text = backup.backupFileText(persistedSnapshot(store.getState()));
    if (await backup.writeBackupToHandle(handle, text)) {
      store.dispatch(actions.markBackupExported());
      showToast(t('settings.backupFileSaved', lang));
    } else {
      await backup.clearBackupHandle();
      backup.downloadBackup(persistedSnapshot(store.getState()));
      showToast(t('settings.backupExported', store.getState().settings.language));
      store.dispatch(actions.markBackupExported());
    }
  },

  // (v5.2.53) restore the rolling auto-snapshot through the exact same
  // confirm gate as a file import (replaces everything — no undo).
  'restore-auto-backup': () => {
    const lang = store.getState().settings.language;
    const snap = backup.readAutoSnapshot();
    if (!snap?.backup?.data) {
      // (C72) A saved timestamp with nothing readable behind it used to be a
      // silent no-op: the person tapped Restore and nothing happened. The read
      // cannot tell a missing snapshot from an unreadable one, so the message
      // says only that it could not be opened, and points at the file path that
      // still works. It never claims the backup was deleted or that none exists.
      showToast(t('backup.autoUnreadable', lang));
      return;
    }
    const parsed = backup.parseBackup(JSON.stringify(snap.backup));
    if (!parsed.success) {
      showToast(
        t(
          parsed.code === backup.BACKUP_ERRORS.futureVersion
            ? 'backup.futureVersion'
            : 'common.error',
          lang
        )
      );
      return;
    }
    rt.pendingImportPayload = parsed.value;
    openModal(
      buildConfirm({
        message: t('backup.importConfirm', lang),
        confirmAction: 'import-backup-confirmed',
        lang,
        danger: true,
      }),
      { labelledBy: 'modal-title-confirm' }
    );
  },

  // v3.26 data health — the restore dry run: the same bytes an export
  // would produce, through the same sanitizer a restore applies, in a
  // pure sandboxed read. The result renders inline in the Data panel.
  'verify-backup': () => {
    // (2027-01-01) THE CHECK MUST LOOK AT THE THING IT NAMES. With no backup on this device the
    // screen still answered "Restore check passed - your backup would restore cleanly", because
    // the dry run measures the live state and never reads backupMeta. A reader pressed Verify,
    // read "passed" and never exported. The refusal uses the sentence the same panel already
    // shows when there is no export, so the two lines cannot disagree.
    const before = store.getState();
    const lang = before.settings.language;
    const out = verifyBackupFlow({
      meta: before.backupMeta,
      dryRun: () => dryRunRestore(persistedSnapshot(store.getState())),
    });
    if (!out.ran) {
      store.dispatch(actions.setDataHealthDryRun(null));
      showToast(t('settings.dataBackupNever', lang));
      return;
    }
    store.dispatch(actions.setDataHealthDryRun(out.report));
    showToast(
      t(
        out.verdict === 'clean'
          ? 'settings.dataVerifyClean'
          : out.verdict === 'lossy'
            ? 'settings.dataVerifyLossy'
            : 'settings.dataVerifyFailed',
        lang,
        out.report
      )
    );
  },

  'import-backup': () => {
    const input = document.getElementById('backup-file-input');
    input.value = '';
    input.click();
  },

  // (v5.2.29) Family plan sharing (B-5): export the khatma/daily-goal/
  // tasbih-target plan as a small JSON file; import applies a shared file
  // on top of this device's own data (PLAN_IMPORT merges plan keys only —
  // logs and history are never touched). Dynamic imports keep the pure
  // 80-line module out of the boot graph (shareCard precedent).
  'export-plan': async () => {
    const { buildPlan } = await import('../../domain/planExport.js');
    backup.downloadPlan(buildPlan(store.getState()));
    showToast(t('plan.exported', store.getState().settings.language));
  },

  'import-plan': () => {
    const input = document.getElementById('plan-file-input');
    if (!input) return;
    input.value = ''; // allow re-selecting the same file
    input.click();
  },

  'import-plan-confirmed': () => {
    if (!rt.pendingPlanPayload) {
      closeModal();
      return;
    }
    const plan = rt.pendingPlanPayload;
    rt.pendingPlanPayload = null;
    store.dispatch(actions.importPlan(plan));
    closeModal();
    showToast(t('plan.importDone', store.getState().settings.language));
  },

  'reset-all-data': () => {
    const lang = store.getState().settings.language;
    // (v5.17.239, B127) a reset is still allowed while the disk holds a newer
    // build's notes - refusing would be a hard lock if that build is not
    // available. But it must be informed and it must not be the one-tap confirm
    // every other reset uses: a reader who has just been told his notes are
    // safe would tap through it out of habit. Two steps, and the second one's
    // button says what it erases.
    if (store.storageFault?.cause === 'future') {
      openModal(
        buildConfirm({
          message: t('settings.resetConfirmFuture', lang),
          confirmAction: 'reset-all-future-step-two',
          lang,
        })
      );
      return;
    }
    openModal(
      buildConfirm({
        message: t('settings.resetConfirm', lang),
        confirmAction: 'confirm-reset-all',
        lang,
      })
    );
  },

  'reset-all-future-step-two': () => {
    const lang = store.getState().settings.language;
    openModal(
      buildConfirm({
        message: t('settings.resetConfirmFutureFinal', lang),
        confirmAction: 'confirm-reset-all',
        confirmLabel: t('settings.resetFutureErase', lang),
        lang,
      })
    );
  },

  'confirm-reset-all': async () => {
    store.dispatch(actions.resetAll());
    setAudioMuted(false);
    try {
      const module = await import('../drawer.js');
      await module.wipeAppDataForReset?.();
    } catch {
      /* state reset already landed; storage wipe is best-effort */
    }
    // (v5.17.239, B127) the fault described bytes that no longer exist: the app
    // must never explain notes it does not have, so the flag and the strip go
    // with the data.
    store.storageFault = null;
    hideStaleBanner();
    closeModal();
    go(VIEWS.HOME);
    // (2027-01-02) the wipe ends in a sentence rather than in a screen that
    // looks the same as before: the reader just destroyed everything and is
    // owed the confirmation that it happened and that the app is now as it was
    // on the first run.
    showToast(t('settings.resetDone', store.getState().settings.language));
  },
};

/** change registry (Blueprint D): { sel, run(ds, el, e) }. */
export const changeHandlers = [
  {
    sel: '[data-action="toggle-setting"]',
    run: (ds, el) => {
      store.dispatch(actions.updateSettings({ [ds.key]: el.checked }));
      // Live-apply the compare-mode preference to a running recitation
      // session (same as the set-setting click path below).
      if (ds.key === 'reciterCompare' && surahPlayback.isActive()) {
        store.dispatch(actions.setSurahPlayback(surahPlayback.setCompare(el.checked)));
      }
    },
  },
  {
    // (v5.2.28) first-class clock-setting times (Jumu'ah, daily verse) —
    // same clock-regex guard as the prayer quiet-hours arms in worship.js.
    sel: '[data-bind="jumuah-reminder-time"]',
    run: (ds, el) => {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(el.value)) return;
      const cur = store.getState().settings.jumuahReminder || { enabled: false, time: '09:00' };
      store.dispatch(actions.updateSettings({ jumuahReminder: { ...cur, time: el.value } }));
    },
  },
  {
    // (v5.17.188, C18) shared lead time for the adhkar window reminders —
    // the select only offers the four domain choices.
    sel: '[data-bind="adhkar-lead"]',
    run: (ds, el) => {
      const lead = Number(el.value);
      if (![0, 15, 30, 60].includes(lead)) return;
      const cur = store.getState().settings.adhkarReminders || {
        morning: false,
        evening: false,
        lead: 30,
      };
      store.dispatch(actions.updateSettings({ adhkarReminders: { ...cur, lead } }));
    },
  },
  {
    sel: '[data-bind="dailyverse-reminder-time"]',
    run: (ds, el) => {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(el.value)) return;
      const cur = store.getState().settings.dailyVerseNotification || {
        enabled: false,
        time: '08:00',
      };
      store.dispatch(
        actions.updateSettings({ dailyVerseNotification: { ...cur, time: el.value } })
      );
    },
  },
  {
    // Kids mode: entering navigates straight into the Kids home (the
    // parent hands the device over); leaving returns home.
    sel: '[data-action="toggle-kids-mode"]',
    run: (ds, el) => {
      const on = el.checked;
      store.dispatch(actions.updateSettings({ kidsMode: on }));
      go(on ? VIEWS.KIDS : VIEWS.HOME);
    },
  },
  {
    // Elderly one-tap mode: the class does the styling; enabling ALSO bumps
    // the two font scales + high contrast once (kept afterwards — the
    // sliders stay the source of truth, disabling only drops the class).
    sel: '[data-action="toggle-elder-mode"]',
    run: (ds, el) => {
      const on = el.checked;
      const patch = { elderMode: on };
      if (on) {
        const s = store.getState().settings;
        patch.fontScale = Math.max(Number(s.fontScale) || 1, 1.25);
        patch.arabicFontScale = Math.max(Number(s.arabicFontScale) || 1, 1.5);
        patch.highContrast = true;
      }
      store.dispatch(actions.updateSettings(patch));
    },
  },
  {
    sel: '[data-action="toggle-mushaf-pref"]',
    run: (ds, el) => {
      const inMushafSheet = Boolean(el.closest('.mushaf-sheet'));
      store.dispatch(actions.updateMushafPrefs({ [ds.key]: el.checked }));

      // Sheet switches do not change its structure. Preserve the native
      // checkbox node and focus; the store subscription updates the reader.
      if (inMushafSheet) return;

      // (2026-12-29) THE RE-OPEN MUST CARRY THE KEYBOARD WITH IT. The settings
      // panel is rebuilt on every switch so the rows that depend on a pref stay
      // current, and the rebuild replaces the node the keyboard user just
      // pressed: focus fell to <body>, so the next Tab started again from the top
      // of the document and a keyboard user could not operate the panel at all.
      // The overhaul-orthography sweep caught it as expect(toggle).toBeFocused()
      // on a switch whose box was checked and whose focus was "inactive".
      // openModal's focusSelector exists for exactly this - a re-opened surface
      // that keeps focus on the activating control - so name the same control in
      // the new panel. Keys are fixed identifiers; anything else gets no
      // selector rather than an escaping accident.
      const key = String(ds.key || '');
      openModal(buildMushafSettingsPanel(store.getState()), {
        labelledBy: 'modal-title-mushaf-settings',
        ...(/^[A-Za-z0-9_-]+$/.test(key)
          ? { focusSelector: `[data-action="toggle-mushaf-pref"][data-key="${key}"]` }
          : {}),
      });
    },
  },
  {
    sel: '[data-bind="mushaf-font-scale"]',
    run: (ds, el) => {
      store.dispatch(actions.updateMushafPrefs({ fontScale: clampSliderNum(el.value, 0.6, 2.2) }));
      // (v5.9.0) dragging the slider in fullscreen is a manual zoom:
      // take over from auto-fill so the thumb does what it says.
      takeoverManualZoom();
    },
  },
  {
    sel: '[data-bind="mushaf-line-spacing"]',
    run: (ds, el) => {
      store.dispatch(
        actions.updateMushafPrefs({ lineSpacing: clampSliderNum(el.value, 0.85, 1.3) })
      );
    },
  },
  {
    sel: '[data-bind="dailyGoal"]',
    run: (ds, el) => {
      store.dispatch(
        actions.updateSettings({ dailyGoal: Math.max(1, parseInt(el.value, 10) || 100) })
      );
    },
  },
  {
    sel: '[data-action="toggle-reminder"]',
    run: (ds, el) => {
      store.dispatch(actions.updateReminder(ds.id, { enabled: el.checked }));
    },
  },
  {
    // Home panel visibility: the checkbox means VISIBLE (unchecked hides).
    // (v5.17.136) It now also DOES the visible part. resolveHomePanels() only
    // puts a panel on Home if it is in the saved order, and the order was only
    // ever written by the up/down buttons — moveHomePanel() materialises the
    // whole book order as a side effect. So unticking the hide box changed
    // `hiddenHome` and nothing appeared: a control labelled with the panel it
    // governs, silently doing nothing, for all nine optional panels. Unticking
    // now also appends the panel to the order and ticking removes it, so the
    // checkbox and the saved order cannot disagree.
    sel: '[data-action="home-panel-toggle"]',
    run: (ds, el) => {
      const id = String(ds.id || '');
      if (!id) return;
      const settings = store.getState().settings;
      const hidden = { ...(settings.hiddenHome || {}) };
      const order = Array.isArray(settings.homeOrder) ? [...settings.homeOrder] : [];
      if (el.checked) {
        delete hidden[id];
        if (!order.includes(id)) order.push(id);
      } else {
        hidden[id] = true;
        const at = order.indexOf(id);
        if (at >= 0) order.splice(at, 1);
      }
      store.dispatch(actions.updateSettings({ hiddenHome: hidden, homeOrder: order }));
    },
  },
  {
    // (v5.2.54) quick-tile visibility: same VISIBLE-checkbox contract.
    sel: '[data-action="quick-tile-toggle"]',
    run: (ds, el) => {
      const id = String(ds.id || '');
      const hidden = { ...(store.getState().settings.hiddenQuick || {}) };
      if (el.checked) delete hidden[id];
      else hidden[id] = true;
      store.dispatch(actions.updateSettings({ hiddenQuick: hidden }));
    },
  },
];

/** input registry (Blueprint D): { sel, run(ds, el, e) }. */
export const inputHandlers = [
  {
    sel: '[data-bind="fontScale"]',
    run: (ds, el) => {
      store.dispatch(actions.updateSettings({ fontScale: parseFloat(el.value) }));
    },
  },
  {
    sel: '[data-bind="arabicFontScale"]',
    run: (ds, el) => {
      store.dispatch(actions.updateSettings({ arabicFontScale: parseFloat(el.value) }));
    },
  },
];
