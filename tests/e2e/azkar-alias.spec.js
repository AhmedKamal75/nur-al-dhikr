/**
 * e2e/azkar-alias.spec.js — (v5.17.347) a shared Azkar link opens the Azkar
 * screen. The unit test proves the mapping; this proves the app the reader
 * actually loads does not bounce the address to Home with a toast saying the
 * link points nowhere.
 */
import { test, expect } from './fixtures.js';

test('a shared #/azkar link opens the library, with no dead-link toast', async ({ page }) => {
  await page.goto('#/azkar');
  await expect(page.locator('.view--library')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.view--home')).toHaveCount(0);
  await expect(page.locator('.toast', { hasText: /nowhere|points/i })).toHaveCount(0);
  // The address the reader used is kept: an alias is not a redirect, so a link
  // that is already in someone's message stays the link they see.
  expect(page.url()).toContain('#/azkar');
});
