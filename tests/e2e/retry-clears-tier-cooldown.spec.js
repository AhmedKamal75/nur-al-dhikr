import { test, expect } from '@playwright/test';

// (v5.17.232) Retry on a failed lazy tier must work at once, not after the 30s
// failure backoff. No fake clock: the only thing that can make the tiles appear
// inside 15s is the button clearing the cooldown.
test('Retry on the roots tier recovers without waiting out the backoff', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: {
          language: 'en',
          reduceMotion: true,
          themeMode: 'dark',
          compressedDownloads: false,
        },
      })
    )
  );
  let failRoots = true;
  await page.route('**/data/quran-roots*.json', (r) =>
    failRoots ? r.fulfill({ status: 404, body: 'missing' }) : r.continue()
  );
  await page.goto('#/roots');
  const retry = page.locator('[data-action="retry-load"][data-key="quran-roots"]');
  await expect(retry).toBeVisible({ timeout: 20000 });
  failRoots = false;
  await retry.click();
  await expect(page.locator('.root-tile').first()).toBeVisible({ timeout: 15000 });
});
