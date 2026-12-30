/**
 * app.js — the application entry point.
 *
 * Since v4.0 this file is intentionally tiny: the composition root lives in
 * app/boot.js, the delegated event system in app/events.js, and every
 * feature controller in app/handlers/. This module exists (at this exact
 * path) because three gates walk the import graph outward from here, and
 * each one walks it in one direction only:
 *  - tests/hygiene-gates.test.js F-005 walks it to prove nothing in APP_SHELL
 *    is unreachable (precached -> reachable);
 *  - tests/hygiene-gates.test.js F-006 walks it to prove nothing reachable is
 *    missing from APP_SHELL (reachable -> precached);
 *  - tests/appEntry.test.js imports it to prove the graph resolves.
 * Naming the direction matters: F-005 was mistaken for F-006 for several
 * releases, and v5.17.260's branch dropped a precache entry with every gate
 * green because only one direction was ever checked.
 */
import { perfIngest, perfInstall, perfSetTraceToken } from './core/perf.js';
import { newTraceToken, subscribeTraceIngest } from './core/traceChannel.js';
import { setJsonWorkerTraceToken } from './core/jsonParseWorker.js';
import { setFontPrefetchFetcher } from './core/fontPrefetch.js';
import { ensureGlyphFontFace } from './app/lazyData.js';
import { boot } from './app/boot.js';
import { renderErrorScreen } from './app/drawer.js';

// The instrument installs before anything else, so `window.__nurPerf` exists from
// the first tick: a harness that read it earlier got `undefined` and measured
// nothing, which is worse than an error.
perfInstall();

/**
 * (2026-12-30, the transport head) THE PAGE ISSUES THE MARK, THE WORKERS CARRY IT.
 *
 * A line from another thread counts only when it carries this session's token, which the
 * page mints here and hands to the worker. So a channel is "arrived" because a line arrived
 * - never because the code declares it - and the panel's sentence is a reading of the ring
 * rather than a promise about the source.
 */
const traceToken = newTraceToken();
perfSetTraceToken(traceToken);
subscribeTraceIngest(traceToken, (line) => {
  try {
    perfIngest(line);
  } catch {
    /* the instrument must never be the thing that breaks boot */
  }
});
setJsonWorkerTraceToken(traceToken);

// The page-face prefetch asks the app layer for the fetch, once, here: core must not import
// app and a view must not either, so the wiring lives where both are visible.
setFontPrefetchFetcher(ensureGlyphFontFace);

boot().catch((err) => {
  // Belt-and-braces twin of boot()'s own try/catch: a rejection BEFORE the
  // try block begins (or one thrown asynchronously past it) used to escape
  // as an unhandled rejection with a blank screen.
  renderErrorScreen(err);
});

// Global backstop: nothing in the app should ever reach this, but if a
// stray promise does reject outside the dispatcher boundary, log it loudly
// instead of letting it vanish into the console's noise. (Browser-only —
// the entry-link gate imports this module headless.)
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    console.error('[app] unhandled rejection:', event.reason);
  });
}
