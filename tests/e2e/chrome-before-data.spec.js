/**
 * tests/e2e/chrome-before-data.spec.js — (v5.17.299) the app's frame must not
 * wait for the network, and what it puts on screen before the network answers
 * has to work.
 *
 * The topbar, the nav and the floating language toggle need nothing from a data
 * file: the language and the route are known once settings hydrate. Until this
 * release the only writer of #topbar was the render() near the end of boot, so
 * on a slow connection a reader saw the skeleton under an empty header for as
 * long as the connection took — the normal case on a phone in Egypt, not an
 * edge case.
 *
 * Painting it early was only half the fix. The first cut of this release painted
 * the chrome above the line that binds the click delegation, so the header was
 * visible and dead for the whole library download; the browser smoke caught it
 * by clicking quick search and finding no palette. So these specs hold the data
 * open and then use the frame: every control paintChrome is responsible for is
 * exercised, because a visible control that ignores the reader is worse than a
 * missing one — the reader concludes the app is broken rather than slow.
 */
import { test, expect } from './fixtures.js';

// Phone-shaped, which is where the slow connection and the empty header were
// reported and where the bottom nav is the navigation.
test.use({ viewport: { width: 390, height: 844 } });

/** No data response can ever resolve, so anything painted here had no data. */
async function holdDataOpen(page) {
  await page.route('**/data/*.json', async () => {
    await new Promise(() => {});
  });
}

test('the chrome paints before any data response resolves', async ({ page }) => {
  test.slow();
  await holdDataOpen(page);
  await page.goto('#/home', { waitUntil: 'commit' });

  await expect(page.locator('#topbar'), 'the header must not wait for data').not.toBeEmpty({
    timeout: 15000,
  });
  await expect(page.locator('#bottomnav'), 'the nav must not wait for data').not.toBeEmpty({
    timeout: 15000,
  });
  // And the frame says who the app is, rather than rendering a blank bar.
  await expect(page.locator('#topbar')).toContainText(/Nūr|Nur|نور/);
});

test('quick search answers before any data response resolves', async ({ page }) => {
  test.slow();
  await holdDataOpen(page);
  await page.goto('#/home', { waitUntil: 'commit' });

  const search = page.locator('#topbar [data-action="open-palette"]');
  await expect(search).toBeVisible({ timeout: 15000 });
  // Deliberately not waiting for data-booted: the button is on screen, so it
  // must answer. This is the assertion the first cut of this release failed.
  await search.click();
  await expect(page.locator('#palette-status')).toHaveAttribute('role', 'status', {
    timeout: 15000,
  });
});

test('the theme toggle flips the theme before any data response resolves', async ({ page }) => {
  test.slow();
  await holdDataOpen(page);
  await page.goto('#/home', { waitUntil: 'commit' });

  const toggle = page.locator('#topbar [data-action="quick-theme-toggle"]');
  await expect(toggle).toBeVisible({ timeout: 15000 });
  const before = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  await toggle.click();
  // The change is purely visual and needs no data, so it lands immediately
  // rather than waiting for the repaint the download delays.
  await expect
    .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')), {
      timeout: 15000,
    })
    .not.toBe(before);
});

test('the language switch is disabled until it can be honoured, then enabled', async ({ page }) => {
  test.slow();
  const held = [];
  await page.route('**/data/*.json', async (route) => {
    held.push(route);
    await new Promise(() => {});
  });
  await page.goto('#/home', { waitUntil: 'commit' });

  const lang = page.locator('[data-action="quick-language-toggle"]').first();
  await expect(lang).toBeVisible({ timeout: 15000 });
  // The switch changes lang and dir together and can only be honoured by a
  // repaint. Until the repaint is wired it says so, visibly, instead of
  // swallowing the tap.
  await expect(lang, 'the language switch must not look usable before it is').toBeDisabled();
  await expect(lang).toHaveAttribute('aria-disabled', 'true');

  // Now let the data through and boot finish: the same paint enables it.
  for (const route of held) route.continue().catch(() => {});
  await page.waitForFunction(() => document.documentElement.dataset.booted === 'true', null, {
    timeout: 60000,
  });
  await expect(lang).toBeEnabled();
});

test('a nav tap before data resolves lands on that view once boot completes', async ({ page }) => {
  test.slow();
  // A delay rather than a hold: the tap has to be honoured by a boot that
  // eventually finishes.
  await page.route('**/data/*.json', async (route) => {
    await new Promise((r) => setTimeout(r, 2000));
    await route.continue();
  });
  await page.goto('#/home', { waitUntil: 'commit' });

  const prayer = page.locator('#bottomnav .nav-mobile-bar__item[data-view="prayer"]');
  await expect(prayer).toBeVisible({ timeout: 15000 });
  // Tapped while the app is still loading, so the router has not initialised.
  await prayer.click();
  expect(new URL(page.url()).hash).toBe('#/prayer');
  await page.waitForFunction(() => document.documentElement.dataset.booted === 'true', null, {
    timeout: 60000,
  });
  // The tap is deferred, not swallowed: the router resolves the current hash.
  await expect(page.locator('#main')).toContainText(/Prayer|الصلاة/, { timeout: 15000 });
});

test('a palette opened while the app loads survives boot finishing', async ({ page }) => {
  test.slow();
  // Delayed rather than held: the point is what happens when boot COMPLETES
  // under a dialog the reader opened. A guard that stops time cannot see a
  // defect that only appears when time moves — and that is exactly how the
  // first cut of this release shipped: the palette opened, boot's own route
  // resolution dismissed it, and every other test clicked after boot was over.
  await page.route('**/data/*.json', async (route) => {
    await new Promise((r) => setTimeout(r, 2000));
    await route.continue();
  });
  await page.goto('#/home', { waitUntil: 'commit' });

  const search = page.locator('#topbar [data-action="open-palette"]');
  await expect(search).toBeVisible({ timeout: 15000 });
  await search.click();
  await expect(page.locator('#palette-input')).toBeVisible({ timeout: 15000 });

  await page.waitForFunction(() => document.documentElement.dataset.booted === 'true', null, {
    timeout: 60000,
  });
  // Boot's route resolution is not the reader navigating: the dialog stays.
  await expect(page.locator('#palette-input')).toBeVisible();
  await expect(page.locator('#palette-status')).toHaveAttribute('role', 'status');
});
