import { test, expect } from '@playwright/test';

/**
 * boot-marker.spec.js (v5.17.231) — the placement is the contract.
 *
 * `data-booted` means boot finished, so it has to be absent while boot is
 * still running and present once it has. A one-line hoist would turn the
 * marker into a lie that every spec adopting it would then trust, so both
 * halves are pinned here: with the data held back, the shell is already
 * painted and the marker must NOT be there yet; once the data is released,
 * it must be.
 */
const BOOT_READY_TIMEOUT_MS = 30_000;

test('the boot-complete marker is absent mid-boot and present after', async ({ page }) => {
  test.setTimeout(90_000);
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/data/**', async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto('#/home');
  // The shell paints before the libraries load, so this is genuinely mid-boot.
  await expect(page.locator('#topbar')).toBeVisible({ timeout: 20_000 });
  expect(await page.locator('html').getAttribute('data-booted')).toBeNull();
  release();
  await expect(page.locator('html')).toHaveAttribute('data-booted', 'true', {
    timeout: BOOT_READY_TIMEOUT_MS,
  });
});
