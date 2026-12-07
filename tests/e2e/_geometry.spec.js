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
 * requires the helper to come back only after it closes. With the wait removed
 * the helper throws ("the view entrance must have finished before geometry is
 * read"); with the wait in place it returns after ~300ms. Deterministic in both
 * directions, and it does not depend on the runner's timing.
 */
import { test, expect } from '@playwright/test';

import { settleEntrance } from './_geometry.js';

const WINDOW_MS = 300;

test('settleEntrance waits out an entrance that is still running', async ({ page }) => {
  await page.goto('/#/home');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });

  const opened = await page.evaluate((ms) => {
    const main = document.querySelector('#main');
    if (!main) return false;
    main.setAttribute('data-view-enter', '');
    setTimeout(() => main.removeAttribute('data-view-enter'), ms);
    return true;
  }, WINDOW_MS);
  expect(opened, 'the harness must be able to open the entrance window').toBe(true);

  const started = Date.now();
  await settleEntrance(page);
  const waited = Date.now() - started;

  expect(
    waited,
    'settleEntrance must wait for the window to close rather than assume it has'
  ).toBeGreaterThanOrEqual(WINDOW_MS / 2);
  expect(
    await page.evaluate(() => document.querySelector('#main').hasAttribute('data-view-enter')),
    'the window must be closed when settleEntrance returns'
  ).toBe(false);
});
