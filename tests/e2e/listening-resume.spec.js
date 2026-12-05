import { test, expect } from '@playwright/test';

/**
 * listening-resume.spec.js (C37) — "Continue listening" on Home.
 *
 * A recent, valid record shows one row; it never autoplays on launch; the
 * tap starts the recitation at the saved ayah. A stale or hostile record
 * shows nothing. Run in EN and AR.
 */
test.use({ viewport: { width: 390, height: 844 } });

function seed({ lang, listening }) {
  return ({ lang: l, listening: rec }) => {
    const now = Date.now();
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: l, themeMode: 'light', reduceMotion: true },
        lastPosition: rec ? { listening: { ...rec, updatedAt: now - rec.ageMs } } : {},
      })
    );
  };
}

const HOUR = 3600 * 1000;

for (const lang of ['en', 'ar']) {
  test(`shows the row, never autoplays, and the tap resumes at the saved ayah (${lang})`, async ({
    page,
  }) => {
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    // verse audio is irrelevant here: keep the network out of it
    await page.route(/everyayah|cdn\.islamic|verses?\//, (r) => r.abort());
    await page.addInitScript(seed({}), {
      lang,
      listening: { surah: 2, from: 3, ayah: 5, positionSec: 4, ageMs: HOUR },
    });
    await page.goto('./#/home');
    const row = page.locator('.panel--resume [data-action="surah-play"]');
    await expect(row).toBeVisible({ timeout: 20000 });
    await expect(row).toContainText('5');
    expect(
      await page.evaluate(async () => {
        const { store } = await import('/js/core/state.js');
        return store.getState().surahPlayback?.active === true;
      }),
      'nothing plays on launch'
    ).toBe(false);
    await row.click();
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            const { store } = await import('/js/core/state.js');
            const sp = store.getState().surahPlayback;
            return sp?.active ? `${sp.surah}:${sp.ayah}` : null;
          }),
        { timeout: 20000 }
      )
      .toBe('2:5');
    expect(pageErrors).toEqual([]);
  });

  test(`a stale or hostile record shows no row (${lang})`, async ({ page }) => {
    for (const listening of [
      { surah: 2, from: 1, ayah: 5, positionSec: 0, ageMs: 30 * 24 * HOUR },
      { surah: 999, from: 1, ayah: 5, positionSec: 0, ageMs: HOUR },
    ]) {
      await page.addInitScript(seed({}), { lang, listening });
      await page.goto('./#/home');
      await expect(page.locator('.panel--resume')).toBeAttached({ timeout: 20000 });
      await expect(page.locator('[data-action="surah-play"][data-from]')).toHaveCount(0);
      await page.evaluate(() => localStorage.clear());
    }
  });
}
