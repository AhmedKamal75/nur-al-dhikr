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
  // (5.17.347) The slider takes exact manual control, and the page loses no
  // line to it. This used to assert scrollable > 0 - "manual zoom makes the
  // column scroll" - which was only ever true because of a geometry bug:
  // 65.6cqw resolved against the book, so at 1280 the text column measured
  // 839.7px inside a 640px page and overflowed at every scale. With the
  // measure taken from the page, and the rows drawn on the print's grid, zoom
  // scales the glyphs inside the page instead: measured at 2.0 and 2.2 on
  // pages 1 and 2, scrollHeight === clientHeight and no line is clipped (see
  // the 2.2 screenshot in the release evidence). The intent - the reader's
  // zoom is exact and costs them nothing - survives; the mechanism was the
  // bug's.
  expect(m.scrollable, 'manual zoom clips nothing').toBeLessThanOrEqual(0);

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

test('a tap on faded chrome brings the bar back and opens no sheet', async ({
  page,
  browserName,
}) => {
  // The promise this pins lived only in a comment: quran.css said "a plain tap
  // on the paper reveals it again" while the paper's own tap handler opened the
  // ayah study sheet, and both were individually correct. A reader in fullscreen
  // reaching for a bar that had just faded got a sheet instead, and the webkit
  // zoom spec above was where it surfaced: its first click opened that sheet and
  // every retry after it was intercepted by the sheet's overlay (run 51834129276).
  //
  // Firefox leaves native fullscreen on a tap inside the page (see the spec
  // above), which would consume the tap this measures, so it is skipped there.
  test.skip(browserName === 'firefox', 'Firefox exits fullscreen on a tap inside the page');
  test.setTimeout(60000);
  await page.goto('#/mushaf?page=1');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
  await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click();
  // The bar fades on its own after three idle seconds (FS_CONTROLS_IDLE_MS).
  await expect
    .poll(async () => page.evaluate(() => document.body.classList.contains('mushaf-fs-idle')), {
      timeout: 15000,
    })
    .toBe(true);
  await expect(page.locator('.mushaf-fs-controls')).toBeHidden();

  // One tap on the paper, by coordinate: an ayah locator is the wrong tool here,
  // because the thing being measured is a plain tap landing on the paper.
  //
  // The point is DERIVED from the page's own box, not fixed. A hardcoded
  // (200, 300) assumed a screen tall enough for 300px to be paper; on a 390px
  // landscape viewport the chrome bar owns the lower third, so the "paper" tap
  // landed on the bar, the second tap opened nothing, and the spec failed on a
  // product that was right. A fraction of the text block's own height is paper
  // on every viewport the suite runs, and it is the page that defines it.
  const tapPoint = await page.evaluate(() => {
    const text = document.querySelector('[data-mushaf-fs] .mushaf-page__text');
    const box = text.getBoundingClientRect();
    // A line, not a fraction, so the tap lands on a verse rather than in the
    // leading between two: the nearest line box to 30% down the text block.
    const target = box.top + box.height * 0.3;
    let best = null;
    for (const line of text.querySelectorAll('.mushaf-line')) {
      const b = line.getBoundingClientRect();
      const d = Math.abs(b.top + b.height / 2 - target);
      if (!best || d < best.d) best = { d, x: b.left + b.width / 2, y: b.top + b.height / 2 };
    }
    return best ? { x: best.x, y: best.y } : { x: box.left + box.width / 2, y: target };
  });
  await page.mouse.click(tapPoint.x, tapPoint.y);

  // The bar is back...
  await expect
    .poll(async () => page.evaluate(() => document.body.classList.contains('mushaf-fs-idle')), {
      timeout: 5000,
    })
    .toBe(false);
  await expect(page.locator('.mushaf-fs-controls')).toBeVisible();
  // ...and no sheet came with it.
  expect(
    await page.evaluate(() => document.getElementById('modal-root')?.classList.contains('is-open')),
    'a tap that reveals the chrome must not also open the ayah sheet'
  ).not.toBe(true);

  // The second tap is the reader's, and by then they can see what they aimed at.
  // A plain coordinate on the paper, not a locator: the bar has just come back
  // and covers the lower third, so aiming at "the first ayah" lands on the bar.
  // The same derived point as the first tap, for the same reason.
  await page.mouse.click(tapPoint.x, tapPoint.y);
  await expect(page.locator('#modal-root.is-open')).toHaveCount(1, { timeout: 10000 });
});
