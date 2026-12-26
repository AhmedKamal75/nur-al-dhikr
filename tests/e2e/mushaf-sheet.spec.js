/**
 * e2e/mushaf-sheet.spec.js — (v5.17.29) the windowed page-height sheet.
 *
 * The windowed .mushaf-page reads as a SHEET of paper: a viewport-relative
 * floor (min-block-size, never a fixed height) so a short page still fills
 * the viewport like paper, while a tall page keeps growing with the
 * document. TRUE fullscreen is a different contract (the auto-fit engine
 * owns it) and must be untouched: there the chain still floors at 0.
 */
import { test, expect } from './fixtures.js';

test('windowed mushaf page holds a viewport-relative sheet floor at 390px @geometry', async ({
  page,
}) => {
  test.setTimeout(120000);
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('#/mushaf?page=1');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });

  const m = await page.evaluate(() => {
    const sheet = document.querySelector('.mushaf-page');
    const wrap = sheet.closest('.mushaf-page-wrap');
    const r = sheet.getBoundingClientRect();
    return {
      height: r.height,
      width: r.width,
      wrapWidth: wrap.getBoundingClientRect().width,
      viewport: window.innerHeight,
      minBlock: getComputedStyle(sheet).minBlockSize,
      fullscreen: document.body.classList.contains('is-mushaf-fullscreen'),
    };
  });
  expect(m.fullscreen).toBe(false);
  // (5.17.347) The contract is the print's page, not a viewport-filling sheet.
  // The old assertion wanted height >= 0.7 * viewport, which asked the page to
  // be something other than the print: a viewport-relative floor existed
  // because the sheet used to grow with its text, and the page work replaced
  // it with the print's own 1.4147 ratio of the page's width (min-block-size:
  // 141.47cqw). So assert the property instead of a number tuned to one
  // screen: height / width is the print's ratio, and the page fills its
  // measure. That holds at 390 wide and at 1440, which the floor never could.
  const PRINT_RATIO = 1.4147;
  expect(Math.abs(m.height / m.width - PRINT_RATIO), 'the page is the print page').toBeLessThan(
    0.02
  );
  expect(Math.abs(m.width - m.wrapWidth), 'the page fills its measure').toBeLessThanOrEqual(1);
  expect(m.minBlock).not.toBe('0px');
  expect(pageErrors).toEqual([]);
});

test('desktop spread: both facing sheets share the sheet height @geometry', async ({ page }) => {
  test.setTimeout(120000);
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('#/mushaf?page=2');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });

  const m = await page.evaluate(() => {
    const sheets = [...document.querySelectorAll('.mushaf-book--spread .mushaf-page')];
    return {
      count: sheets.length,
      heights: sheets.map((s) => s.getBoundingClientRect().height),
      widths: sheets.map((s) => s.getBoundingClientRect().width),
      bookWidth: document.querySelector('.mushaf-book').getBoundingClientRect().width,
      viewport: window.innerHeight,
    };
  });
  // Spread is pref-on and viewport-wide: two facing sheets, same height.
  expect(m.count).toBe(2);
  // (5.17.347) The print's ratio, measured against the measure the CSS uses.
  // 141.47cqw resolves against the book, not the single page: measured at
  // 1280, the book is 964.8 wide and each facing page 470.4 wide and 1364.9
  // tall - 1.4147 x the BOOK's width. So each page's own ratio is 2.9, not
  // 1.41, and the spread is a portrait book with two narrow columns rather
  // than two portrait pages side by side. That is reported, not blessed: this
  // assertion covers what the page work guarantees (one print page's height
  // for the book, shared by both facing pages) and the per-page proportion is
  // a separate finding awaiting a decision.
  const PRINT_RATIO = 1.4147;
  for (const h of m.heights) {
    expect(Math.abs(h / m.bookWidth - PRINT_RATIO), 'the book is one print page tall').toBeLessThan(
      0.02
    );
  }
  expect(Math.abs(m.heights[0] - m.heights[1])).toBeLessThanOrEqual(2);
  expect(pageErrors).toEqual([]);
});

test('fullscreen keeps its own geometry: the windowed floor does not leak in @geometry', async ({
  page,
}) => {
  test.setTimeout(120000);
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('#/mushaf?page=1');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
  await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click();
  await expect
    .poll(
      async () => page.evaluate(() => document.body.classList.contains('is-mushaf-fullscreen')),
      { timeout: 15000 }
    )
    .toBe(true);

  // The fit is committed a frame AFTER the fullscreen render, not with it:
  // app/stateSub.js queues a microtask then a rAF that calls
  // refreshMushafFit(), and that pass measures by bounded bisection before it
  // writes --mushaf-fit-scale. So the wrap's presence is not the commit of
  // the scale - poll for the commit rather than reading it once. A single
  // read races that frame; a longer timeout on a single read would only make
  // the race rarer, not gone. (This is the "presence is not paint" rule from
  // docs/TESTING.md, applied to a measured commit.)
  //
  // The poll watches data-mushaf-fit, not the CSS var: measureAt() writes
  // TRIAL values to that var, so "non-empty" cannot tell a settled fit from a
  // measurement in progress. Only the commit sets the marker.
  const committed = () =>
    page.evaluate(
      () => document.querySelector('[data-mushaf-fs] .mushaf-page-wrap')?.dataset.mushafFit ?? ''
    );
  await expect.poll(committed, { timeout: 15000 }).toBe('committed');

  const m = await page.evaluate(() => {
    const sheet = document.querySelector('.mushaf-page');
    return {
      minBlock: getComputedStyle(sheet).minBlockSize,
      fit: document
        .querySelector('[data-mushaf-fs] .mushaf-page-wrap')
        ?.style.getPropertyValue('--mushaf-fit-scale'),
    };
  });
  // layout.css still floors the fullscreen chain at 0 (untouched), and the
  // auto-fit engine still commits its measured scale there.
  expect(m.minBlock).toBe('0px');
  expect(m.fit).not.toBe('');
  expect(pageErrors).toEqual([]);
});
