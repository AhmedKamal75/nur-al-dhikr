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
import { perfInstall } from './core/perf.js';
import { boot } from './app/boot.js';
import { renderErrorScreen } from './app/drawer.js';

// The instrument installs before anything else, so `window.__nurPerf` exists from
// the first tick: a harness that read it earlier got `undefined` and measured
// nothing, which is worse than an error.
perfInstall();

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
