/**
 * e2e/mushaf-font-preview-box.spec.js — the preview's box holds the preview.
 *
 * (2 Jan 2027, Main) A preview not at reading size is not a preview, and the box
 * is what has to be fixed, not the type. Measured at 390x844 with the sample at
 * 22px, the four faces' own line boxes are 39, 54, 45 and 39px while the token
 * gave every one of them 34.1px: Amiri Quran's ink sat 9.9px outside its own box
 * top and bottom, Scheherazade New's 5.4px, and the row's min-height was the only
 * thing containing them.
 *
 * This pins the property that failed, per shipped face, from the app's own list:
 * the sample's box is at least as tall as the text's own line box, so the ink is
 * inside the box that owns it rather than borrowing the row's height.
 */
import { test, expect } from './fixtures.js';
import { MUSHAF_FONTS } from '../../js/core/config/views.js';

const FONTS = MUSHAF_FONTS.map((f) => f.id);

test('every mushaf preview draws inside its own box @geometry', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('#/mushaf?page=416');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.querySelector('[data-action="mushaf-open-settings"]').click());
  await expect(page.locator('.mushaf-settings__fonts').first()).toBeVisible({ timeout: 15000 });

  const measured = await page.evaluate((ids) => {
    const out = [];
    for (const id of ids) {
      const btn = document.querySelector(`[data-action="mushaf-set-font"][data-font="${id}"]`);
      if (!btn) {
        out.push({ id, missing: true });
        continue;
      }
      const sample = btn.querySelector('.mushaf-settings__font-sample');
      const cs = getComputedStyle(sample);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = ctx.measureText(sample.textContent);
      const range = document.createRange();
      range.selectNodeContents(sample);
      const box = sample.getBoundingClientRect();
      const text = range.getBoundingClientRect();
      out.push({
        id,
        boxHeight: +box.height.toFixed(1),
        lineBoxHeight: +text.height.toFixed(1),
        inkHeight: +(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent).toFixed(1),
      });
    }
    return out;
  }, FONTS);

  const missing = measured.filter((row) => row.missing).map((row) => row.id);
  expect(missing, `faces in the list with no preview in the sheet: ${missing.join(', ')}`).toEqual(
    []
  );
  const overflowing = measured.filter(
    (row) => row.boxHeight + 0.5 < Math.max(row.lineBoxHeight, row.inkHeight)
  );
  expect(
    overflowing,
    `previews whose ink is taller than their box: ${overflowing
      .map(
        (row) =>
          `${row.id} box ${row.boxHeight} vs line ${row.lineBoxHeight} / ink ${row.inkHeight}`
      )
      .join('; ')}`
  ).toEqual([]);
});
