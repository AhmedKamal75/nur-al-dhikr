/**
 * (v5.17.328, C105) The class-level assertion: a reader who already has the
 * app gets the new code.
 *
 * Every served read we took this week loaded a browser with its caches
 * cleared, which answers "what does a new reader get" and says nothing about
 * a reader who already has the app installed. This test is the other case,
 * and it is the one that was broken: `activate` counted the new shell's
 * entries by comparing a scope-prefixed pathname against APP_SHELL's
 * unprefixed one, so on a project deployment it counted 0 of 324, kept every
 * old cache, and `caches.match` then served the oldest copy it found.
 *
 * So: seed a previous version's shell before the app installs, let the real
 * worker install and claim, reload, and assert the running document is this
 * version and the stale cache is gone.
 */
import { test, expect } from './fixtures.js';

test.use({ serviceWorkers: 'allow' });

const STALE = 'nur-al-dhikr-v0.0.0-shell';

test('a returning reader gets this version, not the shell they installed', async ({ page }) => {
  // A same-origin page that does not boot the app, so the fake cache exists
  // before the real worker installs and before anything can be served.
  await page.goto('offline.html');
  await page.evaluate(async (staleName) => {
    const cache = await caches.open(staleName);
    await cache.put(
      'js/core/config.js',
      new Response("export const APP_VERSION = '0.0.0';\n", {
        headers: { 'content-type': 'text/javascript' },
      })
    );
  }, STALE);

  await page.goto('#/home');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });

  // Wait for a worker to control the page, then reload: this is the reader
  // opening the app again after the update prompt.
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
  await page.reload();
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });

  const state = await page.evaluate(async () => {
    const mod = await import('./js/core/config.js');
    return {
      appVersion: mod.APP_VERSION,
      caches: await caches.keys(),
    };
  });

  const staleLeft = state.caches.some((name) => name.endsWith('-shell') && name.includes('v0.0.0'));
  expect(
    state.appVersion,
    `the running document is ${state.appVersion}, not this version - a returning reader is on stale code`
  ).not.toBe('0.0.0');
  expect(staleLeft, `stale shell cache survived activate: ${state.caches.join(', ')}`).toBe(false);
});
