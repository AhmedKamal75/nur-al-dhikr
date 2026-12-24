/**
 * e2e/nav-drawer-escape-boot.spec.js — the drawer's Escape closer must be live
 * as soon as its opener is.
 *
 * The red this comes from (2026-12-24, gate 51530859849 on 5.17.332): desktop
 * navigation-shell.spec.js:374 pressed Escape with the drawer open and the class
 * never came off, 13 polls over 5s. The mechanism was not a broken handler: the
 * click delegation is bound before the first paint (v5.17.299) while the keydown
 * delegation was still bound at the END of boot, after the library download. A
 * reader who tapped the menu inside that window got a drawer that opened and
 * then ignored Escape until the download finished.
 *
 * Reproduced deterministically by holding the data requests, which is what the
 * first test does: without the fix the drawer stays open, with it Escape closes.
 */
import { test, expect } from './fixtures.js';

test('Escape closes a drawer opened before boot has finished @geometry', async ({
  page,
  context,
}) => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await context.route('**/data/**', async (route) => {
    await gate;
    await route.continue();
  });

  // The drawer is the phone surface; at desktop width the menu button drives
  // the rail instead, so pin the width the spec is about.
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('#/home');
  await expect(page.locator('.topbar__menu')).toBeVisible({ timeout: 20000 });

  // The premise of the test: the chrome is painted and boot is NOT finished.
  expect(
    await page.evaluate(() => document.documentElement.dataset.booted ?? 'unset'),
    'boot finished before the drawer was opened, so this run proves nothing'
  ).not.toBe('true');

  await page.locator('.topbar__menu').click();
  await expect(page.locator('body')).toHaveClass(/nav-drawer-open/);

  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/nav-drawer-open/, { timeout: 3000 });

  release();
});

test('the keyboard delegation closes the drawer exactly once, however often it is bound @geometry', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('#/home');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await page
    .waitForFunction(() => document.documentElement.dataset.booted === 'true', null, {
      timeout: 30000,
    })
    .catch(() => {});

  // A second boot would call the binder again; the guard must make it a no-op.
  await page.evaluate(async () => {
    const m = await import('/js/app/events.js');
    m.bindKeyDelegation();
    m.bindKeyDelegation();
  });

  await page.locator('.topbar__menu').click();
  await expect(page.locator('body')).toHaveClass(/nav-drawer-open/);
  await page.evaluate(() => {
    globalThis.__drawerCloses = [];
  });

  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/nav-drawer-open/);

  const closes = await page.evaluate(() => (globalThis.__drawerCloses || []).length);
  expect(closes, 'Escape closed the drawer more than once, so the handler is bound twice').toBe(1);
});

test('the keydown delegation is registered in exactly one place', async ({ page }) => {
  // The behavioural test above cannot see a double registration, because a
  // second close is a no-op on a drawer that is already shut. So the single
  // registration is asserted where it lives: one `addEventListener('keydown',
  // delegatedKeydown)` in the module, and no call from bindGlobalEvents.
  await page.goto('#/home');
  const src = await page.evaluate(async () => (await fetch('/js/app/events.js')).text());
  const registrations =
    src.match(/document\.addEventListener\(\s*'keydown'\s*,\s*delegatedKeydown/g) || [];
  expect(registrations.length, 'delegatedKeydown is registered more than once').toBe(1);
  const globalEvents = src.slice(src.indexOf('export function bindGlobalEvents()'));
  expect(
    /bindKeyDelegation\(\)/.test(globalEvents),
    'bindGlobalEvents still binds the keyboard delegation as well as boot'
  ).toBe(false);
});
