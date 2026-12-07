/**
 * _geometry.spec.js — proves `settleEntrance` actually waits (2026-12-07)
 *
 * The helper's wait is the fix for the CI-only 43.99999237060547 rect read, and
 * a wait that nothing exercises is a wait that can be deleted in a refactor
 * without a red. Boot's own entrance is long finished by the time any spec
 * measures, so asserting `data-view-enter` is absent after boot tests a state
 * the earlier waits already guarantee: it would pass with the wait deleted.
 *
 * So this test opens the window on purpose, with a known lifetime, and then
 * requires it to be closed when the helper returns.
 *
 * (2026-12-07, second revision) The first version measured the wait on the host
 * clock and required at least half the window. It failed on the browser-smoke
 * runner at 128ms against a 150ms floor, and the helper was not at fault:
 * `started = Date.now()` was taken AFTER the window was opened, so the interval
 * it measured began late, and on that runner the round trips between opening the
 * window and the helper's first poll consumed 172ms of a 300ms window. The
 * helper then correctly waited the remaining 128ms. A duration floor on a host
 * clock measures the gap as much as the wait, and no choice of floor fixes that:
 * the gap can be as long as the runner makes it, so tightening the floor fails
 * more often and loosening it stops biting.
 *
 * What this test now guarantees, and nothing more:
 *
 * 1. The helper's own throw is the deterministic guard. `settleEntrance` throws
 *    when the window is still open after its wait, so a helper whose wait was
 *    deleted fails here on its own terms, in the message it was written to give.
 * 2. The attribute is absent when the helper returns. This is the second line,
 *    for a helper that has also lost the throw: a helper that assumes instead of
 *    waiting returns with the window still open, and this catches it.
 * 3. The harness window ran at least 80% of its life, measured on the page's own
 *    clock against the harness window, so host latency cannot inflate it. A
 *    green run then proves the window really was open and the wait really
 *    happened, instead of the window having quietly closed before the helper was
 *    called.
 *
 * The window is 1200ms rather than 300ms so that no plausible round trip can
 * consume it. The residual is deliberate and small: an escape would need one
 * `page.evaluate` longer than the window's remaining life, roughly 900ms here,
 * against a worst measured round trip of 226ms at 4 workers and 86ms on the
 * runner that failed.
 *
 * (2026-12-07, third revision) The window was not the harness's. The renderer
 * sets `data-view-enter` and clears it on its own timer (`js/app/renderer.js`
 * 1143 and 1146), so a render landing inside the harness's window closed it
 * first: the 4-viewport matrix recorded window lifetimes of 66, 132, 192, 65,
 * 81 and 160ms against the 1200ms the harness asked for, `settleEntrance`
 * correctly returned on an attribute that really was absent, and the floor
 * below failed. The measurement was of whichever timer fired first, which is
 * the B131 defect again, one layer in.
 *
 * So the harness now OWNS its window: while it is open, a clear from anything
 * else is re-armed by an observer, and the only clear that counts is the
 * harness's own at its deadline. The collision is then exercised deliberately
 * at 300ms instead of waiting for load to produce it, which is what makes the
 * guard provable on a quiet box.
 *
 * The floor still has to be able to fail, so the mutant check is part of the
 * contract: with a `settleEntrance` that returns without waiting, the
 * attribute is still present at return and the first assertion below is red.
 * Re-arming would be a problem only if it made that mutant pass, and it does
 * not: ownership stops a FOREIGN clear from ending the window, it cannot stop
 * the helper from returning while the window is still open. The floor also
 * still bites on a short window: open it for less than 960ms and the duration
 * assertion below fails, because `clearedAt` is only ever the harness's own
 * clear at the deadline.
 */
import { test, expect } from '@playwright/test';

import { settleEntrance } from './_geometry.js';

const WINDOW_MS = 1200;
/** When something that is not the harness clears the attribute, inside the window. */
const FOREIGN_CLEAR_MS = 300;
/**
 * The least window life a green run has to show, in absolute milliseconds.
 * Deliberately NOT `WINDOW_MS * 0.8`: a floor that scales with the window moves
 * with the thing it measures, so shortening the window would shorten the floor
 * and the assertion could never fail. 960 is 80% of the 1200ms window.
 */
const WINDOW_FLOOR_MS = 960;

test('settleEntrance waits out an entrance that is still running', async ({ page }) => {
  await page.goto('/#/home');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });

  const opened = await page.evaluate(
    ({ ms, foreignMs }) => {
      const main = document.querySelector('#main');
      if (!main) return false;
      // Record the clear where it happens, on the page's clock, so the duration
      // below is the harness window's and not the host's view of it.
      const state = (window.__enter = {
        setAt: performance.now(),
        clearedAt: null,
        foreignAt: null,
        deadlinePassed: false,
        rearmed: 0,
      });
      // Ownership. The renderer clears this attribute on its own timer; while
      // the harness's window is open, a clear that is not the harness's own is
      // undone, and only the deadline below ends the window. Re-arming happens
      // in the observer's microtask, before the next frame in which
      // `settleEntrance` polls, so the window is never observably closed.
      const observer = new MutationObserver(() => {
        if (main.hasAttribute('data-view-enter')) return;
        if (!state.deadlinePassed) {
          state.rearmed += 1;
          main.setAttribute('data-view-enter', '');
          return;
        }
        if (state.clearedAt === null) state.clearedAt = performance.now();
      });
      observer.observe(main, { attributes: true, attributeFilter: ['data-view-enter'] });
      main.setAttribute('data-view-enter', '');
      // The collision, made deterministic: something that is not the harness
      // clears the attribute mid-window, as a render did under matrix load.
      setTimeout(() => {
        state.foreignAt = performance.now();
        main.removeAttribute('data-view-enter');
      }, foreignMs);
      // The harness's own close, which is the only one that ends the window.
      setTimeout(() => {
        state.deadlinePassed = true;
        main.removeAttribute('data-view-enter');
      }, ms);
      return true;
    },
    { ms: WINDOW_MS, foreignMs: FOREIGN_CLEAR_MS }
  );
  expect(opened, 'the harness must be able to open the entrance window').toBe(true);

  await settleEntrance(page);

  const timing = await page.evaluate(() => ({
    ...window.__enter,
    open: document.querySelector('#main').hasAttribute('data-view-enter'),
  }));
  // Printed on green as well as red: a passing run then carries the numbers
  // that show the window was open and the helper came back after it closed.
  // Evidence only, not an assertion.
  const windowMs = timing.clearedAt === null ? null : Math.round(timing.clearedAt - timing.setAt);
  const foreignMs = timing.foreignAt === null ? null : Math.round(timing.foreignAt - timing.setAt);
  console.log(
    `settleEntrance: window ${windowMs === null ? 'never closed' : `${windowMs}ms`}, ` +
      `foreign clear at ${foreignMs === null ? 'never' : `${foreignMs}ms`} ` +
      `(re-armed ${timing.rearmed}), attribute open on return: ${timing.open}`
  );

  expect(timing.open, 'the window must be closed when settleEntrance returns').toBe(false);
  expect(timing.clearedAt, 'the harness must have seen the window close').not.toBeNull();
  expect(
    timing.rearmed,
    'the foreign clear must have happened and been re-armed, or the guard was not exercised'
  ).toBeGreaterThanOrEqual(1);
  expect(
    timing.clearedAt - timing.setAt,
    'the harness window must have run its full lifetime'
  ).toBeGreaterThanOrEqual(WINDOW_FLOOR_MS);
});
