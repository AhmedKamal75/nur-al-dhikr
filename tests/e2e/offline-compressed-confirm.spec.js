import { test, expect } from '@playwright/test';

/**
 * C76: the storage-mode switch must ask before it clears downloaded study text,
 * and a Cancel or Escape must leave the switch, the setting and the files
 * exactly as they were. The switch's own disabled state during a batch is
 * pinned in tests/c76-offline-compressed-confirm.test.js, since a batch cannot
 * be started deterministically here.
 */

const TOGGLE = '[data-action="offline-toggle-compressed"]';
const TRACK =
  '.mushaf-sheet__row--toggle:has([data-action="offline-toggle-compressed"]) .switch__track';
const DISCLOSURE = '.offline-management-disclosure__summary';
const DIALOG = '.confirm-dialog';
const MARKER = 'e2e-marker.json';

// The disclosure stays open across a flip, so open it only when it is closed.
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

test('a storage-mode flip asks first, and Cancel or Escape change nothing', async ({ page }) => {
  await page.goto('#/offline');
  // The storage controls live in a collapsed disclosure; the switch itself is a
  // styled checkbox, so the visible target is its track.
  await openStorage(page);
  const toggle = page.locator(TOGGLE);
  await expect(page.locator(TRACK)).toBeVisible();
  const before = await toggle.isChecked();
  await seedTextCache(page);

  // A real change with text on the device asks.
  await page.locator(TRACK).click();
  await expect(page.locator(DIALOG)).toBeVisible();
  await expect(page.locator(DIALOG)).toContainText('clears the study text you have downloaded');
  await expect(page.locator(DIALOG)).toContainText('audio downloads are not affected');
  await expect(
    page.locator(DIALOG).getByRole('button', { name: 'Switch and clear' })
  ).toBeVisible();
  // The switch goes back while the dialog owns the decision.
  await expect(page.locator(TOGGLE)).toHaveJSProperty('checked', before);

  // Escape: dialog gone, nothing written, nothing cleared.
  await page.keyboard.press('Escape');
  await expect(page.locator(DIALOG)).toHaveCount(0);
  await expect(page.locator(TOGGLE)).toHaveJSProperty('checked', before);
  expect(await textCachePresent(page)).toBe(true);

  // Cancel: same.
  await openStorage(page);
  await page.locator(TRACK).click();
  await expect(page.locator(DIALOG)).toBeVisible();
  await page.locator(`${DIALOG} [data-action="modal-close"]`).click();
  await expect(page.locator(DIALOG)).toHaveCount(0);
  await expect(page.locator(TOGGLE)).toHaveJSProperty('checked', before);
  expect(await textCachePresent(page)).toBe(true);

  // Confirm: the mode flips and the text corpus goes.
  await openStorage(page);
  await page.locator(TRACK).click();
  await expect(page.locator(DIALOG)).toBeVisible();
  await page.locator(`${DIALOG} [data-action="offline-compressed-confirmed"]`).click();
  await expect(page.locator(DIALOG)).toHaveCount(0);
  await expect(page.locator(TOGGLE)).toHaveJSProperty('checked', !before);
  await expect(page.locator('#toast-root')).toContainText(
    !before ? 'Compressed storage on' : 'Standard storage on'
  );
  expect(await textCachePresent(page)).toBe(false);
});

test('with nothing downloaded the switch flips without a dialog', async ({ page }) => {
  await page.goto('#/offline');
  await openStorage(page);
  const toggle = page.locator(TOGGLE);
  await expect(page.locator(TRACK)).toBeVisible();
  const before = await toggle.isChecked();
  await page.evaluate(async () => {
    for (const key of await caches.keys()) {
      if (/nur-al-dhikr.*-data$/.test(key)) await caches.delete(key);
    }
  });
  await page.locator(TRACK).click();
  await expect(page.locator(DIALOG)).toHaveCount(0);
  await expect(page.locator(TOGGLE)).toHaveJSProperty('checked', !before);
});
