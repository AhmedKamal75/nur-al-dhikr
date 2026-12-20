/**
 * offline-probe.spec.js — C94, temporary. Not part of the suite's contract:
 * it exists to answer one question on WebKit, and it is deleted once answered.
 *
 * The question: does WebKit serve the cached shell when the network is cut at
 * the page (every request aborted, the service worker still alive), or only
 * fail when the cut is Playwright's `context.setOffline`? The two are different
 * claims — the first says the app's offline promise works on the engine iOS
 * uses, the second says the spec was measuring the emulation.
 */
import { test, expect } from './fixtures.js';

test.use({ serviceWorkers: 'allow' });

const KEY = 'nurAlDhikr:v2:state';

async function optIntoPrefetch(context) {
  await context.addInitScript((key) => {
    try {
      if (sessionStorage.getItem('prefetch-opt-in')) return;
      sessionStorage.setItem('prefetch-opt-in', '1');
      const raw = localStorage.getItem(key);
      const state = raw ? JSON.parse(raw) : {};
      state.settings = { ...(state.settings || {}), offlineEssentialsAuto: true };
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* the app default is already on */
    }
  }, KEY);
}

const notLoaded = /couldn['’]?t load|check your connection/i;

test('probe: route-abort versus setOffline', async ({ page, context }) => {
  test.setTimeout(420_000);
  await optIntoPrefetch(context);

  await page.goto('./#/home');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.goto('./#/offline');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });

  const stored = await page
    .waitForFunction(
      () => {
        const raw = localStorage.getItem('nurAlDhikr:v2:state');
        if (!raw) return false;
        try {
          const s = JSON.parse(raw);
          const auto = s?.settings?.offlineEssentialsAuto;
          const rows = document.querySelectorAll('[data-offline-row]');
          const done = document.body.innerText.match(/done|مكتمل|stored|محفوظ/gi) || [];
          return auto === true && (rows.length > 0 || done.length > 0);
        } catch {
          return false;
        }
      },
      null,
      { timeout: 300_000 }
    )
    .then(() => true)
    .catch(() => false);

  // A. Network dead at the page, worker alive: every request aborted.
  await context.route('**/*', (route) => route.abort());
  await page.goto('./#/quran?id=112').catch(() => {});
  await page.waitForTimeout(4000);
  const routeAbort = await page.evaluate(() => {
    const main = document.getElementById('main');
    const text = main?.innerText || '';
    return {
      words: document.querySelectorAll('.ayah-card .word, .word').length,
      failed: /couldn['’]?t load|check your connection/i.test(text),
      sample: text.slice(0, 120).replace(/\s+/g, ' '),
    };
  });

  // B. The same read with Playwright's own offline switch.
  await context.unroute('**/*');
  await context.setOffline(true);
  await page.goto('./#/quran?id=112').catch(() => {});
  await page.waitForTimeout(4000);
  const setOffline = await page.evaluate(() => {
    const main = document.getElementById('main');
    const text = main?.innerText || '';
    return {
      words: document.querySelectorAll('.ayah-card .word, .word').length,
      failed: /couldn['’]?t load|check your connection/i.test(text),
      sample: text.slice(0, 120).replace(/\s+/g, ' '),
    };
  });
  await context.setOffline(false);

  console.log('[offline-probe] stored=' + stored);
  console.log('[offline-probe] route-abort=' + JSON.stringify(routeAbort));
  console.log('[offline-probe] setOffline=' + JSON.stringify(setOffline));
  // The probe reports rather than asserts: either outcome is information.
  expect(stored).toBe(true);
  expect(notLoaded.test('')).toBe(false);
});
