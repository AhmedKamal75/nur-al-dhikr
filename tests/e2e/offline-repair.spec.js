/**
 * e2e/offline-repair.spec.js — (CR-99) Repair fetches only the gaps, and the
 * row it writes counts only what the cache actually holds.
 *
 * Service workers are blocked for the whole suite (playwright.config.js), so
 * nothing a batch fetches would reach a cache here, and the row - now written
 * from a cache read rather than from the request tally - would honestly say
 * the group is still missing. Each test therefore installs a cache-backed
 * fixture that stands in for the worker's write: the response goes into the
 * data cache as it arrives. The cache is the only thing the row believes, so
 * the cache has to be the thing the test moves.
 *
 * The fixture writes nothing until a test flips `window.__cr99Write`, so boot
 * traffic never lands in the cache and "what was on the device when Repair was
 * tapped" is exactly what the test seeded.
 */
import { test, expect } from '@playwright/test';

import { readFileSync } from 'node:fs';

// The app's own data-cache name, read out of sw.js rather than typed in: any
// other name is a cache the app never writes, so a fixture using one would
// model a cache the clear cannot delete (v5.17.285).
const CACHE = `${/const VERSION = '([^']+)'/.exec(readFileSync('sw.js', 'utf8'))[1]}-data`;
const AT = Date.UTC(2026, 11, 4, 10, 0, 0);

/** The Qur'an group's files, the same list the batch engine derives. */
const QURAN = [
  'data/reciters.json',
  'data/quran-meta.json',
  ...Array.from({ length: 114 }, (_, k) => `data/quran/${k + 1}.json`),
];

test.use({ viewport: { width: 390, height: 844 } });

/** Seed the stored Offline rows the reader would already have. */
async function seedStoredRow(page, offline) {
  await page.addInitScript((offline) => {
    if (sessionStorage.getItem('cr99-repair-seeded')) return;
    sessionStorage.setItem('cr99-repair-seeded', '1');
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', reduceMotion: true, offlineEssentialsAuto: false, offline },
      })
    );
  }, offline);
}

/**
 * A fetch wrapper that writes what it fetched into the data cache, except for
 * the paths in `refuse` - the "the fetch resolved but the write did not
 * survive" case the brief's condition 5 is about.
 */
async function installCacheWritingFixture(
  page,
  { refuse = [], slowPath = '', slowMs = 0, emptyHadithCatalog = false } = {}
) {
  await page.addInitScript(
    ({ cacheName, refuse, slowPath, slowMs, emptyHadithCatalog }) => {
      window.__cr99Write = false;
      window.__cr99Fetched = [];
      const originalFetch = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const url =
          typeof input === 'string' ? new URL(input, location.href).href : input?.url || '';
        // (C61 gate) A controlled catalog, answered through the app's own fetch
        // before boot: one book that is NOT in the daily pool (HADITH_DAILY_BOOKS
        // is nawawi and qudsi), so the picker in js/app/hadithData.js has
        // nothing to prefetch. A real, parsed catalog - the validator refuses an
        // empty one, so this is not a failure being mistaken for quiet. The
        // `.gz` variant is explicitly missed so the app takes its plain
        // fallback rather than us faking compressed bytes. No BOOK url is
        // intercepted: the tally below still records every data request the page
        // makes during a repair, so a repair that asks for an unexpected file
        // still fails the assertion.
        if (emptyHadithCatalog && /\/data\/hadith\/index\.json\.gz$/.test(url)) {
          return new Response('', { status: 404 });
        }
        if (emptyHadithCatalog && /\/data\/hadith\/index\.json$/.test(url)) {
          return new Response(
            JSON.stringify({
              books: [{ id: 'bukhari', name: { en: 'Sahih al-Bukhari' }, count: 1 }],
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          );
        }
        const response = await originalFetch(input, init);
        const dataFile = /\/data\//.test(url) && !/\/index\.json/.test(url);
        // Only a real file counts: the app asks for the .gz sibling first and
        // this server answers 404, and caching that 404 would make a missing
        // file look present.
        if (window.__cr99Write && dataFile && response.ok) {
          window.__cr99Fetched.push(url);
          const blocked = refuse.some((path) => {
            const base = new URL(path, location.href).href;
            return url === base || url === `${base}.gz`;
          });
          if (!blocked) {
            // The worker stores on waitUntil: it ANSWERS first and writes
            // afterwards. So the write here must not hold up the response -
            // otherwise the fixture would be proving something easier than
            // the real thing does.
            const copy = response.clone();
            const slow = slowMs > 0 && url.endsWith(slowPath);
            const write = (async () => {
              if (slow) await new Promise((r) => setTimeout(r, slowMs));
              const cache = await caches.open(cacheName);
              await cache.put(new Request(url), copy);
            })().catch(() => {
              /* the fixture is best-effort; the app must not see it fail */
            });
            if (!slow) await write;
          }
        }
        return response;
      };
    },
    { cacheName: CACHE, refuse, slowPath, slowMs, emptyHadithCatalog }
  );
}

/** Put the given Qur'an files into the data cache, skipping `skip`. */
async function seedQuranCache(page, { skip = [] } = {}) {
  await page.evaluate(
    async ({ cacheName, urls, skip }) => {
      const cache = await caches.open(cacheName);
      for (const path of urls) {
        if (skip.includes(path)) continue;
        await cache.put(new Request(new URL(path, location.href).href), new Response('x'));
      }
    },
    { cacheName: CACHE, urls: QURAN, skip }
  );
}

/** Which of the group's files are absent from every data cache right now. */
async function missingQuran(page) {
  return page.evaluate(
    async ({ urls }) => {
      const present = new Set();
      for (const name of await caches.keys()) {
        if (!name.endsWith('-data')) continue;
        const cache = await caches.open(name);
        for (const request of await cache.keys()) present.add(request.url);
      }
      // A compressed build serves the .gz sibling and the batch caches what it
      // fetched, so either spelling counts as present - the rule the app uses.
      return urls.filter((path) => {
        const href = new URL(path, location.href).href;
        return !present.has(href) && !present.has(`${href}.gz`);
      });
    },
    { urls: QURAN }
  );
}

/** The row the batch stored, which is what other surfaces read. */
async function storedQuranRow(page) {
  return page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('nurAlDhikr:v2:state') || '{}')?.settings?.offline?.quran ||
      null
  );
}

/** The data files this page asked the network for, as app-relative paths. */
async function fetchedPaths(page) {
  return page.evaluate(() =>
    [...new Set(window.__cr99Fetched)]
      .map((url) => new URL(url).pathname.replace(/^\//, '').replace(/\.gz$/, ''))
      .sort()
  );
}

/** The group rows live inside a disclosure that starts collapsed. */
async function openGroups(page) {
  await page.locator('.offline-management-disclosure__summary').click();
}

function quranRow(page) {
  return page.locator('.offline-row', { hasText: "Qur'an text" }).first();
}

test('repair on an empty cache fetches every file, and the row then says Downloaded', async ({
  page,
}) => {
  await installCacheWritingFixture(page, { emptyHadithCatalog: true });
  await seedStoredRow(page, {});
  await page.goto('#/home');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  await page.goto('#/offline');
  await openGroups(page);

  const row = quranRow(page);
  // An empty cache is a measured gap, not an unknown: the row leads with it.
  await expect(row.locator('.offline-row__status')).toContainText(
    '116 of 116 files missing on this device',
    { timeout: 20000 }
  );
  await expect(row.locator('[data-action="offline-download-group"]')).toContainText('Repair');

  // Condition 3: from nothing, the batch has to fetch everything rather than
  // decide all is present because it found nothing to skip.
  const missingBefore = await missingQuran(page);
  expect(missingBefore).toEqual(QURAN);

  await page.evaluate(() => {
    window.__cr99Write = true;
    window.__cr99Fetched = [];
  });
  await row.locator('[data-action="offline-download-group"]').click();

  await expect(row.locator('.offline-row__status')).toContainText('Downloaded', {
    timeout: 60000,
  });
  await expect(row.locator('.offline-row__status')).not.toContainText('files missing');
  await expect(row.locator('[data-action="offline-download-group"]')).toContainText('Download');
  const fetched = await fetchedPaths(page);
  expect(fetched).toEqual([...QURAN].sort());
  expect(await missingQuran(page)).toEqual([]);
});

test('repair fetches only the gaps and the row counts only what survived', async ({ page }) => {
  // data/quran/7.json is fetched and its response is thrown away: the cache
  // write does not survive, so it must not be counted as present.
  await installCacheWritingFixture(page, {
    refuse: ['/data/quran/7.json'],
    emptyHadithCatalog: true,
  });
  await seedStoredRow(page, { quran: { done: 116, total: 116, at: AT } });
  await page.goto('#/home');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });

  const gap = [
    'data/quran/7.json',
    'data/quran/9.json',
    'data/reciters.json',
    'data/quran-meta.json',
  ];
  await seedQuranCache(page, { skip: gap });
  await page.goto('#/offline');
  await openGroups(page);

  const row = quranRow(page);
  // The stored row claims a finished download with a date; the cache disagrees.
  await expect(row.locator('.offline-row__status')).toContainText(
    '4 of 116 files missing on this device',
    { timeout: 20000 }
  );
  const gapStatus = (await row.locator('.offline-row__status').textContent()) || '';
  expect(gapStatus).not.toContain('Downloaded');
  expect(gapStatus).not.toMatch(/Dec/);
  await expect(row.locator('[data-action="offline-download-group"]')).toContainText('Repair');

  await page.evaluate(() => {
    window.__cr99Write = true;
    window.__cr99Fetched = [];
  });
  await row.locator('[data-action="offline-download-group"]').click();

  // Condition 5, on screen: four fetches went out, one of them left nothing
  // behind, so the row reports one missing rather than a finished download.
  await expect(row.locator('.offline-row__status')).toContainText(
    '1 of 116 files missing on this device',
    { timeout: 60000 }
  );
  await expect(row.locator('.offline-row__status')).not.toContainText('Downloaded');
  await expect(row.locator('[data-action="offline-download-group"]')).toContainText('Repair');

  // The stored row is what the rest of the app reads (the tile badge, the
  // backup, the essentials guard), so condition 5 has to hold there too - and
  // there it can only come from the verified count, never the request tally.
  // The stored row lags the screen by a write, so this is polled, not read once.
  await expect
    .poll(async () => (await storedQuranRow(page)) || {}, { timeout: 10000 })
    .toMatchObject({ done: 115, total: 116 });

  // Cached-first: the 112 files already on the device were not asked for again.
  const fetched = await fetchedPaths(page);
  expect(fetched).toEqual([...gap].sort());
  expect(await missingQuran(page)).toEqual(['data/quran/7.json']);
});

test('a group whose catalogue is not loaded is left alone, not reported as missing', async ({
  page,
}) => {
  await installCacheWritingFixture(page);
  await seedStoredRow(page, { tafsir: { done: 456, total: 456, at: AT } });
  await page.goto('#/offline');
  await openGroups(page);

  // The tafsir expected list comes from a catalogue that is not loaded on this
  // route, so the probe has no result for it - and no result is not a finding.
  const row = page.locator('.offline-row', { hasText: 'Tafsir' }).first();
  await expect(row.locator('.offline-row__status')).toContainText('Downloaded', {
    timeout: 20000,
  });
  await expect(row.locator('.offline-row__status')).toContainText('Dec 4, 2026');
  await expect(row.locator('.offline-row__status')).not.toContainText('files missing');
  await expect(row.locator('[data-action="offline-download-group"]')).toContainText('Download');
});

test('a cache write that lands after the cache goes quiet is still counted', async ({ page }) => {
  // The service worker answers before it stores. This file's write lands 1.5s
  // after its response - long after the rest of the cache has stopped
  // changing, and well inside the ceiling - so a wait that ends on "nothing
  // changed between two reads" would call a finished download short. Only a
  // wait that ends on "every expected file is present" gets this right.
  // The last file the batch asks for, so its write is the one that lands after
  // the rest of the cache has already stopped changing.
  await installCacheWritingFixture(page, {
    slowPath: '/data/quran/114.json',
    slowMs: 1500,
    emptyHadithCatalog: true,
  });
  await seedStoredRow(page, {});
  await page.goto('#/home');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  await page.goto('#/offline');
  await openGroups(page);

  const row = quranRow(page);
  await expect(row.locator('.offline-row__status')).toContainText(
    '116 of 116 files missing on this device',
    { timeout: 20000 }
  );
  await page.evaluate(() => {
    window.__cr99Write = true;
    window.__cr99Fetched = [];
  });
  await row.locator('[data-action="offline-download-group"]').click();

  await expect(row.locator('.offline-row__status')).toContainText('Downloaded', {
    timeout: 60000,
  });
  await expect(row.locator('.offline-row__status')).not.toContainText('files missing');
  expect(await missingQuran(page)).toEqual([]);
  // The stored row is written from a cache read taken the moment the batch
  // ends, which is exactly when the late write is still in flight.
  await expect
    .poll(async () => (await storedQuranRow(page)) || {}, { timeout: 10000 })
    .toMatchObject({ done: 116, total: 116 });
});
