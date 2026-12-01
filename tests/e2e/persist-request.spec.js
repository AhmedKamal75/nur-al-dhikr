/**
 * e2e/persist-request.spec.js (C30 B) — the one quiet persistent-storage
 * request. With content to lose, the app asks navigator.storage.persist()
 * once after it has been idle; a grant is silent, a refusal gets one honest
 * toast, a reload never asks again, and a reader with nothing saved is never
 * asked. EN and AR. The browser API is stubbed (headless Chromium would
 * decline anyway) and the clock is faked so the idle wait costs nothing.
 */
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

const seed = (page, { lang = 'en', n = 5, grant = true } = {}) =>
  page.addInitScript(
    ([l, count, g]) => {
      window.__persistCalls = 0;
      const stub = {
        persisted: async () => false,
        persist: async () => {
          window.__persistCalls += 1;
          return g;
        },
      };
      Object.defineProperty(navigator, 'storage', { value: stub, configurable: true });
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      const ids = ['adh-mor-001', 'adh-mor-003a', 'adh-mor-003b', 'adh-mor-003c', 'adh-mor-010'];
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({
          settings: { language: l, reduceMotion: true, offlineEssentialsAuto: false },
          favorites: ids.slice(0, count),
        })
      );
    },
    [lang, n, grant]
  );

async function boot(page) {
  await page.clock.install();
  await page.goto('/#/library');
  await page.waitForFunction(() => document.querySelector('#main h1, #main .view__title'), null, {
    timeout: 20000,
  });
  // boot schedules the request after its own awaits: advance the fake clock
  // in steps until the idle wait has certainly elapsed.
  for (let i = 0; i < 8; i++) {
    if (await page.evaluate(() => window.__persistCalls > 0)) break;
    await page.clock.runFor(5000);
    await page.waitForTimeout(150);
  }
}

for (const lang of ['en', 'ar']) {
  test(`granted: silent, asked once, never again after reload (${lang})`, async ({ page }) => {
    await seed(page, { lang, grant: true });
    await boot(page);
    await expect.poll(() => page.evaluate(() => window.__persistCalls)).toBe(1);
    await expect(page.locator('.toast')).toHaveCount(0);
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem('nurAlDhikr:v2:state') || '{}').settings?.persistAsked ===
        true,
      null,
      { timeout: 10000 }
    );
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#main h1, #main .view__title'));
    await page.clock.runFor(25000);
    expect(await page.evaluate(() => window.__persistCalls)).toBe(0);
  });

  test(`declined: one honest toast (${lang})`, async ({ page }) => {
    await seed(page, { lang, grant: false });
    await boot(page);
    await expect(page.locator('.toast')).toHaveCount(1);
    await expect(page.locator('.toast')).toContainText(lang === 'en' ? 'not granted' : 'لم');
  });
}

test('nothing saved: never asked', async ({ page }) => {
  await seed(page, { n: 0 });
  await boot(page);
  expect(await page.evaluate(() => window.__persistCalls)).toBe(0);
  await expect(page.locator('.toast')).toHaveCount(0);
});
