import { test, expect } from '@playwright/test';

/**
 * (v5.17.246, B146) A provider that lands after the reader has moved the
 * selection must not move it back.
 *
 * The palette warms three async providers when it opens, and each one calls
 * updatePalette() with no argument when it resolves. That re-render used to put
 * the selection back on row 0, so a reader who arrowed down and pressed Enter
 * while a provider was still in flight picked the FIRST row instead of the row
 * they had chosen.
 *
 * This spec reproduces the mechanism, not a timing window: every data response
 * is held at the network and released by the test, so the landing is an event
 * the test causes rather than a race it hopes for. The marker attribute makes
 * the re-render itself observable, so the assertion cannot pass by the landing
 * simply never happening.
 */
test('a provider landing keeps the reader’s row, and Enter acts on it (en)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: {
          language: 'en',
          themeMode: 'dark',
          reduceMotion: true,
          customReciters: Array.from({ length: 125 }, (_, i) => ({
            id: `p${i}`,
            nameEn: `PaletteTest ${i}`,
            nameAr: `اختبار خاص ${i}`,
            server: `https://example.com/${i}`,
          })),
        },
        duaJournal: Array.from({ length: 8 }, (_, i) => ({
          id: `j${i}`,
          text: `PaletteTest اختبار خاص ${i}`,
          date: '2026-11-24',
        })),
      })
    );
  });

  // Hold every data response from the moment the palette opens; the test
  // releases them. Nothing here is timed.
  let arm = false;
  let release;
  const landing = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/data/**', async (route) => {
    if (!arm) return route.continue();
    await landing;
    return route.continue();
  });

  await page.goto('#/home');
  await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState('networkidle').catch(() => {});

  arm = true;
  await page.locator('[data-action="open-palette"]').click();
  const input = page.locator('#palette-input');
  await expect(input).toBeVisible();
  await input.fill('PaletteTest');
  const expand = page.locator('[data-palette-group="reciter"]');
  await expect(expand).toContainText('125');

  // The reader arrows down onto the reciter group's "See all" row.
  await input.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
  await expect(expand).toHaveClass(/palette__item--active/);
  const chosenIdx = await expand.getAttribute('data-idx');

  // Mark the live row so the re-render is observable: the landing replaces the
  // results' innerHTML and the marker goes with it.
  await page.evaluate(() =>
    document
      .querySelector('#palette-results .palette__item--active')
      ?.setAttribute('data-pre-landing', '1')
  );

  release();
  await expect(page.locator('#palette-results [data-pre-landing]')).toHaveCount(0, {
    timeout: 30000,
  });

  // The providers have landed and re-rendered. The reader's row is still theirs.
  await expect(page.locator('#palette-results .palette__item--active')).toHaveAttribute(
    'data-palette-group',
    'reciter'
  );
  await expect(expand).toHaveClass(/palette__item--active/);
  await expect(expand).toHaveAttribute('data-idx', chosenIdx);

  // And one press of Enter acts on that row: the reciter group expands.
  await page.keyboard.press('Enter');
  await expect(expand).toHaveCount(0);
  await expect(page.locator('#palette-results [data-action="audio-pick-moshaf"]')).toHaveCount(125);
});
