/**
 * storage-refusal.spec.js — the honest failure path at boot.js:323, pinned.
 *
 * The app promises one toast, once per broken session, when a snapshot write
 * fails, and nothing at all once a write lands again. Nothing in the tree
 * tested it: the suite had no way to make `localStorage.setItem` throw, so the
 * notice could have been deleted and every leg would still have been green.
 *
 * Written for the cross-engine job (C94), where a difference in `localStorage`
 * behaviour between engines is exactly what this is meant to catch. It runs in
 * the Chromium suite too: one page, one stubbed key, two toasts.
 *
 * Three tests rather than one, because a red should say which of the three
 * promises broke: the notice itself, the latch, or the recovery.
 */
import { test, expect } from '@playwright/test';

const SNAPSHOT_KEY = 'nurAlDhikr:v2:state';
const FAILED = 'Could not save your data';

/**
 * Refuse only the snapshot key, and only while the flag says so. A blanket
 * `setItem` throw would take the recovery copy and the day-dedup writes with
 * it, and the notice is specifically about the snapshot.
 */
function stubRefusal() {
  const original = Storage.prototype.setItem;
  window.__writeMode = 'allow';
  Storage.prototype.setItem = function (key, value) {
    if (key === 'nurAlDhikr:v2:state' && window.__writeMode === 'refuse') {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    }
    return original.call(this, key, value);
  };
}

const setMode = (page, mode) => page.evaluate((m) => (window.__writeMode = m), mode);

/** Count notices that carry the persist-failure copy. */
const notices = (page) =>
  page.evaluate(
    (needle) =>
      Array.from(document.querySelectorAll('.toast')).filter((el) =>
        (el.innerText || '').includes(needle)
      ).length,
    FAILED
  );

/** One state change that goes through the app's own dispatch: a settings toggle. */
async function changeState(page) {
  await page.locator('[data-action="set-setting"]').first().click();
  await page.waitForTimeout(300);
}

async function openSettings(page) {
  await page.addInitScript(stubRefusal);
  await page.goto('#/settings');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await expect(page.locator('[data-action="set-setting"]').first()).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(800);
}

test('a refused snapshot write shows the honest notice, once', async ({ page }) => {
  test.slow();
  await openSettings(page);
  expect(await notices(page), 'nothing has been refused yet').toBe(0);

  await setMode(page, 'refuse');
  await changeState(page);
  await expect
    .poll(() => notices(page), {
      timeout: 8000,
      message: 'no persist-failure notice after a refused write',
    })
    .toBe(1);
  const text = await page.locator('.toast').first().innerText();
  expect(text).toContain(FAILED);
  expect(text).toContain('Changes this session may be lost');
});

test('a second refusal in the same session does not say it again', async ({ page }) => {
  test.slow();
  await openSettings(page);
  await setMode(page, 'refuse');
  await changeState(page);
  await expect.poll(() => notices(page), { timeout: 8000 }).toBe(1);

  // The store's latch is the promise: one notice per broken session, not one
  // per failed write. Two more refusals, still one notice.
  await changeState(page);
  await changeState(page);
  await page.waitForTimeout(600);
  expect(await notices(page)).toBe(1);
});

test('a write that lands says nothing and puts the snapshot back on disk', async ({ page }) => {
  test.slow();
  await openSettings(page);
  await setMode(page, 'refuse');
  await changeState(page);
  await expect.poll(() => notices(page), { timeout: 8000 }).toBe(1);

  await setMode(page, 'allow');
  await changeState(page);
  await page.waitForTimeout(900);
  expect(await notices(page), 'a healthy write must not add a notice').toBe(1);
  expect(
    await page.evaluate((key) => !!localStorage.getItem(key), SNAPSHOT_KEY),
    'the snapshot must be on disk once writes are allowed again'
  ).toBe(true);
});
