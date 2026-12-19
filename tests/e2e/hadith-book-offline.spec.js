/**
 * e2e/hadith-book-offline.spec.js (C38) — download ONE hadith book from its
 * tile: exactly that book's file is requested (no other book, no group
 * job), its tile gets the offline badge and the others do not, the state
 * survives a reload, and the control tells the record count, never MB.
 * (v5.17.251, C45) and the way back out: one book removed through a
 * confirmation that names it, with the sibling book untouched.
 */
import { test, expect } from './fixtures.js';

import { readFileSync } from 'node:fs';
// The app's own data-cache name, read out of sw.js rather than typed in: any
// other name is a cache the app never writes, so a fixture using one would
// model a cache the clear cannot delete (v5.17.285).
const CACHE = `${/const VERSION = '([^']+)'/.exec(readFileSync('sw.js', 'utf8'))[1]}-data`;

test.use({ viewport: { width: 390, height: 844 } });

test('a single hadith book downloads alone and only its tile turns offline', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const hadithFiles = [];
  page.on('request', (r) => {
    const m = new URL(r.url()).pathname.match(/\/data\/hadith\/([a-z0-9-]+)\.json(\.gz)?$/);
    if (m && m[1] !== 'index') hadithFiles.push(m[1]);
  });
  // (CR-99) This environment blocks service worker registration, so nothing a
  // fetch returns would reach a cache, and the row - now written from the
  // cache - would correctly say the book is missing. This fixture stands in
  // for the worker's cache write: the book starts absent, and the cache entry
  // appears as the response arrives, so the flow under test is still "download
  // this book", not "find a book that was already there".
  await page.addInitScript((cacheName) => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const response = await originalFetch(input, init);
      try {
        const url =
          typeof input === 'string' ? new URL(input, location.href).href : input?.url || '';
        if (
          response.ok &&
          /\/data\/hadith\/[a-z0-9-]+\.json(\.gz)?$/.test(url) &&
          !/\/index\.json/.test(url)
        ) {
          const cache = await caches.open(cacheName);
          await cache.put(new Request(url), response.clone());
        }
      } catch {
        /* the fixture is best-effort; the app must not see it fail */
      }
      return response;
    };
  }, CACHE);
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
  // (v5.17.298, C83) the label now states the MEASURED size, which is what
  // this tap costs, and never the record count dressed up as a size. The old
  // rule ("never MB") existed because there was no real number to show.
  const label = (await button.textContent()) || '';
  // (v5.17.312) the number and its unit are joined by U+00A0, so the label
  // never breaks between "12.4" and "MB". The spec holds that join, not a
  // plain space: \s would pass on the old bytes too.
  expect(label).toMatch(/Download for offline · \d+(\.\d)?\u00a0MB/);
  expect(label).not.toMatch(/\d+ hadith/);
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

/* ------------------------------------------------------------------ */
/* C45 (v5.17.251): removing one book, the way it was added            */
/* ------------------------------------------------------------------ */

/**
 * Seed two downloaded books, so the removal path is what is under test.
 *
 * (C59) The row is a finished job; the badge now asks the cache. So the seed
 * also puts each book's own file where the worker would have left it -
 * otherwise the seed describes exactly the defect C59 fixes (a row that says
 * done over an empty cache), and there would be nothing to remove.
 */
async function seedTwoBooks(page) {
  await page.addInitScript(async (cacheName) => {
    try {
      const cache = await caches.open(cacheName);
      for (const id of ['bukhari', 'muslim']) {
        const url = new URL(`data/hadith/${id}.json`, location.href).href;
        if (!(await cache.match(url))) {
          await cache.put(new Request(url), new Response('{"id":"' + id + '"}'));
        }
      }
    } catch {
      /* a browser without the Cache API is the unknown case, not this test */
    }
  }, CACHE);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded-remove')) return;
    sessionStorage.setItem('seeded-remove', '1');
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: {
          language: 'en',
          reduceMotion: true,
          offlineEssentialsAuto: false,
          offline: {
            'hadith:bukhari': { done: 1, total: 1, at: 1 },
            'hadith:muslim': { done: 1, total: 1, at: 1 },
          },
        },
      })
    );
  });
}

test('removing one book names it, frees only its row, and leaves the other offline', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await seedTwoBooks(page);
  await page.goto('#/hadith');

  const bukhariRemove = page.locator('[data-action="offline-remove-book"][data-book-id="bukhari"]');
  const muslimRemove = page.locator('[data-action="offline-remove-book"][data-book-id="muslim"]');
  await expect(bukhariRemove).toBeVisible({ timeout: 20000 });
  await expect(muslimRemove).toBeVisible();

  await bukhariRemove.click();
  const confirm = page.locator('[data-action="offline-remove-book-confirm"]');
  await expect(confirm).toBeVisible();
  const dialog = page.locator('#modal-root');
  await expect(dialog).toContainText(/Bukhari/i);
  await expect(dialog).toContainText(/notes, bookmarks/i);
  await expect(dialog).toContainText(/stay on this device/i);
  await confirm.click();

  const rows = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('nurAlDhikr:v2:state'))?.settings?.offline || {}
    );
  await expect
    .poll(async () => Object.keys(await rows()), { timeout: 10000 })
    .toEqual(['hadith:muslim']);
  await expect(bukhariRemove).toHaveCount(0);
  await expect(muslimRemove).toBeVisible();
  const bukhariTile = page.locator('.category-tile-wrap', {
    has: page.locator('a[data-id="bukhari"]'),
  });
  await expect(bukhariTile.locator('.hadith-tile__badge--ondemand')).toHaveCount(1);
  const muslimTile = page.locator('.category-tile-wrap', {
    has: page.locator('a[data-id="muslim"]'),
  });
  await expect(
    muslimTile.locator('.hadith-tile__badge:not(.hadith-tile__badge--ondemand)')
  ).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('removing a book that is not downloaded opens nothing and changes nothing', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded-remove-none')) return;
    sessionStorage.setItem('seeded-remove-none', '1');
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', reduceMotion: true, offlineEssentialsAuto: false },
      })
    );
  });
  await page.goto('#/hadith/muslim');
  await expect(page.locator('[data-action="offline-download-book"]').first()).toBeVisible({
    timeout: 20000,
  });
  await expect(page.locator('[data-action="offline-remove-book"]')).toHaveCount(0);

  // Drive the real delegated handler for a book that has nothing downloaded:
  // a tap that reached it anyway must not open a dialog or write a row.
  await page.evaluate(() => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('data-action', 'offline-remove-book');
    button.setAttribute('data-book-id', 'muslim');
    button.id = 'probe-remove';
    document.querySelector('#main')?.appendChild(button);
    button.click();
  });
  await page.waitForTimeout(300);
  await expect(page.locator('[data-action="offline-remove-book-confirm"]')).toHaveCount(0);
  const rows = await page.evaluate(
    () => JSON.parse(localStorage.getItem('nurAlDhikr:v2:state'))?.settings?.offline || {}
  );
  expect(rows).toEqual({});
});
