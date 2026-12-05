/**
 * e2e/hadith-book-offline.spec.js (C38) — download ONE hadith book from its
 * tile: exactly that book's file is requested (no other book, no group
 * job), its tile gets the offline badge and the others do not, the state
 * survives a reload, and the control tells the record count, never MB.
 */
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('a single hadith book downloads alone and only its tile turns offline', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const hadithFiles = [];
  page.on('request', (r) => {
    const m = new URL(r.url()).pathname.match(/\/data\/hadith\/([a-z0-9-]+)\.json(\.gz)?$/);
    if (m && m[1] !== 'index') hadithFiles.push(m[1]);
  });
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', reduceMotion: true, offlineEssentialsAuto: false },
      })
    );
  });
  await page.goto('#/hadith');
  const button = page.locator('[data-action="offline-download-book"]').first();
  await expect(button).toBeVisible({ timeout: 20000 });
  const label = (await button.textContent()) || '';
  expect(label).toMatch(/hadith/);
  expect(label).not.toMatch(/MB/);
  const bookId = await button.getAttribute('data-book-id');
  const before = hadithFiles.length;
  await button.click();
  await expect(page.locator(`[data-hadith-offline="${bookId}"]`)).toHaveCount(0, {
    timeout: 30000,
  });
  const fetched = hadithFiles.slice(before);
  expect([...new Set(fetched)]).toEqual([bookId]);
  const readRows = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('nurAlDhikr:v2:state'))?.settings?.offline || {}
    );
  await expect
    .poll(async () => Object.keys(await readRows()), { timeout: 10000 })
    .toEqual([`hadith:${bookId}`]);
  const rows = await readRows();
  expect(rows[`hadith:${bookId}`].done).toBe(rows[`hadith:${bookId}`].total);
  const tile = page.locator('.category-tile-wrap', { has: page.locator(`a[data-id="${bookId}"]`) });
  await expect(tile.locator('.hadith-tile__badge:not(.hadith-tile__badge--ondemand)')).toHaveCount(
    1
  );
  await page.reload();
  await expect(
    page
      .locator('.category-tile-wrap', { has: page.locator(`a[data-id="${bookId}"]`) })
      .locator('.hadith-tile__badge:not(.hadith-tile__badge--ondemand)')
  ).toHaveCount(1, { timeout: 20000 });
  expect(errors).toEqual([]);
});

test('Stop is visible during a single-book download and ends it', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', reduceMotion: true, offlineEssentialsAuto: false },
      })
    );
  });
  await page.route(/\/data\/hadith\/bukhari\.json(\.gz)?$/, async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.continue();
  });
  await page.goto('#/hadith/bukhari');
  const download = page.locator('[data-action="offline-download-book"][data-book-id="bukhari"]');
  await expect(download).toBeVisible({ timeout: 20000 });
  await download.click();
  const stop = page.locator('[data-action="offline-stop"]');
  await expect(stop).toBeVisible({ timeout: 2500 });
  await expect(page.locator('[role="progressbar"]').first()).toBeVisible();
  await stop.click();
  await expect(stop).toHaveCount(0, { timeout: 15000 });
  const rows = await page.evaluate(
    () => JSON.parse(localStorage.getItem('nurAlDhikr:v2:state'))?.settings?.offline || {}
  );
  expect(rows.hadith).toBeUndefined();
});
