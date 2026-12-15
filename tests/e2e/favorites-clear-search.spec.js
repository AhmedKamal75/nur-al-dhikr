/**
 * tests/e2e/favorites-clear-search.spec.js — C73.
 *
 * A Favorites filter that found nothing used to be a dead end: the no-results
 * line, and no way back to the list except editing the address. It now offers
 * the same Clear search action My Notes uses — but only when the list actually
 * has entries behind the filter. A genuinely empty Favorites keeps its library
 * card and shows no Clear search, even when the address still carries an old q,
 * because telling a reader with nothing saved to clear a search would be a lie.
 *
 * The three cases that decide whether this is right:
 *  1. populated list, filter with no matches, nondefault sort -> Clear search
 *     returns the full list in that sort, drops only q, and focuses the field;
 *  2. a newer query still waiting in the debounce is cancelled by the clear, so
 *     the filter does not come back a few hundred milliseconds later;
 *  3. genuinely empty Favorites with an old q keeps the library link and shows
 *     no Clear search.
 */
import { test, expect } from '@playwright/test';

const KEY = 'nurAlDhikr:v2:state';
const CLEAR = { en: 'Clear search', ar: 'مسح البحث' };

async function seed(page, { lang, favorites }) {
  await page.addInitScript(
    ({ key, language, favs }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          settings: { language, themeMode: 'light', reduceMotion: true },
          favorites: favs,
        })
      );
    },
    { key: KEY, language: lang, favs: favorites }
  );
}

for (const lang of ['en', 'ar']) {
  test(`clear search returns the full list in the chosen sort (${lang})`, async ({ page }) => {
    await seed(page, { lang, favorites: ['adh-mor-001', 'adh-mor-003a'] });
    await page.goto('./#/favorites?q=zzzznothing&sort=alpha');
    const clear = page.locator('[data-action="favorites-search-clear"]');
    await expect(clear).toBeVisible({ timeout: 20000 });
    await expect(clear).toHaveText(CLEAR[lang]);
    // The no-results line is kept, not replaced.
    await expect(page.locator('.empty-hint').first()).toBeVisible();

    await clear.click();
    // Full list back.
    await expect(page.locator('.favorite-row')).toHaveCount(2, { timeout: 10000 });
    // q gone from the address, the chosen sort kept.
    await expect(page).toHaveURL(/\/favorites\?(?=.*sort=alpha)(?!.*q=)/);
    expect(await page.evaluate(() => location.hash)).not.toContain('q=');
    // Focus back in the search field so the reader can type again.
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.id || ''), { timeout: 5000 })
      .toBe('favorites-search-input');
  });
}

test('a query still waiting in the debounce cannot reapply the filter', async ({ page }) => {
  await seed(page, { lang: 'en', favorites: ['adh-mor-001', 'adh-mor-003a'] });
  await page.goto('./#/favorites?q=zzzznothing&sort=alpha');
  const clear = page.locator('[data-action="favorites-search-clear"]');
  await expect(clear).toBeVisible({ timeout: 20000 });

  // Type the newer query and press Clear in the SAME task, so the 180 ms
  // debounce is certainly still pending when the handler runs. Two separate
  // Playwright calls race that timer: 'eve' matches "Ever-Living" in Ayat
  // al-Kursi, so if the debounce fires first the render legitimately replaces
  // the Clear button with the matching row and the second call has nothing to
  // act on. Both events dispatched here are the app's real listeners.
  await page.evaluate(() => {
    const input = document.getElementById('favorites-search-input');
    input.value = 'eve';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-action="favorites-search-clear"]').click();
  });
  // Wait past the debounce window: the cleared filter must stay cleared.
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => location.hash)).not.toContain('q=');
  await expect(page.locator('.favorite-row')).toHaveCount(2);
  await expect(page.locator('[data-action="favorites-search-clear"]')).toHaveCount(0);
});

test('a genuinely empty Favorites keeps its library card and offers no Clear search', async ({
  page,
}) => {
  await seed(page, { lang: 'en', favorites: [] });
  await page.goto('./#/favorites?q=old-filter');
  // The library card and its link are what an empty list shows.
  const link = page.locator('.view--favorites .empty-state a[data-view="library"]');
  await expect(link).toBeVisible({ timeout: 20000 });
  await expect(page.locator('[data-action="favorites-search-clear"]')).toHaveCount(0);
  // And the no-results line is not what an empty list says.
  await expect(page.locator('.empty-hint')).toHaveCount(0);
});
