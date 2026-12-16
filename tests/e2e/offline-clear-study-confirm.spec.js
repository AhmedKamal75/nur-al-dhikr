import { test, expect } from '@playwright/test';

/**
 * C77: "Clear downloaded study data" must ask before it erases, and nothing
 * but the dialog's own confirm may reach the clear.
 *
 * The three traps this file exists for:
 *  1. Cancel and Escape must never reach clearStudyData.
 *  2. offlineJobs.running is re-checked at confirm time, because the button's
 *     disabled state only covers the moment of the tap and the essentials
 *     batch can start on its own 15 seconds after boot. Pinned in
 *     tests/c77-offline-clear-study-confirm.test.js, where the running flag can
 *     be set without starting a real batch.
 *  3. An unavailable Cache API must ask, never read as "nothing to clear".
 */

const BUTTON = '[data-action="offline-clear-study"]';
const DIALOG = '.confirm-dialog';
const CONFIRM = '[data-action="offline-clear-study-confirmed"]';
const DISCLOSURE = '.offline-management-disclosure__summary';
const MARKER = 'e2e-clear-marker.json';

const openStorage = async (page) => {
  const details = page.locator('.offline-management-disclosure');
  if (!(await details.evaluate((el) => el.open === true))) {
    await page.locator(DISCLOSURE).click();
  }
};

const seedTextCache = (page) =>
  page.evaluate(async (marker) => {
    const cache = await caches.open('nur-al-dhikr-e2e-data');
    await cache.put(
      `/${marker}`,
      new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } })
    );
  }, MARKER);

const textCachePresent = (page) =>
  page.evaluate(async (marker) => {
    if (typeof caches === 'undefined') return null;
    const cache = await caches.open('nur-al-dhikr-e2e-data');
    return (await cache.keys()).some((request) => request.url.includes(marker));
  }, MARKER);

const offlineRows = (page) =>
  page.evaluate(() => {
    const raw = localStorage.getItem('nurAlDhikr:v2:state') || '{}';
    try {
      return JSON.stringify(JSON.parse(raw).settings?.offline ?? null);
    } catch {
      return 'unparsable';
    }
  });

test('the clear asks first, and Escape or Cancel clear nothing', async ({ page }) => {
  await page.goto('#/offline');
  await openStorage(page);
  await seedTextCache(page);
  const rowsBefore = await offlineRows(page);

  await page.locator(BUTTON).click();
  await expect(page.locator(DIALOG)).toBeVisible();
  await expect(page.locator(DIALOG)).toContainText('study');
  // Cancel is the safe default, so it takes focus.
  await expect(page.locator(`${DIALOG} [data-action="modal-close"]`)).toBeFocused();

  // Escape: dialog gone, files untouched, settings untouched.
  await page.keyboard.press('Escape');
  await expect(page.locator(DIALOG)).toHaveCount(0);
  expect(await textCachePresent(page)).toBe(true);
  expect(await offlineRows(page)).toBe(rowsBefore);

  // Cancel: the same.
  await openStorage(page);
  await page.locator(BUTTON).click();
  await expect(page.locator(DIALOG)).toBeVisible();
  await page.locator(`${DIALOG} [data-action="modal-close"]`).click();
  await expect(page.locator(DIALOG)).toHaveCount(0);
  expect(await textCachePresent(page)).toBe(true);
  expect(await offlineRows(page)).toBe(rowsBefore);

  // Confirm: the corpus goes once, and the toast says so.
  await openStorage(page);
  await page.locator(BUTTON).click();
  await expect(page.locator(DIALOG)).toBeVisible();
  await page.locator(CONFIRM).click();
  await expect(page.locator(DIALOG)).toHaveCount(0);
  expect(await textCachePresent(page)).toBe(false);
  await expect(page.locator('#toast-root')).toContainText('Study downloads cleared');
});

test('with nothing downloaded the tap makes no claim at all', async ({ page }) => {
  await page.goto('#/offline');
  await openStorage(page);
  await page.evaluate(async () => {
    for (const key of await caches.keys()) {
      if (/nur-al-dhikr.*-data$/.test(key)) await caches.delete(key);
    }
  });
  await page.locator(BUTTON).click();
  await expect(page.locator(DIALOG)).toHaveCount(0);
  await page.waitForTimeout(400);
  await expect(page.locator('#toast-root')).not.toContainText('Study downloads cleared');
  await expect(page.locator('#toast-root')).not.toContainText('could not be checked');
});

test('an unavailable Cache API asks instead of reading as empty', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(CacheStorage.prototype, 'keys', {
      value: () => {
        throw new Error('denied');
      },
      configurable: true,
    });
  });
  await page.goto('#/offline');
  await openStorage(page);
  await page.locator(BUTTON).click();
  await expect(page.locator(DIALOG)).toBeVisible();
});

test('the dialog speaks Arabic when the app does', async ({ page }) => {
  await page.addInitScript(() => {
    const raw = localStorage.getItem('nurAlDhikr:v2:state');
    if (raw) {
      const state = JSON.parse(raw);
      state.settings = { ...(state.settings || {}), language: 'ar' };
      localStorage.setItem('nurAlDhikr:v2:state', JSON.stringify(state));
    } else {
      localStorage.setItem('nur-al-dhikr:state', JSON.stringify({ settings: { language: 'ar' } }));
    }
  });
  await page.goto('#/offline');
  await openStorage(page);
  await seedTextCache(page);
  await page.locator(BUTTON).click();
  await expect(page.locator(DIALOG)).toBeVisible();
  await expect(page.locator(DIALOG)).toContainText('مسح بيانات الدراسة المحمّلة');
  await expect(page.locator(`${DIALOG} [data-action="modal-close"]`)).toBeFocused();
});

test('a clear that cannot be verified says so instead of claiming a clean device', async ({
  page,
}) => {
  await page.goto('#/offline');
  await openStorage(page);
  await seedTextCache(page);
  await page.locator(BUTTON).click();
  await expect(page.locator(DIALOG)).toBeVisible();
  // The tap's probe could look; the check after the clear cannot. That is C75's
  // unconfirmed path, and the sentence it shows must not claim the files are
  // gone.
  await page.evaluate(() => {
    Object.defineProperty(CacheStorage.prototype, 'keys', {
      value: () => {
        throw new Error('denied');
      },
      configurable: true,
    });
  });
  await page.locator(CONFIRM).click();
  await expect(page.locator('#toast-root')).toContainText('could not be checked');
  await expect(page.locator('#toast-root')).not.toContainText('Study downloads cleared');
});
