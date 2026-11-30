/**
 * e2e/hadith-switch-book-hit.spec.js (C29d) — a same-view move from one open
 * book to another (a hash change with ?n=) used to paint the PREVIOUS book's
 * search query and page back over the fresh state: the store was right
 * (query '', page 1, target stamped) but the outer render used the stale
 * state captured before the book-switch reset, so the target card never
 * rendered and the old query sat in the box.
 */
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('moving to another book with ?n= after a search clears the old query and lands on the card', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', reduceMotion: true, offlineEssentialsAuto: false },
      })
    );
  });
  await page.goto('#/hadith/nawawi');
  await expect(page.locator('#hadith-1')).toBeVisible({ timeout: 20000 });
  await page.locator('[data-bind="hadith-query"]').fill('Allah');
  await expect(page.locator('[data-bind="hadith-query"]')).toHaveValue('Allah');
  await page.evaluate(() => {
    location.hash = '#/hadith/nawawi?n=36';
  });
  await expect(page.locator('#hadith-36[data-hadith-target]')).toBeVisible({ timeout: 10000 });

  await page.evaluate(() => {
    location.hash = '#/hadith/qudsi?n=1';
  });
  const card = page.locator('#hadith-1[data-hadith-target]');
  await expect(card).toBeVisible({ timeout: 20000 });
  await expect(page.locator('[data-bind="hadith-query"]')).toHaveValue('');
  // the shared reveal runs on the next frame after the card renders
  await expect
    .poll(() => card.evaluate((el) => Math.round(el.getBoundingClientRect().top)), {
      timeout: 5000,
    })
    .toBeGreaterThanOrEqual(0);
  const top = await card.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  expect(top).toBeLessThan(844);
  expect(errors).toEqual([]);
});
