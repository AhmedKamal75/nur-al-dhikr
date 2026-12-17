/**
 * e2e/quran-meta-retry.spec.js (v5.17.198, C27) — a blocked quran-meta must
 * not be re-requested on every store notification (it was ~10/second once
 * the journal had been visited first). One backoff, then Retry works.
 */
import { test, expect } from './fixtures.js';

test('blocked quran-meta is requested a handful of times, and Retry recovers', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', reduceMotion: true },
      })
    );
  });
  let blocked = true;
  let hits = 0;
  await page.route(/quran-meta/, (route) => {
    // One load is one request to the plain file. Counting the .gz probe would
    // make the number depend on the compression mode, which is not what this
    // test is about: it is about how often a blocked meta is re-requested.
    if (/quran-meta\.json(\?|$)/.test(route.request().url())) hits++;
    return blocked ? route.fulfill({ status: 404, body: 'no' }) : route.continue();
  });
  await page.goto('#/journal');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await page.evaluate(() => {
    location.hash = '#/quran';
  });
  await page.waitForTimeout(6000);
  expect(hits, 'quran-meta requests while blocked').toBeLessThanOrEqual(1);
  const before = hits;
  blocked = false;
  await page.locator('[data-action="retry-load"][data-key="quran-meta"]').first().click();
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const { store } = await import('/js/core/state.js');
          return Boolean(store.getState().quran.meta);
        }),
      { timeout: 15000 }
    )
    .toBe(true);
  expect(hits).toBeGreaterThan(before);
});
