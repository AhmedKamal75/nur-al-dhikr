/**
 * e2e/offline-cache-truth.spec.js — (CR-99) the row tells the truth about
 * what is on the device.
 *
 * The point of this file is condition 4 of the brief: a unit test of the
 * counter proves the counter, not that the screen stopped lying. So a cache
 * is seeded with a known third of the Qur'an files missing, the stored row
 * still claims a finished download, and the Offline view is opened and read.
 */
import { test, expect } from '@playwright/test';

import { readFileSync } from 'node:fs';

// The app's own data-cache name, read out of sw.js rather than typed in: any
// other name is a cache the app never writes, so a fixture using one would
// model a cache the clear cannot delete (v5.17.285).
const CACHE = `${/const VERSION = '([^']+)'/.exec(readFileSync('sw.js', 'utf8'))[1]}-data`;
const AT = Date.UTC(2026, 11, 4, 10, 0, 0);

test.use({ viewport: { width: 390, height: 844 } });

async function seedStoredRow(page, offline) {
  await page.addInitScript((offline) => {
    if (sessionStorage.getItem('cr99-seeded')) return;
    sessionStorage.setItem('cr99-seeded', '1');
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', reduceMotion: true, offlineEssentialsAuto: false, offline },
      })
    );
  }, offline);
}

/** Put every quran URL except a known third into the data cache. */
async function seedQuranCache(page, { keepThird = false } = {}) {
  await page.evaluate(
    async ({ cacheName, keepThird }) => {
      const urls = [
        'data/reciters.json',
        'data/quran-meta.json',
        ...Array.from({ length: 114 }, (_, k) => `data/quran/${k + 1}.json`),
      ];
      const cache = await caches.open(cacheName);
      for (const [i, path] of urls.entries()) {
        if (!keepThird && i % 3 === 0) continue;
        await cache.put(new Request(new URL(path, location.href).href), new Response('x'));
      }
    },
    { cacheName: CACHE, keepThird }
  );
}

test('a stored "Downloaded" row with a third of the cache gone does not say Downloaded', async ({
  page,
}) => {
  await seedStoredRow(page, { quran: { done: 116, total: 116, at: AT } });
  await page.goto('#/home');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  await seedQuranCache(page);
  await page.goto('#/offline');

  const row = page.locator('.offline-row', { hasText: "Qur'an text" }).first();
  await expect(row.locator('.offline-row__status')).toContainText('files missing on this device', {
    timeout: 20000,
  });
  const status = (await row.locator('.offline-row__status').textContent()) || '';
  expect(status).not.toContain('Downloaded');
  expect(status).not.toMatch(/Dec/);
  // The row's single control becomes the repair.
  await expect(row.locator('[data-action="offline-download-group"]')).toContainText('Repair');
});

test('a stored "Downloaded" row whose cache is intact keeps its date', async ({ page }) => {
  await seedStoredRow(page, { quran: { done: 116, total: 116, at: AT } });
  await page.goto('#/home');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  await seedQuranCache(page, { keepThird: true });
  await page.goto('#/offline');

  const row = page.locator('.offline-row', { hasText: "Qur'an text" }).first();
  await expect(row.locator('.offline-row__status')).toContainText('Downloaded', {
    timeout: 20000,
  });
  await expect(row.locator('.offline-row__status')).toContainText('Dec 4, 2026');
  await expect(row.locator('[data-action="offline-download-group"]')).toContainText('Download');
});

test('when the caches cannot be read the stored row stands, because a failed check is not a finding', async ({
  page,
}) => {
  await seedStoredRow(page, { quran: { done: 116, total: 116, at: AT } });
  await page.addInitScript(() => {
    // The probe must treat an unreadable Cache API as "no result" and leave
    // the row exactly as the stored value drew it.
    Object.defineProperty(window, 'caches', {
      configurable: true,
      get: () => ({
        keys: () => {
          throw new Error('cache storage unavailable');
        },
        open: () => {
          throw new Error('cache storage unavailable');
        },
      }),
    });
  });
  await page.goto('#/offline');
  const row = page.locator('.offline-row', { hasText: "Qur'an text" }).first();
  await expect(row.locator('.offline-row__status')).toContainText('Downloaded', {
    timeout: 20000,
  });
  await expect(row.locator('.offline-row__status')).toContainText('Dec 4, 2026');
});
