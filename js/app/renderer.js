/**
 * renderer.js
 * Treats state as read-only input and produces DOM output. Two render tiers:
 *  1. Shell (topbar + nav) — re-rendered only when settings/activeView change
 *     in a way that affects it (cheap either way, but kept separate for clarity).
 *  2. Main view — swapped entirely on every relevant state change, selected
 *     by state.activeView via VIEW_TABLE.
 *
 * No view module touches the DOM directly except through the strings they
 * return; only this file and app.js's event delegation actually mutate DOM.
 *
 * ---------------------------------------------------------------------------
 * The patch engine (v3.9) — why innerHTML assignment alone was not enough
 * ---------------------------------------------------------------------------
 * Every tap dispatches an action, and every action used to re-assign the
 * innerHTML of topbar, nav, main and the player bar — even when the new HTML
 * was byte-identical to what was already on screen. Re-assigning innerHTML
 * forces the browser to re-parse, re-create every node, restart every CSS
 * animation/transition, drop focus, and re-decode images: the "F5 refresh"
 * flash on parts of the page. That was the single most reported UX defect.
 *
 * patchHTML() is the universal fix, in four escalating tiers:
 *   1. IDENTICAL STRING → assign nothing. The hot path for taps whose render
 *      output didn't change a region (most taps touch one region at most).
 *   2. CHANGED STRING → child reconcile, descending. Children are matched
 *      greedily in order, first by exact identity (outerHTML — byte-identical
 *      subtrees bind first and are then skipped entirely) and, failing that,
 *      by STRUCTURAL identity (same namespace + tag + id — see structuralKey).
 *      A structural match keeps the live DOM node and updates it in place:
 *      attributes are synced, then the reconcile recurses into its children.
 *      Unchanged subtrees therefore never restart their CSS animations, never
 *      re-decode images, never lose their inner scroll positions, and inputs
 *      sitting in an unchanged subtree keep focus naturally. The structural
 *      tier is what fixed the focus-mode flicker (v3.13): a single-root view
 *      like `<section class="focus">` used to fail exact matching on every
 *      counter tap — the whole root was destroyed and rebuilt, which is
 *      itself an innerHTML replacement by another name. Now the root is
 *      matched structurally and patched in place, so only the genuinely
 *      changed nodes (the count text, the ring's --pct) are touched and the
 *      ring's stroke-dashoffset transition finally gets to animate.
 *   3. FOCUS SALVAGE — when the focused form field itself sits inside a
 *      replaced subtree (e.g. search-as-you-type re-renders the input with a
 *      new value attribute), focus is captured before the patch and restored
 *      to the matching field afterwards, with the text selection preserved.
 *      (In-place patches never replace the focused node, so this tier
 *      naturally becomes a no-op for them.)
 *
 * Attribute syncing is safe for form fields by construction: setting the
 * `value`/`checked` ATTRIBUTES only changes their DEFAULT values — the live,
 * user-owned property state is never written, so typed-ahead text and
 * user toggles survive every patch.
 *
 * The matchers (matchChildren, matchChildrenDeep) and the key functions are
 * pure functions on node-like inputs, so they are directly unit-testable
 * without a DOM (tests/renderPatch.test.js).
 */

import {
  clearMushafTarget,
  completeHadithReveal,
  consumeMushafTarget,
  hadithRevealBlock,
  pendingHadithReveal,
  setMushafTarget,
  trackHadithReveal,
} from '../ui/readingTokens.js';
import { VIEWS, APP_NAME } from '../core/config.js';
import { ROUTE_CSS } from '../core/config/routeCss.js';
import { t } from '../core/i18n.js';
import { buildHash, consumePopNavigation } from '../core/router.js';
import { scrollBehavior } from '../core/utils.js';
import { keepInView } from './keepInView.js';
import { noteMushafDrawn } from './mushafDwell.js';
import { hadithRefParts } from '../domain/hadithRef.js';
import { noteHadithRevealFailed } from '../ui/readerNotice.js';
import { actions, store } from '../core/state.js';
import { rt } from './rt.js';
import { showToast } from '../ui/toast.js';
import { renderTopBar, renderNav, languageToggleHTML } from '../ui/shell.js';
import { skeletonLines } from '../ui/skeleton.js';
import { loadErrorStateHTML } from '../ui/emptyState.js';
import { renderHome, syncPrayerRibbonStack } from '../views/home.js';
import { renderLibrary } from '../views/library.js';
import { renderCategory } from '../views/category.js';
import { renderMood } from '../views/mood.js';
import { renderFocus } from '../views/focus.js';
import { renderFavorites } from '../views/favorites.js';
import { renderCollection } from '../views/collection.js';
import { renderTasbih } from '../views/tasbih.js';
import { renderPrayer } from '../views/prayer.js';
import { renderQibla } from '../views/qibla.js';
import { renderRamadan } from '../views/ramadan.js';
import { renderZakat } from '../views/zakat.js';
import { renderSettings, settingsSectionForSlug } from '../views/settings.js';
import { renderEditor } from '../views/editor.js';
import { renderPlayerBar } from '../views/playerBar.js';

const VIEW_TABLE = {
  [VIEWS.HOME]: renderHome,
  [VIEWS.LIBRARY]: renderLibrary,
  [VIEWS.CATEGORY]: renderCategory,
  [VIEWS.MOOD]: renderMood,
  [VIEWS.FOCUS]: renderFocus,
  [VIEWS.FAVORITES]: renderFavorites,
  [VIEWS.COLLECTION]: renderCollection,
  [VIEWS.TASBIH]: renderTasbih,
  [VIEWS.PRAYER]: renderPrayer,
  [VIEWS.QIBLA]: renderQibla,
  [VIEWS.RAMADAN]: renderRamadan,
  [VIEWS.ZAKAT]: renderZakat,
  [VIEWS.SETTINGS]: renderSettings,
  [VIEWS.EDITOR]: renderEditor,
};

/**
 * (v5.2.15) Lazy leaf views, (v5.2.18) heavy views, (PERF-01A) deferred
 * hub views. These fifteen routes are renderer-only in app code — editor
 * stays static because handlers/editor.js and handlers/content.js import
 * its builders, settings/prayer/tasbih stay static (events.js, stateSub.js
 * and handlers import their helpers), and the tafsir/tajweed panels stay
 * static (their handler edges carry no view weight worth chasing). The nine leaves are small (68–250 lines);
 * the Mushaf, classic reader, and hadith browser are the three largest
 * view modules in the app. They load via dynamic import() on first
 * visit; the SW precache still ships them (APP_SHELL entries unchanged),
 * so offline works identically. The F-005 reachability gate follows
 * dynamic import() specifiers, so it keeps passing.
 *
 * Contract: skeleton while loading (sr-announced, non-empty #main so the
 * e2e smoke's not-to-be-empty assertion holds), error + Retry through the
 * existing loadErrors machinery (tier `view-<name>`, same retry-load
 * button every other tier uses — no new data-actions to gate).
 */
const LAZY_VIEW_LOADERS = {
  [VIEWS.QUIZ]: () => import('../views/quiz.js').then((m) => m.renderQuiz),
  [VIEWS.OFFLINE]: () => import('../views/offline.js').then((m) => m.renderOffline),
  // (v5.17.19) Lazy on purpose: the renderer is at its 19 static view-import
  // cap, so a new view must never be a static import.
  [VIEWS.TAJWEED_COURSE]: () =>
    import('../views/tajweedCourseView.js').then((m) => m.renderTajweedCourse),
  [VIEWS.ABOUT]: () => import('../views/about.js').then((m) => m.renderAbout),
  [VIEWS.AMBIENT]: () => import('../views/ambient.js').then((m) => m.renderAmbient),
  [VIEWS.GARDEN]: () => import('../views/garden.js').then((m) => m.renderGarden),
  [VIEWS.MUTASHABIHAT]: () => import('../views/mutashabihat.js').then((m) => m.renderMutashabihat),
  [VIEWS.JOURNAL]: () => import('../views/journal.js').then((m) => m.renderJournal),
  // (v5.17.192, C23) the private per-ayah notes list; lazy like every
  // new view (the renderer is at its static-import cap).
  // (2026-12-29) The memorisation door; lazy like every new view.
  [VIEWS.HIFZ]: () => import('../views/hifz.js').then((m) => m.renderHifz),
  [VIEWS.MY_NOTES]: () =>
    import('../views/myNotes.js').then(
      (m) => (state) => m.renderMyNotes(state, { storageFault: store.storageFault })
    ),
  [VIEWS.KIDS]: () => import('../views/kids.js').then((m) => m.renderKids),
  [VIEWS.CERTIFICATE]: () => import('../views/certificate.js').then((m) => m.renderCertificate),
  // (v5.2.18) Heavy views. The Mushaf, the classic reader, and the
  // hadith browser are the three largest view modules; their last
  // static app-layer edges (modal builders in forms/handlers, the
  // long-press quick sheet in events.js) went dynamic in the same
  // release, so nothing parses them before first visit anymore.
  // (PERF-01A) Statistics, the audio manager and the roots study view
  // joined the lazy set: renderer-only modules (no handler imports
  // their builders) on infrequently-first-visited routes.
  [VIEWS.STATISTICS]: () => import('../views/statistics.js').then((m) => m.renderStatistics),
  [VIEWS.AUDIO]: () => import('../views/audioManager.js').then((m) => m.renderAudio),
  [VIEWS.ROOTS]: () => import('../views/roots.js').then((m) => m.renderRoots),
  [VIEWS.MUSHAF]: () => import('../views/mushafReader.js').then((m) => m.renderMushaf),
  [VIEWS.QURAN]: () => import('../views/quran.js').then((m) => m.renderQuran),
  [VIEWS.HADITH]: () => import('../views/hadith.js').then((m) => m.renderHadith),
  // (2027-01-01) Four more that only this file imports and that no boot path opens:
  // measured at 14.1 KB gzipped together on the boot graph, and reachable only by
  // navigating to their route. The startup-budget gate reads LAZY_VIEW_KEYS, so it
  // records the move rather than having to be told about it.
  [VIEWS.SEARCH]: () => import('../views/search.js').then((m) => m.renderSearch),
  [VIEWS.COLLECTIONS]: () => import('../views/collections.js').then((m) => m.renderCollections),
  [VIEWS.CHECKLIST]: () => import('../views/checklist.js').then((m) => m.renderChecklist),
  [VIEWS.CALENDAR]: () => import('../views/calendar.js').then((m) => m.renderCalendar),
};

/** Lazy view keys, exported for the startup-budget gate. */
export const LAZY_VIEW_KEYS = Object.keys(LAZY_VIEW_LOADERS);

const lazyViewCache = new Map();
const lazyViewPending = new Set();
const lazyViewFailed = new Set();

/** Test-only: drop lazy caches so cases isolate. */
export function resetLazyViewsForTests() {
  lazyViewCache.clear();
  lazyViewPending.clear();
  lazyViewFailed.clear();
}

function viewTierKey(view) {
  return `view-${view}`;
}

function kickLazyViewLoad(view) {
  if (lazyViewCache.has(view) || lazyViewPending.has(view)) return;
  const loader = LAZY_VIEW_LOADERS[view];
  if (!loader) return;
  lazyViewPending.add(view);
  loader().then(
    (fn) => {
      lazyViewPending.delete(view);
      lazyViewFailed.delete(view);
      lazyViewCache.set(view, fn);
      if (store.getState().activeView === view)
        render(store.getState(), { trigger: 'lazy-resolved' });
    },
    (err) => {
      console.error('[renderer] lazy view failed', view, err);
      lazyViewPending.delete(view);
      lazyViewFailed.add(view);
      store.dispatch(actions.setLoadError(viewTierKey(view), true));
      if (store.getState().activeView === view)
        render(store.getState(), { trigger: 'lazy-failed' });
    }
  );
}

/**
 * Resolve the render function for the active view, or null when a lazy
 * view has not finished loading (the caller falls back to renderHome's
 * slot only for genuinely unknown routes — lazy views render a skeleton
 * or error state instead, via lazyPlaceholderHTML).
 */
function resolveViewFn(state) {
  const staticFn = VIEW_TABLE[state.activeView];
  if (staticFn) return staticFn;
  if (!LAZY_VIEW_LOADERS[state.activeView]) return null;
  if (lazyViewCache.has(state.activeView)) return lazyViewCache.get(state.activeView);
  return null;
}

/**
 * HTML for a lazy view that is not ready yet: skeleton while the import
 * is in flight, error + Retry when it failed. A cleared loadErrors flag
 * with a stale module failure means the person pressed Retry (the
 * DATA_LOAD_RETRY dispatch always notifies): drop the stale failure and
 * re-kick the import instead of showing the error again.
 */
function lazyPlaceholderHTML(state) {
  const lang = state.settings.language;
  const tierKey = viewTierKey(state.activeView);
  if (lazyViewFailed.has(state.activeView)) {
    if (!state.loadErrors?.[tierKey]) {
      lazyViewFailed.delete(state.activeView);
      kickLazyViewLoad(state.activeView);
      return skeletonLines(lang);
    }
    return loadErrorStateHTML({ lang, tierKey, t });
  }
  kickLazyViewLoad(state.activeView);
  return skeletonLines(lang);
}

let lastView = null;
let lastViewKey = '';
/**
 * (2026-12-31) The mushaf route that has already been revealed, as `surah:ayah`. The reveal's
 * token is one-shot, but the ROUTE is not: without this, every render of a mushaf deep link would
 * arm it again and drag a reader who had scrolled away back to the verse.
 */
let lastMushafRevealKey = '';
let lastTitleLang = null;
const scrollMemory = new Map();
// (v5.2.77, BUG-06) cap: 604 mushaf pages + search/tab keys used to grow
// without bound (cleared only on RESET_ALL). LRU-50 keeps Back-restore for
// recent surfaces while bounding memory.
const SCROLL_MEMORY_CAP = 50;
function saveScrollMemory(key, value) {
  if (scrollMemory.has(key)) scrollMemory.delete(key);
  scrollMemory.set(key, value);
  while (scrollMemory.size > SCROLL_MEMORY_CAP) {
    const oldest = scrollMemory.keys().next().value;
    scrollMemory.delete(oldest);
  }
}

/** Drop the saved scroll offsets (RESET_ALL hygiene — see PERF-03). */
export function clearScrollMemory() {
  scrollMemory.clear();
}

/**
 * (v5.2.89) THE scroller is the window, not #main: #app grows with
 * content (min-height: 100dvh, #main unconstrained), so mainEl.scrollTop
 * is permanently 0 and every scroll-memory read/write against it was a
 * silent no-op (forward views opened at stale window offsets, Back never
 * restored). These helpers centralize the real scroller so all scroll
 * paths — memory, top-jumps, settings landings — agree. Exported for
 * unit tests.
 */
// (v5.17.385) THE SCROLL POSITION IS TRACKED, NOT MEASURED IN THE RENDER.
// `window.scrollY` is a layout-dependent read: asking for it flushes every
// pending style and layout change in the document. These helpers were called
// from inside the render path - 24 times during one scroll of the surah list,
// 46 times on opening a book - so every render paid for a synchronous layout to
// learn a number the browser had already told us in its own scroll event.
// A passive scroll listener keeps the number current between renders, and
// readScrollTop now answers from it. Writes update it too, because we know where
// the browser is about to land.
let lastScrollY = 0;
let scrollTrackingBound = false;

function bindScrollTracking() {
  if (scrollTrackingBound || typeof window === 'undefined') return;
  scrollTrackingBound = true;
  lastScrollY = Number.isFinite(window.scrollY) ? window.scrollY : 0;
  // A window without listeners (a unit test's stub, a non-DOM host) still gets a
  // usable number: the first read is the position, and it stays there.
  if (typeof window.addEventListener !== 'function') return;
  window.addEventListener(
    'scroll',
    () => {
      lastScrollY = Number.isFinite(window.scrollY) ? window.scrollY : lastScrollY;
    },
    { passive: true }
  );
}

export function readScrollTop() {
  if (typeof window === 'undefined') return 0;
  if (!scrollTrackingBound) bindScrollTracking();
  return lastScrollY;
}

export function writeScrollTop(top, behavior = 'auto') {
  if (typeof window === 'undefined') return;
  const target = Math.max(0, Number(top) || 0);
  lastScrollY = target;
  try {
    window.scrollTo({ top: target, behavior });
  } catch {
    window.scrollTo(0, target);
  }
}
let mainEl = null;
let topbarEl = null;
let navEl = null;
let immersiveChromeEl = null;
let viewEnterTimer = null;
// (v5.2.73, UP-02) the deep-link slug of the last same-view settings
// arrival we already scrolled to — same-view slug→slug renders repeat on
// every unrelated dispatch, and only a NEW slug should re-scroll.
let lastSettingsSlugScroll = null;

/** Scroll memory key: view + the params that change the scrollable
 *  surface (surah id, mushaf page, search/tab context) — all 604 mushaf
 *  pages used to share one entry and restore unrelated offsets. Exported
 *  for unit tests. */
export function viewKeyOf(view, params) {
  return [
    view,
    params?.id || '',
    params?.page || '',
    params?.q || '',
    params?.tab || '',
    params?.qp || '',
    params?.tp || '',
    params?.lp || '',
    params?.qn || '',
    params?.tn || '',
    params?.ln || '',
  ].join('|');
}

/** How long the view-enter animation state ([data-view-enter]) stays on
 *  #main. Matches the viewIn keyframe's var(--dur-slow) (280ms) plus a
 *  small safety margin so the attribute outlives the animation it gates. */
export const VIEW_ENTER_MS = 350;

/**
 * Pure decision: does moving from `prevView` to `nextView` deserve the
 * one-shot entrance animation? True for genuine navigation (including the
 * very first render, whose null prev is a fresh arrival) and always false
 * for same-view re-renders — the anti-flicker guarantee: no state change
 * inside a view may ever re-run its entrance animation.
 * Exported for unit tests.
 */
export function shouldMarkViewEnter(prevView, nextView) {
  return prevView !== nextView;
}

export function mountShell() {
  mainEl = document.getElementById('main');
  topbarEl = document.getElementById('topbar');
  navEl = document.getElementById('bottomnav');
  immersiveChromeEl = document.getElementById('immersive-chrome');
}

/**
 * (PERF-02-ARCH) Routes whose DOM actually matches quran.css rules,
 * probed live (mushaf 40, quran 27, roots 8; every other route 0).
 * Exported for unit tests; the injection itself is e2e-covered.
 */
export const QURAN_CSS_ROUTES = new Set(ROUTE_CSS.quran.views);

/**
 * (v5.17.22) Route → stylesheet, so a second one does not need a second
 * near-identical injector. The tajweed course was written into quran.css and
 * therefore rendered unstyled: it is neither the mushaf nor the reader, and
 * making course visitors download 500 unrelated rules to fix that would have
 * been the wrong trade in the other direction.
 *
 * (C302) The table itself now lives in `js/core/config/routeCss.js`, a pure
 * module, so the guard that checks "a route sheet's class rendered from a route
 * that does not load it" can import the same list this injector uses instead of
 * keeping a second copy. Two copies of this table is how the defect it guards
 * came back the second time.
 */
export { ROUTE_CSS } from '../core/config/routeCss.js';

/** Inject a route's stylesheet once per session, on first entry to a route that needs it. */
function injectRouteCss(key, view) {
  const entry = ROUTE_CSS[key];
  if (!entry || !entry.views.includes(view)) return false;
  if (typeof document === 'undefined') return false;
  if (document.querySelector(`link[data-route-css="${key}"]`)) return true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = entry.href;
  link.dataset.routeCss = key;
  document.head.appendChild(link);
  return true;
}

/** Inject the book stylesheet once per session, on first entry to a route that needs it. */
export function ensureQuranCss(view) {
  // A route can need more than one sheet, so try them all rather than
  // returning on the first match.
  let injected = false;
  for (const key of Object.keys(ROUTE_CSS)) injected = injectRouteCss(key, view) || injected;
  return injected;
}

/* ------------------------------------------------------------------ */
/* Patch engine                                                        */
/* ------------------------------------------------------------------ */

/**
 * Serial identity of a top-level node. Two nodes with the same key are the
 * "same" content; the matcher is only ever given these keys.
 * Exported indirectly through tests via matchChildren; kept tiny on purpose.
 */
export function nodeKey(node) {
  if (!node) return null;
  if (node.nodeType === 3 /* TEXT */) return `\u0000t${node.nodeValue}`;
  if (node.nodeType === 8 /* COMMENT */) return `\u0000c${node.nodeValue}`;
  if (node.nodeType === 1 /* ELEMENT */) return node.outerHTML;
  return null; // doctype / processing instructions: never matched
}

/**
 * Greedy order-preserving match between previous and next top-level keys.
 * Returns matchOf[i] = index in curKeys that incKeys[i] corresponds to, or -1.
 * Matches strictly increase (both sequences stay in relative order), each
 * previous node is used at most once. O(n·m) worst case, but n and m are the
 * handful of top-level children of a mount — the fast path (all identical)
 * exits on the first equality scan per node.
 * Pure — exported for unit tests.
 */
export function matchChildren(curKeys, incKeys) {
  const used = new Array(curKeys.length).fill(false);
  const matchOf = new Array(incKeys.length).fill(-1);
  let j = 0;
  for (let i = 0; i < incKeys.length; i++) {
    const key = incKeys[i];
    if (key == null) continue;
    for (let k = j; k < curKeys.length; k++) {
      if (used[k]) continue;
      if (curKeys[k] === key) {
        used[k] = true;
        matchOf[i] = k;
        j = k + 1;
        break;
      }
    }
  }
  return matchOf;
}

/**
 * Structural identity of an element node: namespace + tag name + id, and
 * deliberately NOTHING else. Class is excluded on purpose — transient state
 * classes (`is-just-completed`, `icon-btn--playing`, `icon-btn--active`)
 * appear and disappear on an otherwise-identical node, and it is exactly
 * those taps that must patch in place rather than replace. Two elements with
 * the same structural key are "the same kind of node in the same slot"; the
 * reconcile may then keep the live one and sync it to the incoming shape.
 * Text/comment nodes return null — they are cheap to swap and carry no
 * animation state, so they only ever match by exact key.
 * Pure — exported for unit tests. Accepts any node-like object (real DOM
 * nodes or the fake objects used in tests).
 */
export function structuralKey(node) {
  if (!node || node.nodeType !== 1) return null;
  const ns = node.namespaceURI;
  const short =
    ns === 'http://www.w3.org/2000/svg'
      ? 'svg'
      : ns === 'http://www.w3.org/1999/xhtml' || ns == null
        ? 'html'
        : `other:${ns}`;
  return `${short}:${node.nodeName}${node.id ? `#${node.id}` : ''}`;
}

/**
 * Two-pass matcher. Pass 1 is the exact matcher above — byte-identical
 * subtrees bind first, which is the overwhelmingly common case and costs
 * nothing extra. Pass 2 gives every still-unmatched incoming element a
 * second chance to bind to an unmatched current element with the same
 * STRUCTURAL key, strictly after the previous structural binding (document
 * order kept) and never double-binding a node. Unmatched stays -1.
 *
 * This is the tier that fixed the focus-mode flicker: a single-root view's
 * root never matches by outerHTML once anything inside it changed, but it
 * still matches structurally, so the reconcile now descends and updates in
 * place instead of destroying and rebuilding the whole subtree.
 * Pure — exported for unit tests.
 */
export function matchChildrenDeep(curExact, incExact, curStruct, incStruct) {
  const matchOf = matchChildren(curExact, incExact);
  const used = new Array(curExact.length).fill(false);
  for (let i = 0; i < matchOf.length; i++) {
    if (matchOf[i] !== -1) used[matchOf[i]] = true;
  }
  let j = 0;
  for (let i = 0; i < incExact.length; i++) {
    if (matchOf[i] !== -1) continue; // bound exactly in pass 1
    const key = incStruct ? incStruct[i] : null;
    if (key == null) continue; // text/comment never bind structurally
    for (let k = j; k < curStruct.length; k++) {
      if (used[k]) continue;
      if (curStruct[k] != null && curStruct[k] === key) {
        used[k] = true;
        matchOf[i] = k;
        j = k + 1;
        break;
      }
    }
  }
  return matchOf;
}

/**
 * Identity selector for focus salvage: how to FIND this control again in
 * the freshly patched mount. Only resolvable, reasonably unique identities
 * are honoured (id, data-bind, name — plus data-action buttons pinned by
 * their stable dataset, e.g. the player play button across icon flips).
 * Everything else declines.
 * (v5.12.0 hostile review) buttons lost focus on every bar re-render
 * (play → pause icon swap replaces the node), so the NEXT Space went
 * global instead of landing on the button just used. data-action controls
 * now salvage like fields — the restore below only fires on a UNIQUE
 * match, so a wrong twin can never steal focus.
 */
const FOCUS_DATA_KEYS = ['action', 'id', 'key', 'surah', 'ayah', 'view', 'menu', 'edition'];
// Exported for unit tests (renderPatch.test.js) — the restore site above
// is the only production caller.
export function focusSignature(el) {
  if (!el || typeof el.matches !== 'function') return null;
  if (el.matches('input, textarea, select')) {
    if (el.id) return `#${CSS.escape(el.id)}`;
    if (el.dataset?.bind) return `[data-bind="${CSS.escape(el.dataset.bind)}"]`;
    if (el.name) return `${el.tagName.toLowerCase()}[name="${CSS.escape(el.name)}"]`;
    return null;
  }
  // Buttons, links, and role=button spans with a data-action: pin by the
  // action plus every stable data discriminator they carry. Volatile
  // attributes (classes, aria-pressed, titles) are excluded on purpose —
  // the signature must survive the very re-render that moved focus.
  if (el.matches('button[data-action], a[data-action], [role="button"][data-action]')) {
    const ds = el.dataset || {};
    if (!ds.action) return null;
    let sel = `${el.tagName.toLowerCase()}[data-action="${CSS.escape(ds.action)}"]`;
    for (const k of FOCUS_DATA_KEYS.slice(1)) {
      if (ds[k] != null && ds[k] !== '') sel += `[data-${k}="${CSS.escape(ds[k])}"]`;
    }
    return sel;
  }
  return null;
}

/**
 * Sync a structurally-matched current element to the incoming shape, in
 * place: copy attributes over (removing stale ones), then reconcile the
 * child list one level deeper. The node itself is NEVER replaced — that is
 * the whole point: its CSS transitions keep their start state, its scroll
 * position, its focus, its decoded images all survive.
 *
 * Attribute syncing is deliberately wholesale and property-safe: writing
 * the `value`/`checked`/`selected` ATTRIBUTES only changes DEFAULT state,
 * never the live user-owned property, so in-place patching cannot clobber
 * typed-ahead text or user toggles.
 */
export function patchElement(cur, inc) {
  // (v5.17.136) `open` on <details> is a USER-OWNED toggle — the same class of
  // state as an input's `value`/`checked`, which the loops below already treat
  // as property-safe. It was NOT exempt, and no view models "is this panel
  // open", so the attribute was STRIPPED on the next dispatch: every panel
  // collapsed the moment you touched anything inside it. On #/audio that made
  // the new sleep-timer ladder unusable (one tap per opening of "Recitation
  // defaults" — 5 re-opens per 6-tap walk, measured against v5.17.126, which
  // preserved them). Views whose open state genuinely IS state-driven — the
  // Settings accordions, the nav doors, the prayer panel — opt in with
  // `data-open-controlled` and keep state-owned semantics.
  const openIsUserOwned = cur.tagName === 'DETAILS' && !cur.hasAttribute('data-open-controlled');
  for (const attr of Array.from(cur.attributes)) {
    if (openIsUserOwned && attr.name === 'open') continue;
    if (!inc.hasAttribute(attr.name)) cur.removeAttribute(attr.name);
  }
  for (const attr of Array.from(inc.attributes)) {
    if (openIsUserOwned && attr.name === 'open') continue;
    if (cur.getAttribute(attr.name) !== attr.value) {
      cur.setAttribute(attr.name, attr.value);
    }
  }
  reconcileChildren(cur, Array.from(inc.childNodes));
}

/**
 * Reconcile el's child list against the incoming node list with the
 * two-pass matcher: exact-bound elements are left untouched (their subtree
 * is byte-identical by definition of the key), structural-bound elements
 * are patched in place, matched text/comment nodes are already equal,
 * unmatched incoming nodes are inserted, unmatched current nodes removed.
 * Returns true when anything moved at all.
 */
function reconcileChildren(el, incoming) {
  const current = Array.from(el.childNodes);
  const curExact = current.map(nodeKey);
  const incExact = incoming.map(nodeKey);

  // Cheap fast path: same child count AND every child byte-identical in
  // order — the whole subtree is already equal, touch nothing.
  const identical =
    curExact.length === incExact.length &&
    curExact.every((k, i) => k !== null && k === incExact[i]);
  if (identical) return false;

  const matchOf = matchChildrenDeep(
    curExact,
    incExact,
    current.map(structuralKey),
    incoming.map(structuralKey)
  );

  let cursor = el.firstChild;
  for (let i = 0; i < incoming.length; i++) {
    const mi = matchOf[i];
    if (mi === -1) {
      el.insertBefore(incoming[i], cursor); // genuinely new child
      continue;
    }
    const existing = current[mi];
    if (existing !== cursor) {
      el.insertBefore(existing, cursor); // keep the live node, move it into place
    }
    if (existing.nodeType === 1 && curExact[mi] !== incExact[i]) {
      // Structural match (exact matches are byte-identical => skip): sync
      // attributes and descend. incoming[i] is guaranteed to be an element
      // here — only elements carry structural keys.
      patchElement(existing, incoming[i]);
    }
    cursor = existing.nextSibling;
  }
  while (cursor) {
    const next = cursor.nextSibling;
    el.removeChild(cursor); // unmatched old children, in one pass
    cursor = next;
  }
  return true;
}

/**
 * Patch a mount to `html` with the tiers described in the header.
 * Returns true when the DOM was touched at all (never true when tier 1
 * short-circuited). Never throws outwards for malformed input — a failed
 * reconcile falls back to a plain innerHTML assignment, i.e. the pre-v3.9
 * behaviour, so the engine can only ever be as safe as the old path.
 */
export function patchHTML(el, html) {
  if (!el) return false;
  if (el.__html === html) return false; // tier 1: nothing to do at all

  // Focus salvage context — captured BEFORE any DOM change.
  const active = document.activeElement;
  const salvage =
    el.contains(active) && active !== el
      ? { sig: focusSignature(active), sel: selectionOf(active) }
      : null;

  let patched = false;
  try {
    const tpl = document.createElement('template');
    tpl.innerHTML = html;
    patched = reconcileChildren(el, Array.from(tpl.content.childNodes));
  } catch {
    el.innerHTML = html; // belt-and-braces fallback: the old behaviour
    patched = true;
  }

  el.__html = html;

  if (salvage && salvage.sig) {
    // (v5.12.0 hostile review) UNIQUE match only: with data-action buttons
    // now salvageable, focusing the first of several twins (two minimize
    // buttons, repeated tiles) would teleport focus somewhere wrong —
    // decline instead. Best-effort as before, never breaks rendering.
    let again = null;
    try {
      again = el.querySelectorAll(salvage.sig);
      again = again.length === 1 ? again[0] : null;
    } catch {
      again = null;
    }
    if (again && document.activeElement !== again) {
      try {
        again.focus();
        restoreSelection(again, salvage.sel);
      } catch {
        /* focus is best-effort; never let it break rendering */
      }
    }
  }
  return patched;
}

function selectionOf(el) {
  try {
    if (el && typeof el.selectionStart === 'number') {
      return { start: el.selectionStart, end: el.selectionEnd };
    }
  } catch {
    /* some input types throw on selectionStart — irrelevant */
  }
  return null;
}

function restoreSelection(el, sel) {
  if (!sel || typeof el.setSelectionRange !== 'function') return;
  try {
    el.setSelectionRange(sel.start, sel.end);
  } catch {
    /* input types without selection API */
  }
}

/* ------------------------------------------------------------------ */
/* Settings deep-link arrival (v5.2.73, UP-02)                        */
/* ------------------------------------------------------------------ */

/**
 * Pure target resolution for a settings deep-link arrival: the section id
 * to scroll to when `#/settings/<slug>` carries a known slug, else null.
 * Exported for tests; the DOM work lives in scrollToSettingsSection().
 */
export function settingsSectionScrollTarget(state) {
  if (!state || state.activeView !== VIEWS.SETTINGS) return null;
  const params = state.activeParams;
  const sectionId = params && typeof params === 'object' ? settingsSectionForSlug(params.id) : null;
  return sectionId || null;
}

/**
 * Post-render arrival: bring the deep-linked section to the viewport top
 * (the existing `scroll-margin-top` clears the sticky topbar) and move
 * focus to its <summary> so screen readers announce the section instead
 * of only #main. rAF-defers past the patch so the node exists; reduced
 * motion gets an instant jump via scrollBehavior().
 */
/**
 * (v5.17.21) Reveal the ayah a mushaf deep link asked for.
 *
 * "Open the mushaf at 2:255" could not be expressed before this: every
 * mushaf link carried a page and nothing else, so a shared link or search's
 * "open in mushaf" dropped the reader at the top of a page with the ayah
 * below the fold and no sign it was there. The view marks the ayah; this
 * brings it into view, and moves focus to it so a screen reader announces
 * the verse rather than only #main. rAF past the patch, and honouring
 * reduced motion like every other arrival in this file.
 */
function revealMushafTarget() {
  const target = consumeMushafTarget();
  if (!target) return;
  const sel = `.mushaf-ayah--target[data-surah="${target.surah}"][data-ayah="${target.ayah}"]`;
  // The deep link is the state that says whether the reader is still here: while
  // the hash still points at this verse, a missing node means the mushaf is
  // mid-re-render and the target is coming back; a changed hash means they
  // navigated elsewhere and there is nothing left to keep in view.
  const hashStillPointsHere = () => {
    const query = window.location.hash.split('?')[1];
    if (!query) return false;
    const params = new URLSearchParams(query);
    return params.get('s') === String(target.surah) && params.get('ay') === String(target.ayah);
  };
  // (B166) The mushaf own unsettled state: the page document has not landed yet,
  // or (in fullscreen) the fit has not committed. A poll in that state says
  // nothing about the contract, so it spends nothing and cannot stop the watch.
  // (2026-12-30) The prepared drag stage holds a clone of the book and of up to
  // two pages (js/app/mushafSwipe.js), inert and hidden. Asking the document for
  // "the" mushaf page could answer with a clone that was taken before the reader
  // turned the page, so every question here skips the stage.
  const liveMushaf = (el) => !el.closest('.mushaf-drag-prepared');
  const layoutUnsettled = () =>
    Boolean([...document.querySelectorAll('.mushaf-page--pending')].find(liveMushaf)) ||
    (Boolean(document.querySelector('[data-mushaf-fs]')) &&
      [...document.querySelectorAll('.mushaf-page-wrap')].find(liveMushaf)?.dataset.mushafFit !==
        'committed');
  // (v5.17.323, C119) The watch itself lives in app/keepInView.js now: the
  // reader's deep link had a second, older implementation of the same idea and it
  // was missing everything this one learned. One implementation, two callers.
  keepInView({ selector: sel, stillWanted: hashStillPointsHere, block: 'center', layoutUnsettled });
}

/**
 * (v5.17.201, C29) Reveal the hadith a shared link (#/hadith/<book>?n=N)
 * asked for: centre the highlighted card and focus it (preventScroll, the
 * card carries tabindex -1) so a screen reader announces it. The book renders
 * a skeleton while its document loads and the pager page is resolved a render
 * later, so wait for the card until a deadline (C119: a time, not a frame
 * count — the same correction the mushaf's arrival wait made in v5.17.236); the pending
 * key survives later renders until the card exists, then completes once.
 */
let hadithWatch = null;
let hadithWatchKey = null;

/** The hadith link the URL is asking for right now, or null. */
function routeHadithKey() {
  const m = /#\/hadith\/([^?]+)\?(?:[^#]*&)?n=(\d+)/.exec(window.location.hash);
  return m ? `${decodeURIComponent(m[1])}:${m[2]}` : null;
}

/**
 * (v5.17.325, C120) The third reveal, and the last one with its own loop. This
 * used to be a requestAnimationFrame loop with a frame budget: wait for the card,
 * complete, scroll, focus, stop. Same shape as the reader's reveal that C119
 * replaced, same two gaps - it stopped on arrival, so a page that grew afterwards
 * stranded the card, and when it gave up nobody was told.
 *
 * It is the shared watch now (app/keepInView.js), with the parts that are this
 * reveal's own: `stillWanted` asks the URL, `block` asks hadithRevealBlock (a card
 * taller than the viewport aligns nearest, so its own header is not pushed off the
 * top), and `onGiveUp` says so in the reader's language.
 *
 * Focus is preserved rather than invented: the card already carries tabindex="-1"
 * and this reveal already called el.focus({ preventScroll: true }) on it, so
 * focus: true keeps an existing behaviour and adds nothing.
 */
function revealHadithTarget() {
  const key = pendingHadithReveal();
  if (key) {
    // The arming token is done with; the watch owns arrival from here.
    completeHadithReveal(key);
    if (hadithWatchKey !== key) {
      hadithWatch?.stop();
      hadithWatchKey = key;
      const [bookId, num] = String(key).split(':');
      hadithWatch = keepInView({
        selector: '[data-hadith-target]',
        stillWanted: () => routeHadithKey() === key,
        block: (el) => hadithRevealBlock(el.getBoundingClientRect().height, window.innerHeight),
        focus: true,
        onGiveUp: () => {
          const state = store.getState();
          const lang = state.settings.language;
          const { book } = hadithRefParts(state, bookId, num, lang);
          noteHadithRevealFailed(book, num, lang);
        },
      });
    }
    return;
  }
  // Nothing pending: keep an existing watch armed for its own link (arrival is
  // not the end of it), and stop it only when the URL stops asking.
  if (hadithWatch && routeHadithKey() !== hadithWatchKey) {
    hadithWatch.stop();
    hadithWatch = null;
    hadithWatchKey = null;
  }
}

function scrollToSettingsSection(sectionId) {
  requestAnimationFrame(() => {
    const el = document.getElementById(sectionId);
    if (!el) return;
    el.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    try {
      el.querySelector('summary')?.focus({ preventScroll: true });
    } catch {
      /* focus is best-effort; never let it break rendering */
    }
  });
}

/* ------------------------------------------------------------------ */
/* Render                                                              */
/* ------------------------------------------------------------------ */

/**
 * (v5.17.299) The chrome — topbar, bottom nav, the floating language toggle.
 *
 * ONE definition, called from two places: render(), and boot's first paint
 * beside the skeleton. The chrome needs nothing from the network — the language
 * and the route are both known once settings hydrate — so it must not wait for
 * a data response. It did: until this release the only writer of #topbar was
 * render(), which boot calls once after the library and data load, so on a slow
 * connection the header stayed empty for as long as the connection took while
 * the skeleton sat underneath it. The extraction is what makes the early paint
 * and the real render the same code rather than two copies that drift.
 */
/**
 * (v5.17.299) Whether the painted chrome can honour its own controls yet.
 *
 * The chrome is painted before the library download. The quick-search button
 * and the nav work from that moment (the click delegation is bound first, and a
 * nav tap is an anchor the router resolves when it initialises), but the
 * language switch changes lang and dir together and can only be honoured by a
 * repaint — and the repaint subscription is attached after the download. So
 * until boot says otherwise the switch is painted DISABLED: a dimmed button
 * says "not yet", a button that swallows the tap says the app is broken.
 */
let chromeInteractive = false;

export function setChromeInteractive(value) {
  chromeInteractive = value;
}

export function paintChrome(state) {
  if (!mainEl) mountShell();
  patchHTML(topbarEl, renderTopBar(state, { backDepth: rt.navBackStack?.length || 0 }));
  patchHTML(navEl, renderNav(state));
  // (v5.17.44) The language switch for chrome-hiding surfaces. It is rendered
  // unconditionally and CSS decides whether it shows, so adding a fourth
  // immersive mode later needs a class in ONE list and nothing else.
  patchHTML(
    immersiveChromeEl,
    languageToggleHTML(state.settings.language, 'topbar__lang--floating')
  );
  // The one control the painted chrome cannot honour on its own: see
  // chromeInteractive above. The real render at the end of boot repaints it
  // enabled, and that repaint is the same paintChrome call as this one.
  for (const el of [topbarEl, immersiveChromeEl]) {
    for (const btn of el?.querySelectorAll('[data-action="quick-language-toggle"]') || []) {
      btn.disabled = !chromeInteractive;
      if (chromeInteractive) btn.removeAttribute('aria-disabled');
      else btn.setAttribute('aria-disabled', 'true');
    }
  }
}

/**
 * (2026-12-31, Main) THE TRIGGER TRAVELS WITH THE RENDER. Ahmed found the page built three times per
 * turn and the trace could only say how many, not why - four identical `mushaf.page.draw` lines name
 * nothing. Every entry into render() now carries a `trigger` string (the store action that asked for
 * it, or boot, or swipe), it reaches the view, and the mushaf's draw line prints it. A count becomes a
 * diagnosis, and the fix gets an assertion it can hold: one tap, one draw with trigger tap-next.
 */
/**
 * (2026-12-31, the reviewer's NO on a2f361ee) THE KEY OUTLIVED THE VIEW IT WAS COMPUTED FOR. Keyed per
 * view and never cleared, leaving the mushaf and coming back to the same page matched the stored key,
 * skipped the rebuild, and left Home on screen while the store said mushaf. So the record is the LAST
 * DRAW, not a map: a skip needs both the same view and the same key, and any other view's draw
 * invalidates it by construction.
 */
let lastDraw = { view: null, key: null };

export function render(state, meta = {}) {
  if (!mainEl) mountShell();
  // (PERF-02-ARCH) the route-lazy book stylesheet goes in before the
  // view patch so first entry paints styled as soon as it arrives.
  ensureQuranCss(state.activeView);

  // (v4.5.2, I9) BACK-STACK BOOKKEEPING RUNS FIRST. The topbar patch a few
  // lines below reads rt.navBackStack to decide whether the Back button
  // exists — if the push happened in the late view-change block (after the
  // topbar was already patched), the button would always render one
  // navigation behind and effectively never appear. Capture the pop flag
  // here, once, and let the scroll-restore block below reuse it.
  const viewChanging = state.activeView !== lastView;
  const nextKeyEarly = viewKeyOf(state.activeView, state.activeParams);
  const keyChanging = nextKeyEarly !== lastViewKey;
  let wasPopNavigation = false;
  let sameViewPop = false;
  // (v5.17.201, C29) a Back step that restored a saved offset wins over a reveal.
  let restoredScroll = false;
  if (viewChanging) {
    wasPopNavigation = consumePopNavigation();
    if (wasPopNavigation) {
      if (rt.navBackStack.length) rt.navBackStack.pop();
    } else if (lastView) {
      rt.navBackStack.push(lastViewKey);
    }
  } else if (keyChanging && lastView) {
    // (v5.2.77, BUG-04) same-view traversal with a new scroll key (mushaf
    // page turns, surah jumps): honor Back-restore instead of discarding
    // the pop flag. Forward saves outgoing + jumps top; Back restores.
    sameViewPop = consumePopNavigation();
    if (!sameViewPop) saveScrollMemory(lastViewKey, readScrollTop());
  } else {
    // Same-view re-render (no key change): the pop flag belongs to the
    // NEXT navigation — consume it here or the following genuine view
    // change misfires as a pop with stale scroll.
    consumePopNavigation();
  }

  paintChrome(state);

  // (v5.12.0 hostile review H1) the static shell's skip link shipped
  // hardcoded English — localize it on every render so AR keyboard and
  // screen-reader users meet their own language on first Tab. The static
  // English text in index.html remains the no-JS fallback only.
  const skipLink = document.querySelector('.skip-link');
  if (skipLink) {
    const skipText = t('common.skipToContent', state.settings.language);
    if (skipLink.textContent !== skipText) skipLink.textContent = skipText;
  }

  // Unknown routes (a mistyped/shared deep link like #/xyz) used to render
  // Home silently with the bogus URL intact and no nav item active. Render
  // Home for now, then normalize the URL and say so — out of the render
  // path, so the dispatch can't re-enter this render.
  const isKnownView =
    Object.prototype.hasOwnProperty.call(VIEW_TABLE, state.activeView) ||
    Object.prototype.hasOwnProperty.call(LAZY_VIEW_LOADERS, state.activeView);
  const resolvedFn = resolveViewFn(state);
  const view = resolvedFn || renderHome;
  if (!isKnownView) {
    const lang = state.settings.language;
    queueMicrotask(() => {
      window.history.replaceState(window.history.state, '', buildHash(VIEWS.HOME));
      showToast(t('common.unknownRoute', lang));
    });
  }
  // (v5.17.22) Focus MODE needs a focus TARGET. A bare #/focus is the picker
  // — a normal screen in the shell — and it was hiding the topbar, which
  // took the always-present language switch with it: a hostile review
  // measured that control at 0x0 there. So the immersive chrome-hiding only
  // engages once an actual dhikr is being focused. The picker keeps its
  // chrome; focusing something still goes full-bleed.
  const isFocus =
    state.activeView === VIEWS.FOCUS && !!state.activeParams?.id && !!state.activeParams?.subId;
  document.body.classList.toggle('is-focus-mode', isFocus);
  // (v4.4) TRUE fullscreen Mushaf: the body-level class that hides every
  // piece of chrome and lets the book claim the whole viewport. The
  // renderer owns body classes because views are pure string templates.
  // (2026-12-28) THE MUCHAF OPENS WITH ITS CHROME GONE. Arriving in fullscreen is
  // the landing state now, so there is no transition for the idle timer to arm
  // from - the reader's first look was a bar over the last row and an exit circle
  // on the surah cartouche, which is exactly what he said must not happen. On the
  // CHANGE into fullscreen (including the first paint) the chrome starts hidden; a
  // touch reveals it and the idle timer or a second touch takes it away.
  const wasMushafFullscreen = document.body.classList.contains('is-mushaf-fullscreen');
  document.body.classList.toggle('is-mushaf-fullscreen', state.mushafFullscreen === true);
  if (state.mushafFullscreen === true && !wasMushafFullscreen) {
    document.body.classList.add('mushaf-fs-idle');
  } else if (state.mushafFullscreen !== true) {
    document.body.classList.remove('mushaf-fs-idle');
  }
  // (v5.9.0) manual zoom in fullscreen: the text column scrolls
  // internally (the old pinch-zoom contract) instead of fitting.
  document.body.classList.toggle(
    'is-mushaf-manual',
    state.mushafFullscreen === true && state.settings?.mushafPrefs?.autoFit === false
  );
  // (v5.9.0) tajweed underline cue: off keeps the colors but drops the
  // per-family underlines for a plain page. Renderer-owned like every
  // body class — views stay pure string templates.
  document.body.classList.toggle(
    'tajweed-underlines-off',
    state.settings?.mushafPrefs?.tajweedUnderlines === false
  );
  // Elderly mode: one body class scales type + targets app-wide (pure CSS
  // in accessibility.css); the renderer owns it like every body class.
  document.body.classList.toggle('is-elder', state.settings.elderMode === true);
  // Kids mode hides the bottom nav (the Kids home is the whole world).
  document.body.classList.toggle('is-kids', state.settings.kidsMode === true);
  // (v5.2.0) Ambient nightstand display: same chrome-hiding contract as
  // mushaf fullscreen, keyed off the route (leaving the route restores
  // chrome — no stuck state possible).
  document.body.classList.toggle('is-ambient', state.activeView === VIEWS.AMBIENT);
  // (v4.5) the Mushaf route gets a wide reading column (facing pages on
  // desktop); the classic reader's immersive mode hides its chrome. Both
  // scoped to their own routes — NAVIGATE resets the fullscreen/immersive
  // flags, and these classes follow the view, never lead it.
  document.body.classList.toggle('is-mushaf-view', state.activeView === VIEWS.MUSHAF);
  document.body.classList.toggle(
    'is-reader-immersive',
    state.readerImmersive === true && state.activeView === VIEWS.QURAN
  );
  // Desktop rail collapse rides on <html> so layout margins (not just the
  // rail itself) can react to it in pure CSS.
  // (v4.5.2 FIX — "the collapsible sidebar you destroyed") the attribute
  // wrote '1'/'0' while every layout.css selector matches 'true' — the
  // hamburger flipped the attribute and NOTHING moved: rail stayed 240px,
  // labels stayed visible, main margin never retracted. Values now match
  // the CSS contract exactly.
  document.documentElement.setAttribute(
    'data-nav-collapsed',
    state.settings.navCollapsed ? 'true' : 'false'
  );

  const viewChanged = shouldMarkViewEnter(lastView, state.activeView);
  // v3.12 (Phase B): the view entrance animation is no longer keyed on the
  // .view class itself (which re-ran every time the patch engine replaced
  // the view's root — i.e. on every content-changing tap inside single-root
  // views). It is now gated on this transient attribute, stamped ONLY when
  // the active view actually changed, and removed once the entrance is done.
  // Same-view re-renders therefore never re-animate, and navigation keeps
  // its gentle rise-and-fade, built on top of the v3.9 patch engine rather
  // than fighting it.
  if (viewChanged && mainEl) {
    mainEl.setAttribute('data-view-enter', '');
    if (viewEnterTimer) clearTimeout(viewEnterTimer);
    viewEnterTimer = setTimeout(() => {
      mainEl.removeAttribute('data-view-enter');
      viewEnterTimer = null;
    }, VIEW_ENTER_MS);
  }

  // Capture the outgoing scroll position BEFORE the main patch replaces
  // content (content height changes after the patch).
  const outgoingScroll = readScrollTop();
  // A known lazy view whose module has not loaded yet renders the honest
  // loading/error placeholder — never Home (Home is only the fallback for
  // genuinely unknown routes, handled above).
  // (2026-12-31, Main) A VIEW MAY SAY WHAT IT DRAWS FROM, AND NOT BE REBUILT WHEN NONE OF IT MOVED.
  // The mushaf exposes renderMushaf.renderKey(state) - the slice of state the page actually reads - so a
  // store action that changes none of it (the reader's last-place bookmark, word data for another page,
  // the recitation tick) no longer rebuilds the same page. This is a property of the page, not a list of
  // actions to ignore: an action nobody has thought of is handled correctly by construction. A view
  // without a key behaves exactly as before.
  let viewHTML = null;
  if (!resolvedFn && LAZY_VIEW_LOADERS[state.activeView]) {
    viewHTML = lazyPlaceholderHTML(state);
  } else {
    const key = typeof view.renderKey === 'function' ? view.renderKey(state) : null;
    const sameDraw = key !== null && lastDraw.view === state.activeView && lastDraw.key === key;
    if (sameDraw) {
      viewHTML = null;
    } else {
      lastDraw = { view: state.activeView, key };
      viewHTML = view(state, meta);
    }
  }
  if (viewHTML !== null) patchHTML(mainEl, viewHTML);
  // (v5.17.229) The prayer ribbon stacks to 3x2 only when a name does not fit
  // its cell, and the measurement happens HERE: the same task that wrote the
  // ribbon, so the class lands before the first paint. A rAF or a timeout
  // would paint one row of six and then jump, which is the flash the design
  // rules out. It is a no-op on every view without a ribbon.
  syncPrayerRibbonStack(mainEl);
  // (2026-12-29) THE MUCHAF PAGE'S DWELL STARTS WHEN THE PAGE IS DRAWN. The
  // arming used to sit in the load path, so on a cold slow link the fifteen
  // seconds ran before any type was on screen. Here the view is committed, so
  // the hook reads the pages the reader can actually see and starts the clock
  // from them - two frames later, because a paint is what makes it true.
  if (state.activeView === VIEWS.MUSHAF) noteMushafDrawn();
  // (2026-12-31, measured) A MUSHAF ROUTE THAT NAMES AN AYAH REVEALS IT EVEN WHEN THE VIEW DID NOT
  // CHANGE. The reveal above lives inside `if (viewChanging)`, so the routes that navigate mushaf
  // to mushaf - a search result, a bookmark jump, a similar verse - marked the ayah and never
  // brought it into view: at zoom 1.71 the target sat 1266px inside an 844px wrap, the wrap at
  // scrollTop 0, and scrollIntoView was never called once in three seconds. The token is one-shot
  // and the key below is per route, so a render after the reveal cannot drag a reader back.
  if (!viewChanging && state.activeView === VIEWS.MUSHAF) {
    const sNum = Number(state.activeParams?.s);
    const aNum = Number(state.activeParams?.ay);
    const key =
      Number.isFinite(sNum) && sNum > 0 && Number.isFinite(aNum) && aNum > 0
        ? `${sNum}:${aNum}`
        : '';
    if (!key) {
      lastMushafRevealKey = '';
    } else if (key !== lastMushafRevealKey) {
      lastMushafRevealKey = key;
      setMushafTarget(sNum, aNum);
      revealMushafTarget();
    }
  }

  // Persistent player bar: rendered into its own mount AFTER the main view
  // so it survives view switches (it lives outside #main in body flow).
  const barMount = document.getElementById('playerbar');
  if (barMount) {
    patchHTML(barMount, renderPlayerBar(state));
    // A bare aria-label on a role-less div is ignored by assistive tech —
    // make the bar a named region whenever it is visible.
    if (state.player?.moshafId || state.surahPlayback?.active) {
      barMount.setAttribute('role', 'region');
      barMount.setAttribute('aria-label', t('audio.player', state.settings.language));
    } else {
      barMount.removeAttribute('role');
      barMount.removeAttribute('aria-label');
    }
  }
  // Reserve scroll room under the bar whenever it is visible.
  document.body.classList.toggle(
    'has-player',
    !!(state.player?.moshafId || state.surahPlayback?.active)
  );

  // (v5.17.317) the programmatic file inputs and the #file-imports region are
  // labelled by applyTheme() instead — same reason the skip link is: they are
  // static shell chrome, and a label set at the end of a render lags the
  // language the document already announces.

  if (viewChanging) {
    const nextKey = viewKeyOf(state.activeView, state.activeParams);
    if (lastView) saveScrollMemory(lastViewKey, outgoingScroll);
    // (v4.5.2, I9) the back-stack push/pop already ran at the TOP of this
    // render (before the topbar patch); wasPopNavigation is the flag it
    // captured. Scroll restore keeps using the same answer.
    const wasPop = wasPopNavigation;
    const saved = wasPop ? scrollMemory.get(nextKey) : null;
    restoredScroll = saved != null;
    if (saved != null) {
      writeScrollTop(saved);
    } else {
      scrollMemory.delete(nextKey);
      writeScrollTop(0, 'instant' in document.documentElement.style ? 'instant' : 'auto');
    }
    lastView = state.activeView;
    lastViewKey = nextKey;
    // Per-route document title: multi-tab, history and screen-reader users
    // can finally tell "Qur'an — Al-Baqarah" apart from Settings.
    // (v4.3) an unknown route (hand-typed #/xyz that slipped past the
    // router's normalization) used to title the tab "title.xyz — Nūr
    // al-Dhikr" — t() falls back to the raw key. Fall back to Home's title
    // instead, mirroring the view the person actually sees.
    // (v5.13.0, V21) recompute on language change too — switching to AR
    // without navigating left an English tab title behind.
    {
      const titleKey = 'title.' + state.activeView;
      const lang = state.settings.language;
      const titleText = t(titleKey, lang);
      document.title = `${titleText === titleKey ? t('title.home', lang) : titleText} — ${APP_NAME}`;
      lastTitleLang = lang;
      // Move focus to the main region heading for screen reader / keyboard users on navigation.
      mainEl.focus({ preventScroll: true });
      // (v5.2.73, UP-02) settings deep-link arrival on a view change: the
      // section renders open but the renderer otherwise lands at the very
      // top. Scroll the target section up + focus its summary — unless this
      // navigation restored a saved offset (Back), which wins.
      // (v5.17.21) A mushaf deep link that names an ayah reveals it. The
      // token is set here from the ROUTE rather than by the navigate
      // handler, so a pasted link, a Back/Forward step and a reload all
      // behave the same, and a reader who moves on is not re-scrolled.
      if (state.activeView === VIEWS.MUSHAF && saved == null) {
        const sNum = Number(state.activeParams?.s);
        const aNum = Number(state.activeParams?.ay);
        if (Number.isFinite(sNum) && sNum > 0 && Number.isFinite(aNum) && aNum > 0) {
          setMushafTarget(sNum, aNum);
          lastMushafRevealKey = `${sNum}:${aNum}`;
        } else {
          clearMushafTarget();
          lastMushafRevealKey = '';
        }
        revealMushafTarget();
      }
      if (state.activeView === VIEWS.SETTINGS && saved == null) {
        const target = settingsSectionScrollTarget(state);
        if (target) {
          lastSettingsSlugScroll = target;
          scrollToSettingsSection(target);
        }
      }
    }
  } else if (keyChanging && lastView) {
    // (v5.2.77, BUG-04) same-view key change: Back restores the saved
    // offset for this key, forward jumps to top.
    const nextKey = viewKeyOf(state.activeView, state.activeParams);
    const saved = sameViewPop ? scrollMemory.get(nextKey) : null;
    restoredScroll = saved != null;
    if (saved != null) {
      writeScrollTop(saved);
    } else if (!sameViewPop) {
      scrollMemory.delete(nextKey);
      writeScrollTop(0);
    }
    lastViewKey = nextKey;
  } else if (state.activeView === VIEWS.SETTINGS) {
    // (v5.2.73, UP-02) same-view slug→slug arrival (no view change, so no
    // scroll reset and no focus move above): a NEW slug still scrolls +
    // focuses; unrelated re-renders of the standing slug stay put.
    const target = settingsSectionScrollTarget(state);
    if (target && target !== lastSettingsSlugScroll) {
      lastSettingsSlugScroll = target;
      scrollToSettingsSection(target);
    }
  }
  // (v5.17.201, C29) shared hadith link: reveal its card once per link.
  if (state.activeView === VIEWS.HADITH) {
    const hId = state.activeParams?.id;
    const hN = state.activeParams?.n;
    trackHadithReveal(hId && hN != null && hN !== '' ? `${hId}:${hN}` : null, restoredScroll);
    revealHadithTarget();
  } else {
    trackHadithReveal(null);
  }
  // (v5.13.0, V21) language switch without navigation: re-title the tab.
  if (!viewChanging && lastTitleLang !== state.settings.language && lastView) {
    const titleKey = 'title.' + state.activeView;
    const lang = state.settings.language;
    const titleText = t(titleKey, lang);
    document.title = `${titleText === titleKey ? t('title.home', lang) : titleText} — ${APP_NAME}`;
    lastTitleLang = lang;
  }
}
