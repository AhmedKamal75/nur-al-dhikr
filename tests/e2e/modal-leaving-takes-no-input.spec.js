/**
 * e2e/modal-leaving-takes-no-input.spec.js — a sheet that is on its way out may
 * not swallow the tap aimed at the page underneath.
 *
 * The red this comes from (2026-12-24, merged-tree gate 51572553904, webkit
 * `mushaf-zoom.spec.js:10`): a click on
 * `.mushaf-fs-controls [data-action="mushaf-open-settings"]` timed out six times
 * with `<div class="modal-overlay" data-action="modal-close-overlay">` inside
 * `<div id="modal-root" class="is-open">` intercepting it. The same test, engine
 * and interceptor had reddened 332's merged tree; the head gate two hours
 * earlier was green.
 *
 * ui/modal.js closes a sheet by adding `.is-leaving` to the overlay and only
 * removing `is-open` after CLOSE_MS (120ms), with the comment that "the app
 * underneath is already interactive" in that window. It was not: the overlay
 * kept `pointer-events: auto`, so anything tapped in those 120ms — a retry, or
 * a reader who dismissed a sheet and immediately reached for the control
 * behind it — hit a sheet that was leaving and did nothing.
 *
 * Chromium can prove this without a Safari engine, which is why the test is
 * here rather than in the cross-engine leg.
 */
import { test, expect } from './fixtures.js';

test('a sheet that is closing does not take the click aimed behind it @geometry', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('#/mushaf?page=1');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });

  const opener = page.locator('#main [data-action="mushaf-more"]').first();
  await opener.click({ timeout: 15000 });
  await expect(page.locator('#modal-root.is-open .modal')).toBeVisible({ timeout: 8000 });

  // Close it, then look at the layer while it is still leaving.
  await page.locator('#modal-root [data-action="modal-close"]').first().click({ timeout: 8000 });
  const leaving = await page.evaluate(() => {
    const overlay = document.querySelector('#modal-root .modal-overlay.is-leaving');
    if (!overlay) return { present: false };
    const r = overlay.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {
      present: true,
      pointerEvents: getComputedStyle(overlay).pointerEvents,
      hitInsideModal: !!hit?.closest?.('#modal-root'),
      rootOpen: document.getElementById('modal-root')?.classList.contains('is-open'),
    };
  });

  expect(leaving.present, 'the sheet closed without a leaving phase, so nothing was measured').toBe(
    true
  );
  expect(leaving.pointerEvents, 'the leaving overlay still takes pointer events').toBe('none');
  expect(
    leaving.hitInsideModal,
    'a point over the middle of the screen still belongs to the closing sheet'
  ).toBe(false);

  // And the behaviour that matters: dismiss a sheet and immediately reach for a
  // control behind it. The tap must land, not be eaten by the ghost.
  await page.locator('#main [data-action="mushaf-more"]').first().click({ timeout: 3000 });
  await expect(page.locator('#modal-root.is-open .modal')).toBeVisible({ timeout: 8000 });
});
