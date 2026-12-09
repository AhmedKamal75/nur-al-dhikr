import { test, expect } from '@playwright/test';

/**
 * (v5.17.252, C42) the recently-listened list and the saved second.
 */
test.use({ viewport: { width: 390, height: 844 } });

function seedList() {
  return ({ records }) => {
    const now = Date.now();
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', themeMode: 'light', reduceMotion: true },
        lastPosition: {
          listening: records.map((r, i) => ({ ...r, updatedAt: now - (i + 1) * 60_000 })),
        },
      })
    );
  };
}

test('the recent places list is bounded, newest first, and carries each saved second', async ({
  page,
}) => {
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.route(/everyayah|cdn\.islamic|verses?\/|mp3quran|quranicaudio/, (r) => r.abort());
  await page.addInitScript(seedList(), {
    records: [
      { surah: 2, from: 1, ayah: 5, positionSec: 4 },
      { surah: 3, from: 1, ayah: 9, positionSec: 12 },
      { surah: 4, from: 1, ayah: 2, positionSec: 0 },
    ],
  });
  await page.goto('./#/home');
  const rows = page.locator('.panel--resume [data-action="surah-play"]');
  await expect(rows).toHaveCount(3, { timeout: 20000 });
  await expect(rows.nth(0)).toContainText(/Continue listening/i);
  await expect(rows.nth(1)).toHaveAttribute('data-surah', '3');
  await expect(rows.nth(1)).toHaveAttribute('data-position', '12');
  await expect(rows.nth(2)).toHaveAttribute('data-surah', '4');
  await expect(rows.nth(2)).not.toHaveAttribute('data-position', /.+/);
  expect(
    await page.evaluate(async () => {
      const { store } = await import('/js/core/state.js');
      return store.getState().surahPlayback?.active === true;
    }),
    'the list never autoplays'
  ).toBe(false);
  expect(pageErrors).toEqual([]);
});

test('tapping a listed place starts its surah at that ayah', async ({ page }) => {
  await page.route(/everyayah|cdn\.islamic|verses?\/|mp3quran|quranicaudio/, (r) => r.abort());
  await page.addInitScript(seedList(), {
    records: [
      { surah: 2, from: 1, ayah: 5, positionSec: 4 },
      { surah: 3, from: 1, ayah: 9, positionSec: 12 },
    ],
  });
  await page.goto('./#/home');
  const second = page.locator('.panel--resume [data-action="surah-play"]').nth(1);
  await expect(second).toHaveAttribute('data-surah', '3', { timeout: 20000 });
  await second.click();
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const { store } = await import('/js/core/state.js');
          const sp = store.getState().surahPlayback || {};
          return `${sp.surah}:${sp.ayah}`;
        }),
      { timeout: 10000 }
    )
    .toBe('3:9');
});
