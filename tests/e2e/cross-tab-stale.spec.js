import { test, expect } from '@playwright/test';

/**
 * cross-tab-stale.spec.js (v5.17.226, C41) — two real tabs, one snapshot.
 *
 * The whole persisted app is one localStorage key. Before this fix a second
 * tab's write silently replaced the first tab's notes, journal and hifz
 * records: no error, no notice, nothing to undo. This drives two pages in
 * one browser context (so they share localStorage exactly like two tabs) and
 * asserts the reader-visible contract:
 *
 *  1. the second tab says the app was changed in another tab, once;
 *  2. hiding that line leaves a standing note that work is not being saved;
 *  3. the stale tab's new work never lands in the shared snapshot, and is
 *     kept in the recovery copy instead;
 *  4. a reload hydrates the newer snapshot and offers the kept work back;
 *  5. a single tab on its own never sees any of this.
 */
test.use({ viewport: { width: 390, height: 844 } });

const SHARED = 'nurAlDhikr:v2:state';
const RECOVERY = `${SHARED}:recovery`;

async function boot(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('./#/home');
  await expect(page.locator('#topbar')).toBeVisible({ timeout: 20000 });
  return errors;
}

/** Persist a change the way the app does: through the store, then flush. */
async function persist(page, body) {
  return page.evaluate(async (src) => {
    const { store, actions } = await import('/js/core/state.js');
    new Function('store', 'actions', src)(store, actions);
    store.flushPersist();
  }, body);
}

test('a second tab notices the change, keeps its own work, and a reload offers it back', async ({
  page: tabA,
}) => {
  const errorsA = await boot(tabA);
  const tabB = await tabA.context().newPage();
  const errorsB = await boot(tabB);

  // Nothing has happened yet: no banner in either tab.
  await expect(tabA.locator('#stale-banner')).toHaveCount(0);
  await expect(tabB.locator('#stale-banner')).toHaveCount(0);

  // Tab A writes the shared snapshot, as any tap there would.
  await persist(tabA, "store.dispatch(actions.updateSettings({ themeMode: 'dark' }));");

  // Tab B is now behind. One honest line, once.
  const banner = tabB.locator('#stale-banner');
  await expect(banner).toBeVisible({ timeout: 10000 });
  await expect(banner).toContainText(/changed in another tab/i);
  await expect(banner).toHaveCount(1);
  await expect(tabB.locator('[data-stale-action="reload"]')).toBeVisible();

  // Hiding the full line must not hide the fact that work is not being
  // saved to the shared data.
  await tabB.locator('[data-stale-action="hide"]').click();
  await expect(banner).toContainText(/not saved to the shared data/i);
  await expect(tabB.locator('[data-stale-action="hide"]')).toHaveCount(0);

  // The reader keeps working in the stale tab.
  await persist(tabB, 'store.dispatch(actions.updateSettings({ fontScale: 1.15 }));');

  const shared = await tabA.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) || '{}'),
    SHARED
  );
  const recovery = await tabA.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) || '{}'),
    RECOVERY
  );
  expect(
    shared.settings?.fontScale,
    'the stale tab must not overwrite the newer snapshot'
  ).not.toBe(1.15);
  expect(
    recovery.settings?.fontScale,
    'the stale tab keeps its own work in the recovery copy'
  ).toBe(1.15);

  // Reload: the stale state clears, the newer snapshot hydrates, and the
  // kept work is offered rather than destroyed.
  await tabB.reload();
  await expect(tabB.locator('#topbar')).toBeVisible({ timeout: 20000 });
  await expect(tabB.locator('#stale-banner')).toContainText(/not saved here/i);
  const theme = await tabB.evaluate(async () => {
    const { store } = await import('/js/core/state.js');
    return store.getState().settings.themeMode;
  });
  expect(theme, 'a reload hydrates the newer snapshot').toBe('dark');

  await tabB.locator('[data-stale-action="restore"]').click();
  await expect(tabB.locator('#stale-banner')).toHaveCount(0);
  const afterRestore = await tabB.evaluate(async (key) => {
    const { store } = await import('/js/core/state.js');
    return {
      fontScale: store.getState().settings.fontScale,
      recovery: localStorage.getItem(key),
    };
  }, RECOVERY);
  expect(afterRestore.fontScale, 'the kept work is live state again').toBe(1.15);
  expect(afterRestore.recovery, 'the copy is cleared once restored').toBeNull();
  const sharedAfter = await tabA.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) || '{}'),
    SHARED
  );
  expect(sharedAfter.settings?.fontScale, 'and it is written to the shared snapshot').toBe(1.15);

  expect(errorsA, 'tab A had no page errors').toEqual([]);
  expect(errorsB, 'tab B had no page errors').toEqual([]);
  await tabB.close();
});

test('a single tab never sees the banner', async ({ page }) => {
  const errors = await boot(page);
  await persist(page, "store.dispatch(actions.updateSettings({ themeMode: 'dark' }));");
  await page.waitForTimeout(500);
  await expect(page.locator('#stale-banner')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#topbar')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#stale-banner')).toHaveCount(0);
  expect(errors).toEqual([]);
});
