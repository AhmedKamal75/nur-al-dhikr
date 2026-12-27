import { requestCounterReset, confirmCounterReset } from '../counterReset.js';
import { toggleFocusWake } from '../focusWakeLock.js';
import { toggleTasbihWake } from '../tasbihWakeLock.js';
/**
 * app/handlers — feature-scoped controller modules. Each exports a
 * partial click-handler map (pure (dataset, element, event) functions);
 * app/events.js merges them into the single delegation table.
 */

import {
  isAutoAdvancePendingFor,
  scheduleAutoAdvance,
  navigateFocusAdjacent,
  exitFocus,
} from '../focusRuntime.js';
import {
  ensureHadithBook,
  ensureHadithIndex,
  confirmHadithIndexAll,
  scrollToHadithListTop,
} from '../hadithData.js';
import { getItemEntry, itemClipboardText, findCategoryEntry } from '../shared.js';
import { hadithClipboardText } from '../../domain/hadithClipboard.js';
import { cancelFavoritesSearchDebounce } from '../inputs.js';
import { ayahClipboardText, readerShowsTranslation } from '../../domain/ayahClipboard.js';
import { normalizeHifzGrade } from '../../domain/hifz.js';
import { claimSpeaker } from '../audioEngine.js';
import {
  endListenAllForListenTap,
  pauseListenAll,
  resumeListenAll,
  startListenAll,
  stopListenAll,
} from '../listenAll.js';
import { visibleCategoryItems } from '../../services/contentPrefs.js';
import { asTranslationEdition, TRANSLATION_EDITIONS, VIEWS } from '../../core/config.js';
import { t } from '../../core/i18n.js';
import { go, replaceGo } from '../../core/router.js';
import { actions, selectors, store } from '../../core/state.js';
import { escapeHTML, pickLocale, scrollBehavior, uid } from '../../core/utils.js';
// (v4.3) shareCard.js (553 lines of canvas rendering) is imported lazily:
// it is only ever needed on an explicit share/download tap, so every boot
// used to pay for code nobody opened. Both callers are async handlers, so
// `await import()` costs nothing extra.
import {
  buildCardMenu,
  buildCollectionPicker,
  buildConfirm,
  buildMovePicker,
  buildTextPrompt,
} from '../../ui/menus.js';
import { FAVORITE_SORTS } from '../../views/favorites.js';
import { KIDS_SURAHS, kidsQuizRound } from '../../domain/kids.js';
import { closeModal, openModal } from '../../ui/modal.js';
import { buildCollectionShareText } from '../../views/collection.js';
import { showToast } from '../../ui/toast.js';
import * as speech from '../../services/speech.js';
import {
  isPlayingDhikrAudioItem,
  playDhikrAudio,
  stopDhikrAudio,
} from '../../services/dhikrAudio.js';
import { hasVerifiedDhikrAudio } from '../../core/schema.js';
import * as tasbih from '../../services/tasbih.js';
import { pickRandomHadith } from '../../services/hadith.js';
import {
  resolveFocusQueue,
  collectionSessionStart,
  collectionSessionEntries,
  focusRoute,
} from '../../services/focusQueue.js';
import { dismissCompleted, noteCompleted } from '../../domain/completedCards.js';
import { selectedMoodIds } from '../../services/moodSelection.js';
import { moodDestinationHTML } from '../../views/mood.js';
import {
  focusSizePercent,
  focusSizeStep,
  focusSizeSheetHTML,
  syncFocusSizeSheet,
} from '../../views/focus.js';
import { itemCount, digits } from '../../core/i18n/plural.js';

/** (v5.0.0) The counting ripple: one span, radial bloom at the tap point,
 *  removed on animationend. The CSS (cards.css) honors
 *  prefers-reduced-motion; the span is inert (pointer-events: none) so it
 *  can never intercept the next tap. */
export function triggerRipple(surface, e) {
  if (typeof document === 'undefined') return;
  const rect = surface.getBoundingClientRect();
  const x = Number.isFinite(e.clientX) ? e.clientX - rect.left : rect.width / 2;
  const y = Number.isFinite(e.clientY) ? e.clientY - rect.top : rect.height / 2;
  const span = document.createElement('span');
  span.className = 'count-ripple';
  span.style.left = `${Math.round(x)}px`;
  span.style.top = `${Math.round(y)}px`;
  surface.appendChild(span);
  span.addEventListener('animationend', () => span.remove(), { once: true });
  // Safety net: if animations are disabled (reduced motion), animationend
  // never fires — reap the span after 700ms regardless.
  setTimeout(() => span.remove(), 700);
}

/**
 * Share one ayah as a rendered card image (Web Share with files, PNG
 * download, then text share — the button never dead-ends). Extracted
 * from the 'ayah-share' handler so the word popup shares its containing
 * ayah as context (v5.2.75, UP-01). Resolves true when something was
 * shared/saved, false when there was nothing to share.
 */
export async function shareAyahCard(surahNum, ayahNum, shownText = null) {
  const state = store.getState();
  // FIX (review v3.26 F2): data-attribute lookups are hostile-input
  // boundaries — coerce and range-check before indexing (a forged
  // '__proto__' key used to be truthy here and crashed the lookup).
  const sn = Math.floor(Number(surahNum));
  const ay = Math.floor(Number(ayahNum));
  if (!(sn >= 1 && sn <= 114) || !(ay >= 1 && ay <= 286)) return false;
  const surah = Object.hasOwn(state.quran.surahs, String(sn))
    ? state.quran.surahs[String(sn)]
    : state.quran.surahs[sn];
  if (!surah || !Array.isArray(surah.ayahs)) return false;
  const ayah = surah.ayahs.find((a) => String(a.number) === String(ay));
  if (!ayah) return false;
  const lang = state.settings.language;
  const edition = TRANSLATION_EDITIONS.find(
    (e) => e.id === asTranslationEdition(state.settings.quranTranslation)
  );
  // (v4.3) lazy canvas-renderer load — see the import note at the top.
  const {
    ayahCardFilename,
    buildAyahCardPayload,
    ayahShareFields,
    buildAyahShareData,
    downloadBlob,
    generateAyahCardBlob,
  } = await import('../../services/shareCard.js');
  const payload = buildAyahCardPayload({
    surahNumber: surah.number,
    ayahNumber: ayah.number,
    surahName: lang === 'ar' ? surah.nameAr : surah.nameTransliteration || surah.nameEn,
    surahNameAr: surah.nameAr,
    // (2026-12-27) THE SHARED ARABIC IS THE CORPUS TEXT, ALWAYS. This used to be
    // `shownText || ayah.text`, so any caller that passed what the screen was
    // showing could put reformatted or altered text into a share, a clipboard
    // write or an export - and every test stayed green while it did, because the
    // corpus was only a fallback. A shared verse is a citation of the mushaf, so
    // it comes from the mushaf's own bytes whatever the surface happens to draw.
    // `shownText` stays in the signature for callers that pass it; it is no
    // longer trusted, and tests/share-uses-corpus-text.test.js fails if a caller
    // ever passes a string that differs from the corpus.
    arabic: ayah.text,
    translation: ayah.translation,
    editionName: edition ? edition.author : '',
    editionDir: edition ? edition.dir : 'ltr',
  });
  if (!payload) return false;
  // (C48) A shared verse carries a way back to it: the reader-facing address in
  // the same shape the hadith share uses. The count is the loaded surah
  // document's own ayah list - the whole document, not a render window - so a
  // link can only point at a verse that could have been on screen. A refused
  // link is not null: it comes back as an empty url and the share still goes
  // out with the text and the reference, carrying no link rather than nothing.
  const share = buildAyahShareData(payload, window.location.href, surah.ayahs.length);
  // Belt-and-braces, and unreachable today: `payload` is non-null here and a
  // non-null payload always yields share data. Kept so a future caller reading
  // a null cannot mistake it for a share with no link.
  if (!share) return false;
  const fields = ayahShareFields(share);
  let handled = false;
  try {
    const blob = await generateAyahCardBlob(payload, state);
    const file = new File([blob], ayahCardFilename(payload), { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      // (C55) The caption, not a url member. A card image cannot hold a link, so
      // where the image is what leaves, the link rides on the caption's own last
      // line: text the target has to carry beside the file, and one link in one
      // place rather than the same address twice in one message. Same shape the
      // library item's share uses; the text path below keeps ayahShareFields,
      // which sends a url member and no caption.
      await navigator.share({ files: [file], title: share.title, text: share.clipboardText });
      handled = true;
    } else {
      downloadBlob(blob, ayahCardFilename(payload));
      // (B157) A saved PNG cannot carry a link, so the link goes to the clipboard
      // beside it. The toast claims the copy only when the write resolved; a
      // refused write says the image was saved and nothing more. Same shape and
      // the same strings as the library item's save path.
      let linked = false;
      if (share.url) {
        try {
          await navigator.clipboard.writeText(share.url);
          linked = true;
        } catch {
          linked = false;
        }
      }
      showToast(t(linked ? 'card.imageSavedWithLink' : 'card.imageSaved', lang));
      handled = true;
    }
  } catch (err) {
    // Dismissing the OS share sheet is not an error — abort cleanly.
    if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) handled = true;
  }
  if (!handled) {
    if (navigator.share) {
      try {
        await navigator.share(fields);
      } catch {
        /* user cancelled */
      }
    } else {
      try {
        await navigator.clipboard.writeText(share.clipboardText);
        showToast(t('card.copied', lang));
      } catch {
        showToast(t('card.copyFailed', lang));
      }
    }
  }
  return true;
}

/**
 * (CR-104) One place for the Favorites sort navigation, shared by the radio
 * group's change handler and the legacy click action: replace-navigate with
 * only the sort kept (plus the filter), so the chosen order survives, the
 * filter is preserved and no Back step is added.
 */
function applyFavoritesSort(ds) {
  const sort = FAVORITE_SORTS.includes(ds.sort) ? ds.sort : null;
  replaceGo(VIEWS.FAVORITES, {
    ...(sort && sort !== 'recent' ? { sort } : {}),
    ...(ds.q ? { q: ds.q } : {}),
  });
}

export const clickHandlers = {
  'mood-select-start': () => store.dispatch({ type: 'MOOD_SELECT_START' }),
  'mood-select-cancel': () => store.dispatch({ type: 'MOOD_SELECT_CLEAR' }),
  'mood-select-all': () => store.dispatch({ type: 'MOOD_SELECT_ALL' }),
  'mood-selection-destination': () => {
    const state = store.getState();
    if (!selectedMoodIds(state).length) return;
    openModal(moodDestinationHTML(state));
  },
  'mood-selection-create': () => {
    const state = store.getState();
    const n = selectedMoodIds(state).length;
    if (!n) return;
    const lang = state.settings.language;
    openModal(
      buildTextPrompt({
        title: `${t('collections.namePrompt', lang)} · ${t('moods.selectedCount', lang, { n: digits(n, lang) })}`,
        confirmAction: 'submit-mood-collection',
        lang,
      })
    );
  },
  'mood-selection-add': (ds) => {
    const before = store.getState();
    store.dispatch({ type: 'MOOD_SELECTION_COMMIT', id: ds.id });
    if (store.getState() === before) {
      openModal(moodDestinationHTML(store.getState()));
      return;
    }
    closeModal();
    go(VIEWS.COLLECTION, { id: ds.id });
  },

  'toggle-favorite': (ds) => {
    store.dispatch(actions.toggleFavorite(ds.itemId));
  },

  'counter-tap': (ds, e) => {
    if (tasbih.counterResetReviewOpen()) return;
    const beforeState = store.getState();
    // Once a Focus item reaches its target, the stage remains visually
    // present for the brief transition into the next item. Do not let a
    // second physical tap in that handoff window increment the completed
    // item again or postpone the transition.
    if (
      beforeState.activeView === VIEWS.FOCUS &&
      beforeState.settings.autoAdvanceFocus &&
      isAutoAdvancePendingFor(ds.itemId)
    ) {
      return;
    }
    const target = parseInt(ds.target, 10) || 1;
    // (v5.2.24) exit-animation handoff: predict the completion BEFORE the
    // synchronous re-render below, so the fresh card already carries
    // .card--exiting and the animation plays instead of a snap.
    const before = selectors.getCounter(store.getState(), ds.itemId);
    if ((before?.count || 0) + 1 >= target) noteCompleted(ds.itemId);
    // C14: the tap's surface is the view it happened on — Focus renders
    // the undo control; card taps elsewhere hold only an expiring ticket.
    const result = tasbih.increment(
      ds.itemId,
      ds.categoryId || null,
      target,
      1,
      beforeState.activeView
    );

    // (v5.0.0) services/tasbih.js owns the single tick + haptic pair for
    // every counting surface. The handler only adds the tap ripple, which
    // needs the re-queried post-render node.
    const state = store.getState();
    if (state.settings.tapRipple && e) {
      // The increment above re-renders #main synchronously — the tapped
      // node is detached by then. Defer one frame so the ripple lands on
      // the FRESH surface (re-queried by item id, stage fallback).
      const itemId = ds.itemId;
      requestAnimationFrame(() => {
        const fresh =
          document.querySelector(
            `[data-action="counter-tap"][data-item-id="${CSS.escape(itemId)}"]`
          ) || document.querySelector('.focus__scroll, .tasbih-stage');
        if (fresh) triggerRipple(fresh, e);
      });
    }

    if (
      result.cycleCompleted &&
      state.activeView === VIEWS.FOCUS &&
      state.settings.autoAdvanceFocus
    ) {
      scheduleAutoAdvance();
    }

    // (v5.2.24) completed cards vanish once the exit lands: pin the
    // session dismissal, then drop the live node wherever it is. View-
    // agnostic and idempotent — a re-render that already dropped the node
    // makes the removal a no-op while the pin still holds, and a
    // navigation in between still converges on the next render. Skipped
    // in Focus, where the auto-advance owns the transition.
    if (result.cycleCompleted && state.activeView !== VIEWS.FOCUS) {
      const itemId = ds.itemId;
      const reduce = scrollBehavior() === 'auto';
      setTimeout(
        () => {
          dismissCompleted(itemId);
          if (typeof document !== 'undefined') {
            document
              .querySelectorAll(`article.card[data-item-id="${CSS.escape(itemId)}"]`)
              .forEach((node) => node.remove());
          }
        },
        reduce ? 60 : 340
      );
    }
  },

  'open-focus': (ds) => {
    go(VIEWS.FOCUS, { id: ds.categoryId, subId: ds.itemId });
  },

  // (v5.17.52) session queue entry: the category view already resolved the
  // first pending item into the dataset, so this stays a thin navigate —
  // a forged id lands on the Focus not-found state, never a crash.
  'session-start': (ds) => {
    if (!ds.categoryId || !ds.itemId) return;
    go(VIEWS.FOCUS, { id: ds.categoryId, subId: ds.itemId });
  },

  'collection-session-start': (ds) => {
    const state = store.getState();
    const col = selectors.getCollection(state, ds.id);
    const entry = collectionSessionStart(state, col);
    if (entry) go(VIEWS.FOCUS, focusRoute(entry, col.id));
  },

  'collection-session-beginning': (ds) => {
    const state = store.getState();
    const col = selectors.getCollection(state, ds.id);
    const first = collectionSessionEntries(state, col)[0];
    if (first) go(VIEWS.FOCUS, focusRoute(first, col.id));
  },

  'focus-adjacent': (ds) => {
    const dir = Number(ds.dir);
    if (dir === 1 || dir === -1) navigateFocusAdjacent(dir);
  },

  'focus-exit': () => exitFocus(),
  'focus-size-open': () => {
    const state = store.getState();
    if (state.activeView !== VIEWS.FOCUS || !resolveFocusQueue(state).item) return;
    const scale = focusSizePercent(state.settings.arabicFontScale) / 100;
    if (state.settings.arabicFontScale !== scale)
      store.dispatch(actions.updateSettings({ arabicFontScale: scale }));
    openModal(focusSizeSheetHTML(store.getState()), { labelledBy: 'modal-title-focus-size' });
  },
  'focus-size-step': (ds) => {
    const state = store.getState();
    if (
      state.activeView !== VIEWS.FOCUS ||
      !document.querySelector('[data-focus-size-sheet]') ||
      !['-1', '1'].includes(ds.dir)
    )
      return;
    const scale = focusSizeStep(state.settings.arabicFontScale, ds.dir);
    store.dispatch(actions.updateSettings({ arabicFontScale: scale }));
    syncFocusSizeSheet(scale);
  },
  'focus-wake-toggle': () => toggleFocusWake(),
  'tasbih-wake-toggle': () => toggleTasbihWake(),

  'focus-reset': (ds) => requestCounterReset('focus', ds.itemId),
  'counter-reset-confirm': (ds) => confirmCounterReset(ds.token),

  'open-card-menu': (ds) => {
    const entry = getItemEntry(ds.itemId);
    if (!entry) return;
    const lang = store.getState().settings.language;
    openModal(buildCardMenu(entry.item, ds.categoryId, lang), { labelledBy: 'modal-title-menu' });
  },

  'copy-item': async (ds) => {
    const entry = getItemEntry(ds.itemId);
    if (!entry) return;
    const st = store.getState();
    const lang = st.settings.language;
    // (C107) The same two toggles the card renders from (js/ui/card.js:86-87),
    // so Copy cannot carry a block the card is hiding.
    const text = itemClipboardText(entry.item, lang, {
      showTranslation: st.settings.showTranslation !== false,
      showTransliteration: st.settings.showTransliteration !== false,
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast(t('card.copied', lang));
    } catch {
      showToast(t('card.copyFailed', lang));
    }
    closeModal();
  },

  'copy-ayah': async (ds) => {
    const state = store.getState();
    const surah = state.quran.surahs[ds.surah];
    if (!surah) return;
    const ayah = surah.ayahs.find((a) => String(a.number) === String(ds.ayah));
    if (!ayah) return;
    const lang = state.settings.language;
    // (v5.17.257, C56) the copy produces what the card shows. The translation
    // rides along only when the reader is rendering one, decided by the same
    // predicate the render calls (domain/ayahClipboard.js) against the live
    // settings, so the two cannot drift.
    const text = ayahClipboardText({
      arabic: ayah.text,
      translation: ayah.translation,
      reference: `\u2014 ${t('quran.surah', lang)} ${surah.nameEn} (${surah.number}:${ayah.number})`,
      showTranslation: readerShowsTranslation(state, ds.surah),
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast(t('card.copied', lang));
    } catch {
      showToast(t('card.copyFailed', lang));
    }
  },

  // v3.24.0: the shareable ayah card — a rendered image (Arabic +
  // translation + edition attribution), Web Share with files when the
  // platform allows, PNG download as fallback, text share last so the
  // button never dead-ends. Mirrors the library item's share flow.
  // (v5.2.75, UP-01) extracted for the word popup's share action, which
  // shares the containing ayah as context for the word.
  'ayah-share': async (ds) => {
    // (2026-12-26) a surface that draws a page hands the card that page's text;
    // surfaces that draw the verse corpus pass nothing and get it back.
    await shareAyahCard(ds.surah, ds.ayah, ds.text || null);
  },

  // (C51) Copy the verse's own address, in the shape the share already uses
  // (ayahShareUrl: #/quran/<surah>?ay=<ayah>, checked against the loaded surah
  // document's ayah count, so it fails closed). The toast is raised only after
  // the clipboard write resolved. A rejected write opens a dialog with the link
  // in a read-only field and no claim that anything was copied. No link, no
  // dialog: an unbuildable address is reported as a failed copy.
  'ayah-copy-link': async (ds) => {
    const state = store.getState();
    const lang = state.settings.language;
    const sn = Math.floor(Number(ds.surah));
    const ay = Math.floor(Number(ds.ayah));
    const surah =
      sn >= 1 && sn <= 114 && Object.hasOwn(state.quran.surahs, String(sn))
        ? state.quran.surahs[String(sn)]
        : null;
    const { ayahShareUrl } = await import('../../services/shareCard.js');
    const url =
      surah && Array.isArray(surah.ayahs)
        ? ayahShareUrl(sn, ay, window.location.href, surah.ayahs.length)
        : '';
    if (!url) {
      showToast(t('card.copyFailed', lang));
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const { buildAyahLinkDialog } = await import('../../views/ayahStudy.js');
      openModal(buildAyahLinkDialog(lang, url), {
        labelledBy: 'modal-title-ayah-link',
        focusSelector: '[data-ayah-link-field]',
      });
      return;
    }
    showToast(t('quran.linkCopied', lang));
  },

  // ---- Ahadeeth (v3.9) ----
  'hadith-copy': async (ds) => {
    const st = store.getState();
    const bookId = String(ds.bookId || st.activeParams?.id || '');
    const doc = st.hadith.docs[bookId];
    const h = doc?.hadiths.find((x) => String(x.n) === String(ds.n));
    if (!h) return;
    const lang = st.settings.language;
    // (C107) One builder for copy and share, and the translation only when the
    // card is showing it - the card asks `showTranslation && lang !== 'ar'`
    // (views/hadithCard.js:108), so this asks the same question.
    const text = hadithClipboardText({
      arabic: h.ar,
      english: h.en,
      bookName: pickLocale(doc.name, lang),
      n: h.n,
      lang,
      showTranslation: st.settings.showTranslation !== false,
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast(t('card.copied', lang));
    } catch {
      showToast(t('card.copyFailed', lang));
    }
  },

  'hadith-section': (ds) => {
    store.dispatch(actions.setHadithView({ section: String(ds.id || 'all'), page: 1 }));
  },

  // (v5.2.0) Hadith bookmarks — the ayah-bookmark equivalent for hadith.
  // The book id rides on the button (cards in the daily widget render
  // outside the book route, where activeParams.id is empty).
  'hadith-bookmark': (ds) => {
    const st = store.getState();
    const bookId = String(ds.bookId || st.activeParams?.id || '');
    const n = String(ds.n || '');
    if (!bookId || !n) return;
    const key = `${bookId}:${n}`;
    const was = (st.hadithBookmarks || []).includes(key);
    store.dispatch(actions.toggleHadithBookmark(bookId, n));
    showToast(t(was ? 'hadith.unbookmarked' : 'hadith.bookmarkedToast', st.settings.language));
  },

  // (v5.2.26) Home "Hadith of the day" refresh: shuffle to a different
  // loaded hadith (bundled now, downloaded Sahihs once opened — never a
  // fetch). Session state only: hadith.daily is already ephemeral, so a
  // reload returns to the deterministic daily pick.
  'hadith-daily-shuffle': () => {
    const st = store.getState();
    const lang = st.settings.language;
    const cur = st.hadith?.daily;
    const next = pickRandomHadith(
      st.hadith?.docs,
      cur ? `${cur.bookId}:${cur.n}` : null,
      Math.random
    );
    if (!next) {
      showToast(t('common.error', lang));
      return;
    }
    store.dispatch(actions.setHadithDaily({ bookId: next.bookId, n: next.hadith.n }));
  },

  // By-heart dhikr mode: hide Arabic per category, grade per card on the
  // shared SRS ladder. Opening grades nothing; each review marks-then-logs
  // so the first recall starts the ladder.
  'byheart-start': (ds) => {
    if (!ds.categoryId) return;
    store.dispatch(actions.startByHeart(ds.categoryId));
  },

  'byheart-exit': () => {
    store.dispatch(actions.exitByHeart());
  },

  'byheart-reveal': (ds) => {
    if (!ds.itemId) return;
    store.dispatch(actions.revealByHeart(ds.itemId));
  },

  'byheart-review': (ds) => {
    if (!ds.itemId) return;
    // (v5.2.64) the shared key twins grade all four grades, like the
    // surah/ayah tracks — the two-grade clamp was item-21 fallout.
    const grade = normalizeHifzGrade(ds.grade);
    if (!grade) return;
    const st = store.getState();
    store.batch(() => {
      if (!st.byHeartRecords?.[ds.itemId]) store.dispatch(actions.markByHeart(ds.itemId));
      store.dispatch(actions.reviewByHeart(ds.itemId, grade));
    });
    const rec = store.getState().byHeartRecords?.[ds.itemId];
    showToast(
      t(
        grade === 'again' || grade === 'hard' ? 'hifz.struggled' : 'hifz.recalled',
        st.settings.language
      ) + (rec?.due ? ` · ${rec.due}` : '')
    );
  },

  // Personal hadith notes: a small modal with the existing note (if any).
  // Saving an empty note deletes it (same contract as ayah bookmark notes).
  'hadith-note-open': (ds) => {
    const st = store.getState();
    const lang = st.settings.language;
    const bookId = String(ds.bookId || st.activeParams?.id || '');
    const n = String(ds.n || '');
    if (!bookId || !n) return;
    const key = `${bookId}:${n}`;
    const cur = (st.hadithNotes || {})[key] || '';
    openModal(
      `
      <form class="editor-form" data-form="hadith-note" data-key="${escapeHTML(key)}">
        <h2 id="modal-title-hadith-note">${t('hadith.noteTitle', lang)}</h2>
        <p class="editor-form__note" dir="ltr">${escapeHTML(key)}</p>
        <label class="field">${t('hadith.note', lang)}
          <textarea class="input" name="note" dir="auto" rows="4" maxlength="2000" placeholder="${t('hadith.notePh', lang)}">${escapeHTML(cur)}</textarea>
        </label>
        <div class="editor-form__actions">
          ${cur ? `<button type="button" class="btn btn--danger btn--sm" data-action="hadith-note-delete" data-key="${escapeHTML(key)}">${t('common.delete', lang)}</button>` : ''}
          <button type="button" class="btn btn--ghost" data-action="modal-close">${t('editor.cancel', lang)}</button>
          <button type="submit" class="btn btn--primary">${t('common.save', lang)}</button>
        </div>
      </form>`,
      { labelledBy: 'modal-title-hadith-note' }
    );
  },

  'hadith-note-delete': (ds) => {
    if (!ds.key) return;
    closeModal();
    store.dispatch(actions.setHadithNote(ds.key, ''));
    showToast(t('hadith.noteDeleted', store.getState().settings.language));
  },

  // Hadith memorization: one hadith at a time hides its Arabic behind a
  // reveal tap; Recalled/Struggled log the shared SRS ladder (same math as
  // surah hifz). Opening a hadith with no record marks it (ladder starts).
  'hadith-memorize': (ds) => {
    const st = store.getState();
    const bookId = String(ds.bookId || st.activeParams?.id || '');
    const n = String(ds.n || '');
    if (!bookId || !n) return;
    const key = `${bookId}:${n}`;
    const cur = st.hadith.bookView?.memorizeKey || null;
    if (cur === key) {
      store.dispatch(actions.setHadithView({ memorizeKey: null, memorizeRevealed: false }));
      return;
    }
    store.batch(() => {
      if (!st.hadithMemRecords?.[key]) store.dispatch(actions.markHadithMemorized(key));
      store.dispatch(
        actions.setHadithView({
          memorizeKey: key,
          memorizeRevealed: false,
          page: st.hadith.bookView?.page ?? 1,
        })
      );
    });
  },

  'hadith-mem-reveal': () => {
    store.dispatch(actions.setHadithView({ memorizeRevealed: true }));
  },

  'hadith-mem-review': (ds) => {
    const st = store.getState();
    const bookId = String(ds.bookId || st.activeParams?.id || '');
    const n = String(ds.n || '');
    if (!bookId || !n) return;
    const key = `${bookId}:${n}`;
    // (v5.2.64) four grades like every other track — see byheart-review.
    const grade = normalizeHifzGrade(ds.grade);
    if (!grade) return;
    store.batch(() => {
      if (!st.hadithMemRecords?.[key]) store.dispatch(actions.markHadithMemorized(key));
      store.dispatch(actions.reviewHadithMem(key, grade));
      store.dispatch(actions.setHadithView({ memorizeRevealed: false }));
    });
    const rec = store.getState().hadithMemRecords?.[key];
    showToast(
      t(
        grade === 'again' || grade === 'hard' ? 'hifz.struggled' : 'hifz.recalled',
        st.settings.language
      ) + (rec?.due ? ` · ${rec.due}` : '')
    );
  },

  // (v4.6.0) Hadith cards get the same treatment as azkar cards: share
  // (Web Share API with clipboard fallback) and listen (Web Speech on the
  // Arabic text). Same doc lookup as hadith-copy.
  'hadith-share': async (ds) => {
    const st = store.getState();
    const bookId = String(ds.bookId || st.activeParams?.id || '');
    const doc = st.hadith.docs[bookId];
    const h = doc?.hadiths.find((x) => String(x.n) === String(ds.n));
    if (!h) return;
    const lang = st.settings.language;
    // (C107) The share path had its own copy of these three lines and drifted
    // the same way; it calls the builder now.
    const text = hadithClipboardText({
      arabic: h.ar,
      english: h.en,
      bookName: pickLocale(doc.name, lang),
      n: h.n,
      lang,
      showTranslation: st.settings.showTranslation !== false,
    });
    const url = new URL(window.location.href);
    url.hash = `#/hadith/${bookId}?n=${encodeURIComponent(String(h.n))}`;
    try {
      if (navigator.share) {
        await navigator.share({ text, url: url.toString() });
      } else {
        await navigator.clipboard.writeText(`${text}\n${url.toString()}`);
        showToast(t('card.copied', lang));
      }
    } catch {
      /* user dismissed the share sheet — not an error */
    }
  },

  'hadith-speak': (ds) => {
    const st = store.getState();
    const bookId = String(ds.bookId || st.activeParams?.id || '');
    const doc = st.hadith.docs[bookId];
    const h = doc?.hadiths.find((x) => String(x.n) === String(ds.n));
    if (!h?.ar) return;
    const lang = st.settings.language;
    if (!speech.isSupported()) {
      showToast(t('hadith.speechUnsupported', lang));
      return;
    }
    // A pseudo-item so the speech service's start/stop toggle contract
    // works unchanged (id, arabic text, no english).
    // (v5.17.193, C25) a hadith has no transliteration line, so the honest
    // fallback is silence + "no Arabic voice installed" - never Arabic text
    // pronounced by an English voice while a notice claims otherwise.
    speech.speakItem(
      { id: `hadith-${bookId}-${h.n}`, arabic: h.ar, english: '' },
      {
        fallbackText: '',
        onMode: (mode) => {
          if (mode !== 'arabic') showToast(t('speech.noArabicVoice', lang));
        },
      }
    );
  },

  'hadith-recovery-more': () => {
    const view = store.getState().hadith.bookView;
    store.dispatch(
      actions.setHadithView({ recoveryLimit: Math.max(40, Number(view.recoveryLimit) || 40) + 40 })
    );
  },

  'hadith-page-prev': () => {
    const page = Math.max(1, (store.getState().hadith.bookView.page || 1) - 1);
    store.dispatch(actions.setHadithView({ page }));
    scrollToHadithListTop();
  },

  'hadith-page-next': () => {
    const page = (store.getState().hadith.bookView.page || 1) + 1;
    store.dispatch(actions.setHadithView({ page }));
    scrollToHadithListTop();
  },

  // (v5.2.57) grid cross-book pager: replaceGo keeps the query, drops
  // page 1 — the journal pager discipline (no history spam per flip).
  'hadith-grid-prev': (ds) => {
    const params = store.getState().activeParams || {};
    const page = Number(ds?.page) || Math.max(1, Math.floor(Number(params.page)) || 1) - 1;
    replaceGo(VIEWS.HADITH, {
      ...(params.q ? { q: params.q } : {}),
      ...(page > 1 ? { page: String(page) } : {}),
    });
    scrollToHadithListTop();
  },

  'hadith-grid-next': (ds) => {
    const params = store.getState().activeParams || {};
    const page = Number(ds?.page) || (Math.floor(Number(params.page)) || 1) + 1;
    replaceGo(VIEWS.HADITH, { ...(params.q ? { q: params.q } : {}), page: String(page) });
    scrollToHadithListTop();
  },

  'hadith-retry': (ds) => {
    ensureHadithBook(ds.id, true);
  },

  'hadith-retry-index': () => {
    ensureHadithIndex(true);
  },

  // (v5.2.75, BUG-09) cross-book search consent: the grid's "index all"
  // button records consent, then the bulk build proceeds on explicit tap.
  'hadith-index-all': () => {
    confirmHadithIndexAll();
  },

  // (C54) An item shared out carries a way back to it: its own focus address,
  // built the same way the ayah share builds a verse's (absolute URL, hash from
  // the route the router parses) and carried in the same shape - a url member
  // for the share sheet, the link on its own last line for the clipboard. A
  // card image cannot hold a link, so where the image is what leaves, the link
  // is the caption on the share path and the clipboard beside the saved file.
  'share-item': async (ds) => {
    const entry = getItemEntry(ds.itemId);
    if (!entry) return;
    const state = store.getState();
    const lang = state.settings.language;
    closeModal();

    // (v4.3) lazy canvas-renderer load — see the import note at the top.
    const { cardFilename, downloadBlob, generateCardBlob, buildItemShareData, ayahShareFields } =
      await import('../../services/shareCard.js');
    const share = buildItemShareData(
      entry,
      {
        title: pickLocale(entry.item.title, lang),
        // (C107) same toggles as the card, as in copy-item above.
        text: itemClipboardText(entry.item, lang, {
          showTranslation: state.settings.showTranslation !== false,
          showTransliteration: state.settings.showTransliteration !== false,
        }),
      },
      window.location.href
    );

    // v3.0: share as a rendered image card when possible (Web Share with
    // files), fall back to a PNG download, and keep the old text-share path
    // as the last resort so sharing never regresses.
    let handled = false;
    try {
      const blob = await generateCardBlob(entry.item, state);
      const file = new File([blob], cardFilename(entry.item), { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        // The caption, not a url member: the caption is text the target has to
        // carry alongside the image, and one link in one place beats the same
        // link twice in one message.
        await navigator.share({ files: [file], title: share.title, text: share.clipboardText });
        handled = true;
      } else {
        downloadBlob(blob, cardFilename(entry.item));
        // A saved PNG cannot carry a link, so the link goes to the clipboard
        // beside it. The toast claims the copy only when the write resolved; a
        // refused write says the image was saved and nothing more.
        let linked = false;
        if (share.url) {
          try {
            await navigator.clipboard.writeText(share.url);
            linked = true;
          } catch {
            linked = false;
          }
        }
        showToast(t(linked ? 'card.imageSavedWithLink' : 'card.imageSaved', lang));
        handled = true;
      }
    } catch (err) {
      // The person dismissing the OS share sheet is not an error — abort cleanly.
      if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) handled = true;
    }

    if (!handled) {
      // ayahShareFields is shape-agnostic on purpose: title and text always,
      // url only when there is one, so a refused link sends a share with no url
      // key at all rather than a url of ''.
      const fields = ayahShareFields(share);
      if (navigator.share) {
        try {
          await navigator.share(fields);
        } catch {
          /* user cancelled */
        }
      } else {
        try {
          await navigator.clipboard.writeText(share.clipboardText);
          showToast(t('card.copied', lang));
        } catch {
          showToast(t('card.copyFailed', lang));
        }
      }
    }
  },

  // (v5.17.179, C18) "Listen to all": the start handler resolves the
  // queue from live state with the same visibleCategoryItems math the
  // category view renders with, so hidden items are skipped exactly as
  // the list skips them and a forged category id lands on nothing.
  'listen-all-start': (ds) => {
    const state = store.getState();
    if (!speech.isSupported()) {
      showToast(t('hadith.speechUnsupported', state.settings.language));
      return;
    }
    const found = findCategoryEntry(state, ds.categoryId);
    if (!found) return;
    const ids = visibleCategoryItems(state, found.category).map((it) => it.id);
    startListenAll(found.category.id, ids);
  },

  'listen-all-toggle-pause': () => {
    const s = store.getState().listenAll;
    if (!s) return;
    if (s.paused) resumeListenAll();
    else pauseListenAll();
  },

  'listen-all-stop': () => {
    stopListenAll();
  },

  'toggle-speech': (ds) => {
    const entry = getItemEntry(ds.itemId);
    if (!entry) return;
    // (C25) no engine: toast before the speaking state is set.
    if (!speech.isSupported()) {
      showToast(t('hadith.speechUnsupported', store.getState().settings.language));
      closeModal();
      return;
    }
    // (C18) a Listen tap ends a Listen-all session.
    if (endListenAllForListenTap(ds.itemId)) {
      closeModal();
      return;
    }
    // one voice (v5.17.43): the arbiter silences everything else.
    claimSpeaker('speech');
    if (speech.isSpeakingItem(ds.itemId)) {
      speech.stop();
      store.dispatch(actions.setSpeakingItem(null));
      closeModal();
      return;
    }
    // (v5.2.67) one voice: the track yields, paused and docked, not
    // overlapping. The arbiter above already did this plus everything else.
    store.dispatch(actions.setSpeakingItem(ds.itemId));
    speech.speakItem(entry.item, {
      onEnd: () => {
        if (store.getState().speakingItemId === ds.itemId) {
          store.dispatch(actions.setSpeakingItem(null));
        }
      },
      // (v5.17.193, C25) Listen honesty: when the device has no Arabic voice
      // the app reads the transliteration — and now says so instead of
      // silently switching language on the person.
      fallbackText: entry.item.transliteration || '',
      onMode: (mode) => {
        if (mode === 'arabic') return;
        const lang = store.getState().settings.language;
        showToast(
          t(entry.item.transliteration ? 'speech.fallbackTranslit' : 'speech.noArabicVoice', lang)
        );
      },
    });
    closeModal();
  },

  // (v5.17.30, OPEN-ISSUES #15 infra only) single-shot per-dhikr
  // recitation: one clip, played once, streamed (never cached — see
  // services/dhikrAudio.js). Fail-closed on unverified audio: the button
  // only renders where the gate passes, and a forged event re-checks here
  // instead of trusting the dataset. A start failure or mid-stream drop
  // carries a Retry that replays THIS item's clip, not whatever happens
  // to be selected now (same discipline as the full-surah Retry).
  'play-dhikr-audio': (ds) => {
    const entry = getItemEntry(ds.itemId);
    if (!entry || !hasVerifiedDhikrAudio(entry.item)) return;
    if (isPlayingDhikrAudioItem(ds.itemId)) {
      stopDhikrAudio();
      store.dispatch(actions.setDhikrAudioItem(null));
      return;
    }
    // One voice: a recitation clip displaces everything else. v5.17.43 — this
    // stopped TTS and the full-surah track only, so a verse session or an
    // adhan played straight under the clip.
    claimSpeaker('adhkar');
    store.dispatch(actions.setDhikrAudioItem(ds.itemId));
    const lang = store.getState().settings.language;
    const retry = () => {
      clickHandlers['play-dhikr-audio'](ds);
    };
    const result = playDhikrAudio(
      { itemId: ds.itemId, url: entry.item.audio.url },
      {
        onEnd: () => {
          if (store.getState().dhikrAudioItemId === ds.itemId) {
            store.dispatch(actions.setDhikrAudioItem(null));
          }
        },
        onError: () => {
          if (store.getState().dhikrAudioItemId === ds.itemId) {
            store.dispatch(actions.setDhikrAudioItem(null));
          }
          showToast(t('dhikrAudio.failed', lang), {
            assertive: true,
            actionLabel: t('common.retry', lang),
            onAction: retry,
          });
        },
      }
    );
    if (result !== 'started') {
      // Invalid url (hostile dataset slipped past render) or a host with
      // no Audio: revert the optimistic highlight. Unsupported hosts get
      // the failure toast without a Retry that could never succeed.
      store.dispatch(actions.setDhikrAudioItem(null));
      if (result === 'unsupported') {
        showToast(t('dhikrAudio.failed', lang), { assertive: true });
      }
    }
  },

  'open-collection-picker': (ds) => {
    const entry = getItemEntry(ds.itemId);
    if (!entry) return;
    openModal(buildCollectionPicker(entry.item, store.getState()), {
      labelledBy: 'modal-title-picker',
    });
  },

  // (v5.2.51) favorites bulk management: sort (replaceGo, no history
  // spam), move-to-collection (single destination + unfavorite), and a
  // confirmed unfavorite-all.
  'favorites-sort': (ds) => applyFavoritesSort(ds),

  // (C73) Clear a favorites filter that found nothing. Cancel the pending
  // debounce FIRST, so an older query cannot reapply the filter after the
  // reader cleared it; then replace-navigate with only the sort kept, so the
  // chosen order survives, no Back step is added, and focus returns to the
  // search field.
  'favorites-search-clear': () => {
    cancelFavoritesSearchDebounce();
    const sort = store.getState().activeParams?.sort;
    replaceGo(VIEWS.FAVORITES, {
      ...(FAVORITE_SORTS.includes(sort) && sort !== 'recent' ? { sort } : {}),
    });
    requestAnimationFrame(() => {
      const input = document.getElementById('favorites-search-input');
      if (input) input.focus();
    });
  },

  'open-move-picker': (ds) => {
    const entry = getItemEntry(ds.itemId);
    if (!entry) return;
    openModal(buildMovePicker(entry.item, store.getState()), {
      labelledBy: 'modal-title-picker',
    });
  },

  'move-to-collection': (ds) => {
    if (!ds.collectionId || !ds.itemId) return;
    store.dispatch(actions.addToCollection(ds.collectionId, ds.itemId));
    // Complete the move — guarded: toggle is a flip, never assume favorited.
    if (store.getState().favorites.includes(ds.itemId)) {
      store.dispatch(actions.toggleFavorite(ds.itemId));
    }
    closeModal();
  },

  'create-collection-inline-move': (ds) => {
    const lang = store.getState().settings.language;
    openModal(
      buildTextPrompt({
        title: t('collections.namePrompt', lang),
        confirmAction: 'submit-new-collection-move',
        confirmData: { itemId: ds.itemId },
        lang,
      }),
      { labelledBy: 'modal-title-prompt' }
    );
  },

  'unfavorite-all': () => {
    const lang = store.getState().settings.language;
    openModal(
      buildConfirm({
        message: t('favorites.clearConfirm', lang),
        confirmAction: 'confirm-unfavorite-all',
        confirmData: {},
        lang,
      })
    );
  },

  'confirm-unfavorite-all': () => {
    store.dispatch(actions.clearFavorites());
    closeModal();
  },

  'create-collection': () => {
    const lang = store.getState().settings.language;
    openModal(
      buildTextPrompt({
        title: t('collections.namePrompt', lang),
        confirmAction: 'submit-new-collection',
        lang,
      }),
      { labelledBy: 'modal-title-prompt' }
    );
  },

  'create-collection-suggested': (ds) => {
    const id = uid('col');
    store.dispatch(actions.createCollection(id, { en: ds.nameEn, ar: ds.nameAr || ds.nameEn }));
    go(VIEWS.COLLECTION, { id });
  },

  'create-collection-inline': (ds) => {
    const lang = store.getState().settings.language;
    openModal(
      buildTextPrompt({
        title: t('collections.namePrompt', lang),
        confirmAction: 'submit-new-collection-inline',
        confirmData: { itemId: ds.itemId },
        lang,
      }),
      { labelledBy: 'modal-title-prompt' }
    );
  },

  'delete-collection': (ds) => {
    const lang = store.getState().settings.language;
    openModal(
      buildConfirm({
        message: t('editor.deleteConfirm', lang),
        confirmAction: 'confirm-delete-collection',
        confirmData: { id: ds.id },
        lang,
      })
    );
  },

  'confirm-delete-collection': (ds) => {
    store.dispatch(actions.deleteCollection(ds.id));
    closeModal();
    go(VIEWS.COLLECTIONS);
  },

  // (v5.2.50) collection management: rename (wires the long-dead
  // COLLECTION_RENAME path through the shared text prompt, prefilled),
  // share-as-text, per-item reorder, and bulk import of missing favorites.
  'rename-collection': (ds) => {
    const state = store.getState();
    const lang = state.settings.language;
    const col = selectors.getCollection(state, ds.id);
    if (!col) return;
    openModal(
      buildTextPrompt({
        title: t('collections.namePrompt', lang),
        value: pickLocale(col.name, lang),
        confirmAction: 'submit-rename-collection',
        confirmData: { id: col.id },
        lang,
      }),
      { labelledBy: 'modal-title-prompt' }
    );
  },

  'share-collection': async (ds) => {
    const state = store.getState();
    const lang = state.settings.language;
    const col = selectors.getCollection(state, ds.id);
    const text = buildCollectionShareText(col, state.library.itemIndex, lang);
    if (!text) {
      showToast(t('collections.shareEmpty', lang));
      return;
    }
    try {
      if (navigator.share) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        showToast(t('card.copied', lang));
      }
    } catch {
      /* user dismissed the share sheet — not an error */
    }
  },

  'collection-move': (ds) => {
    if (!ds.id || !ds.item) return;
    store.dispatch(actions.moveCollectionItem(ds.id, ds.item, Number(ds.dir)));
  },

  'collection-add-favorites': (ds) => {
    if (!ds.id) return;
    const state = store.getState();
    const lang = state.settings.language;
    const col = selectors.getCollection(state, ds.id);
    if (!col) return;
    const have = new Set(col.items);
    const fresh = (Array.isArray(state.favorites) ? state.favorites : []).filter(
      (id) => !have.has(id) && state.library.itemIndex[id]
    );
    if (!fresh.length) return;
    store.dispatch(actions.addItemsToCollection(ds.id, fresh));
    showToast(itemCount(fresh.length, lang));
  },

  'run-search': (ds) => {
    store.dispatch(actions.addSearchHistory(ds.query));
    go(VIEWS.SEARCH, { q: ds.query });
  },

  // (SEARCH-01) explicit pages: 'search-page' moves one scope to an
  // exact page (qp/tp/lp via a pushed history entry). The legacy
  // 'search-more' shown-count alias was removed (v5.17.41): no view emits
  // it anymore (tests/search-pagination-pages.test.js pins the absence),
  // so the handler was dead code carrying a second pagination path.
  'search-page': (ds) => {
    const params = store.getState().activeParams || {};
    const q = params.q || '';
    if (!q) return;
    const scope = ['quran', 'tafsir', 'library'].includes(ds.scope) ? ds.scope : 'library';
    const key = scope === 'quran' ? 'qp' : scope === 'tafsir' ? 'tp' : 'lp';
    const legacyKey = scope === 'quran' ? 'qn' : scope === 'tafsir' ? 'tn' : 'ln';
    const want = Math.floor(Number(ds.page));
    const page = Number.isFinite(want) && want >= 1 ? Math.min(want, 10000) : 1;
    const next = { ...params, [key]: String(page) };
    delete next[legacyKey];
    go(VIEWS.SEARCH, next);
  },
  'clear-search-history': () => {
    store.dispatch(actions.clearSearchHistory());
  },

  // (v5.17.58, merged-plan item 11) kids memory quiz, degamified: build
  // the round from live meta names (the view only offers Start once meta
  // is loaded, this is the backstop). Correct answers earn nothing — the
  // result line is the whole feedback. All session state is ephemeral
  // (kidsQuiz, never persisted); listening keeps its own plain count.
  'kids-quiz-start': () => {
    const st = store.getState();
    const meta = st.quran.meta;
    if (!meta) return;
    const pool = KIDS_SURAHS.map((n) => {
      const m = meta.surahs?.find((x) => Number(x.number) === n);
      return { n, nameAr: m?.nameAr || '', nameEn: m?.nameTransliteration || m?.nameEn || '' };
    }).filter((s) => s.nameAr);
    const round = kidsQuizRound(pool);
    if (round) store.dispatch(actions.kidsQuizStart(round));
  },

  'kids-quiz-answer': (ds) => {
    const st = store.getState();
    const q = st.kidsQuiz;
    if (!q || q.answered != null) return;
    const sn = Math.floor(Number(ds.surah));
    if (!Number.isFinite(sn)) return;
    store.dispatch(actions.kidsQuizAnswer(sn));
    if (sn === q.target) {
      showToast(t('kids.quizWin', st.settings.language));
    }
  },

  'kids-quiz-exit': () => {
    store.dispatch(actions.kidsQuizExit());
  },

  // (v5.10.1) nightstand display-mode switcher (in-place, no navigation).
  // Hostile modes fall off via the sanitizer allowlist on restore and the
  // includes-guard here; the view also guards on render.
  // (v5.17.55, item 8) + lamp: the fourth nightstand mode.
  'ambient-mode': (ds) => {
    if (!['countdown', 'verse', 'dhikr', 'lamp'].includes(ds.mode)) return;
    store.dispatch(actions.updatePrayerSettings({ ambientMode: ds.mode }));
  },
};

/** change registry (Blueprint D): { sel, run(ds, el, e) }. */
export const changeHandlers = [
  // (CR-104) The Favorites sort is a native radio group now. Arrows and Space
  // fire `change` rather than a delegated click in every engine, so the sort
  // is dispatched from here; the URL update is the same action the tab buttons
  // used, so the filter survives and no Back step is added.
  {
    sel: 'input[name="favorites-sort"]',
    run: (ds, el) => {
      if (!el.checked) return;
      applyFavoritesSort(ds);
    },
  },
  {
    sel: '[data-action="mood-select-toggle"]',
    run: (ds) => store.dispatch({ type: 'MOOD_SELECT_TOGGLE', id: ds.id }),
  },
  {
    sel: '[data-action="collection-picker-toggle"]',
    run: (ds, el) => {
      const { collectionId, itemId } = ds;
      if (el.checked) store.dispatch(actions.addToCollection(collectionId, itemId));
      else store.dispatch(actions.removeFromCollection(collectionId, itemId));
    },
  },
];
