/**
 * router.js
 * Minimal hash router. URL shape: #/view/seg1/seg2?q=foo
 * The router only ever dispatches NAVIGATE — it holds no state of its own,
 * so the browser back/forward buttons and deep links both work for free.
 */

import { store, actions } from './state.js';
import { canonicalView } from './config.js';

/** decodeURIComponent that survives malformed input. A truncated or
 *  mangled deep link (e.g. `#/category/%C3` — percent-escape cut mid-
 *  sequence, which happens whenever a shared URL gets chopped) used to
 *  throw URIError out of parseHash; because initRouter() runs inside
 *  boot()'s try/catch, that rendered the scary "your data may be
 *  corrupted / reset app data" error screen over a mere typo. (FIX
 *  review v3.3 B3.) Malformed segments now fall back to their raw text,
 *  which at worst yields an unknown view that is redirected home with a
 *  toast saying so (see renderer.js) — never a boot crash.
 *  Exported for unit tests. */
export const safeDecode = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** Parse the CURRENT location.hash into { view, params }. Exported so a
 *  handler that must agree with the URL (rather than with the store, which
 *  lags it by a dispatch) can read the same parse the router uses. */
export function parseHash() {
  let hash = window.location.hash || '';
  if (hash.startsWith('#')) hash = hash.slice(1);
  if (hash.startsWith('/')) hash = hash.slice(1);
  const [pathPart, queryPart] = hash.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  // (v5.17.347) #/azkar and #/adhkar are names a reader types and shares; they
  // open the library instead of bouncing to Home with "this link points
  // nowhere". See ROUTE_ALIASES.
  const view = canonicalView(segments[0]);
  const params = {};
  if (segments[1]) params.id = safeDecode(segments[1]);
  if (segments[2]) params.subId = safeDecode(segments[2]);
  if (queryPart) {
    for (const pair of queryPart.split('&')) {
      // Slice at the FIRST '=' so a value that itself contains '=' (a
      // hand-edited or shared URL) keeps its tail — split('=') used to
      // silently truncate it.
      const eq = pair.indexOf('=');
      if (eq <= 0) continue;
      const k = pair.slice(0, eq);
      const v = pair.slice(eq + 1);
      params[safeDecode(k)] = safeDecode(v);
    }
  }
  return { view, params };
}

function applyFromHash({ initial = false, door = false } = {}) {
  const { view, params } = parseHash();
  // (v4.2) '#main' is the skip-to-content in-page anchor, not a route.
  // It used to flow through as view 'main' → unknown-view normalize → Home
  // + a spurious error toast. The click interceptor stops it at the source;
  // this guard covers manual entry / middle-click / saved-URL edge cases.
  if (view === 'main') return;
  // (v5.17.300) `initial` marks the ONE navigation boot performs to resolve the
  // route it opened at. It is not a reader action: it must not dismiss a dialog
  // the reader opened while the library was still loading. The palette is
  // reachable that early because the chrome is painted and wired before the
  // download, so on a slow connection a reader could open it and watch boot's
  // own navigation close it.
  store.dispatch(actions.navigate(view, params, { initial, door }));
}

/* Back/forward traversal flag: popstate always fires BEFORE the accompanying
 * hashchange. The renderer asks consumePopNavigation() after a render to
 * decide whether to restore the saved scroll position for the destination
 * instead of jumping to the top (the v4.1 answer to "Back from a surah
 * always lands at the top of the list"). Module-local: the router owns its
 * own transient state and stays free of app-layer imports.
 *
 * (v4.5.2) CRITICAL DISTINCTION: Chromium ALSO fires popstate for a
 * PROGRAMMATIC hash assignment (location.hash = ...) — the history entry
 * changes, so the event fires, even though nobody traversed backwards.
 * Treating those as traversals made every forward navigation pop the
 * logical back stack (and mis-time scroll restore). go()/replaceGo() now
 * arm `pushExpected` right before the assignment; the popstate listener
 * stands down for its own push and lets the hashchange that follows do
 * the navigating. A REAL traversal (browser Back, OS gesture, swipes)
 * arrives with the flag down and is honored. */
let popNavigation = false;
let pushExpected = false;
let doorExpected = false;

/**
 * (2027-01-02, Main) A DOOR ARMS, A URL DOES NOT.
 *
 * A deliberate in-app navigation to the Kids screen is a reader choosing it, so
 * it clears the session's exit memory and arms the mode. A history traversal, a
 * typed or pasted hash, a deep link or a restored tab is not a choice: none of
 * them clear the exit, so a Back press cannot undo an exit and put a device back
 * behind the hold-and-gate. go() and replaceGo() are the doors - they arm this
 * flag immediately before the assignment they make - and the hashchange that
 * follows reads it. The flag is module-local and one-shot.
 */

export function consumePopNavigation() {
  const was = popNavigation;
  popNavigation = false;
  return was;
}

export function initRouter() {
  window.addEventListener('hashchange', () => {
    pushExpected = false;
    const byDoor = doorExpected;
    doorExpected = false;
    applyFromHash({ door: byDoor });
  });
  window.addEventListener('popstate', () => {
    if (pushExpected) {
      // our own location.hash assignment — the hashchange event that
      // follows is the navigation; this popstate is its side effect.
      return;
    }
    popNavigation = true;
  });
  applyFromHash({ initial: true });
}

/** Build a hash string for a given view/params, for use in href attributes. */
export function buildHash(view, params = {}) {
  let path = `#/${view}`;
  if (params.id) path += `/${encodeURIComponent(params.id)}`;
  if (params.subId) path += `/${encodeURIComponent(params.subId)}`;
  const queryEntries = Object.entries(params).filter(([k]) => !['id', 'subId'].includes(k));
  if (queryEntries.length) {
    path +=
      '?' +
      queryEntries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  }
  return path;
}

/** Navigate programmatically (pushes a real history entry via location.hash). */
export function go(view, params = {}) {
  const next = buildHash(view, params);
  // Same-hash taps push no entry and fire no hashchange — arming the flag
  // anyway used to eat the NEXT real browser Back (misclassified pop).
  // (v5.2.77, BUG-07) instead of silent no-op, scroll to top so a
  // repeated nav tap gives visible feedback (never touches history).
  // (v5.2.89) the window is the scroller (#main never scrolls) — the old
  // main.scrollTo was a no-op here too.
  if (window.location.hash === next) {
    try {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch {
      /* best-effort; never break navigation */
    }
    return;
  }
  pushExpected = true; // see the popstate note above
  doorExpected = true; // a tap on a door, not a URL: see A DOOR ARMS below
  window.location.hash = next;
}

/**
 * Update the current view/params WITHOUT pushing a new history entry.
 * Used for high-frequency updates (e.g. live search-as-you-type) where every
 * keystroke pushing a fresh history entry would make the browser Back button
 * useless — one Back press should leave the search screen entirely, not
 * step through each partially-typed query.
 */
export function replaceGo(view, params = {}) {
  const hash = buildHash(view, params);
  window.history.replaceState(window.history.state, '', hash);
  // NOT A DOOR: replaceGo carries search-as-you-type, recents-more and
  // calendar-events-more. Marking every replace a door made typing one character
  // the next way a URL arms.
  store.dispatch(actions.navigate(view, params));
}
