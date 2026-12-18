import { test, expect } from './fixtures.js';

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
// Several tests here drive three or four pages in one context. At CI's
// default workers=4 that only works serial: a parallel worker would open its
// own browser and lose the shared session these tests depend on.
test.describe.configure({ mode: 'serial' });

test.use({ viewport: { width: 390, height: 844 } });

// (v5.17.228) This file is the suite's heaviest: several tests drive two to
// four real pages, and every page is a full app boot. Playwright's default
// 30s test budget is not enough for that at CI's four workers - the planner
// measured the first test dying at the restore click after six real
// interactions and a reload, at workers=4, while the same test took ~8s at
// workers=1. The budget is per-file and every assertion keeps its own
// timeout, so a real failure still fails; this only stops a slow machine
// from being reported as a broken feature.
test.setTimeout(90_000);

// (v5.17.231) The marker lands when boot finishes, not at first paint: it was
// measured at ~3.0s clean and ~8.1s with a 2.5s data delay, against a #topbar
// wait that used to be satisfied at 0.2-0.9s. 20s left too little headroom on
// a loaded four-worker runner.
const BOOT_READY_TIMEOUT_MS = 30_000;

const SHARED = 'nurAlDhikr:v2:state';
const PREFIX = `${SHARED}:recovery:`;

async function boot(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('./#/home');
  // (v5.17.231) Wait for a LIVE app, not a painted one. #topbar comes from the
  // shell and paints while loadLibraries() is still running; the cross-tab
  // listener is attached at the end of boot, so a storage event fired into
  // that window is delivered to nobody and never replayed. data-booted is set
  // as the last statement of boot, so this is the app a real user taps.
  await expect(page.locator('html')).toHaveAttribute('data-booted', 'true', {
    timeout: BOOT_READY_TIMEOUT_MS,
  });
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
          const raw = JSON.parse(localStorage.getItem(key) || 'null');
          // Each copy is an envelope { at, state }: unwrap it so a test can
          // read the saved work directly and still see its write time.
          out.push({
            key,
            at: Number(raw?.at) || 0,
            state: raw && raw.state ? raw.state : raw,
          });
        } catch {
          out.push({ key, at: 0, state: null });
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
  const restoredScale = await tabB.evaluate(async () => {
    const { store } = await import('/js/core/state.js');
    return store.getState().settings.fontScale;
  });
  expect(restoredScale, 'the kept work is live state again').toBe(1.15);
  // The restore replaced the other tab's saved snapshot, so that snapshot is
  // kept as its own copy and offered back rather than vanishing.
  const left = await copies(tabB);
  expect(left.length, 'the restored copy is gone, the replaced snapshot is kept').toBe(1);
  expect(left[0].key.startsWith(`${PREFIX}keep-`), 'and it is a keep copy').toBe(true);
  await expect(tabB.locator('#stale-banner')).toContainText(/not saved here/i);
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
  await expect(banner).toContainText(/1 more copy from another tab/i);

  // Discarding deletes the only copy of that work, so it is confirmed first.
  // Order matters: opening the question must not delete anything. Both copies
  // are still on disk while the reader is deciding.
  await tabD.locator('[data-stale-action="discard"]').click();
  const confirm = tabD.locator('[data-action="stale-discard-confirmed"]');
  await expect(confirm).toBeVisible({ timeout: 10000 });
  await expect(tabD.locator('.confirm-dialog')).toContainText(/cannot be recovered/i);
  expect((await copies(tabD)).length, 'nothing is deleted before the answer').toBe(2);
  await expect(banner).toContainText(/not saved here/i);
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

test('a full store stops promising a copy, and the honest line comes back', async ({
  page: tabA,
}) => {
  const errorsA = await boot(tabA);
  const tabB = await tabA.context().newPage();
  const errorsB = await boot(tabB);

  // Tab A writes: tab B is behind and says so.
  await persist(tabA, "store.dispatch(actions.updateSettings({ themeMode: 'dark' }));");
  const banner = tabB.locator('#stale-banner');
  await expect(banner).toHaveClass(/stale-banner--stale/, { timeout: 10000 });

  // Now the stale tab writes with a full store: writes to its own copy throw
  // QuotaExceededError, exactly as they do when the browser is out of space.
  // The strip must stop promising a copy it cannot write.
  await tabB.evaluate((prefix) => {
    window.__realSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (String(key).startsWith(prefix)) {
        const err = new Error('quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return window.__realSetItem.call(this, key, value);
    };
  }, PREFIX);
  await persist(tabB, 'store.dispatch(actions.updateSettings({ fontScale: 1.2 }));');
  await expect(banner).toHaveClass(/stale-banner--failed/, { timeout: 10000 });
  await expect(banner).toContainText(/Storage is full/i);
  await expect(banner).toHaveAttribute('role', 'alert');
  // A line that cannot save anything must not offer a reload (which would
  // lose the work) or a hide (which would bury the warning).
  await expect(tabB.locator('[data-stale-action="reload"]')).toHaveCount(0);
  await expect(tabB.locator('[data-stale-action="hide"]')).toHaveCount(0);
  expect((await copies(tabB)).length, 'the copy really did not land').toBe(0);

  // Space frees up. The next write lands, so the strip goes back to the
  // ordinary stale line: work here is kept in a copy, not in the shared data.
  await tabB.evaluate(() => {
    Storage.prototype.setItem = window.__realSetItem;
  });
  await persist(tabB, 'store.dispatch(actions.updateSettings({ fontScale: 1.25 }));');
  await expect(banner).toHaveClass(/stale-banner--stale/, { timeout: 10000 });
  await expect(banner).toContainText(/changed in another tab/i);
  await expect(tabB.locator('[data-stale-action="reload"]')).toBeVisible();
  const kept = await copies(tabB);
  expect(kept.length, 'the work is kept again').toBe(1);
  expect(kept[0].state.settings?.fontScale).toBe(1.25);

  // A reload offers that copy. If the write that would save it fails, the
  // copy must stay: it is the only record of that work, so restoring must
  // not delete what it was rescuing.
  await tabB.reload();
  await expect(tabB.locator('#topbar')).toBeVisible({ timeout: 20000 });
  await expect(banner).toContainText(/not saved here/i, { timeout: 10000 });
  await tabB.evaluate((key) => {
    window.__realSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k) === key) {
        const err = new Error('quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return window.__realSetItem.call(this, k, v);
    };
  }, SHARED);
  await tabB.locator('[data-stale-action="restore"]').click();
  await expect(tabB.locator('.toast', { hasText: /still only in the kept copy/i })).toBeVisible({
    timeout: 10000,
  });
  const afterRestore = await copies(tabB);
  const rescued = afterRestore.filter((c) => !c.key.includes(':recovery:keep-'));
  expect(rescued.length, 'a failed write keeps the copy it was rescuing').toBe(1);
  expect(rescued[0].state.settings?.fontScale, 'and it is the work, not a stub').toBe(1.25);
  expect(
    afterRestore.filter((c) => c.key.includes(':recovery:keep-')).length,
    'what it replaced was kept first'
  ).toBe(1);
  await tabB.evaluate(() => {
    Storage.prototype.setItem = window.__realSetItem;
  });

  expect(errorsA).toEqual([]);
  expect(errorsB).toEqual([]);
  await tabB.close();
});

test('a failing write at the moment of detection never promises a copy', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(async (key) => {
    const { store, actions } = await import('/js/core/state.js');
    window.__realSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k).startsWith('nurAlDhikr:v2:state:recovery:')) {
        const err = new Error('quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return window.__realSetItem.call(this, k, v);
    };
    // A save is still in the 200ms debounce when another tab writes. The
    // flush into the recovery copy fails, and the strip must not paint the
    // line that promises a copy it could not write.
    store.dispatch(actions.updateSettings({ fontScale: 1.3 }));
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: '{"schemaVersion":2}' }));
  }, SHARED);

  const banner = page.locator('#stale-banner');
  await expect(banner).toHaveClass(/stale-banner--failed/, { timeout: 10000 });
  await expect(banner).toContainText(/Storage is full/i);
  expect((await copies(page)).length, 'nothing landed').toBe(0);
  expect(errors).toEqual([]);
});

test('a copy whose index entry never landed is still offered', async ({ page }) => {
  await boot(page);
  await page.evaluate(async () => {
    const { saveRecovery } = await import('/js/core/storage.js');
    saveRecovery('orphan', { schemaVersion: 2, settings: { fontScale: 1.15 } });
    // The index is the second, smaller write; at quota it can fail and leave
    // the copy on disk with nothing pointing at it.
    localStorage.removeItem('nurAlDhikr:v2:state:recovery-index');
  });
  await page.reload();
  await expect(page.locator('#topbar')).toBeVisible({ timeout: 20000 });
  const banner = page.locator('#stale-banner');
  await expect(banner).toContainText(/not saved here/i, { timeout: 10000 });
  await page.locator('[data-stale-action="restore"]').click();
  const scale = await page.evaluate(async () => {
    const { store } = await import('/js/core/state.js');
    return store.getState().settings.fontScale;
  });
  expect(scale, 'the unlisted copy is adopted, not lost').toBe(1.15);
  const after = await copies(page);
  expect(after.length, 'the restored copy is cleared, the replaced snapshot is kept').toBe(1);
  expect(after[0].key.startsWith(`${PREFIX}keep-`)).toBe(true);
});

test('a restore that cannot keep what it replaces does not happen', async ({ page }) => {
  const errors = await boot(page);
  await page.evaluate(async () => {
    const { saveState, saveRecovery } = await import('/js/core/storage.js');
    // The other tab's work is in the shared snapshot; a stale tab left a
    // different copy behind.
    saveState({ schemaVersion: 2, settings: { fontScale: 1.05, themeMode: 'dark' } });
    saveRecovery('tabB', { schemaVersion: 2, settings: { fontScale: 1.4 } });
  });
  await page.reload();
  await expect(page.locator('#topbar')).toBeVisible({ timeout: 20000 });
  const banner = page.locator('#stale-banner');
  await expect(banner).toContainText(/not saved here/i, { timeout: 10000 });

  // Storage is full for the keep write only: the snapshot that is about to be
  // replaced cannot be saved anywhere, so the restore must not go through.
  await page.evaluate(() => {
    window.__realSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k).includes(':recovery:keep-')) {
        const err = new Error('quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return window.__realSetItem.call(this, k, v);
    };
  });
  await page.locator('[data-stale-action="restore"]').click();
  await expect(page.locator('.toast', { hasText: /Not restored/i })).toBeVisible({
    timeout: 10000,
  });

  const shared = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) || '{}'),
    SHARED
  );
  expect(shared.settings?.themeMode, 'the other tab’s snapshot is untouched').toBe('dark');
  expect(shared.settings?.fontScale, 'and nothing of it was replaced').toBe(1.05);
  const still = await copies(page);
  expect(still.length, 'the copy is still there to try again').toBe(1);
  expect(still[0].key.endsWith(':recovery:tabB')).toBe(true);
  expect(errors).toEqual([]);
});

test('a stale line is never replaced by a recovery offer', async ({ page }) => {
  await boot(page);
  // Boot wires the cross-tab listener and then asks whether a copy is waiting.
  // A foreign write that landed during boot has already put the stale line up,
  // and that line must survive the question: it says work here is not being
  // saved, which a "restore them?" prompt would bury.
  await page.evaluate(async () => {
    const { saveRecovery } = await import('/js/core/storage.js');
    const { showStale, nextRecoveryNotice } = await import('/js/app/staleTab.js');
    saveRecovery('other', { schemaVersion: 2, settings: { fontScale: 1.1 } });
    showStale();
    nextRecoveryNotice();
  });
  const banner = page.locator('#stale-banner');
  await expect(banner).toHaveClass(/stale-banner--stale/, { timeout: 10000 });
  await expect(banner).toContainText(/changed in another tab/i);
  expect((await copies(page)).length, 'the copy is still on disk, just not offered yet').toBe(1);
});

test('a slow boot: the tab’s own prune is not another tab', async ({ page }) => {
  // A dangling favorite is pruned while this tab boots, so it changes its own
  // persisted content in exactly the window the cross-tab baseline watches —
  // and on a slow boot that change can still be sitting in the 200ms debounce
  // when the listener attaches, so disk and memory differ with no other tab
  // open. Delaying the data loads widens that window on purpose: on a fast
  // boot the write lands first and the bug is invisible.
  await page.route('**/data/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.continue();
  });
  await page.addInitScript((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({ schemaVersion: 2, settings: { language: 'en' }, favorites: ['dead-id-xyz'] })
    );
  }, SHARED);
  const errors = await boot(page);
  await page.waitForTimeout(2500);
  await expect(page.locator('#stale-banner')).toHaveCount(0);

  const seen = await page.evaluate(async () => {
    const { store } = await import('/js/core/state.js');
    return { favorites: store.getState().favorites.length, stale: store.isStale() };
  });
  expect(seen.favorites, 'the dangling favorite really was pruned during boot').toBe(0);
  expect(seen.stale, 'and the tab is not stale').toBe(false);
  expect(errors).toEqual([]);
});

test('a reset takes the recovery copies with it', async ({ page }) => {
  await boot(page);
  await page.evaluate(async () => {
    const { saveRecovery } = await import('/js/core/storage.js');
    saveRecovery('tab-one', { schemaVersion: 2, settings: { fontScale: 1.1 } });
    saveRecovery('tab-two', { schemaVersion: 2, settings: { fontScale: 1.2 } });
  });
  expect((await copies(page)).length, 'two copies, as two stale tabs leave them').toBe(2);

  await page.evaluate(async () => {
    const { wipeAppDataForReset } = await import('/js/app/drawer.js');
    await wipeAppDataForReset();
  });

  expect((await copies(page)).length, 'no copy survives a reset').toBe(0);
  expect(
    await page.evaluate((k) => localStorage.getItem(k), `${SHARED}:recovery-index`),
    'nor the index that points at them'
  ).toBeNull();
  expect(
    await page.evaluate((k) => localStorage.getItem(k), SHARED),
    'nor the snapshot itself'
  ).toBeNull();
});
