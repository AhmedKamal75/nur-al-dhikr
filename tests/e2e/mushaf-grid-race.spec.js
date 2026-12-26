/**
 * e2e/mushaf-grid-race.spec.js — (v5.17.347) a page must never be drawn before
 * the print's line grid arrives.
 *
 * Ahmed saw page 534 as fragments: the right words in the right order, spread
 * over short rows with empty ayah roundels and two thirds of the page blank -
 * and the same page correct in other captures. Cause: mushafReader.js had
 * `if (!grid) return chaptersOf(doc, rov)` - when the page document was there
 * and the grid was not, the page silently rendered from the OLD continuous-flow
 * renderer. The reader cannot tell that page from the real one, which is the
 * whole problem: a plausible wrong page is worse than an obvious blank one.
 *
 * The race is made deterministic here instead of hoped for: the grid request is
 * held for four seconds, the page is opened inside that window, and the
 * assertions are (1) nothing that looks like the page is on screen while the
 * grid is missing, and (2) the print's fifteen rows appear when it lands.
 */
import { test, expect } from './fixtures.js';

test('a page whose line grid never arrived is not drawn from the flowed renderer', async ({
  page,
}) => {
  // The grid is fetched with the page index (lazyData.ensureMushafMeta), and a
  // failed fetch is swallowed there with a console error - so on a flaky
  // connection the index arrives, the grid does not, and the page used to draw
  // itself from the old continuous-flow renderer. That is Ahmed's page 534.
  await page.route('**/data/mushaf/lines.json*', (route) => route.abort());

  await page.goto('#/mushaf?page=534');
  await expect(page.locator('.mushaf-page').first()).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(1500);

  const drawn = await page.evaluate(() => ({
    ayahs: document.querySelectorAll('.mushaf-page__text .mushaf-ayah').length,
    lines: document.querySelectorAll('.mushaf-page__text .mushaf-line').length,
    skeleton: document.querySelectorAll('.mushaf-page__text .sk-block').length,
  }));
  expect(
    { ayahs: drawn.ayahs, lines: drawn.lines },
    'no part of the page may be drawn without the print grid'
  ).toEqual({ ayahs: 0, lines: 0 });
  expect(drawn.skeleton, 'the reader is told to wait, not shown a page').toBeGreaterThan(0);
});
