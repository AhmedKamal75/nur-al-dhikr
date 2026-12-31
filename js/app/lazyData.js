import { createAsyncResource } from './asyncResource.js';
import { cancelBulkResources } from './bulkResources.js';
import { rt } from './rt.js';
import { fetchJSON, isMissingResourceError, isTimeoutError } from './net.js';
import { fetchWithTimeout } from '../core/fetch.js';
import { traceMark, traceRoute, traceStart } from '../core/methodTrace.js';
import { noteFaceRequest, noteFaceArrival } from '../core/pageTrace.js';
import {
  clearQuranDataFetches,
  dispatchSurahDoc,
  ensureTranslationBDoc,
  ensureTranslationCDoc,
} from './quranData.js';

import {
  MUSHAF_GLYPH_FONT_URL,
  MUSHAF_SURAH_NAMES_FONT_URL,
  MUSHAF_LINES_URL,
  MUSHAF_META_URL,
  MUSHAF_PAGE_COUNT,
  MUSHAF_PAGE_URL,
  QURAN_DICT_URL,
  QURAN_META_URL,
  QURAN_ROOTS_FULL_URL,
  QURAN_ROOTS_URL,
  QURAN_WORDS_URL,
  QURAN_WORD_STUDY_URL,
  ROOTS_MEANING_URL,
  WHATS_NEW_URL,
  OCCASION_CONTENT_URL,
  TAFSIR_EDITIONS_URL,
  TAFSIR_REMOTE_URL,
  TAFSIR_TEXT_URL,
  VIEWS,
  TAJWEED_PRACTICE_POOL_URL,
} from '../core/config.js';
import { t } from '../core/i18n.js';
import { actions, store } from '../core/state.js';
import {
  clampPage,
  mushafRoutePage,
  bookmarkFor,
  prevPage as mushafPrevPage,
  nextPage as mushafNextPage,
  mushafSpreadActive,
  spreadRightPage,
  spreadLeftPage,
  nextSpreadPage,
  prevSpreadPage,
} from '../services/mushaf.js';
import { getModalGeneration, openModal } from '../ui/modal.js';
import { cleanWhatsNew } from '../domain/whatsNew.js';
import { ayahTextForSurface } from '../domain/mushafText.js';
import { validateEntries } from '../domain/occasionContent.js';
import { sessionValue } from '../domain/sessionFlags.js';
import { beginTafsirTextRequest, endTafsirTextRequest } from '../domain/tafsirRequests.js';
import { setSurahMetaList } from '../domain/surahMeta.js';
import { showToast } from '../ui/toast.js';
import { setMushafDwellListener } from './mushafDwell.js';
// (2026-12-30) THE IMPORT THAT WAS MISSING. 69c86bc1 called markGlyphFontReady
// without importing it, so the call threw inside the fetch's .then, the .catch
// swallowed it and returned { ok: false }, every page font reported failure, and
// the print page never revealed at all - which is why that commit was reverted
// as "worse than the flip". lint says it in one line: no-undef on the call.
import { markGlyphFontReady, glyphFaceLoaded } from '../domain/mushafGlyphRows.js';
import { traceFace } from '../core/pageTrace.js';
import * as soundDesign from '../services/soundDesign.js';

/**
 * app/lazyData.js — every lazy data tier's fetch orchestration: Qur'an
 * meta/surahs, Mushaf pages, word study, roots, tafsir, tajweed pool.
 * Each ensure* is idempotent, guard-checked, and error-toasted.
 */

/* Qur'an: lazy data loading                                           */
/* ------------------------------------------------------------------ */
// The Qur'an is intentionally excluded from loadLibraries()/boot() — at
// ~2.4MB across 114 surah files it would slow every app launch for a
// feature most sessions never open. Instead it's fetched on demand, the
// first time the person actually navigates to the Qur'an view, and cached
// in state.quran for the rest of the session.

const quranSurahFetchesInFlight = new Set();
const mushafPageFetchesInFlight = new Map();
let mushafGlyphsInFlight = null;
const quranWordsFetchesInFlight = new Map();
const tafsirTextFetchesInFlight = new Map();
let lazyDataGeneration = 0;

const singletonResources = [];
function singleton(startKey = null, cooldownKey = null) {
  const resource = createAsyncResource({
    generation: () => lazyDataGeneration,
    cooldownUntil: () => (cooldownKey ? rt[cooldownKey] : 0),
    start: () => {
      if (startKey) rt[startKey] = true;
    },
    reset: () => {
      if (startKey) rt[startKey] = false;
    },
  });
  singletonResources.push(resource);
  return resource;
}
const quranMetaResource = singleton('quranMetaFetchStarted', 'quranMetaCooldownUntil');
const mushafMetaResource = singleton('mushafMetaFetchStarted');
const wordDictResource = singleton(null);
const rootsMeaningResource = singleton(null);
const whatsNewResource = singleton(null);
const occasionContentResource = singleton(null);
const quranRootsResource = singleton('quranRootsFetchStarted', 'quranRootsCooldownUntil');
const quranRootsFullResource = singleton(
  'quranRootsFullFetchStarted',
  'quranRootsFullCooldownUntil'
);
const tafsirEditionsResource = singleton(
  'tafsirEditionsFetchStarted',
  'tafsirEditionsCooldownUntil'
);
const tajweedPoolResource = singleton('tajweedPoolFetchStarted', 'tajweedPoolCooldownUntil');

function isCurrentGeneration(generation) {
  return generation === lazyDataGeneration;
}

/**
 * (v5.17.377) The print's glyph stream: one file for all 604 pages, fetched once
 * per session. If it has not arrived, or a page is not in it, the reader draws
 * our text exactly as before - the fallback is the old page, never a blank one.
 */
function ensureMushafGlyphs() {
  if (store.getState().mushaf.glyphs) return Promise.resolve(true);
  if (mushafGlyphsInFlight) return mushafGlyphsInFlight;
  const generation = lazyDataGeneration;
  const request = fetchJSON('data/mushaf/glyphs.json')
    .then((doc) => {
      if (!isCurrentGeneration(generation)) return false;
      store.dispatch(actions.setMushafGlyphs(doc));
      return true;
    })
    .catch(() => false)
    .finally(() => {
      mushafGlyphsInFlight = null;
    });
  mushafGlyphsInFlight = request;
  return request;
}

/**
 * (2026-12-28, 5.17.377) THE PAGE'S FACE, fetched once per page.
 *
 * The glyph page cannot be drawn without the print's own font for that page, and
 * the byte length is the only honest test that it arrived: a truncated woff2
 * still parses into a face and reports no error, and a fallback face justified to
 * the print's measure is a wrong page with nothing attached to say so. So the
 * fetch reports its byte count, and the caller reveals the page only on success.
 *
 * Goes through core/fetch.js like every other request: a hung CDN socket must not
 * pin the pass that decides which page the reader sees.
 */
const glyphFontFetches = new Map();

export function ensureGlyphFontFace(page) {
  const key = Number(page);
  if (!Number.isFinite(key) || key < 1) {
    return Promise.resolve({ ok: false, bytes: 0, reason: 'no page' });
  }
  traceRoute('faceEnsure', key);
  const existing = glyphFontFetches.get(key);
  if (existing) return existing;
  // (2026-12-30) One line per stage, on the timing stream: the reader asked for
  // print lines per method, and this is the method every complaint of his ends
  // up in - the page font's arrival decides whether the page can be drawn at all.
  const startedFetch = traceStart();
  // (2026-12-31) The page line measures from the reader's request for this face to
  // the face being usable, and from there to the draw. This is the first of the two.
  noteFaceRequest(key);
  const request = fetchWithTimeout(MUSHAF_GLYPH_FONT_URL(key), { cache: 'force-cache' })
    .then(async (res) => {
      if (!res.ok) {
        traceMark('glyphFont.fetch', startedFetch, {
          page: key,
          ok: 0,
          status: res.status,
          screen: 'mushaf',
        });
        return { ok: false, bytes: 0, reason: `http ${res.status}` };
      }
      const buf = await res.arrayBuffer();
      traceMark('glyphFont.fetch', startedFetch, {
        page: key,
        ok: 1,
        bytes: buf.byteLength,
        screen: 'mushaf',
      });
      // The smallest page font in this set is 40KB and the largest 200KB; a file
      // far below that is truncated, which no font error event would report.
      if (buf.byteLength < 20000) {
        return { ok: false, bytes: buf.byteLength, reason: 'short file' };
      }
      // (2026-12-30, verdict on f1ea79ef) THE FACE IS PUT IN THE DOCUMENT HERE.
      //
      // Two faults met in this function. The first: a page was marked ready when
      // its BYTES arrived, and bytes in hand is not a face the browser can draw,
      // so every glyph painted in the fallback - the font's inventory, the page
      // Ahmed photographed. The second is worse and it was underneath: the print
      // page's @font-face was never in the DOM at all (glyphFontFaceCSS was
      // exported and called by nothing), so there was no face for the browser to
      // load and nothing for the gate to find. A gate that waits for a face in
      // the set, with drawing as the only thing that would put it there, is a
      // closed loop: measured, zero qcf faces in eight seconds and the print page
      // never drawn.
      //
      // So the face is constructed from the bytes this function already holds,
      // added to the set and loaded before the page is marked ready - the same
      // construction the surah-names face uses, one module over. The render then
      // asks the set and the answer is true because we put it there.
      let usable = false;
      let reason = 'face not usable';
      const startedFace = traceStart();
      try {
        const FontFaceCtor = globalThis.FontFace;
        if (
          typeof document !== 'undefined' &&
          document.fonts &&
          typeof FontFaceCtor === 'function'
        ) {
          const family = `qcf-v2-p${key}`;
          if (glyphFaceLoaded(document.fonts, key)) {
            usable = true;
            reason = 'already loaded';
          } else {
            const face = new FontFaceCtor(family, buf);
            document.fonts.add(face);
            await face.load();
            usable = glyphFaceLoaded(document.fonts, key);
            reason = usable ? 'loaded' : 'face did not reach loaded';
          }
        }
      } catch (err) {
        reason = `face failed: ${err?.message || err}`;
        usable = false;
      }
      traceMark('glyphFont.face', startedFace, {
        page: key,
        ok: usable ? 1 : 0,
        why: reason,
        screen: 'mushaf',
      });
      traceRoute('faceLoaded', key, { ok: usable ? 1 : 0 });
      if (!usable) return { ok: false, bytes: buf.byteLength, buffer: buf, reason };
      markGlyphFontReady(key);
      traceFace('face-usable', key, { bytes: buf.byteLength });
      // (2026-12-31) The second mark: the face is in the document and usable, so
      // the next draw is the one the reader is waiting for.
      noteFaceArrival(key, MUSHAF_GLYPH_FONT_URL(key));
      return { ok: true, bytes: buf.byteLength, buffer: buf, reason: 'ok' };
    })
    .catch((err) => ({ ok: false, bytes: 0, reason: `fetch failed: ${err?.message || err}` }));
  glyphFontFetches.set(key, request);
  return request;
}

/**
 * (2026-12-29, 5.17.377) THE SURAH-NAME FACE, fetched once for the whole app:
 * one file carries all 114 names, each composed from the chapter number alone.
 * Same contract as the page font - bytes or an honest failure, never a silent
 * fallback face.
 */
let surahNamesFaceRequest = null;
export function ensureSurahNamesFace() {
  if (surahNamesFaceRequest) return surahNamesFaceRequest;
  surahNamesFaceRequest = fetchWithTimeout(MUSHAF_SURAH_NAMES_FONT_URL, {
    cache: 'force-cache',
  })
    .then(async (res) => {
      if (!res.ok) return { ok: false, bytes: 0, reason: `http ${res.status}` };
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 50000) {
        return { ok: false, bytes: buf.byteLength, reason: 'short file' };
      }
      return { ok: true, bytes: buf.byteLength, buffer: buf, reason: 'ok' };
    })
    .catch((err) => ({ ok: false, bytes: 0, reason: `fetch failed: ${err?.message || err}` }));
  return surahNamesFaceRequest;
}

function ensureMushafPage(key) {
  ensureMushafGlyphs();
  traceRoute('ensure', key);
  if (store.getState().mushaf.pages[key]) return Promise.resolve(true);
  const existing = mushafPageFetchesInFlight.get(key);
  if (existing) return existing;
  const generation = lazyDataGeneration;
  const request = fetchJSON(MUSHAF_PAGE_URL(key))
    .then((doc) => {
      if (!isCurrentGeneration(generation)) return false;
      traceRoute('decode', key);
      store.dispatch(actions.setMushafPage(key, doc));
      traceRoute('state', key);
      flagLoad('mushaf-page', false);
      return true;
    })
    .finally(() => {
      if (mushafPageFetchesInFlight.get(key) === request) {
        mushafPageFetchesInFlight.delete(key);
      }
    });
  mushafPageFetchesInFlight.set(key, request);
  return request;
}

/**
 * Ensure the exact page(s) a Mushaf navigation is about to display are
 * resident before the router changes the URL.  The normal render lifecycle
 * intentionally loads pages lazily and prefetches neighbors on a best-effort
 * basis; that is good for cold reads but unsafe as the final navigation
 * guard because a fast finger/arrow can beat the prefetch and briefly render
 * an empty book.  Navigation uses this stronger, awaitable contract.
 *
 * @param {number} page requested page/anchor
 * @returns {Promise<Set<string>>} loaded page keys
 */
export async function ensureMushafNavigationPages(page) {
  const generation = lazyDataGeneration;
  const numeric = clampPage(page);
  let state = store.getState();

  if (!state.mushaf.meta) {
    try {
      await ensureMushafMeta();
    } catch (err) {
      if (!isCurrentGeneration(generation)) return new Set();
      throw err;
    }
  }
  if (!isCurrentGeneration(generation)) return new Set();

  state = store.getState();
  const spreadOn = mushafSpreadActive(state.settings.mushafPrefs);
  const right = spreadOn ? spreadRightPage(numeric) : numeric;
  const left = spreadOn ? spreadLeftPage(right) : null;
  const needed = left == null ? [right] : [right, left];

  for (const loadPage of needed) {
    const key = String(loadPage);
    try {
      await ensureMushafPage(key);
      if (!isCurrentGeneration(generation)) return new Set();
    } catch (err) {
      flagLoad('mushaf-page', true);
      throw err;
    }
  }

  const missing = needed.filter((p) => !store.getState().mushaf.pages[String(p)]);
  if (missing.length) throw new Error(`Mushaf navigation pages missing: ${missing.join(',')}`);
  return new Set(needed.map(String));
}

/**
 * (B9) the single owner of the quran-meta fetch. The reader pass, the
 * mushaf pass, and the ayah-study modal used to fetch the same URL
 * through three different guards (one of them none at all) — opening the
 * study modal mid-fetch fired a duplicate request plus a second dispatch,
 * and a failure left the modal on empty Arabic with no error surface.
 * Concurrent callers now share one promise: late joiners wait for the
 * in-flight fetch instead of duplicating it or rendering without it.
 */
function fetchQuranMetaShared({ announce = false } = {}) {
  if (store.getState().quran.meta) return Promise.resolve(true);
  return quranMetaResource.run(
    async () => {
      const meta = await fetchJSON(QURAN_META_URL);
      return meta;
    },
    {
      success: (meta, { current }) => {
        store.dispatch(actions.setQuranMeta(meta));
        // (v5.17.341) The surah names, for renderers that have no state — the
        // share card draws a citation onto a canvas and cannot read the store.
        setSurahMetaList(meta?.surahs);
        if (!current()) return false;
        flagLoad('quran-meta', false);
        return true;
      },
      failure: (err, { current }) => {
        console.error('[quran] failed to load meta', err);
        rt.quranMetaFetchStarted = false;
        // (v5.17.198, C27) stateSub re-runs the ensure pass on every store
        // notification, and the flag dispatch below is one: without a
        // cooldown a blocked quran-meta re-requested ~10x/second. Back off;
        // an explicit Retry clears it (retryQuranMeta).
        rt.quranMetaCooldownUntil = Date.now() + 30_000;
        flagLoad('quran-meta', true);
        if (!current()) return false;
        if (announce) {
          const retryLang = store.getState().settings.language;
          showToast(t('quran.loadFailed', retryLang), {
            assertive: true,
            actionLabel: t('common.retry', retryLang),
            onAction: () => {
              retryQuranMeta();
              void ensureQuranData(store.getState());
            },
          });
        }
        return false;
      },
    }
  );
}

export function ensureMushafMeta() {
  /**
   * (2026-12-31, Main) THE EARLY RETURN IS THE DOOR, AND IT IS WHY NOTHING HEALED. It returned as soon
   * as the index was in the store, so a handler that had set the index without the grid left the grid
   * unreachable for the rest of the session: three of them did exactly that (audio.js, quranAudio.js,
   * quran.js), and a reader who started a recitation before opening the book got a page that drew
   * skeleton bars over the Qur'an forever. The property this function now holds is: the index present
   * implies the grid present, or a fetch for it in flight, or a failure flagged for the retry UI.
   */
  const state = store.getState();
  if (state.mushaf.meta && state.mushaf.lines) return Promise.resolve(true);
  if (state.mushaf.meta) return ensureMushafLines();
  return mushafMetaResource.run(
    async () => {
      // The line grid is fetched with the index: a page cannot render its
      // printed rows without it, and a per-page fetch would be 604 requests.
      const [meta, lines] = await Promise.all([
        fetchJSON(MUSHAF_META_URL),
        fetchJSON(MUSHAF_LINES_URL).catch((err) => {
          // (2026-12-31, the reviewer's NO on 5f98c44e) A MISSING GRID IS NOT A SILENT DEGRADATION.
          // This catch returned null and flagged nothing, so the first load could leave the index
          // present, the grid absent and the failure unrecorded - and every ensure path that could
          // have healed it is guarded on the index being absent, so nothing ever asked again. The
          // page then drew skeleton bars over the Qur'an for the rest of the session. Flagging the
          // tier here is what puts the retry control on screen the moment the grid fails.
          console.error('[mushaf] failed to load the line grid', err);
          flagLoad('mushaf-lines', true);
          return null;
        }),
      ]);
      return { meta, lines };
    },
    {
      success: ({ meta, lines }, { current }) => {
        store.dispatch(actions.setMushafMeta(meta, lines));
        if (!current()) return false;
        flagLoad('mushaf-meta', false);
        return true;
      },
      failure: (err) => {
        console.error('[mushaf] failed to load page index', err);
        rt.mushafMetaFetchStarted = false;
        flagLoad('mushaf-meta', true);
        throw err;
      },
    }
  );
}

/**
 * (2026-12-31, Main) ONE BOUNDED RETRY FOR THE GRID ALONE. The index is already here and the grid is
 * not, which is the only state that used to be permanent. One request per call, no loop: if it also
 * fails the failure is flagged so the page can show the retry control it already has, because a
 * "wait" that never resolves is the failure being fixed, and a retry that fails silently would only
 * move it one step later.
 */
function ensureMushafLines() {
  if (rt.mushafLinesFetchStarted) return Promise.resolve(false);
  rt.mushafLinesFetchStarted = true;
  return fetchJSON(MUSHAF_LINES_URL)
    .then((lines) => {
      const meta = store.getState().mushaf.meta;
      store.dispatch(actions.setMushafMeta(meta, lines));
      flagLoad('mushaf-lines', false);
      return true;
    })
    .catch((err) => {
      console.error('[mushaf] failed to load the line grid', err);
      flagLoad('mushaf-lines', true);
      return false;
    })
    .finally(() => {
      rt.mushafLinesFetchStarted = false;
    });
}

/** Record a tier's fetch outcome in the store so views can swap their
 *  infinite skeleton for an error + Retry (the hadith reader's pattern,
 *  extended app-wide in v4.1). */
function flagLoad(key, failed) {
  store.dispatch(actions.setLoadError(key, failed));
}

/** Every tier that arms a 30s failure backoff, keyed by its load-error key.
 *  (v5.17.232) An explicit Retry must clear the backoff of the tier it
 *  retries; before this only quran-meta had a clearer, so Retry on roots,
 *  roots-full, tafsir or tajweed did nothing for up to 30 seconds. */
const TIER_COOLDOWNS = {
  'quran-meta': 'quranMetaCooldownUntil',
  'quran-roots': 'quranRootsCooldownUntil',
  'quran-roots-full': 'quranRootsFullCooldownUntil',
  'tafsir-editions': 'tafsirEditionsCooldownUntil',
  'tajweed-pool': 'tajweedPoolCooldownUntil',
};

/** An explicit Retry (button or toast action) skips the failure backoff. */
export function clearTierCooldown(key) {
  const field = TIER_COOLDOWNS[key];
  if (field) rt[field] = 0;
}

export function retryQuranMeta() {
  clearTierCooldown('quran-meta');
}

/** (v5.17.233) True while the quran-meta fetch owns itself. The `started`
 *  latch is a UI hint, not an ownership record: stateSub clears it whenever the
 *  slice is empty, which used to wipe it mid-fetch and leave a surface on its
 *  skeleton for the rest of the flight. Same lesson as C26d's hadith-index
 *  latch (v5.17.197): a fetch that is actually in flight owns itself. */
export function isQuranMetaFetchInFlight() {
  return Boolean(quranMetaResource.pending);
}

/** (v5.17.234) Same ownership rule for the tajweed practice pool: a fetch that
 *  is actually in flight owns itself, so stateSub only clears a STALE latch.
 *  Same shape as isQuranMetaFetchInFlight (v5.17.233) and C26d. */
export function isTajweedPoolFetchInFlight() {
  return Boolean(tajweedPoolResource.pending);
}

/** Meta-only ensure for surfaces needing ayah counts (verse packs). */
export function ensureQuranMeta() {
  return fetchQuranMetaShared();
}

export async function ensureQuranData(state) {
  const generation = lazyDataGeneration;
  if (!state.quran.meta) {
    await fetchQuranMetaShared({ announce: true });
    if (!isCurrentGeneration(generation)) return;
  }

  const id = state.activeParams.id;
  if (!id) return;

  // (v5.2.75, BUG-13) a failed/invalid id leaves a stale quran-surah flag
  // that briefly paints retry state on the next slow surah — a fresh
  // navigation to a VALID id clears it (a new failure re-sets it below).
  const num = Math.floor(Number(id));
  if (Number.isInteger(num) && num >= 1 && num <= 114) flagLoad('quran-surah', false);

  if (state.quranBookmark.surah !== id) {
    store.dispatch(actions.setQuranBookmark(id));
  }

  if (!state.quran.surahs[id] && !quranSurahFetchesInFlight.has(id)) {
    quranSurahFetchesInFlight.add(id);
    try {
      await dispatchSurahDoc(id);
      if (!isCurrentGeneration(generation)) return;
      flagLoad('quran-surah', false);
    } catch (err) {
      if (!isCurrentGeneration(generation)) return;
      console.error('[quran] failed to load surah', id, err);
      flagLoad('quran-surah', true);
      const retryLang = store.getState().settings.language;
      showToast(t('quran.loadFailed', retryLang), {
        assertive: true,
        actionLabel: t('common.retry', retryLang),
        onAction: () => {
          void ensureQuranData(store.getState());
        },
      });
    } finally {
      if (isCurrentGeneration(generation)) quranSurahFetchesInFlight.delete(id);
    }
  }

  if (state.settings.mushafPrefs.wordByWordStudy) {
    ensureQuranWordsData(store.getState(), id);
  }

  // (v5.2.0) Translation-compare second edition rides the same pass —
  // fire-and-forget (the reader shows the primary edition first, the
  // compare line appears when the overlay lands and triggers its dispatch).
  // (v5.2.78, UP-06) third edition rides alongside.
  if (state.settings.quranTranslationB) {
    ensureTranslationBDoc(id);
  }
  if (state.settings.quranTranslationC) {
    ensureTranslationCDoc(id);
  }
}

export async function ensureMushafData(state) {
  const generation = lazyDataGeneration;
  // The ayah-detail audio button needs quran-meta.json's per-surah ayah
  // counts to compute the global ayah number the recitation CDN keys audio
  // by. Only the classic reader normally triggers that fetch (via
  // ensureQuranData), so make sure it happens here too — otherwise opening
  // the Mushaf reader before ever visiting the classic reader would leave
  // the Listen button unable to resolve a URL.
  if (!state.quran.meta) {
    await fetchQuranMetaShared();
    if (!isCurrentGeneration(generation)) return;
  }

  // (v4.4) the translation tray (mushafPrefs.translationPanel) reads the
  // classic reader's per-surah docs. Called from stateSub whenever the
  // Mushaf renders with the tray on; kept inside ensureMushafData's flow
  // so the meta fetch above has already resolved by the time it runs.
  if (state.settings.mushafPrefs?.translationPanel) {
    await ensureMushafSurahDocs(state);
    if (!isCurrentGeneration(generation)) return;
  }

  // (2026-12-31, the reviewer's NO on 5f98c44e) THE GUARD IS GONE ON PURPOSE. It asked whether the
  // index was ABSENT, so an index that had arrived without its grid was treated as done and nothing
  // on this path ever asked again. ensureMushafMeta is idempotent and self-healing now - it returns
  // at once when both are here, retries the grid alone when only the index is - so the property holds
  // by construction instead of by a second code path remembering to check.
  {
    try {
      await ensureMushafMeta();
    } catch (err) {
      if (!isCurrentGeneration(generation)) return;
      console.error('[mushaf] failed to load page index', err);
    }
    if (!isCurrentGeneration(generation)) return;
    // (v5.17.21) The re-read is load-bearing, not tidiness: the route's
    // ayah→page map only exists in the state the fetch just produced, and
    // the snapshot handed to this function still says `meta: null`. Resolving
    // the page from the stale snapshot is what made a cold `?s=2&ay=255`
    // arrival load page 1 while the reader rendered page 42's skeleton.
    state = store.getState();
  }

  // (v4.5) a spread reads from its right-hand (odd) page: normalize the
  // requested page to it, then load BOTH facing pages. The khatma marks
  // cover the whole spread — a displayed page is a read page, and the
  // person reading two-at-a-time shouldn't have to tap each sheet.
  // (v5.17.21) Through mushafRoutePage, the SAME resolution the reader
  // renders with: a deep link names a page the URL never carried, and a
  // loader that answered the route its own way made the skeleton wait
  // forever for a page nobody was ever going to render.
  const spreadOn = mushafSpreadActive(state.settings.mushafPrefs);
  const page = mushafRoutePage(state).page;
  const rightPage = spreadOn ? spreadRightPage(page) : page;
  const leftPage = spreadOn ? spreadLeftPage(rightPage) : null;
  const key = String(rightPage);

  // (2026-12-26) The stamp carries the ayah anchor, and the anchor wins over
  // the stored page number: a bookmark saved before the print's division moved
  // 5:77 to page 120 still says page 121, and following the page alone would
  // land the reader on a page that no longer holds the ayah they were at.
  // bookmarkFor keeps an anchor that still resolves onto this sheet, so a
  // re-stamp never silently moves the reader's ayah.
  const stamp = bookmarkFor(state, rightPage, leftPage != null ? [leftPage] : []);
  if (state.mushafBookmark.page !== rightPage || state.mushafBookmark.ayah == null) {
    store.dispatch(actions.setMushafBookmark(stamp.page, { surah: stamp.surah, ayah: stamp.ayah }));
  }

  // Khatma progress is recorded only after every page on this spread has
  // loaded successfully, so a failed or blank fetch never becomes a
  // completed page, juz milestone or certificate achievement.
  const pagesOnThisSpread = leftPage != null ? [rightPage, leftPage] : [rightPage];

  for (const loadPage of pagesOnThisSpread) {
    const loadKey = String(loadPage);
    if (!state.mushaf.pages[loadKey]) {
      try {
        await ensureMushafPage(loadKey);
        if (!isCurrentGeneration(generation)) return;
      } catch (err) {
        if (!isCurrentGeneration(generation)) return;
        console.error('[mushaf] failed to load page', loadKey, err);
        flagLoad('mushaf-page', true);
      }
    }
  }

  // (2026-12-29) LOADING IS NOT READING. This used to credit every page whose
  // data arrived, so opening page 1 for two seconds gave a reader a page read,
  // an active day and a streak of one. The credit now belongs to the dwell -
  // fifteen seconds of visible time on the page, or a scroll within it,
  // whichever comes first - and js/app/mushafDwell.js owns that one rule. The
  // khatma milestone fires on the credit, not on the fetch.
  setMushafDwellListener(({ before, after }) => {
    if (before < MUSHAF_PAGE_COUNT && after >= MUSHAF_PAGE_COUNT) {
      showToast(t('khatma.completeToast', store.getState().settings.language), {
        duration: 6000,
      });
      soundDesign.playKhatmaChime(store.getState().settings.khatmaChimeSound);
    }
  });
  // (2026-12-29) The arming is not here: loading is not drawing. The renderer
  // calls noteMushafDrawn() after it commits the view, so the fifteen seconds
  // start when the page is on screen rather than when its data arrived.

  // Prefetch the adjacent spread(s) too, so tapping next/prev (or
  // swiping) feels instant most of the time instead of showing the
  // loading state on every single page turn — the whole point of a
  // "flip through it" reader. In a spread the neighbors are two pages
  // away (both sheets of the next pair).
  const adjacentAnchors = spreadOn
    ? [nextSpreadPage(rightPage), prevSpreadPage(rightPage)]
    : [mushafNextPage(page), mushafPrevPage(page)];
  for (const adj of adjacentAnchors) {
    if (adj == null) continue;
    for (const adjPage of spreadOn ? [adj, adj + 1] : [adj]) {
      const adjKey = String(adjPage);
      if (
        adjKey !== key &&
        adjPage >= 1 &&
        adjPage <= MUSHAF_PAGE_COUNT &&
        !state.mushaf.pages[adjKey]
      ) {
        ensureMushafPage(adjKey).catch(() => {
          /* best-effort prefetch; a real navigation there will retry */
        });
      }
    }
  }

  // Word-by-word study data for every surah touched by this page, so the
  // words render as tappable spans immediately rather than only after a
  // separate fetch triggered by the first tap.
  if (state.settings.mushafPrefs.wordByWordStudy) {
    const freshDoc = store.getState().mushaf.pages[key];
    if (freshDoc) {
      for (const chapter of freshDoc.chapters) {
        ensureQuranWordsData(store.getState(), chapter.number);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Word study + tafsir: lazy data loading                              */
/* ------------------------------------------------------------------ */

/**
 * (v5.2.77, BUG-05) drop every in-flight lazy-fetch marker so a late
 * resolve after RESET_ALL / RESTORE_STATE cannot repopulate wiped
 * ephemeral data. Called from stateSub.resetStaleFetchGuards().
 * Promise-shared singletons (quranMeta, wordDict) resolve idempotently
 * through their own guards; clearing the Sets is sufficient to stop
 * stale per-surah/page/text writes because dispatchSurahDoc paths
 * re-check state before writing (and stateSub resets guards).
 */
export function clearLazyInFlightFetches() {
  quranSurahFetchesInFlight.clear();
  mushafPageFetchesInFlight.clear();
  quranWordsFetchesInFlight.clear();
  tafsirTextFetchesInFlight.clear();
}

export function invalidateLazyFetches() {
  lazyDataGeneration += 1;
  rt.lazyDataGeneration = lazyDataGeneration;
  clearLazyInFlightFetches();
  clearQuranDataFetches();
  for (const resource of singletonResources) resource.invalidate();
  cancelBulkResources();
}

/**
 * (v5.2.75, UP-01) lemma dictionary: fetched once (first word-study open
 * of the session), cached in the ephemeral wordDict slice. Concurrent
 * callers share one promise; failure flags the tier (the popup simply
 * omits the Meanings section) and retries on the next open.
 */
export function ensureWordDict() {
  const snap = store.getState().wordDict;
  if (snap?.index) return Promise.resolve(true);
  return wordDictResource.run(
    async () => {
      const raw = await fetchJSON(QURAN_DICT_URL);
      const entries = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw.entries : null;
      if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
        throw new Error('malformed dict file');
      }
      return entries;
    },
    {
      success: (entries, { current }) => {
        store.dispatch(actions.setWordDict(entries));
        if (!current()) return false;
        flagLoad('word-dict', false);
        return true;
      },
      failure: (err, { current }) => {
        if (isMissingResourceError(err)) console.warn('[wordStudy] dict not bundled', err);
        else console.error('[wordStudy] failed to load dict', err);
        store.dispatch(actions.setWordDict(null));
        if (!current()) return false;
        flagLoad('word-dict', true);
        return false;
      },
    }
  );
}

/**
 * (v5.17.224, C40) the bundled release notes for About: fetched once when
 * About first opens, ephemeral. Failure is quiet (About shows a plain
 * line and retries on the next open); nothing is ever sent anywhere.
 */
/**
 * (2026-12-26) the content for the days the calendar computes: fetched once when
 * Home first renders, kept for the session. Validated on arrival - an entry
 * keyed to a day nobody computes is refused rather than rendered on the wrong
 * date, which is the loader's side of the rule the tests assert.
 */
export function ensureOccasionContent() {
  const snap = store.getState().occasionContent;
  if (snap?.entries) return Promise.resolve(true);
  if (snap?.failed) return Promise.resolve(false);
  return occasionContentResource.run(
    async () => {
      const raw = await fetchJSON(OCCASION_CONTENT_URL);
      const entries = raw && typeof raw === 'object' ? raw.entries : null;
      if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
        throw new Error('malformed occasion-content file');
      }
      const problems = validateEntries(entries);
      if (problems.length) throw new Error(`occasion content: ${problems.join('; ')}`);
      return entries;
    },
    {
      success: (entries) => {
        store.dispatch(actions.setOccasionContent(entries));
        return true;
      },
      failure: (err) => {
        console.warn('[occasions] content not available', err);
        store.dispatch(actions.setOccasionContent(null));
        return false;
      },
    }
  );
}

export function ensureWhatsNew() {
  if (store.getState().whatsNew?.releases) return Promise.resolve(true);
  return whatsNewResource.run(async () => cleanWhatsNew(await fetchJSON(WHATS_NEW_URL)), {
    success: (releases) => {
      store.dispatch(actions.setWhatsNew(releases));
      return releases.length > 0;
    },
    failure: (err) => {
      console.warn('[whatsNew] not available', err);
      store.dispatch(actions.setWhatsNew(null));
      return false;
    },
  });
}

/**
 * (v5.6.0) root core-meanings: fetched once (first word-study open of
 * the session), cached in the ephemeral rootsMeaning slice. Same
 * singleton-promise shape as ensureWordDict; failure flags the tier
 * (the root block simply omits the meaning line) and retries on the
 * next open.
 */
export function ensureRootsMeaning() {
  const snap = store.getState().rootsMeaning;
  if (snap?.index) return Promise.resolve(true);
  return rootsMeaningResource.run(
    async () => {
      const raw = await fetchJSON(ROOTS_MEANING_URL);
      const entries = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw.entries : null;
      if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
        throw new Error('malformed roots-meaning file');
      }
      return entries;
    },
    {
      success: (entries, { current }) => {
        store.dispatch(actions.setRootsMeaning(entries));
        if (!current()) return false;
        flagLoad('roots-meaning', false);
        return true;
      },
      failure: (err, { current }) => {
        if (isMissingResourceError(err)) console.warn('[wordStudy] roots-meaning not bundled', err);
        else console.error('[wordStudy] failed to load roots-meaning', err);
        store.dispatch(actions.setRootsMeaning(null));
        if (!current()) return false;
        flagLoad('roots-meaning', true);
        return false;
      },
    }
  );
}

/**
 * (v4.4) Translation-tray data: the per-surah docs of every chapter on
 * the CURRENT mushaf page. Idempotent + in-flight-guarded like every
 * other ensure here; failures are logged only — the tray renders its
 * skeleton row and a retry happens on the next render/navigation.
 */
export async function ensureMushafSurahDocs(state) {
  const generation = lazyDataGeneration;
  // (v5.17.21) Same route resolution as the page loader above: on a
  // `?s=&ay=` arrival the URL carries no page, so reading it directly
  // armed the tray for page 1's surahs while the book was open at 2:255 —
  // a translation of the wrong ayah's surah, next to the right one.
  const page = mushafRoutePage(state).page;
  // (v4.5) the tray lists every ayah of the SPREAD — both facing pages.
  const spreadOn = mushafSpreadActive(state.settings.mushafPrefs);
  const right = spreadOn ? spreadRightPage(page) : page;
  const left = spreadOn ? spreadLeftPage(right) : null;
  const docs = [
    state.mushaf.pages[String(right)],
    left != null ? state.mushaf.pages[String(left)] : null,
  ].filter(Boolean);
  if (!docs.length || !docs.some((d) => d.chapters?.length)) return;
  for (const pageDoc of docs) {
    for (const chapter of pageDoc.chapters) {
      const id = String(chapter.number);
      if (state.quran.surahs[id] || quranSurahFetchesInFlight.has(id)) continue;
      quranSurahFetchesInFlight.add(id);
      try {
        await dispatchSurahDoc(id);
        if (!isCurrentGeneration(generation)) return;
      } catch (err) {
        if (!isCurrentGeneration(generation)) return;
        console.error('[mushaf-tray] failed to load surah', id, err);
      } finally {
        if (isCurrentGeneration(generation)) quranSurahFetchesInFlight.delete(id);
      }
    }
  }
  // (v5.2.74, UP-08) the tray's compare lines need the second edition's
  // overlay for every chapter on the page — no-op when compare is off.
  // (v5.2.78, UP-06) third edition rides alongside.
  for (const pageDoc of docs) {
    for (const chapter of pageDoc.chapters) {
      ensureTranslationBDoc(chapter.number);
      ensureTranslationCDoc(chapter.number);
    }
  }
}

export async function ensureQuranWordsData(state, surahNumber) {
  const id = String(surahNumber);
  if (state.quranWords[id]) return true;
  const existing = quranWordsFetchesInFlight.get(id);
  if (existing) return existing;
  const generation = lazyDataGeneration;
  const request = (async () => {
    try {
      const [words, study] = await Promise.all([
        fetchJSON(QURAN_WORDS_URL(id)),
        fetchJSON(QURAN_WORD_STUDY_URL(id)),
      ]);
      if (!isCurrentGeneration(generation)) return false;
      const materialized = {};
      for (const [ayah, rows] of Object.entries(words || {})) {
        const studyRows = Array.isArray(study?.[ayah]) ? study[ayah] : [];
        const byIndex = new Map(studyRows.map((row) => [Number(row?.i), row]));
        materialized[ayah] = (rows || []).map((word) => {
          const row = byIndex.get(Number(word?.i));
          if (!row) return { ...word };
          const contextualCitation = row.mCitation || row.contextualCitation || row.citation;
          const irabCitation = row.iCitation || row.irabCitation;
          return {
            ...word,
            study: {
              contextualMeaning: {
                ar: typeof row.mA === 'string' ? row.mA : '',
                source: typeof row.mSrc === 'string' ? row.mSrc : '',
                ...(contextualCitation != null ? { citation: contextualCitation } : {}),
              },
              irab: {
                ar: typeof row.iA === 'string' ? row.iA : '',
                en: typeof row.iE === 'string' ? row.iE : '',
                source: typeof row.iSrc === 'string' ? row.iSrc : '',
                ...(irabCitation != null ? { citation: irabCitation } : {}),
              },
              coverage: 'quran-token',
            },
          };
        });
      }
      if (!isCurrentGeneration(generation)) return false;
      store.dispatch(actions.setQuranWords(id, materialized));
      flagLoad('quran-words', false);
      return true;
    } catch (err) {
      if (!isCurrentGeneration(generation)) return false;
      if (isMissingResourceError(err)) console.warn('[wordStudy] word data not bundled', id, err);
      else console.error('[wordStudy] failed to load word data', id, err);
      flagLoad('quran-words', true);
      return false;
    } finally {
      if (quranWordsFetchesInFlight.get(id) === request) quranWordsFetchesInFlight.delete(id);
    }
  })();
  quranWordsFetchesInFlight.set(id, request);
  return request;
}

export async function ensureQuranRoots(state) {
  if (state.quranRoots) return true;
  return quranRootsResource.run(
    async () => {
      const roots = await fetchJSON(QURAN_ROOTS_URL);
      return roots;
    },
    {
      success: (roots, { current }) => {
        store.dispatch(actions.setQuranRoots(roots));
        if (!current()) return false;
        flagLoad('quran-roots', false);
        return true;
      },
      failure: (err) => {
        if (isMissingResourceError(err)) console.warn('[wordStudy] root index not bundled', err);
        else if (isTimeoutError(err)) console.warn('[wordStudy] root index timed out', err);
        else console.error('[wordStudy] failed to load root index', err);
        rt.quranRootsFetchStarted = false;
        rt.quranRootsCooldownUntil = Date.now() + 30_000;
        flagLoad('quran-roots', true);
        return false;
      },
    }
  );
}

// The root-family browser's uncapped index (~2.3 MB): fetched once the
// first time the roots view opens, then served offline by the SW's
// stale-while-revalidate /data strategy. (v5.2.77, BUG-02) failure now
// flags the tier so the view renders error + Retry instead of a forever
// degraded capped index with no recovery path.
export async function ensureQuranRootsFull(state) {
  if (state.quranRootsFull) return true;
  return quranRootsFullResource.run(
    async () => {
      const roots = await fetchJSON(QURAN_ROOTS_FULL_URL);
      return roots;
    },
    {
      success: (roots, { current }) => {
        store.dispatch(actions.setQuranRootsFull(roots));
        if (!current()) return false;
        flagLoad('quran-roots-full', false);
        return true;
      },
      failure: (err) => {
        if (isMissingResourceError(err)) console.warn('[roots] full root index not bundled', err);
        else if (isTimeoutError(err)) console.warn('[roots] full root index timed out', err);
        else console.error('[roots] failed to load full root index', err);
        rt.quranRootsFullFetchStarted = false;
        rt.quranRootsFullCooldownUntil = Date.now() + 30_000;
        flagLoad('quran-roots-full', true);
        return false;
      },
    }
  );
}

export async function ensureTafsirEditions(state) {
  if (state.tafsirEditions) return true;
  return tafsirEditionsResource.run(
    async () => {
      const editions = await fetchJSON(TAFSIR_EDITIONS_URL);
      return editions;
    },
    {
      success: (editions, { current }) => {
        store.dispatch(actions.setTafsirEditions(editions));
        if (!current()) return false;
        flagLoad('tafsir-editions', false);
        return true;
      },
      failure: (err) => {
        if (isMissingResourceError(err)) console.warn('[tafsir] editions catalog not bundled', err);
        else if (isTimeoutError(err)) console.warn('[tafsir] editions catalog timed out', err);
        else console.error('[tafsir] failed to load editions catalog', err);
        rt.tafsirEditionsFetchStarted = false;
        rt.tafsirEditionsCooldownUntil = Date.now() + 30_000;
        flagLoad('tafsir-editions', true);
        return false;
      },
    }
  );
}

export async function ensureTajweedPool(state) {
  if (state.tajweedPool) return true;
  return tajweedPoolResource.run(
    async () => {
      const pool = await fetchJSON(TAJWEED_PRACTICE_POOL_URL);
      return pool;
    },
    {
      success: (pool, { current }) => {
        store.dispatch(actions.setTajweedPool(pool));
        if (!current()) return false;
        flagLoad('tajweed-pool', false);
        return true;
      },
      failure: (err) => {
        if (isMissingResourceError(err)) console.warn('[tajweed] practice pool not bundled', err);
        else if (isTimeoutError(err)) console.warn('[tajweed] practice pool timed out', err);
        else console.error('[tajweed] failed to load practice pool', err);
        rt.tajweedPoolFetchStarted = false;
        rt.tajweedPoolCooldownUntil = Date.now() + 30_000;
        flagLoad('tajweed-pool', true);
        return false;
      },
    }
  );
}

/** Bundled editions fetch from the app's own data/ folder; on-demand
 *  ("remote") editions only ever fetch when `allowRemote` is explicitly
 *  passed (the person tapped "Download") — never silently over the network. */
export async function ensureTafsirText(state, editionId, surahNumber, allowRemote = false) {
  const id = String(surahNumber);
  const key = `${editionId}:${id}`;
  if (state.tafsir?.[editionId]?.[id]) return true;
  const existing = tafsirTextFetchesInFlight.get(key);
  if (existing) return existing;
  const edition = (state.tafsirEditions?.editions || []).find((e) => e.id === editionId);
  if (!edition) return false;
  if (!edition.bundled && !allowRemote) return false;
  const generation = lazyDataGeneration;
  const request = (async () => {
    try {
      const url = edition.bundled
        ? TAFSIR_TEXT_URL(editionId, id)
        : TAFSIR_REMOTE_URL(edition.slug, id);
      const raw = await fetchJSON(url);
      const text = Array.isArray(raw)
        ? Object.fromEntries(
            raw
              .filter((r) => r.ayah != null && r.text)
              .map((r) => [String(r.ayah), String(r.text).trim()])
          )
        : raw;
      if (!isCurrentGeneration(generation)) return false;
      store.dispatch(actions.setTafsirText(editionId, id, text));
      flagLoad('tafsir-text', false);
      return true;
    } catch (err) {
      if (!isCurrentGeneration(generation)) return false;
      if (isMissingResourceError(err)) console.warn('[tafsir] text not bundled', key, err);
      else console.error('[tafsir] failed to load text', key, err);
      flagLoad('tafsir-text', true);
      return false;
    } finally {
      if (tafsirTextFetchesInFlight.get(key) === request) tafsirTextFetchesInFlight.delete(key);
    }
  })();
  tafsirTextFetchesInFlight.set(key, request);
  // (v5.17.341) Tell the render layer this text is on its way, so its skeleton
  // means "coming" rather than "bundled and not cached".
  beginTafsirTextRequest(editionId, id);
  request.finally(() => endTafsirTextRequest(editionId, id));
  return request;
}

/** Open the shared ayah-detail + tafsir modal from anywhere (Mushaf tap,
 *  classic reader's Tafsir button, or the word-study popover's "open
 *  tafsir" shortcut). `page` is the Mushaf page to record on a new
 *  bookmark, or null when opened from a context with no page concept. */
/** Best-effort page lookup for contexts where we don't already know the
 *  page (root-jump, tafsir tab switches, the classic reader's Tafsir
 *  button): search pages already in memory first, then fall back to the
 *  Mushaf index's "first page of this surah" if it's loaded, else null
 *  (in which case the ayah-detail modal simply omits the bookmark button). */
export function currentAyahDetailPage(surah, ayah) {
  const state = store.getState();
  for (const [pageNum, doc] of Object.entries(state.mushaf.pages)) {
    const chapter = doc.chapters.find((c) => String(c.number) === String(surah));
    if (chapter?.verses.some((v) => String(v.number) === String(ayah))) return Number(pageNum);
  }
  return state.mushaf.meta?.surahFirstPage?.[String(surah)] || null;
}

export async function openAyahStudy(surah, ayah, page = null, { focusSelector = null } = {}) {
  const generation = rt.lazyDataGeneration;
  const modalGeneration = getModalGeneration();
  const current = () =>
    generation === rt.lazyDataGeneration && modalGeneration === getModalGeneration();
  const openingState = store.getState();
  // This optional action must not delay Study Mode or reopen it once visible.
  const mapRequest =
    openingState.activeView !== VIEWS.MUSHAF && !openingState.mushaf?.meta
      ? ensureMushafMeta().catch(() => false)
      : null;
  // (B9) join the shared meta fetch: never a duplicate request, never a
  // modal on empty Arabic without the load-failed toast behind it.
  await fetchQuranMetaShared({ announce: true });
  if (!current()) return;
  let state = store.getState();
  if (!state.quran.surahs[String(surah)]) {
    try {
      await dispatchSurahDoc(surah);
    } catch {
      /* best effort */
    }
  }
  if (!current()) return;
  await ensureTafsirEditions(store.getState());
  if (!current()) return;
  state = store.getState();
  // (GROWTH-01 delight 3) quiet study acknowledgement: when this ayah had
  // a panel picked earlier this session, reopen it silently instead of the
  // global default. No new setting, no persistence — just continuity.
  const remembered = sessionValue(`study-tab:${surah}:${ayah}`);
  const defaultId =
    (typeof remembered === 'string' && remembered) ||
    state.mushafSession?.tafsirTab ||
    state.settings.mushafPrefs.defaultTafsir;
  if (!current()) return;
  store.dispatch(actions.setMushafSession({ tafsirTab: defaultId }));
  if (defaultId) await ensureTafsirText(store.getState(), defaultId, surah);
  if (!current()) return;
  // (v5.2.74, UP-08) the study modal's compare line needs the second
  // edition's overlay — fire-and-forget (the modal shows the primary
  // edition first, the compare line appears when the overlay lands).
  // (v5.2.78, UP-06) third edition + third tafsir ride alongside.
  if (store.getState().settings.quranTranslationB) {
    ensureTranslationBDoc(surah);
  }
  if (store.getState().settings.quranTranslationC) {
    ensureTranslationCDoc(surah);
  }
  // The compare column's bundled second source loads alongside the primary
  // tab — otherwise the picker would show a skeleton with no fetch behind
  // it. Remote editions stay on-demand via the primary tab's download flow.
  state = store.getState();
  const compareB = state.settings.tafsirCompareB;
  if (compareB && compareB !== defaultId) {
    try {
      await ensureTafsirText(store.getState(), compareB, surah);
    } catch {
      /* best effort — the panel degrades to picker-only */
    }
  }
  const compareC = store.getState().settings.tafsirCompareC;
  if (compareC && compareC !== defaultId && compareC !== compareB) {
    try {
      await ensureTafsirText(store.getState(), compareC, surah);
    } catch {
      /* best effort — the panel degrades to picker-only */
    }
  }
  if (!current()) return;
  state = store.getState();
  const surahDoc = state.quran.surahs[String(surah)];
  const verseText = surahDoc?.ayahs?.find((a) => String(a.number) === String(ayah))?.text || '';
  // (2026-12-26) opened FROM a page, the modal shows that page's own bytes: the
  // two corpora differ on 6,194 of 6,236 ayahs, and one tap used to change the
  // text under the reader's eye. A context with no page (the classic reader)
  // keeps the verse corpus it is drawing.
  const pageDoc = page != null ? state.mushaf.pages?.[String(page)] : null;
  const arabicText = ayahTextForSurface(pageDoc, surah, ayah, verseText);
  // (v5.2.18) the study panel loads on demand (static import pulled the
  // whole book view into the boot parse).
  const { buildMushafAyahDetail, buildStudyMushafLink } = await import('../views/ayahStudy.js');
  if (!current()) return;
  openModal(buildMushafAyahDetail(arabicText, surahDoc, surah, ayah, state, page), {
    labelledBy: 'modal-title-mushaf-ayah',
    focusSelector,
  });
  if (!mapRequest) return;
  const openedGeneration = getModalGeneration();
  const slot = document.querySelector('#modal-root [data-study-mushaf-slot]');
  void mapRequest.then((loaded) => {
    if (
      !loaded ||
      generation !== rt.lazyDataGeneration ||
      openedGeneration !== getModalGeneration()
    )
      return;
    if (slot?.isConnected && !slot.querySelector('[data-action="study-open-in-mushaf"]')) {
      slot.insertAdjacentHTML('beforeend', buildStudyMushafLink(store.getState(), surah, ayah));
    }
  });
}
