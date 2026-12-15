/**
 * app/handlers/offline.js — offline-library controls (v5.3.0). Thin
 * click handlers over app/offlineJobs.js; progress + completion live in
 * the store so the view renders reactively.
 */

import { t } from '../../core/i18n.js';
import { actions, store } from '../../core/state.js';
import { showToast } from '../../ui/toast.js';
import {
  runOfflineBatch,
  stopOfflineBatch,
  clearTextCache,
  clearStudyData,
  maybeAutoDownloadEssentials,
  hadithBookCachedBytes,
  removeHadithBook,
  ensureOfflineQuota,
} from '../offlineJobs.js';
import { OFFLINE_GROUP_IDS, hadithBookJob, hadithBookOfflineStatus } from '../../domain/offline.js';
import { refreshHadithOfflineProbe, clearConfirmedByProbe } from '../offlineProbe.js';
import { formatBytes, pickLocale } from '../../core/utils.js';
import { buildConfirm } from '../../ui/menus.js';
import { closeModal, openModal } from '../../ui/modal.js';
import { applyAudioCacheCapFromSettings, enforceAudioCacheCap } from '../../services/audioStore.js';

/**
 * (C59) the confirmation copy for removing one book: priced when the cached
 * responses carried a length, and unpriced when they did not. Missing length
 * metadata is not evidence that there is nothing to free, so the unpriced copy
 * says the downloaded text goes and never names a size.
 */
export function removeBookConfirmMessage(bytes, lang, bookName) {
  const size = bytes > 0 ? formatBytes(bytes) : null;
  return t(size ? 'offline.removeBookConfirm' : 'offline.removeBookConfirmNoSize', lang, {
    book: bookName,
    size,
  });
}

/**
 * (C59) may this book's download be removed? The same decision the badge and
 * the control use: a book the caches hold is removable even when its stored row
 * is missing, and a book the cache no longer holds is not offered removal at
 * all. A batch in flight owns the cache and the rows, so it says no as well.
 */
export function canRemoveBook(state, bookId) {
  const books = state?.hadith?.index?.books || [];
  const book = books.find((b) => b?.id === bookId);
  if (!book || book.bundled === true) return false;
  if (state?.offlineJobs?.running) return false;
  return (
    hadithBookOfflineStatus(book, {
      offline: state?.settings?.offline,
      probe: state?.hadithOfflineBooks,
    }) === 'ready'
  );
}

export const clickHandlers = {
  'offline-download-all': () => {
    runOfflineBatch([...OFFLINE_GROUP_IDS]);
  },

  'offline-download-group': (ds) => {
    const id = String(ds.group || '');
    if (OFFLINE_GROUP_IDS.includes(id)) runOfflineBatch([id]);
  },

  // (v5.17.221, C38) one hadith book through the same runner. The id must
  // be in the loaded catalog; anything else starts nothing.
  'offline-download-book': (ds) => {
    const job = hadithBookJob(store.getState().hadith?.index?.books, String(ds.bookId || ''));
    // (C59) the badge follows the cache once the download finishes, without
    // leaving the page: one re-read, not a poller.
    if (job) void runOfflineBatch([job]).then(() => refreshHadithOfflineProbe());
  },

  'offline-stop': () => {
    stopOfflineBatch();
  },

  // (v5.17.251, C45) remove ONE hadith book, the way C38 added it. Shown only
  // for a book that is downloaded. The confirmation names the book and the
  // room, says what stays, and the action itself deletes only that book's own
  // cached text — never notes, bookmarks, highlights or the reading position,
  // which live in the persisted state payload, not in the cache entry.
  'offline-remove-book': async (ds) => {
    const state = store.getState();
    const lang = state.settings.language;
    const bookId = String(ds.bookId || '');
    const book = (state.hadith?.index?.books || []).find((b) => b?.id === bookId);
    // (condition 3) a book that is not on the device is a no-op with no dialog,
    // not an error. (C59) "on the device" is the same decision the badge makes,
    // so a present book whose stored row is missing is still removable, and a
    // book the cache no longer holds is not offered removal at all.
    if (!canRemoveBook(state, bookId)) return;
    const name = book ? pickLocale(book.name || { en: bookId }, lang) : bookId;
    const bytes = await hadithBookCachedBytes(bookId);
    openModal(
      buildConfirm({
        message: removeBookConfirmMessage(bytes, lang, name),
        confirmAction: 'offline-remove-book-confirm',
        confirmData: { bookId },
        confirmLabel: t('offline.removeBook', lang),
        lang,
      }),
      { labelledBy: 'modal-title-confirm' }
    );
  },

  'offline-remove-book-confirm': async (ds) => {
    const lang = store.getState().settings.language;
    const bookId = String(ds.bookId || '');
    closeModal();
    const book = (store.getState().hadith?.index?.books || []).find((b) => b?.id === bookId);
    const name = book ? pickLocale(book.name || { en: bookId }, lang) : bookId;
    const res = await removeHadithBook(bookId);
    if (!res.removed) return;
    // (C59) the badge drops back to on-demand without leaving the page.
    void refreshHadithOfflineProbe();
    const size = res.bytes > 0 ? formatBytes(res.bytes) : null;
    showToast(
      t(size ? 'offline.removeBookDone' : 'offline.removeBookDoneNoSize', lang, {
        book: name,
        size,
      })
    );
    await ensureOfflineQuota();
  },

  // (v5.17.2, audit F-04) explicit "clear downloaded study data" budget:
  // text corpora only — audio and settings survive.
  'offline-clear-study': async () => {
    const lang = store.getState().settings.language;
    const { fresh } = await clearStudyData();
    // (C75) The sentence may only claim the files are gone when the fresh
    // check actually found nothing present. A check that could not run, or
    // that still sees files, says so instead of claiming a clean device.
    showToast(
      t(
        clearConfirmedByProbe(fresh) ? 'offline.clearStudyDone' : 'offline.clearStudyUnconfirmed',
        lang
      )
    );
  },

  // Request persistent storage when the browser exposes the Storage API.
  // This does not guarantee unlimited storage: it only asks the browser to
  // keep the origin out of best-effort eviction where supported. The result
  // is reported honestly so the user knows whether the request was granted.
  'offline-request-persistence': async () => {
    const lang = store.getState().settings.language;
    try {
      const storage = navigator?.storage;
      if (!storage?.persist || !storage?.persisted) {
        showToast(t('offline.persistenceUnsupported', lang));
        return;
      }
      const already = await storage.persisted();
      if (already) {
        showToast(t('offline.persistenceAlready', lang));
        return;
      }
      const granted = await storage.persist();
      showToast(t(granted ? 'offline.persistenceGranted' : 'offline.persistenceDeclined', lang), {
        duration: 6000,
        assertive: granted !== true,
      });
    } catch (err) {
      console.warn('[offline] persistent storage request failed', err);
      showToast(t('offline.persistenceDeclined', lang), { duration: 6000, assertive: true });
    }
  },
};

export const changeHandlers = [
  {
    // (v5.17.17) BOTH storage switches live here, not in clickHandlers, and
    // that placement is the whole bug. The delegated click listener calls
    // e.preventDefault() before dispatching (events.js:529) so links and
    // buttons behave — but on a checkbox preventDefault CANCELS the native
    // state toggle. The handler then read target.checked BEFORE the toggle,
    // dispatched it straight back, and the switch sat there doing nothing.
    // Shipped broken: "Store downloads compressed" never worked. A checkbox
    // belongs to the change pipeline, which reads el.checked after the fact.
    sel: '[data-action="offline-toggle-compressed"]',
    run: async (ds, el) => {
      const on = el.checked === true;
      const lang = store.getState().settings.language;
      store.dispatch(actions.updateSettings({ compressedDownloads: on }));
      await clearTextCache();
      store.dispatch(actions.updateSettings({ offline: {} }));
      showToast(t(on ? 'offline.compressedOn' : 'offline.compressedOff', lang));
    },
  },
  {
    // Opt out of the automatic essentials download. Turning it back on
    // starts the batch immediately — a reader who re-enables it should not
    // wait a whole boot cycle for nothing to happen.
    sel: '[data-action="offline-toggle-essentials-auto"]',
    run: async (ds, el) => {
      const on = el.checked === true;
      const lang = store.getState().settings.language;
      store.dispatch(actions.updateSettings({ offlineEssentialsAuto: on }));
      if (!on) {
        showToast(t('offline.essentialsOff', lang));
        return;
      }
      const outcome = maybeAutoDownloadEssentials();
      // 'complete' or a live batch means there is nothing left to fetch, so
      // saying "automatic download is off" here would be a lie.
      if (outcome !== 'started') showToast(t('offline.essentialsAlready', lang));
    },
  },
  {
    // (v5.14.0, V10b) audio-budget slider (50–500 MiB): persist, apply to
    // the live IDB cap, and evict down to it — never silently over budget.
    sel: '[data-bind="audio-cache-limit"]',
    run: (ds, el) => {
      const v = Math.min(500, Math.max(50, Math.round(Number(el.value) || 200)));
      store.dispatch(actions.setAudioPrefs({ audioCacheMB: v }));
      try {
        applyAudioCacheCapFromSettings(store.getState().settings);
        enforceAudioCacheCap();
      } catch {
        /* cap applies on next save; the pref already landed */
      }
    },
  },
];
