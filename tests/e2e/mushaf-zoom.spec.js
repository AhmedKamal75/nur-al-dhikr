/**
 * e2e/mushaf-zoom.spec.js — (v5.9.0) the merged zoom contract: fullscreen
 * auto-fills by default; the text-size slider takes manual control
 * (persisted scale + internal scroll); the auto-fit toggle refills.
 * The fs controls auto-fade, so the spec reveals them with pointer
 * movement before each chrome interaction.
 */
import { test, expect } from './fixtures.js';

test('mushaf fullscreen: auto-fill, manual slider zoom, back to auto', async ({
  page,
  browserName,
}) => {
  // Firefox leaves native fullscreen on a tap inside the page — its own escape
  // hatch, proven on 2026-12-20 by three separate measurements (the app never
  // calls exitFullscreen; wiping the modal root by hand leaves fullscreen up;
  // the tap still exits with the handler disarmed). Every control this contract
  // needs lives inside the fullscreen surface, so on Firefox the spec would be
  // measuring the browser. The way back is asserted below and is exercised on
  // chromium and webkit; the device note records the behaviour.
  // The skip covers the zoom half only. The way back into fullscreen — the
  // sheet's close still working, the toggle present, hit-testable and able to
  // re-enter — is asserted below, and it runs wherever the engine lets the
  // surface survive; on Firefox the whole spec is skipped because that half
  // cannot be reached without the browser leaving first.
  test.skip(browserName === 'firefox', 'Firefox exits fullscreen on a tap inside the page');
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
  // The bar fades after three idle seconds and any pointer activity brings it
  // back, measured on all three engines on 2026-12-20: faded with
  // body.mushaf-fs-idle, visible again on a real mouse move, faded again after
  // the next three seconds of quiet. So each attempt re-reveals from a fresh
  // point (a move to where the pointer already is is not a move) and gives the
  // click its own short budget. One move and a 15s click was enough on
  // chromium by luck of timing and never enough on WebKit, where the reveal's
  // opacity transition outlasted the click's stability wait and the fade
  // landed first.
  const openSettings = async () => {
    const btn = page.locator('.mushaf-fs-controls [data-action="mushaf-open-settings"]').first();
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await page.mouse.move(195 + attempt * 4, 400 + attempt);
      try {
        await btn.click({ timeout: 2500 });
        break;
      } catch (err) {
        if (attempt === 5) throw err;
      }
    }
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

  // The toggle refills: back to fitted, zero overflow.
  //
  // On Firefox and WebKit the engine's own escape hatch answers a tap near the
  // top of a fullscreen page, so closing the sheet may also leave fullscreen —
  // and the tap it consumes is the one meant to close the sheet, so the sheet is
  // still up. Measured on 2026-12-20: after the exit the sheet is open, its
  // close button still works, and once it is closed the fullscreen toggle is
  // present, hit-testable and brings the mode back. That is the contract this
  // asserts: the reader always has a way back, in at most one extra tap.
  const inFullscreen = await page.evaluate(() =>
    document.body.classList.contains('is-mushaf-fullscreen')
  );
  if (!inFullscreen) {
    const sheetOpen = await page.evaluate(() =>
      document.getElementById('modal-root')?.classList.contains('is-open')
    );
    if (sheetOpen) {
      await page
        .locator('.modal-overlay [data-action="modal-close"]')
        .first()
        .click({ timeout: 15000 });
      await page.waitForTimeout(700);
    }
    const toggle = page.locator('[data-action="mushaf-toggle-fullscreen"]').first();
    await expect(toggle, 'the way back into fullscreen must be reachable').toBeVisible({
      timeout: 10000,
    });
    await toggle.click({ timeout: 15000 });
    await page.waitForTimeout(800);
    expect(
      await page.evaluate(() => document.body.classList.contains('is-mushaf-fullscreen')),
      'the toggle must bring fullscreen back'
    ).toBe(true);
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
  // Auto-fit commits a measured scale, so the zero-overflow state arrives a
  // frame or two after the toggle: poll it rather than sampling once.
  // 1px of slack, the same the geometry specs carry: auto-fit computes a scale
  // from font metrics, and those differ per engine by a fraction of a line.
  await expect
    .poll(async () => (await fitOf()).scrollable, { timeout: 8000 })
    .toBeLessThanOrEqual(1);
  m = await fitOf();
  expect(m.manual).toBe(false);
  expect(pageErrors).toEqual([]);
});
