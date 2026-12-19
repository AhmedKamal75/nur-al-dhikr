import { test, expect } from './fixtures.js';

/**
 * (C49, v5.17.248) A row that names the verse the reader is already on.
 *
 * `router.go()` refuses an identical hash and scrolls to the top so a repeated
 * nav tap gives visible feedback (v5.2.77, BUG-07). That is the right answer for
 * a nav item and the wrong one for a row that carries an ayah: the reader asked
 * for a verse, and the top of the surah is not it. The tray's Memorize row is
 * the worked case - its handler drops the study-context params its href carries,
 * so `buildHash(view, params)` is the hash the reader is already on.
 */

async function openTrayOn(page, ayah) {
  await page.locator(`[data-action="study-tray-toggle"][data-ayah="${ayah}"]`).first().click();
  await page.waitForTimeout(500);
}

test('a row that names the verse already in the URL lands on that verse @geometry', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({ settings: { language: 'en', themeMode: 'dark', reduceMotion: true } })
    );
  });
  await page.goto('#/quran/2?ay=255');
  await expect(page.locator('#ayah-255')).toBeInViewport({ timeout: 40000 });

  // First tap: the hash gains the memorize flag, so the router is not refusing it.
  await openTrayOn(page, 255);
  await page.locator('a[data-action="navigate"][data-ay="255"][data-mem="1"]').first().click();
  await expect(page).toHaveURL(/ay=255&mem=1/);
  await expect(page.locator('#ayah-255')).toBeInViewport({ timeout: 20000 });

  // The reader moves away, then taps the same row again: same hash, same verse.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await openTrayOn(page, 255);
  await page.locator('a[data-action="navigate"][data-ay="255"][data-mem="1"]').first().click();

  // The acceptance bar: centred AND focused, not merely "the page did not jump".
  await expect(page.locator('#ayah-255')).toBeInViewport({ timeout: 20000 });
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const el = document.getElementById('ayah-255');
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return Math.abs((r.top + r.bottom) / 2 - window.innerHeight / 2);
        }),
      { timeout: 20000 }
    )
    .toBeLessThan(120);
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id || null), { timeout: 20000 })
    .toBe('ayah-255');
  await page.screenshot({ path: test.info().outputPath('repeat-nav-ayah-landed.png') });
});

test('a bare repeat nav tap still scrolls to the top @state', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({ settings: { language: 'en', themeMode: 'dark', reduceMotion: true } })
    );
  });
  await page.goto('#/home');
  const homeNav = page
    .locator('.nav-mobile-bar [data-action="navigate"][data-view="home"]')
    .first();
  await expect(homeNav).toBeVisible({ timeout: 40000 });
  // The page has to be able to scroll before it is scrolled: on a slow mount
  // the document is still shorter than the offset, scrollTo is a no-op, and the
  // read below sees 0. That is a measurement taken before the page exists, not
  // a scroll that failed — wait for the height, then for the position.
  await expect
    .poll(
      () =>
        page.evaluate(
          () => document.documentElement.scrollHeight - document.documentElement.clientHeight
        ),
      { timeout: 30000 }
    )
    .toBeGreaterThan(300);
  await page.evaluate(() => window.scrollTo(0, 1400));
  await expect
    .poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 10000 })
    .toBeGreaterThan(300);
  await homeNav.click();
  await expect
    .poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 10000 })
    .toBe(0);
  await expect(page).toHaveURL(/#\/home$/);
});
