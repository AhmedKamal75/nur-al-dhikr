/**
 * app/handlers/journal.js (v4.4)
 * Feature-scoped controller module for the private journal (duas +
 * weekly reflections), the printable memorization certificate, and the
 * mutashabihat (look-alike ayat) drill. Pure (dataset) functions merged
 * into the single delegation table by app/events.js.
 */

import { t } from '../../core/i18n.js';
import { actions, store } from '../../core/state.js';
import { replaceGo } from '../../core/router.js';
import { VIEWS } from '../../core/config.js';
import { vibrate } from '../../core/utils.js';
import { localDayKey } from '../../domain/duaJournal.js';
import { buildWritingExport } from '../../domain/writingExport.js';
import { buildDrillRound, buildSimilarPairs } from '../../domain/mutashabihat.js';
import { showToast } from '../../ui/toast.js';

/** Read the journal textarea for `bind` and clear it after a successful
 *  save — the panel re-renders with the new entry, so a stale value in the
 *  box would look like the save silently failed. */
function takeTextareaValue(bind) {
  const el = document.querySelector(`[data-bind="${bind}"]`);
  if (!el) return '';
  const value = el.value.trim();
  el.value = '';
  return value;
}

/** (v5.17.194, C26) "Export my writing": one plain-text file of everything
 *  the person wrote (journal duas + reflections, ayah/hadith/calendar notes).
 *  Existing download path (blob + anchor): no server, no new storage. */
async function downloadWritingExport() {
  // Surah and book names live in lazily-loaded metadata that is null at boot
  // when the person comes straight from Settings. Load what the file needs
  // (only when there are such notes); on failure the file falls back to the
  // bare "Surah 2, ayah 255" reference instead of blocking the export.
  const pre = store.getState();
  const loads = [];
  if (Object.keys(pre.ayahNotes || {}).length && !pre.quran?.meta) {
    loads.push(import('../lazyData.js').then((m) => m.ensureQuranMeta()));
  }
  if (Object.keys(pre.hadithNotes || {}).length && !pre.hadith?.index) {
    loads.push(import('../hadithData.js').then((m) => m.ensureHadithIndex()));
  }
  if (loads.length) await Promise.allSettled(loads);
  const state = store.getState();
  const lang = state.settings.language;
  const out = buildWritingExport(state, lang);
  if (out.empty) {
    showToast(t('writing.exportEmpty', lang));
    return;
  }
  const blob = new Blob([out.text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nur-al-dhikr-writing-${localDayKey(Date.now())}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Click entry: an unexpected throw becomes a toast, never an unhandled
 *  rejection. */
function runWritingExport() {
  downloadWritingExport().catch((err) => {
    console.error('[export] writing export failed', err);
    showToast(t('writing.exportFailed', store.getState().settings.language));
  });
}

/* ---------------- In-place edit + pagination (v5.2.49) ---------------- */
// Edit mode rides on `?edit=<id>` (no new state — Back exits it, reloads
// never resurrect a half-typed draft). Paging rides on `?page=` via
// replaceGo, the same no-history-spam discipline as the search box.

/** Params for a journal replace-navigation: current tab + filter kept. */
function journalNavParams(extra = {}) {
  // (C70) Journal navigation carries the tab and the page and nothing else. The
  // filter is transient view state, so it is never a link or navigation
  // parameter: it survives paging because the state does, not because it was
  // copied into the next address.
  const params = store.getState().activeParams || {};
  const tab = params.tab === 'reflections' ? 'reflections' : null;
  return { ...(tab ? { tab } : {}), ...extra };
}

export const clickHandlers = {
  // (C61) clear the My-notes filter: back to the full list, focus kept in the
  // search field so a reader can type again without hunting for it.
  'notes-search-clear': () => {
    store.dispatch(actions.setNotesQuery(''));
    requestAnimationFrame(() => {
      const input = document.getElementById('notes-search-input');
      if (input) input.focus();
    });
  },
  /* ---------------- Dua journal ---------------- */

  'dua-save': () => {
    const text = takeTextareaValue('dua-text');
    if (!text) {
      showToast(t('journal.duaEmptyInput', store.getState().settings.language));
      return;
    }
    store.dispatch(actions.addDua(text));
    const state = store.getState();
    if (state.settings.hapticsEnabled) vibrate(10);
    showToast(t('journal.duaSaved', state.settings.language));
  },

  'dua-toggle-answered': (ds) => {
    if (!ds.id) return;
    store.dispatch(actions.toggleDuaAnswered(ds.id));
    const state = store.getState();
    if (state.settings.hapticsEnabled) vibrate(8);
  },

  'dua-remove': (ds) => {
    if (!ds.id) return;
    store.dispatch(actions.removeDua(ds.id));
  },

  'journal-edit-open': (ds) => {
    if (!ds.id) return;
    replaceGo(VIEWS.JOURNAL, journalNavParams({ edit: ds.id }));
  },

  'journal-edit-cancel': () => {
    replaceGo(VIEWS.JOURNAL, journalNavParams());
  },

  'journal-page': (ds) => {
    const page = Math.max(1, Math.floor(Number(ds.page)) || 1);
    replaceGo(VIEWS.JOURNAL, journalNavParams(page > 1 ? { page: String(page) } : {}));
  },

  'dua-edit-save': () => {
    const state = store.getState();
    const lang = state.settings.language;
    const id = state.activeParams?.edit;
    const entry = Array.isArray(state.duaJournal)
      ? state.duaJournal.find((e) => e && e.id === id)
      : null;
    if (!entry) return;
    const el = document.querySelector('[data-bind="journal-edit-text"]');
    const text = String(el?.value || '').trim();
    if (!text) {
      showToast(t('journal.duaEmptyInput', lang));
      return;
    }
    store.dispatch(actions.editDua(id, text));
    replaceGo(VIEWS.JOURNAL, journalNavParams());
    const after = store.getState();
    if (after.settings.hapticsEnabled) vibrate(10);
    showToast(t('journal.duaSaved', after.settings.language));
  },

  /* ---------------- Weekly reflections ---------------- */

  'reflection-save': (ds) => {
    const text = takeTextareaValue('reflection-text');
    if (!text) {
      showToast(t('journal.reflectionEmptyInput', store.getState().settings.language));
      return;
    }
    store.dispatch(actions.addReflection(text, ds.week || '', ds.prompt || ''));
    showToast(t('journal.reflectionSaved', store.getState().settings.language));
  },

  'reflection-remove': (ds) => {
    if (!ds.id) return;
    store.dispatch(actions.removeReflection(ds.id));
  },

  'reflection-edit-save': () => {
    const state = store.getState();
    const lang = state.settings.language;
    const id = state.activeParams?.edit;
    const entry = Array.isArray(state.reflections)
      ? state.reflections.find((e) => e && e.id === id)
      : null;
    if (!entry) return;
    const el = document.querySelector('[data-bind="journal-edit-text"]');
    const text = String(el?.value || '').trim();
    if (!text) {
      showToast(t('journal.reflectionEmptyInput', lang));
      return;
    }
    store.dispatch(actions.editReflection(id, text));
    replaceGo(VIEWS.JOURNAL, journalNavParams());
    const after = store.getState();
    if (after.settings.hapticsEnabled) vibrate(10);
    showToast(t('journal.reflectionSaved', after.settings.language));
  },

  // The journal's link and the Settings > Data button hand out the SAME file.
  'journal-export': () => {
    runWritingExport();
  },
  'export-writing': () => {
    runWritingExport();
  },

  /* ---------------- Certificate ---------------- */

  'certificate-print': () => {
    window.print();
  },

  /* ---------------- Mutashabihat drill ---------------- */

  'mutashabihat-pick': (ds) => {
    const state = store.getState();
    const picked = parseInt(ds.surah, 10);
    if (!Number.isFinite(picked)) return;
    const pairs = buildSimilarPairs(state.quran.surahs);
    if (!pairs.length) return;
    const seed = state.mutashabihat.seed ?? null;
    const names = {};
    for (let i = 1; i <= 114; i++) {
      const meta = state.quran.meta?.surahs?.find((s) => s.number === i);
      names[i] = meta ? meta.nameTransliteration || meta.nameEn : `Surah ${i}`;
    }
    const round = buildDrillRound(pairs, { seed, surahNames: names });
    if (!round) return;
    const right = picked === round.answer;
    store.dispatch(
      actions.updateMutashabihat({
        seed,
        picked,
        reveal: true,
        right: state.mutashabihat.right + (right ? 1 : 0),
        wrong: state.mutashabihat.wrong + (right ? 0 : 1),
      })
    );
    const after = store.getState();
    if (after.settings.hapticsEnabled) vibrate(right ? 12 : [10, 40, 10]);
  },

  'mutashabihat-next': () => {
    const state = store.getState();
    // Next round = new seed (today's base + a salt so consecutive taps
    // always move on), verdict cleared, selection cleared.
    const salt = (state.mutashabihat.salt ?? 0) + 1;
    const d = new Date();
    const seed = d.getFullYear() + (d.getMonth() + 1) * 31 + d.getDate() * 7 + salt;
    store.dispatch(
      actions.updateMutashabihat({
        seed,
        salt,
        picked: null,
        reveal: false,
      })
    );
  },

  // (v5.2.75, UP-09) drill pool switch: all pairs vs. pairs touching
  // ayahs with recorded lapses. A fresh seed starts the new pool's deck.
  'mutashabihat-pool': (ds) => {
    const pool = ds.pool === 'lapsed' ? 'lapsed' : 'all';
    store.dispatch(
      actions.updateMutashabihat({
        pool,
        seed: Date.now() % 100000,
        picked: null,
        reveal: false,
      })
    );
  },
};
