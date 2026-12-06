import { test, expect } from '@playwright/test';

/**
 * cross-tab-stale.spec.js (v5.17.226, C41) — real tabs, one snapshot.
 *
 * The whole persisted app is one localStorage key. Before this fix a second
 * tab's write silently replaced the first tab's notes, journal and hifz
 * records: no error, no notice, nothing to undo. These drive real pages in
 * one browser context (so they share localStorage exactly like tabs) and
 * assert the reader-visible contract:
 *
 *  1. a tab behind another tab's write says so, once, and stays honest after
 *     Hide, in the reader's language;
 *  2. the stale tab's new work never lands in the shared snapshot, and is
 *     kept in its OWN copy — two stale tabs keep two copies, and discarding
 *     one is confirmed and never erases the other;
 *  3. a reload hydrates the newer snapshot and offers the kept work back;
 *  4. a single tab on its own never sees any of this.
 */
test.use({ viewport: { width: 390, height: 844 } });

const SHARED = 'nurAlDhikr:v2:state';
const PREFIX = `${SHARED}:recovery:`;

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

/** Every per-tab recovery copy currently on disk. */
function copies(page) {
  return page.evaluate((prefix) => {
    const out = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        try {
          out.push({ key, state: JSON.parse(localStorage.getItem(key) || 'null') });
        } catch {
          out.push({ key, state: null });
        }
      }
    }
    return out;
  }, PREFIX);
}

const sharedOf = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), SHARED);

test('a tab behind another write says so, keeps its own work, and a reload offers it back', async ({
  page: tabA,
}) => {
  const errorsA = await boot(tabA);
  const tabB = await tabA.context().newPage();
  const errorsB = await boot(tabB);

  await expect(tabA.locator('#stale-banner')).toHaveCount(0);
  await expect(tabB.locator('#stale-banner')).toHaveCount(0);

  // Tab A writes the shared snapshot, as any tap there would.
  await persist(tabA, "store.dispatch(actions.updateSettings({ themeMode: 'dark' }));");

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

  // The strip follows a language change instead of stranding English text
  // inside an Arabic page.
  await persist(tabB, "store.dispatch(actions.updateSettings({ language: 'ar' }));");
  await expect(banner).toContainText(/البيانات المشتركة/);
  await expect(banner).toHaveAttribute('dir', 'rtl');
  await persist(tabB, "store.dispatch(actions.updateSettings({ language: 'en' }));");
  await expect(banner).toContainText(/not saved to the shared data/i);

  // The reader keeps working in the stale tab.
  await persist(tabB, 'store.dispatch(actions.updateSettings({ fontScale: 1.15 }));');

  expect((await sharedOf(tabA)).settings?.fontScale, 'no overwrite of the newer snapshot').not.toBe(
    1.15
  );
  const kept = await copies(tabA);
  expect(kept.length, 'the stale tab keeps its own copy').toBe(1);
  expect(kept[0].state.settings?.fontScale).toBe(1.15);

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
  const restoredScale = await tabB.evaluate(async () => {
    const { store } = await import('/js/core/state.js');
    return store.getState().settings.fontScale;
  });
  expect(restoredScale, 'the kept work is live state again').toBe(1.15);
  expect((await copies(tabB)).length, 'the copy is cleared once restored').toBe(0);
  expect((await sharedOf(tabA)).settings?.fontScale, 'and written to the shared snapshot').toBe(
    1.15
  );

  expect(errorsA, 'tab A had no page errors').toEqual([]);
  expect(errorsB, 'tab B had no page errors').toEqual([]);
  await tabB.close();
});

test('three tabs: each stale tab keeps its own copy, and discarding one keeps the other', async ({
  page: tabA,
}) => {
  const errorsA = await boot(tabA);
  const tabB = await tabA.context().newPage();
  const errorsB = await boot(tabB);

  // B writes first: A goes stale.
  await persist(tabB, "store.dispatch(actions.updateSettings({ themeMode: 'dark' }));");
  await expect(tabA.locator('#stale-banner')).toContainText(/changed in another tab/i);

  // C opens fresh (it missed B's write) and writes: B goes stale too. Both A
  // and B are now behind, with different work of their own.
  const tabC = await tabA.context().newPage();
  const errorsC = await boot(tabC);
  await persist(tabC, "store.dispatch(actions.updateSettings({ clockFormat: '24' }));");
  await expect(tabB.locator('#stale-banner')).toContainText(/changed in another tab/i);

  await persist(tabA, 'store.dispatch(actions.updateSettings({ fontScale: 1.05 }));');
  await persist(tabB, 'store.dispatch(actions.updateSettings({ fontScale: 1.3 }));');

  const kept = await copies(tabA);
  expect(kept.length, 'two stale tabs keep two copies, not one').toBe(2);
  const scales = kept.map((c) => c.state.settings?.fontScale).sort();
  expect(scales, 'each tab’s own work survives').toEqual([1.05, 1.3]);
  expect(
    (await sharedOf(tabA)).settings?.fontScale,
    'neither copy leaked into the shared one'
  ).not.toBe(1.3);

  // A fresh tab offers them one at a time, newest first, and says how many
  // more are waiting.
  const tabD = await tabA.context().newPage();
  const errorsD = await boot(tabD);
  const banner = tabD.locator('#stale-banner');
  await expect(banner).toContainText(/not saved here/i, { timeout: 10000 });
  await expect(banner).toContainText(/1 more from another tab/i);

  // Discarding deletes the only copy of that work, so it is confirmed first.
  await tabD.locator('[data-stale-action="discard"]').click();
  const confirm = tabD.locator('[data-action="stale-discard-confirmed"]');
  await expect(confirm).toBeVisible({ timeout: 10000 });
  await expect(tabD.locator('.confirm-dialog')).toContainText(/cannot be recovered/i);
  await confirm.click();
  await expect(tabD.locator('.toast', { hasText: /Discarded/ })).toBeVisible({ timeout: 10000 });
  expect((await copies(tabD)).length, 'one discard leaves the other copy').toBe(1);
  await expect(tabD.locator('#stale-banner')).toContainText(/not saved here/i);
  await expect(tabD.locator('#stale-banner')).not.toContainText(/more from another tab/i);

  expect(errorsA).toEqual([]);
  expect(errorsB).toEqual([]);
  expect(errorsC).toEqual([]);
  expect(errorsD).toEqual([]);
  await tabD.close();
  await tabC.close();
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
