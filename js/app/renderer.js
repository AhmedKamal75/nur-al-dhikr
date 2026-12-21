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
  hadithRevealMayContinue,
  trackHadithReveal,
} from '../ui/readingTokens.js';
import { VIEWS, APP_NAME } from '../core/config.js';
import { t } from '../core/i18n.js';
import { buildHash, consumePopNavigation } from '../core/router.js';
import { scrollBehavior } from '../core/utils.js';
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
import { renderSearch } from '../views/search.js';
import { renderFavorites } from '../views/favorites.js';
import { renderCollections } from '../views/collections.js';
import { renderCollection } from '../views/collection.js';
import { renderTasbih } from '../views/tasbih.js';
import { renderPrayer } from '../views/prayer.js';
import { renderQibla } from '../views/qibla.js';
import { renderChecklist } from '../views/checklist.js';
import { renderCalendar } from '../views/calendar.js';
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
  [VIEWS.SEARCH]: renderSearch,
  [VIEWS.FAVORITES]: renderFavorites,
  [VIEWS.COLLECTIONS]: renderCollections,
  [VIEWS.COLLECTION]: renderCollection,
  [VIEWS.TASBIH]: renderTasbih,
  [VIEWS.PRAYER]: renderPrayer,
  [VIEWS.QIBLA]: renderQibla,
  [VIEWS.CHECKLIST]: renderChecklist,
  [VIEWS.CALENDAR]: renderCalendar,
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
      if (store.getState().activeView === view) render(store.getState());
    },
    (err) => {
      console.error('[renderer] lazy view failed', view, err);
      lazyViewPending.delete(view);
      lazyViewFailed.add(view);
      store.dispatch(actions.setLoadError(viewTierKey(view), true));
      if (store.getState().activeView === view) render(store.getState());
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
export function readScrollTop() {
  if (typeof window !== 'undefined' && Number.isFinite(window.scrollY)) return window.scrollY;
  return 0;
}

export function writeScrollTop(top, behavior = 'auto') {
  if (typeof window === 'undefined') return;
  try {
    window.scrollTo({ top: Math.max(0, Number(top) || 0), behavior });
  } catch {
    window.scrollTo(0, Math.max(0, Number(top) || 0));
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
export const QURAN_CSS_ROUTES = new Set([VIEWS.MUSHAF, VIEWS.QURAN, VIEWS.ROOTS]);

/**
 * (v5.17.22) Route → stylesheet, so a second one does not need a second
 * near-identical injector. The tajweed course was written into quran.css and
 * therefore rendered unstyled: it is neither the mushaf nor the reader, and
 * making course visitors download 500 unrelated rules to fix that would have
 * been the wrong trade in the other direction.
 */
export const ROUTE_CSS = Object.freeze({
  quran: { routes: QURAN_CSS_ROUTES, href: 'assets/css/quran.css' },
  tajweedCourse: { routes: new Set([VIEWS.TAJWEED_COURSE]), href: 'assets/css/tajweed-course.css' },
});

/** Inject a route's stylesheet once per session, on first entry to a route that needs it. */
function injectRouteCss(key, view) {
  const entry = ROUTE_CSS[key];
  if (!entry || !entry.routes.has(view)) return false;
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
  // navigated elsewhere and there is nothing left to keep in view. Both the
  // arrival wait below and the watch after the scroll ask this question.
  const hashStillPointsHere = () => {
    const query = window.location.hash.split('?')[1];
    if (!query) return false;
    const params = new URLSearchParams(query);
    return params.get('s') === String(target.surah) && params.get('ay') === String(target.ayah);
  };

  // The mushaf renders a SKELETON while the page document loads, and the token
  // was being consumed on that pass — so the real page arrived with nothing left
  // to act on, and the reader got no scroll and no focus. The reviewer measured
  // the target sitting at 736px inside a 720px viewport with scrollY still 0.
  //
  // (v5.17.236) That wait used to be a FRAME budget, 40 frames, and frames are
  // not time. On a cold load the page document lands about 1.9s in, while 40
  // frames can elapse in 667ms or, with the thread starved during boot, in
  // several seconds; in the first case the budget was spent on the SKELETON, so
  // no scroll was attempted and no watch was installed to attempt one later. The
  // wait is now bounded by a time, REVEAL_ARRIVAL_TIMEOUT_MS: giving up before the
  // load it waits on would reproduce the bug, and waiting past it would hold a
  // pending reveal nobody wants. It polls at 100ms rather than every frame, for
  // the same reason the watch below does.
  //
  // The bound is declared here rather than borrowed from FETCH_TIMEOUT_MS. The two
  // are equal today and that is a coincidence worth writing down, not an
  // inheritance worth relying on: the data layer's timeout is a network decision,
  // and if it is raised for slow networks this reveal's patience would silently
  // rise with it while nobody is looking at this file.
  const REVEAL_ARRIVAL_TIMEOUT_MS = 15000;
  //
  // A reader's own gesture during the wait ends it, so a page that lands slowly
  // cannot yank someone who has already started reading.
  let arrivalTimer = 0;
  let readerTookOver = false;
  const onWaitGesture = (event) => {
    if (event.isTrusted) readerTookOver = true;
  };
  window.addEventListener('wheel', onWaitGesture, { passive: true });
  window.addEventListener('touchstart', onWaitGesture, { passive: true });
  window.addEventListener('keydown', onWaitGesture, { passive: true });
  const stopWaiting = () => {
    clearInterval(arrivalTimer);
    arrivalTimer = 0;
    window.removeEventListener('wheel', onWaitGesture);
    window.removeEventListener('touchstart', onWaitGesture);
    window.removeEventListener('keydown', onWaitGesture);
  };
  const arrivalDeadline = performance.now() + REVEAL_ARRIVAL_TIMEOUT_MS;
  const attempt = () => {
    if (readerTookOver) {
      stopWaiting();
      return;
    }
    // First, before the query: a pending wait for one verse must never scroll a
    // reader who has since asked for another. Checking this only in the
    // element-absent branch left a sub-100ms window where the old target was
    // still in the DOM, so this wait would scroll to it and the new navigation
    // would then scroll to the new verse: a reveal moving a reader who asked for
    // something else, which is the whole defect this code exists to fix.
    if (!hashStillPointsHere()) {
      stopWaiting();
      return;
    }
    const el = document.querySelector(sel);
    if (!el) {
      if (performance.now() >= arrivalDeadline) stopWaiting();
      return;
    }
    stopWaiting();
    el.scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
    // (v5.17.235) The reveal is ONE scroll, and the mushaf re-renders after it:
    // the page document arrives, then the fit scale commits. A smooth scroll
    // whose target node is replaced mid-flight is cancelled, and a rebuild from
    // the top leaves the marked ayah off-screen with nothing to bring it back -
    // CI caught exactly that (mushaf-deep-link.spec.js:61, #141 run 41627502).
    //
    // So watch the target for a short window and re-scroll while it is out of
    // view, at most twice, the second attempt instant so the last one always
    // lands. It keys off "is the target on screen", never off "did a render
    // happen", so a render trigger added later cannot defeat it.
    //
    // The watch polls on a 100ms interval rather than every frame, plus one
    // final check when the window closes. The first version polled every frame,
    // which is a querySelector plus a getBoundingClientRect - a synchronous
    // style and layout flush - sixty times a second for three seconds, on
    // exactly the slow device this window exists for, while the reader is trying
    // to read. Thirty checks is not that.
    //
    // An event-driven version (MutationObserver on the container that survives
    // the node replacement, plus a scroll listener) was built and measured
    // against this one under 4x and 6x CPU throttle with the reveal open. Every
    // arm - this one, the observer, and a build with no watch at all - read the
    // same to the millisecond: 60fps, no frame over 17ms, one layout across the
    // window. So the harness could not tell them apart on a static page, not
    // that they are equal, and of two indistinguishable shapes the simpler one
    // is the one to keep. The instrument's limit is the real finding and belongs
    // with the numbers: after the reveal the page is static, and a per-frame
    // read costs nothing measurable until something dirties the layout. Do not
    // read a future performance question off this harness without a page that is
    // actually re-laying-out.
    //
    // (C119) There is no window and no re-scroll cap. Both were patience limits
    // for a device, and the app cannot know how slow the device is: B166's
    // measurement left a one-second margin between the page document landing and
    // the window closing, and that margin was the entire mechanism. A reader on a
    // slower phone met the same failure the window was written to prevent.
    //
    // The reveal now ends on facts instead:
    //   1. arrival and stillness - the verse is in the viewport and the page has
    //      not moved for the quiet window;
    //   2. the reader's own gesture;
    //   3. the route no longer pointing at this verse;
    //   4. a provable refusal - a re-scroll that moved neither the page nor the
    //      target, which is a fact about the scroller rather than a count, and
    //      which is forgotten the moment an attempt works (v5.17.321), because
    //      the geometry it names can come back for reasons of its own.
    // The one backstop is the 15s deadline below, and it is rescoped: it no
    // longer means "the reader might be reading", it means "the page never
    // stopped moving". A page still animating at 15s is broken and stopping is
    // honest; a slow phone is not broken, which is the whole distinction here.
    //
    // Centring is best-effort and is not part of the end condition: it depends on
    // the scroller and on the page growing afterwards.
    // (B166) A scroll this code started is still animating. A smooth scroll
    // takes longer than one 100ms poll on a loaded runner, and a poll that lands
    // mid-animation sees the target off screen for the honest reason that the
    // page has not arrived there yet. Counting those polls against the re-scroll
    // budget spends it on the reveal's own animation, and once it is spent
    // stop() kills the watch exactly when the re-render that needs it lands.
    // That is what reddened main (run 48997867898, tablet): three in-flight
    // polls spent both re-scrolls, the watch stopped, and the marked ayah sat at
    // 1018px for the whole assertion window.
    const SCROLL_SETTLE_MS = 200;
    let scrollInFlight = true; // the reveal's own scroll was just issued
    let settleTimer = 0;
    // (B166) The layout can be unsettled for an honest reason of its own: the
    // page document has not landed yet, or (in fullscreen) the fit has not
    // committed. A poll in that state says nothing about the contract either, so
    // it spends nothing and cannot stop the watch.
    //
    // The state is BOUNDED. A guard that only ever suppresses is worse than the
    // defect it fixes: if the layout never reports settled, the watch would stop
    // spending entirely and silently lose the recovery it exists for. After
    // UNSETTLED_MAX_MS the watch treats the layout as settled and re-scrolls a
    // target that is genuinely off screen, which is the behaviour the contract
    // test asserts from the other side.
    const UNSETTLED_MAX_MS = 2000;
    const unsettledDeadline = performance.now() + UNSETTLED_MAX_MS;
    const layoutUnsettled = () => {
      if (performance.now() >= unsettledDeadline) return false;
      if (document.querySelector('.mushaf-page--pending')) return true;
      if (document.querySelector('[data-mushaf-fs]')) {
        const wrap = document.querySelector('.mushaf-page-wrap');
        if (wrap && wrap.dataset.mushafFit !== 'committed') return true;
      }
      return false;
    };
    let reScrolls = 0;
    let stopped = false;
    let scheduled = 0;
    let interval = 0;

    // One exit, one place that cleans up. Every ending goes through stop(): the
    // reader taking over, the window closing, the deep link moving elsewhere. An
    // earlier version returned early when the reader took over and left its
    // wheel/touchstart/keydown listeners attached for the life of the page, and
    // three more with every later deep link.
    const stop = () => {
      if (stopped) return;
      stopped = true;
      if (scheduled) cancelAnimationFrame(scheduled);
      scheduled = 0;
      window.removeEventListener('wheel', onReaderScroll);
      window.removeEventListener('touchstart', onReaderScroll);
      window.removeEventListener('keydown', onReaderScroll);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('scroll', onWatchScroll);
      clearTimeout(settleTimer);
      settleTimer = 0;
      clearInterval(interval);
    };

    // Only a reader's own gesture counts. Programmatic scrolls fire trusted
    // scroll events too, so scroll is not a signal here - wheel, touch and key
    // are.
    const onReaderScroll = (event) => {
      if (event.isTrusted) stop();
    };

    // The stop below is not a timer: a slow device can spend longer re-rendering
    // than any timer we would pick, and a timer gives up exactly when the fix is
    // needed. It keys off the deep link instead, through hashStillPointsHere.

    // (C119) The geometry this watch decides on, as one comparable value: where
    // the page is and where the target is. It is how a refusal is proved — a
    // re-scroll that leaves this value identical moved nothing — and it is why
    // the watch needs no count of attempts.
    const geometryKey = (rect) => `${window.scrollY}:${Math.round(rect.top)}`;
    let lastAttempt = null;

    const check = () => {
      scheduled = 0;
      if (stopped) return;
      // The one backstop, and it is about the page rather than the reader.
      if (performance.now() >= arrivalDeadline) {
        stop();
        return;
      }
      const current = document.querySelector(sel);
      if (!current) {
        if (!hashStillPointsHere()) stop();
        return;
      }
      const rect = current.getBoundingClientRect();
      const onScreen = rect.top < window.innerHeight && rect.bottom > 0;
      const key = geometryKey(rect);
      // Arrival: the promise is kept, and the watch stops spending. It stays
      // armed as a guard rather than dying here, because the mushaf re-renders
      // after the fit commits and a page that moves the verse off screen a
      // moment later is the same failure this watch exists for. What ends it is
      // the reader, the route, a refusal or the backstop — never a quiet page.
      //
      // (v5.17.321) Arrival also CLEARS the refusal ledger, because a refusal is
      // a fact about one attempt and this was a different attempt that worked.
      // Without the reset the ledger outlives the episode it describes: a later
      // re-render that puts the page back at the top reproduces exactly the
      // geometry the previous re-scroll was issued at, so `key === lastAttempt`
      // reads "nothing moved" from a re-scroll that moved perfectly well, and
      // stop() kills the watch with the verse off screen — the failure the watch
      // exists to prevent, decided deliberately. Measured on 8c0e2e24 at 844x390:
      // after one recovery, a second perturbation to the same geometry left the
      // verse at top 506 with no scroll issued for 6.1s, three runs of three.
      // A refusal that is real still ends the watch, because it is decided on an
      // attempt that was issued, settled, and moved nothing — and now it can only
      // be read from that attempt.
      if (onScreen) {
        lastAttempt = null;
        return;
      }
      if (layoutUnsettled()) return;
      if (scrollInFlight) return;
      // A re-scroll that moved neither the page nor the target: the scroller
      // will not move, so there is nothing left to try. Facts, not a count.
      if (lastAttempt !== null && key === lastAttempt) {
        stop();
        return;
      }
      reScrolls += 1;
      lastAttempt = key;
      markScrolling();
      current.scrollIntoView({
        behavior: reScrolls > 1 ? 'instant' : scrollBehavior(),
        block: 'center',
      });
    };

    // Coalesce every signal into at most one check per frame.
    const schedule = () => {
      if (stopped || scheduled) return;
      scheduled = requestAnimationFrame(check);
    };

    // Start or extend the "our own scroll is still moving the page" state. The
    // quiet window is refreshed by every scroll event, so a slow animation stays
    // in flight for its whole length. (scrollend was tried first and removed: a
    // stepped animation fires it after every step, which ended the state early
    // and defeated the guard. One mechanism, no engine-specific event.)
    const markScrolling = () => {
      scrollInFlight = true;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        settleTimer = 0;
        scrollInFlight = false;
        schedule();
      }, SCROLL_SETTLE_MS);
    };
    const onWatchScroll = () => {
      if (scrollInFlight) markScrolling();
    };
    window.addEventListener('scroll', onWatchScroll, { passive: true });

    window.addEventListener('wheel', onReaderScroll, { passive: true });
    window.addEventListener('touchstart', onReaderScroll, { passive: true });
    window.addEventListener('keydown', onReaderScroll, { passive: true });
    markScrolling();
    // Polls until an end condition is met: arrival and stillness, the reader, the
    // route, a refusal, or the 15s backstop. There is no timer that ends the
    // watch on its own, so nothing has to be cleared when one of those fires.
    interval = setInterval(schedule, 100);
    try {
      // focus({preventScroll}) is a no-op without a tab stop, and in
      // word-study mode the ayah body deliberately has none (the marker
      // carries it) — so focus the nearest focusable thing on the ayah.
      const target =
        el.matches('[tabindex]') || el.tabIndex >= 0 ? el : el.querySelector('[tabindex]') || el;
      target.focus?.({ preventScroll: true });
    } catch {
      /* focus is best-effort; never let it break rendering */
    }
  };
  arrivalTimer = setInterval(attempt, 100);
  requestAnimationFrame(attempt);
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
let hadithRevealLoop = false;
function revealHadithTarget() {
  if (hadithRevealLoop) return;
  const key = pendingHadithReveal();
  if (!key) return;
  hadithRevealLoop = true;
  const attempt = () => {
    const el = document.querySelector('[data-hadith-target]');
    if (el) {
      hadithRevealLoop = false;
      completeHadithReveal(key);
      el.scrollIntoView({
        behavior: scrollBehavior(),
        block: hadithRevealBlock(el.getBoundingClientRect().height, window.innerHeight),
      });
      try {
        el.focus?.({ preventScroll: true });
      } catch {
        /* focus is best-effort; never let it break rendering */
      }
      return;
    }
    if (pendingHadithReveal() === key && hadithRevealMayContinue()) {
      requestAnimationFrame(attempt);
      return;
    }
    hadithRevealLoop = false;
  };
  requestAnimationFrame(attempt);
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

export function render(state) {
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
  document.body.classList.toggle('is-mushaf-fullscreen', state.mushafFullscreen === true);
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
  patchHTML(
    mainEl,
    !resolvedFn && LAZY_VIEW_LOADERS[state.activeView] ? lazyPlaceholderHTML(state) : view(state)
  );
  // (v5.17.229) The prayer ribbon stacks to 3x2 only when a name does not fit
  // its cell, and the measurement happens HERE: the same task that wrote the
  // ribbon, so the class lands before the first paint. A rAF or a timeout
  // would paint one row of six and then jump, which is the flash the design
  // rules out. It is a no-op on every view without a ribbon.
  syncPrayerRibbonStack(mainEl);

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
        } else {
          clearMushafTarget();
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
