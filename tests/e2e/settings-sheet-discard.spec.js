/**
 * e2e/settings-sheet-discard.spec.js — a setting is not unsaved work.
 *
 * (2026-12-25, C114) The discard guard installed itself on any modal containing
 * an "input", and its selector was a union of exclusion lists, so a range slider
 * counted as a text field. Moving a slider and closing its sheet asked the
 * reader to discard the change they had just made — and in mushaf-zoom.spec.js
 * the prompt outlived the sheet and blocked the next control, three engine-runs
 * red on 5.17.338.
 *
 * The mushaf display sheet is covered by mushaf-zoom.spec.js, which closes it
 * and then opens another control. This spec covers the other modal that carries
 * a slider, so a future widening of the guard's field list fails here by name
 * instead of in a release.
 */
import { test, expect } from './fixtures.js';

test('the adhan volume sheet closes without asking to discard a setting @state', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('#/prayer');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  // The adhan sheet lives in the view menu, not on the prayer screen itself.
  await page.locator('[data-action="view-menu"][data-menu="prayer"]').first().click();
  await page.locator('[data-action="prayer-open-adhan"]').first().click();

  const slider = page.locator('[data-bind="prayer-adhan-volume"]');
  await expect(slider).toBeVisible({ timeout: 15000 });
  // Move it the way a reader does: input then change, so anything listening for
  // either sees the edit.
  await slider.evaluate((el) => {
    el.value = String(Math.max(0, Number(el.value) - 20));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });

  await page
    .locator('.modal-overlay [data-action="modal-close"]')
    .first()
    .click({ timeout: 15000 });

  // No prompt, and the sheet is actually gone rather than hidden behind one.
  await expect(page.locator('.editor-discard')).toHaveCount(0);
  await expect(page.locator('#modal-root')).not.toHaveClass(/is-open/);
});
