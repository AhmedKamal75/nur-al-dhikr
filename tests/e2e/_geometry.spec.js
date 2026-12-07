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
 */
import { test, expect } from '@playwright/test';

import { settleEntrance } from './_geometry.js';

const WINDOW_MS = 1200;

test('settleEntrance waits out an entrance that is still running', async ({ page }) => {
  await page.goto('/#/home');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });

  const opened = await page.evaluate((ms) => {
    const main = document.querySelector('#main');
    if (!main) return false;
    window.__enter = { setAt: performance.now(), clearedAt: null };
    // Record the clear where it happens, on the page's clock, so the duration
    // below is the harness window's and not the host's view of it.
    const observer = new MutationObserver(() => {
      if (!main.hasAttribute('data-view-enter') && window.__enter.clearedAt === null)
        window.__enter.clearedAt = performance.now();
    });
    observer.observe(main, { attributes: true, attributeFilter: ['data-view-enter'] });
    main.setAttribute('data-view-enter', '');
    setTimeout(() => main.removeAttribute('data-view-enter'), ms);
    return true;
  }, WINDOW_MS);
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
  console.log(
    `settleEntrance: window ${windowMs === null ? 'never closed' : `${windowMs}ms`}, ` +
      `attribute open on return: ${timing.open}`
  );

  expect(timing.open, 'the window must be closed when settleEntrance returns').toBe(false);
  expect(timing.clearedAt, 'the harness must have seen the window close').not.toBeNull();
  expect(
    timing.clearedAt - timing.setAt,
    'the harness window must have run its full lifetime'
  ).toBeGreaterThanOrEqual(WINDOW_MS * 0.8);
});
