import { quranBulkResource } from './bulkResources.js';
/**
 * app/quranSearch.js — the full-text Qur'an search corpus: lazy index
 * build over all 6,236 ayahs, once per translation edition.
 */

import { keepInView } from './keepInView.js';
import { noteRevealFailed, clearRevealFailed } from '../ui/readerNotice.js';
import { rt } from './rt.js';
import { fetchJSON, isBulkAbortError } from './net.js';
import { loadSurahDoc } from './quranData.js';

import { QURAN_META_URL, VIEWS } from '../core/config.js';
import { actions, store } from '../core/state.js';
import { buildQuranIndex, isQuranSearchReady, setQuranIndexReady } from '../domain/quranSearch.js';

/* Qur'an full-text search corpus                                       */
/* ------------------------------------------------------------------ */
// The classic reader fetches surah documents lazily, one at a time — fine
// for reading, useless for searching. The first full-text search therefore
// fetches the whole corpus (~2.7MB of local JSON) in one batch, dispatches
// a single bulk action so the view re-renders exactly once, and builds the
// index in quranSearch.js. The service worker caches every surah file on
// its way through, so this whole flow works offline after the first use.

export async function ensureQuranSearchData() {
  if (quranBulkResource.pending || rt.quranSearchBuildStarted || isQuranSearchReady()) return;
  return quranBulkResource.run(
    async ({ current, signal }) => {
      if (!store.getState().quran.meta) {
        const meta = await fetchJSON(QURAN_META_URL, { signal });
        if (!current()) return;
        store.dispatch(actions.setQuranMeta(meta));
        if (!current()) return;
      }
      const snapBefore = store.getState().quran.surahs;
      const missing = [];
      for (let n = 1; n <= 114; n++) {
        if (!snapBefore[String(n)]) missing.push(n);
      }
      // Fetch in modest chunks so a flaky connection surfaces errors early
      // instead of after 114 parallel requests.
      const CHUNK = 24;
      const fetched = {};
      for (let i = 0; i < missing.length; i += CHUNK) {
        // (v5.2.82, BUG-09) navigation cancels the bulk build: this is a
        // fire-and-forget background job, and its 24-wide chunks otherwise
        // keep saturating connections + the main thread after the person
        // left Search — starving the view they actually opened (observed:
        // #/roots index timing out behind 200+ in-flight corpus fetches).
        // The latch resets so returning to Search resumes the build.
        // (v5.2.88) the exit hook aborts the signal too, so THIS chunk's
        // in-flight fetches release immediately instead of draining first.
        // (v5.4.0) MUTASHABIHAT is the second legitimate owner of this
        // build — the drill computes its pairs from corpus docs, so the
        // build continues while either owner is active.
        const view = store.getState().activeView;
        if (!current()) return;
        if (view !== VIEWS.SEARCH && view !== VIEWS.MUTASHABIHAT) {
          quranBulkResource.invalidate();
          return;
        }
        const chunk = missing.slice(i, i + CHUNK);
        const docs = await Promise.all(
          chunk.map(async (n) => {
            try {
              let doc = await loadSurahDoc(n, signal);
              if (!current()) return null;
              const want = store.getState().settings.quranTranslation || 'en-sahih';
              if ((doc.translationEdition || 'en-sahih') !== want) {
                doc = await loadSurahDoc(n, signal);
              }
              return doc;
            } catch (err) {
              // Intentional cancel: silent (see net.js isBulkAbortError).
              if (!current() || isBulkAbortError(err)) return null;
              // Warn, not error: same tolerant-loop contract as the tafsir
              // build (skip + continue + retry-next-query).
              console.warn('[quran-search] failed to load surah', n, err);
              return null;
            }
          })
        );
        if (!current()) return false;
        chunk.forEach((n, j) => {
          if (!current()) return;
          if (docs[j]) fetched[n] = docs[j];
        });
        // (v5.6.0, B-3) persist each chunk into the reader cache as it
        // lands: the store itself becomes the resume cursor — an aborted
        // or interrupted build resumes from chunk N+1 instead of
        // re-scanning 1..114 and re-fetching what already landed. One
        // dispatch per 24-wide chunk keeps re-renders bounded.
        if (Object.keys(fetched).length) {
          store.dispatch(actions.setQuranSurahsBulk({ ...fetched }));
        }
      }
      if (!current()) return false;
      // Re-read AFTER the fetch loop: an edition switch (or any surah load)
      // landing mid-build re-merges quran.surahs. Fresh state wins where it
      // has a doc (newest edition); just-fetched docs fill only the gaps —
      // the reverse order would bake the old language into the index.
      buildQuranIndex({ ...fetched, ...store.getState().quran.surahs });
      if (!current()) return;
      setQuranIndexReady(true);
      // Bulk-warm the reader cache too (one dispatch, one re-render): search
      // results link into the per-surah reader, which should never have to
      // re-fetch something already on screen.
      store.dispatch(actions.setQuranSurahsBulk(fetched));
    },
    {
      failure: (err) => {
        console.error('[quran-search] corpus load failed', err);
        rt.quranSearchBuildStarted = false; // allow a retry on the next query
        store.dispatch(actions.setLoadError('quran-search-corpus', true));
      },
    }
  );
}

/* Deep-link scroll target: '#/quran/36?ay=12' focuses ayah 12 once the reader
 * has actually arrived at it. Because the surah document may still be in
 * flight when NAVIGATE fires, the intent survives renders and retries on a
 * short timer until it lands - and only until then. */

const AYAH_REVEAL_INTERVAL_MS = 100;
// A card that is not in the DOM yet is not a failed landing: the surah may
// still be in flight. That wait is bounded by time, generously enough for a
// cold corpus load.
const AYAH_REVEAL_WAIT_MS = 15000;

export function maybeScrollToFocusAyah(state, action = null) {
  // A NAVIGATE that reaches the reducer is a fresh request for the target, even
  // when it names the URL the reader is already on: that is how a re-pick of
  // the same reference lands. Ordinary state changes in the same view are not,
  // and must not re-arm a scroll the reader has already left.
  if (action?.type === 'NAVIGATE') rt.ayahSettledKey = null;
  if (state.activeView !== VIEWS.QURAN || state.activeParams?.ay == null) {
    cancelPendingAyahReveal();
    clearRevealFailed('ayah'); // left the reader: the apology belongs to that page
    rt.ayahSettledKey = null; // left the reader: a later visit re-arms normally
    return;
  }
  const want = String(state.activeParams.ay);
  const key = `${state.activeParams.id}:${want}`;
  if (rt.pendingAyahScroll === null || rt.pendingAyahScroll.queryKey !== key) {
    // A reference that has already landed stays landed. Every ordinary state
    // change in the same view (a toggle, a saved note, a re-render) re-enters
    // this function with `?ay=` still in the URL; re-arming there is what used
    // to drag a reader back to a verse they had scrolled away from. Only a
    // different target re-arms.
    if (rt.ayahSettledKey === key) return;
    rt.ayahSettledKey = null;
    rt.pendingAyahScroll = { ay: want, queryKey: key };
    rt.ayahRevealDeadline = Date.now() + AYAH_REVEAL_WAIT_MS;
  }
  requestAnimationFrame(revealPendingAyah);
}

/**
 * (v5.17.373, reviewer) RE-ARM AFTER THE WINDOW IS APPLIED.
 *
 * A deep link into a long surah lands in two steps: the surah document arrives
 * and renders, then the reader window is computed from the ?ay= parameter and
 * the list re-renders as a slice. The landing watch stops the moment the verse
 * is on screen, which is right, so the scroll it made was against the FULL list
 * and the re-render then moved the verse - measured at 146.13px off the window
 * centre on one run, and 1.89 to 2.34px on four viewports when the slice was
 * already in place. Same code, two timings: a race, not a layout fault.
 *
 * So the window applying is a reason to land again, once, on the list that is
 * actually there.
 */
export function rearmFocusAyah(state) {
  const ay = state?.activeParams?.ay;
  if (ay == null || state.activeView !== VIEWS.QURAN) return;
  const key = `${state.activeParams.id}:${ay}`;
  rt.ayahSettledKey = null;
  rt.pendingAyahScroll = { ay: String(ay), queryKey: key };
  rt.ayahRevealDeadline = Date.now() + AYAH_REVEAL_WAIT_MS;
  // A browser has requestAnimationFrame; a test process does not, and the
  // re-arm has to be observable there or nothing would catch its removal.
  const next = globalThis.requestAnimationFrame ?? ((fn) => setTimeout(fn, 0));
  next(revealPendingAyah);
}

function cancelPendingAyahReveal() {
  rt.pendingAyahScroll = null;
  if (rt.ayahRetryTimer) {
    clearTimeout(rt.ayahRetryTimer);
    rt.ayahRetryTimer = null;
  }
}

function scheduleAyahReveal() {
  if (rt.ayahRetryTimer) clearTimeout(rt.ayahRetryTimer);
  rt.ayahRetryTimer = setTimeout(() => {
    rt.ayahRetryTimer = null;
    revealPendingAyah();
  }, AYAH_REVEAL_INTERVAL_MS);
}

/**
 * (v5.17.244) Land on the target, or keep trying - and stop the moment it
 * lands.
 *
 * The old code cleared the intent as soon as the element EXISTED and then made
 * one scroll attempt, and the reveal is driven only by the render path. So the
 * attempts could all be spent before the verse existed and nothing brought it
 * back. Measured on the palette's reference row: 5 attempts, every one before
 * #ayah-255 existed, then the render path stopped calling this, the intent
 * still set, and the reader sat at the top of the surah in both languages.
 *
 * So the condition is arrival, not existence, and arrival is remembered:
 *   - it stops the moment the card is in view and records the reference as
 *     settled, so later state changes in the same view do not re-arm it and a
 *     reader who scrolls away is never dragged back;
 *   - a scroller that refuses the move is retried on its own bounded timer, and
 *     a card that never appears is given up on after AYAH_REVEAL_WAIT_MS;
 *   - giving up is silent and is NOT recorded as settled, so a late-arriving
 *     surah can still be caught by a later render.
 * A scroll that MOVED the page counts as landed even while the card is still
 * settling, which keeps the smooth deep-link path behaving as it did before.
 */
function revealPendingAyah() {
  if (!rt.pendingAyahScroll) return;
  const { ay, queryKey } = rt.pendingAyahScroll;
  const el = document.getElementById(`ayah-${ay}`);
  if (!el) {
    if (Date.now() > rt.ayahRevealDeadline) {
      cancelPendingAyahReveal(); // never appeared: no watch to start
      return;
    }
    scheduleAyahReveal();
    return;
  }
  // (v5.17.323, C119) The landing is the shared watch now, the same one the
  // mushaf uses. This function used to own a second, smaller implementation:
  // scroll, check "landed", cancel. Because it cancelled on arrival, a page that
  // grew afterwards stranded the verse - caught on 2026-12-21, when the
  // word-study data landed after the document, the cards above 2:255 grew, the
  // verse went below the fold, and nothing was watching any more.
  //
  // The watch stays armed after arrival and ends on the reader's own gesture,
  // the route changing, a provable refusal or the backstop. When it ends without
  // the verse on screen it says so, which is the part the reader needs.
  const settledKey = queryKey;
  const surah = Number(queryKey.split(':')[0]);
  rt.ayahSettledKey = settledKey;
  clearRevealFailed('ayah'); // a fresh reveal drops the last apology
  cancelPendingAyahReveal();
  keepInView({
    selector: `#ayah-${ay}`,
    stillWanted: () => {
      const query = window.location.hash.split('?')[1];
      if (!query) return false;
      return new URLSearchParams(query).get('ay') === String(ay);
    },
    block: 'center',
    focus: true,
    onGiveUp: () => ayahRevealGaveUp(surah, ay),
  });
}

/**
 * (v5.17.323, C119) The reader asked for a verse and the app could not put it on
 * screen. Say so, at the top of the page, in their language, and leave the verse
 * marked so they can still find it. A silent give-up is the defect: the reader
 * believes they arrived.
 *
 * A sentence, not a toast - the failure leaves them at the top, so a note beside
 * the verse would be invisible to exactly the reader who needs it. Not
 * dismissible: it is the state of the page they asked for, not a notification.
 * It does not explain why; the mechanism is our problem.
 */
function ayahRevealGaveUp(surah, ay) {
  // ui/readerNotice.js owns the sentence and the slot: the view renders it, this
  // fills it. A silent give-up is the defect - the reader believes they arrived.
  noteRevealFailed(surah, ay, store.getState().settings.language);
}

/**
 * v3.17 hifz: a Home review chip (or any #/quran/N?mem=1 link) lands here —
 * start the memorize session for that surah once. Idempotent per surah via
 * a consumed-param ref (same pattern as the hadith deep link), so later
 * re-renders of the same navigation never restart the session.
 */

export function maybeStartHifzFromParam(state) {
  if (
    state.activeView !== VIEWS.QURAN ||
    state.activeParams?.mem !== '1' ||
    state.activeParams?.id == null
  ) {
    rt.hifzParamConsumed = null;
    return;
  }
  const surah = Math.floor(Number(state.activeParams.id));
  if (!(surah >= 1 && surah <= 114)) return;
  if (state.hifzSession.mode && Number(state.hifzSession.surah) === surah) {
    rt.hifzParamConsumed = String(surah);
    return;
  }
  if (rt.hifzParamConsumed === String(surah)) return;
  rt.hifzParamConsumed = String(surah);
  store.dispatch(actions.hifzSessionStart({ surah, level: 'ayah' }));
}

export function maybeStartQuranSearchBuild(state) {
  if (isQuranSearchReady()) return;
  // (v5.4.0) the mutashabihat drill needs corpus docs to compute its
  // pairs — entering the view kicks the same bulk build. The view itself
  // renders from whatever docs are already loaded (no infinite spinner).
  if (state.activeView === VIEWS.MUTASHABIHAT) {
    ensureQuranSearchData();
    return;
  }
  if (state.activeView === VIEWS.SEARCH && (state.activeParams?.q || '').trim()) {
    ensureQuranSearchData();
  }
}
