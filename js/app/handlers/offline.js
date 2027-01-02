/**
 * app/handlers/offline.js — offline-library controls (v5.3.0). Thin
 * click handlers over app/offlineJobs.js; progress + completion live in
 * the store so the view renders reactively.
 */

import { t } from '../../core/i18n.js';
import { fileCount } from '../../core/i18n/plural.js';
import { actions, store } from '../../core/state.js';
import { showToast } from '../../ui/toast.js';
import {
  acquireDataCacheClaim,
  dataCacheClaimOwner,
  refusalMessageKey,
  releaseDataCacheClaim,
  runOfflineBatch,
  stopOfflineBatch,
  clearStudyData,
  maybeAutoDownloadEssentials,
  hadithBookCachedBytes,
  removeHadithBook,
  mushafFontsCachedBytes,
  removeMushafFonts,
  ensureOfflineQuota,
} from '../offlineJobs.js';
import { OFFLINE_GROUP_IDS, hadithBookJob, hadithBookOfflineStatus } from '../../domain/offline.js';
import { isDataCacheName } from '../dataCache.js';
import { buildConfirm } from '../../ui/menus.js';
import { closeModal, openModal } from '../../ui/modal.js';
import {
  refreshHadithOfflineProbe,
  clearConfirmedByProbe,
  probeOfflineGroups,
} from '../offlineProbe.js';
import { formatBytes, pickLocale } from '../../core/utils.js';
import { applyAudioCacheCapFromSettings, enforceAudioCacheCap } from '../../services/audioStore.js';
import { traceAsync } from '../../core/methodTrace.js';

/**
 * (C59) the confirmation copy for removing one book: priced when the cached
 * responses carried a length, and unpriced when they did not. Missing length
 * metadata is not evidence that there is nothing to free, so the unpriced copy
 * says the downloaded text goes and never names a size.
 */
/**
 * (2026-12-30) The same shape as the book copy, for the faces: priced when the
 * cached responses carried a length, unpriced when they did not.
 */
export function removeFontsConfirmMessage(bytes, lang) {
  const size = bytes > 0 ? formatBytes(bytes, lang) : null;
  return t(size ? 'offline.removeFontsConfirm' : 'offline.removeFontsConfirmNoSize', lang, {
    size,
  });
}

export function removeBookConfirmMessage(bytes, lang, bookName) {
  const size = bytes > 0 ? formatBytes(bytes, lang) : null;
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

/**
 * (C76) What a storage-mode flip should do, from three facts: the value the
 * switch now carries, the value the app is actually in, and whether anything
 * is downloaded to lose. Pure and exported so the decision table is testable
 * without a DOM.
 *   'noop'    - the switch carries the mode the app is already in.
 *   'apply'   - a real change with nothing on the device to clear.
 *   'confirm' - a real change that will clear downloaded text, or a probe that
 *               could not tell. An unavailable check is not evidence that
 *               nothing is downloaded, so it asks (the C75 rule).
 */
export function compressedModeDecision({ on, current, downloaded }) {
  if (on === current) return 'noop';
  return downloaded === false ? 'apply' : 'confirm';
}

/**
 * (C77) What a tap on "clear downloaded study data" should do, from two facts:
 * whether the probe found text to lose, and whether a download batch owns the
 * cache right now. Pure and exported so the table is testable without a DOM.
 *   'noop'    - nothing is downloaded, or a batch is running: do nothing and
 *               make no claim. A probe that found nothing is the only evidence
 *               that allows that, so an unavailable Cache API is not 'noop'.
 *   'confirm' - there is text to lose, or the probe could not tell: ask first.
 */
export function clearStudyDecision({ downloaded, running }) {
  if (running === true) return 'noop';
  return downloaded === false ? 'noop' : 'confirm';
}

/**
 * Is there downloaded study text to lose? true, false, or null when unknown.
 *
 * (C78) The cache rule comes from app/dataCache.js, the same one the clear and
 * the enumeration use. This function decides whether to warn before destroying
 * the reader's files, so it is the last place that should hold a private copy:
 * its own regex was unanchored, and a name the clear would not delete could have
 * asked for a confirmation about files the clear could not touch.
 */
export async function downloadedTextPresent() {
  try {
    if (typeof caches === 'undefined') return null;
    const keys = await caches.keys();
    for (const key of keys) {
      if (!isDataCacheName(key)) continue;
      const cache = await caches.open(key);
      if ((await cache.keys()).length > 0) return true;
    }
    return false;
  } catch {
    return null;
  }
}

/**
 * The flip itself.
 *
 * (C78) It clears the same corpus the clear button clears, so it goes through
 * clearStudyData rather than repeating half of it: that call drops the cache and
 * the rows, refreshes the storage meter, and re-reads the caches when the Offline
 * view is on screen. Doing the first two by hand is what left the screen
 * describing the cache it had just deleted, with a row still saying "Downloaded"
 * for files that were gone. The mode is written before the clear so the new
 * mode's own bookkeeping is in place when the measurement is retaken.
 */
export async function applyCompressedMode(on, lang) {
  // (5.17.289) Take the claim before writing the mode. The flip is destructive,
  // and writing the mode first meant a refused clear left the reader in the new
  // mode with the old-encoding bytes still on disk and a success sentence over
  // the top. Holding the claim first means the mode and the switch are only ever
  // changed when the clear that goes with them can actually run.
  const claim = acquireDataCacheClaim('clear');
  if (!claim) {
    const key = refusalMessageKey(dataCacheClaimOwner(), 'clear');
    if (key) showToast(t(key, lang));
    return { refused: dataCacheClaimOwner() };
  }
  try {
    store.dispatch(actions.updateSettings({ compressedDownloads: on }));
    await clearStudyData(claim);
    showToast(t(on ? 'offline.compressedOn' : 'offline.compressedOff', lang));
    return { ok: true };
  } finally {
    releaseDataCacheClaim(claim);
  }
}

/**
 * (5.17.288) A tapped download that is refused says so. The automatic essentials
 * batch goes through runOfflineBatch directly and stays silent, because it will
 * retry on its next eligible boot and the reader never asked for it.
 */
function startBatch(groupIds) {
  // (5.17.396) A download is the slowest thing in the app and the one the reader
  // most wants a number for: one line per batch, with how long it took, on the
  // same stream as everything else.
  void traceAsync('offline.batch', { groups: groupIds.length }, () =>
    runOfflineBatch(groupIds)
  ).then((result) => {
    if (result?.refused) {
      const key = refusalMessageKey(result.refused, 'batch');
      if (key) showToast(t(key, store.getState().settings.language));
    }
  });
}

export const clickHandlers = {
  'offline-download-all': () => {
    startBatch([...OFFLINE_GROUP_IDS]);
  },

  'offline-download-group': (ds) => {
    const id = String(ds.group || '');
    if (OFFLINE_GROUP_IDS.includes(id)) startBatch([id]);
  },

  // (v5.17.221, C38) one hadith book through the same runner. The id must
  // be in the loaded catalog; anything else starts nothing.
  'offline-download-book': (ds) => {
    const job = hadithBookJob(store.getState().hadith?.index?.books, String(ds.bookId || ''));
    // (C59) the badge follows the cache once the download finishes, without
    // leaving the page: one re-read, not a poller.
    if (job) {
      void runOfflineBatch([job]).then((result) => {
        if (result?.refused) {
          showToast(
            t(refusalMessageKey(result.refused, 'batch'), store.getState().settings.language)
          );
          return;
        }
        refreshHadithOfflineProbe();
      });
    }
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
    const size = res.bytes > 0 ? formatBytes(res.bytes, lang) : null;
    showToast(
      t(size ? 'offline.removeBookDone' : 'offline.removeBookDoneNoSize', lang, {
        book: name,
        size,
      })
    );
    await ensureOfflineQuota();
  },

  // (2026-12-30, verdict fa18e628 blocker 1) REMOVE THE PRINTED PAGE'S FONTS.
  // Same shape as removing one hadith book: the confirmation prices the room,
  // says what stays, and the removal frees the bucket and the row together so
  // the row falls back to not-downloaded rather than to the evicted sentence.
  'offline-remove-fonts': async () => {
    const state = store.getState();
    const lang = state.settings.language;
    if (state.offlineJobs?.running) return;
    const bytes = await mushafFontsCachedBytes();
    if (!bytes && !state.settings?.offline?.mushafFonts) return;
    openModal(
      buildConfirm({
        message: removeFontsConfirmMessage(bytes, lang),
        confirmAction: 'offline-remove-fonts-confirm',
        confirmLabel: t('offline.removeFonts', lang),
        lang,
      }),
      { labelledBy: 'modal-title-confirm' }
    );
  },

  'offline-remove-fonts-confirm': async () => {
    const lang = store.getState().settings.language;
    closeModal();
    const res = await removeMushafFonts();
    if (!res.removed) return res;
    const size = res.bytes > 0 ? formatBytes(res.bytes, lang) : null;
    showToast(
      t(size ? 'offline.removeFontsDone' : 'offline.removeFontsDoneNoSize', lang, { size })
    );
    // The row is redrawn from a fresh count, so it drops to not-downloaded now
    // rather than on the next screen open.
    try {
      const now = store.getState();
      const probe = await probeOfflineGroups({
        books: now.hadith?.index?.books,
        editions: now.tafsirEditions?.editions,
      });
      if (probe) store.dispatch(actions.setOfflineProbe(probe));
    } catch {
      /* a probe that cannot run leaves the rows alone */
    }
    await ensureOfflineQuota();
    return res;
  },

  // (v5.17.2, audit F-04) explicit "clear downloaded study data" budget:
  // text corpora only — audio and settings survive.
  // (C76) The confirmed half of the storage-mode switch. The dialog's Cancel
  // and Escape close it through the generic modal path with nothing written,
  // so the destructive work lives only here.
  'offline-compressed-confirmed': async (ds) => {
    const lang = store.getState().settings.language;
    const on = ds.on === '1';
    await applyCompressedMode(on, lang);
    closeModal();
    syncCompressedSwitch(on);
  },

  'offline-clear-study': async () => {
    const lang = store.getState().settings.language;
    // (C77) Ask before clearing. The probe answers false only when it could
    // actually look, so an unavailable Cache API asks rather than reading as
    // "nothing to clear", and a tap with nothing downloaded says nothing at
    // all instead of claiming a clear that did not happen.
    const downloaded = await downloadedTextPresent();
    const decision = clearStudyDecision({
      downloaded,
      running: store.getState().offlineJobs?.running === true,
    });
    if (decision === 'noop') return;
    openModal(
      buildConfirm({
        message: t('offline.clearStudyBody', lang),
        confirmAction: 'offline-clear-study-confirmed',
        confirmLabel: t('offline.clearStudy', lang),
        lang,
      })
    );
  },

  // (C77) The destructive half, reached only from the dialog. Cancel and
  // Escape close it through the generic modal path with nothing written.
  'offline-clear-study-confirmed': async () => {
    const lang = store.getState().settings.language;
    // The button's disabled state only covers the moment of the tap: the
    // essentials batch can start on its own 15 seconds after boot, and a batch
    // owns the cache and the rows. So the check is repeated here, and if a
    // batch is running the dialog closes with nothing cleared and no claim.
    // Silent on purpose: the window is one confirm tap wide, the panel is
    // already showing the batch that owns the cache, and no string covers this
    // case. It closes rather than claiming a clear that did not happen.
    if (store.getState().offlineJobs?.running === true) {
      closeModal();
      return;
    }
    const result = await clearStudyData();
    closeModal();
    // (5.17.288) A batch that started between the tap and here holds the caches,
    // so nothing was cleared and the sentence must say that rather than claim it.
    if (result?.refused) {
      // A refusal can be silent: (clear, clear) is the action already running,
      // and its own sentence is on its way.
      const key = refusalMessageKey(result.refused, 'clear');
      if (key) showToast(t(key, lang));
      return;
    }
    const { fresh } = result;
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
      const lang = store.getState().settings.language;
      const current = store.getState().settings.compressedDownloads === true;
      const on = el.checked === true;
      // (C76) Ask before destroying downloaded study text. The probe answers
      // false only when it could actually look, so an unavailable Cache API
      // still asks rather than assuming there is nothing to lose.
      const downloaded = await downloadedTextPresent();
      const decision = compressedModeDecision({ on, current, downloaded });
      if (decision === 'noop') {
        el.checked = current;
        return;
      }
      if (decision === 'apply') {
        const result = await applyCompressedMode(on, lang);
        // (5.17.289) A refused flip changes nothing, so the switch goes back to
        // the mode the app is actually in rather than showing one it is not.
        if (result?.refused) el.checked = current;
        return;
      }
      // The change event has already moved the switch; the dialog owns it
      // until it commits, so Cancel or Escape leaves the screen agreeing with
      // the app instead of showing a mode it is not in.
      el.checked = current;
      openModal(
        buildConfirm({
          message: t('offline.compressedConfirm', lang),
          confirmAction: 'offline-compressed-confirmed',
          confirmData: { on: on ? '1' : '0' },
          confirmLabel: t('offline.compressedConfirmAction', lang),
          lang,
        })
      );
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
      // (2026-12-30, verdict fa18e628 blocker 3) The stored rows say the corpus
      // is here; only the probe says whether the printed page can be drawn. The
      // toast asks the row's question, with the row's own probe.
      let faces = store.getState().offlineProbe?.mushafFonts ?? null;
      if (!faces) {
        try {
          const now = store.getState();
          const probe = await probeOfflineGroups({
            books: now.hadith?.index?.books,
            editions: now.tafsirEditions?.editions,
          });
          faces = probe?.mushafFonts ?? null;
        } catch {
          /* no probe means no faces claim, and the toast below says the lesser thing */
        }
      }
      const outcome = maybeAutoDownloadEssentials(faces);
      // 'complete' or a live batch means there is nothing left to fetch, so
      // saying "automatic download is off" here would be a lie. 'complete' with
      // the faces missing is not complete for the reader: the printed page still
      // needs them, and that is what the toast says.
      if (outcome === 'complete-no-faces') showToast(t('offline.essentialsAlreadyNoFaces', lang));
      else if (outcome !== 'started') showToast(t('offline.essentialsAlready', lang));
    },
  },
  {
    // (v5.17.433) the limit switch: off is "no limit", on starts at 200 MiB -
    // the old silent default is a fine starting point once the reader has
    // asked for a limit, and an invention until then.
    //
    // AND IT TELLS HIM. Turning the limit on can put a cache that is already
    // over it under the cap immediately, and this path used to drop those files
    // without a word - the release note says the app tells you when it deletes,
    // so the one path that did not would have made the note false exactly where
    // nobody looked.
    sel: '[data-action="audio-cache-limit-toggle"]',
    run: (ds, el) => applyDownloadLimit(el.checked === true),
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

/**
 * (C76) Put the switch where the app actually is. The renderer morphs
 * attributes rather than rebuilding #main, and a checkbox's live `checked`
 * property is not an attribute, so the element keeps the position the dialog
 * restored while the mode moved underneath it. Declared below the handler
 * tables so the click table stays free of the toggle's own selector.
 */
function syncCompressedSwitch(on) {
  const box = document.querySelector('[data-action="offline-toggle-compressed"]');
  if (box) box.checked = on === true;
}

/**
 * (v5.17.433) THE LIMIT SWITCH, AND THE WARNING THAT MAKES THE NOTE TRUE.
 *
 * Turning the limit on can put a cache that is already over it under the cap
 * at once. That path used to drop the files without a word, so the release
 * note's promise - "it tells you when it does" - would have been false in the
 * one place nobody looked. The eviction and the notification are injected so
 * the behaviour can be tested without a browser, a store or a toast root.
 */
export async function applyDownloadLimit(on, deps = {}) {
  const {
    dispatch = (patch) => store.dispatch(actions.setAudioPrefs(patch)),
    getState = () => store.getState(),
    applyCap = applyAudioCacheCapFromSettings,
    evict = enforceAudioCacheCap,
    notify = showToast,
  } = deps;
  dispatch({ audioCacheMB: on ? 200 : null });
  try {
    applyCap(getState().settings);
    if (!on) return [];
    const dropped = await evict();
    if (Array.isArray(dropped) && dropped.length) {
      const lang = getState().settings?.language;
      // (v5.17.433) THE SAME WORDS, THE SAME NUMBER, THE SAME ANNOUNCEMENT as the
      // two save paths (audio.js:225 and :373). A raw length here would print a
      // Latin digit in the Arabic interface and skip the agreement fileCount
      // exists to choose, and a polite toast would let a screen reader miss a
      // deletion that the save path announces. The one path added to make the
      // note true does not get to be the one that reads wrong.
      notify(
        t('audio.evictedWarning', lang, {
          n: fileCount(dropped, lang, { grammaticalCase: 'gen' }),
        }),
        {
          assertive: true,
        }
      );
    }
    return dropped;
  } catch {
    return [];
  }
}
