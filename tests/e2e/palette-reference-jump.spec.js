import { test, expect } from './fixtures.js';

for (const lang of ['en', 'ar']) {
  test(`typing 2:255 in the palette lands on that ayah (${lang}) @state`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((language) => {
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({ settings: { language, themeMode: 'dark', reduceMotion: true } })
      );
    }, lang);
    await page.goto('#/home');
    await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 30000 });
    await page.locator('[data-action="open-palette"]').click();
    const input = page.locator('#palette-input');
    await expect(input).toBeVisible();
    await input.fill('2:255');
    const row = page.locator('#palette-results a[data-ay="255"][data-id="2"]').first();
    await expect(row).toBeVisible({ timeout: 15000 });
    await expect(row).toContainText(lang === 'ar' ? 'سورة 2، الآية 255' : 'Surah 2, ayah 255');
    await page.screenshot({ path: test.info().outputPath(`palette-ref-${lang}-1-row.png`) });
    await row.click();
    await expect(page).toHaveURL(/#\/quran\/2\?ay=255/);
    await expect(page.locator('#ayah-255')).toBeVisible({ timeout: 30000 });
    await page.waitForTimeout(1500);
    console.log(`[${lang}] scrollY=${await page.evaluate(() => window.scrollY)}`);
    await expect(page.locator('#ayah-255')).toBeInViewport({ timeout: 10000 });
    await page.screenshot({ path: test.info().outputPath(`palette-ref-${lang}-2-landed.png`) });
  });
}

for (const lang of ['en', 'ar']) {
  test(`picking the same reference twice lands both times (${lang}) @state`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((language) => {
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({ settings: { language, themeMode: 'dark', reduceMotion: true } })
      );
    }, lang);
    await page.goto('#/home');
    await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 30000 });

    const pick = async () => {
      await page.locator('[data-action="open-palette"]').click();
      const input = page.locator('#palette-input');
      await expect(input).toBeVisible();
      await input.fill('2:255');
      const row = page.locator('#palette-results a[data-ay="255"][data-id="2"]').first();
      await expect(row).toBeVisible({ timeout: 15000 });
      await row.click();
      await expect(page).toHaveURL(/#\/quran\/2\?ay=255/);
      await expect(page.locator('#ayah-255')).toBeInViewport({ timeout: 20000 });
      expect(await page.evaluate(() => Math.round(window.scrollY))).toBeGreaterThan(1000);
    };

    await pick();
    // The reader moves away, then picks the same reference again. The router
    // refuses an identical hash on purpose, so the row's handler has to
    // dispatch the navigation itself for the second pick to land.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    await pick();
  });
}
