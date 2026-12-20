/**
 * e2e/mushaf-zoom.spec.js — (v5.9.0) the merged zoom contract: fullscreen
 * auto-fills by default; the text-size slider takes manual control
 * (persisted scale + internal scroll); the auto-fit toggle refills.
 * The fs controls auto-fade, so the spec reveals them with pointer
 * movement before each chrome interaction.
 */
import { test, expect } from './fixtures.js';

test('mushaf fullscreen: auto-fill, manual slider zoom, back to auto', async ({ page }) => {
  test.setTimeout(120000);
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  await page.goto('#/mushaf?page=1');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
  await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click();

  const fitOf = () =>
    page.evaluate(() => {
      const wrap = document.querySelector('[data-mushaf-fs] .mushaf-page-wrap');
      const text = wrap?.querySelector('.mushaf-page__text');
      return {
        fit: wrap?.style.getPropertyValue('--mushaf-fit-scale') || null,
        manual: document.body.classList.contains('is-mushaf-manual'),
        scrollable: text ? text.scrollHeight - text.clientHeight : null,
      };
    });
  const openSettings = async () => {
    await page.mouse.move(195, 400);
    await page
      .locator('.mushaf-fs-controls [data-action="mushaf-open-settings"]')
      .first()
      .click({ timeout: 15000 });
    await expect(page.locator('[data-bind="mushaf-font-scale"]').first()).toBeVisible({
      timeout: 15000,
    });
  };

  // Auto-fill by default: fitted scale, body not manual, zero overflow.
  await openSettings();
  let m = await fitOf();
  expect(m.manual).toBe(false);
  expect(m.scrollable).toBe(0);

  // Slider zoom takes manual control: exact slider scale, scrollable.
  await page.evaluate(() => {
    const el = document.querySelector('[data-bind="mushaf-font-scale"]');
    el.value = '2.0';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  // Measured with the sheet still open, on purpose. On Firefox a click near
  // the top of the page while native fullscreen is up makes the browser leave
  // fullscreen — its own escape hatch, not the app's doing. Proven on
  // 2026-12-20: with the close button's data-action removed so closeModal never
  // ran, the same click still dropped fullscreen, while wiping the modal root
  // by hand did not. The app's fullscreenchange listener then takes the
  // fullscreen state down with it, by design. So this contract is measured
  // where the reader can see it, before the browser gets a chance to interfere.
  // The slider dispatches a state change, so the re-render that commits the new
  // scale is a frame away: poll for it rather than sampling the moment after.
  await expect
    .poll(async () => parseFloat((await fitOf()).fit), { timeout: 5000 })
    .toBeCloseTo(2.0, 1);
  m = await fitOf();
  expect(m.manual).toBe(true);
  expect(m.scrollable).toBeGreaterThan(0);

  // Closing the sheet with its own button, not Escape: Escape is handled by
  // browser chrome in fullscreen and a phone has no Escape key. On Firefox this
  // click also leaves native fullscreen (above), which is why the zoom contract
  // above is measured before it happens.
  await page
    .locator('.modal-overlay [data-action="modal-close"]')
    .first()
    .click({ timeout: 15000 });
  await page.waitForTimeout(800);

  // The toggle refills: back to fitted, zero overflow. Firefox may have left
  // fullscreen on the close click, so re-enter it when the page is no longer in
  // it — the toggle is in the page chrome either way, which is the reader's own
  // path back into the surface.
  const stillFullscreen = await page.evaluate(() =>
    document.body.classList.contains('is-mushaf-fullscreen')
  );
  if (!stillFullscreen) {
    await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click();
    await page.waitForTimeout(700);
  }
  await openSettings();
  const tgl = page.locator('[data-action="toggle-mushaf-pref"][data-key="autoFit"]');
  await expect(tgl).toBeAttached({ timeout: 15000 });
  await tgl.check({ force: true });
  await page
    .locator('.modal-overlay [data-action="modal-close"]')
    .first()
    .click({ timeout: 15000 });
  await page.waitForTimeout(800);
  m = await fitOf();
  expect(m.manual).toBe(false);
  expect(m.scrollable).toBe(0);
  expect(pageErrors).toEqual([]);
});
