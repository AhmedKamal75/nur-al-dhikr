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

/**
 * (5.17.347) The print's page, and the one surface where it does not hold.
 *
 * 141.47cqw on .mushaf-page resolves against .mushaf-book - the page cannot
 * query itself - and the book is the page's width only while it holds one
 * page. In a spread the book is two pages wide, so the page's height floor is
 * twice the print page's and each facing page measures 2.9 against the print's
 * 1.4147. That is a known defect with its own change; this list is the same
 * instrument as the font gate's EXPECTED_COMPROMISES and carries the same
 * rule: a NEW deviation fails, and so does CLOSING this one without deleting
 * the line - so the list cannot become a transcript of whatever is true today.
 */
const PRINT_RATIO = 1.4147;
const EXPECTED_DEFECTS = [
  // (2026-12-26) EMPTY, and the line that used to be here was deleted when its
  // fix landed: mushaf-spread measured 2.9015 (1364.9 / 470.4 at 1280) because
  // 141.47cqw on the page resolved against the two-page book. The spread's
  // floor is now measured from the page - (book - gutter) / 2 - and measures
  // 1.4148, so the case asserts the contract. The list stays so the next
  // surface that cannot hold it has somewhere to be recorded honestly.
];

/**
 * (2026-12-28) THE WINDOWED VIEW IS NO LONGER THE LANDING STATE. The reader now
 * arrives in fullscreen, because a reading surface that opens at 60% of itself
 * with 175.2px of shell above the sheet is what the person using it complained
 * about. The windowed contract below is unchanged and still worth asserting, so
 * the spec leaves fullscreen first instead of assuming it starts outside it.
 */
/**
 * (2026-12-28) THE CHROME OPENS HIDDEN, SO A CLICK ON IT NEEDS A GESTURE FIRST.
 * body.mushaf-fs-idle gives the control bar and the exit button visibility:hidden
 * (assets/css/quran.css), because the mushaf opens with nothing drawn over the
 * page. Playwright checks visibility BEFORE it moves the mouse, so a click on a
 * faded control never gets far enough to reveal it: the wait and the reveal
 * deadlock and the test dies on its timeout instead of the assertion it was
 * written for. A pointer MOVING over the page is the reader's own route back
 * (app/fullscreen.js chromeActivity), and a move is not a tap, so it opens no
 * verse.
 */
const revealChrome = async (page) => {
  await page.mouse.move(180, 260);
  await page.mouse.move(200, 320, { steps: 6 });
  await expect
    .poll(() => page.evaluate(() => !document.body.classList.contains('mushaf-fs-idle')), {
      timeout: 10000,
    })
    .toBe(true);
};

const leaveFullscreen = async (page) => {
  if (await page.evaluate(() => document.body.classList.contains('is-mushaf-fullscreen'))) {
    await revealChrome(page);
    await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click();
    await expect
      .poll(
        async () => page.evaluate(() => document.body.classList.contains('is-mushaf-fullscreen')),
        {
          timeout: 15000,
        }
      )
      .toBe(false);
    // The sheet's max-width transitions on the way out of fullscreen, so the
    // class flipping is not the layout settling: wait until the width STOPS
    // moving, or the first read lands mid-transition 5.25px short.
    //
    // (2026-12-28) It used to poll "the sheet fills its wrap", which is true of a
    // single page and false of a spread: at 1280 the wrap is the two-page book
    // (964.8) and each facing sheet is 470.4, a 494px gap that was read as "still
    // settling" forever. Stability is the property that actually holds in both.
    const sheetBox = () =>
      page.evaluate(() => {
        const r = document.querySelector('.mushaf-page')?.getBoundingClientRect();
        return { w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0) };
      });
    await expect
      .poll(
        async () => {
          const first = await sheetBox();
          await page.waitForTimeout(150);
          const second = await sheetBox();
          return (
            Math.abs(first.w - second.w) <= 1 &&
            Math.abs(first.h - second.h) <= 1 &&
            second.w > 0 &&
            second.h > 0
          );
        },
        { timeout: 15000 }
      )
      .toBe(true);
  }
};

test('windowed mushaf page holds a viewport-relative sheet floor at 390px @geometry', async ({
  page,
}) => {
  test.setTimeout(120000);
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('#/mushaf?page=1');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
  await leaveFullscreen(page);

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

test('the widest row never leaves the measure, and the juz label is not clipped @geometry', async ({
  page,
}) => {
  // (2026-12-28) THIS IS THE FAULT THAT SHIPPED INVISIBLY. With the sheet filling
  // the screen the height stopped binding the fit, and the engine settled on a
  // scale whose widest row measured 307px in a 296px measure: eleven pixels of a
  // line of Qur'an outside its box, hidden by the text block's overflow, invisible
  // in a screenshot and invisible to the eye. The engine now measures the widest
  // row against the measure and scales down until it fits. This pins the invariant
  // at ONE PIXEL, so a later change cannot quietly reintroduce it.
  test.setTimeout(120000);
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('#/mushaf?page=538');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const text = document.querySelector('.mushaf-page__text');
          if (!text) return null;
          return Math.max(
            ...[...text.querySelectorAll('.mushaf-line')].map((r) => {
              const range = document.createRange();
              range.selectNodeContents(r);
              return range.getBoundingClientRect().width;
            })
          );
        }),
      { timeout: 20000 }
    )
    .not.toBeNull();
  const m = await page.evaluate(() => {
    const text = document.querySelector('.mushaf-page__text');
    const rows = [...text.querySelectorAll('.mushaf-line')];
    // THE INK, not the box: a row is `white-space: nowrap` AND justified, so its
    // scrollWidth reports the box it was justified into - the measure itself -
    // and a row that overflowed the box would read as fitting. A Range over the
    // row's own contents gives the ink's width, which is what must stay inside.
    const inkWidth = (row) => {
      const range = document.createRange();
      range.selectNodeContents(row);
      return range.getBoundingClientRect().width;
    };
    const widest = Math.max(...rows.map(inkWidth));
    const sheet = document.querySelector('.mushaf-page');
    // (2026-12-28, 5e0297c8) THE PAGE'S TOP FURNITURE MOVED. .mushaf-page__juz-medallion
    // and .mushaf-page__surah-cartouche are no longer emitted at all - the juz label
    // now rides the windowed topbar title and the page's own header is the surah
    // banner row - so asking the DOM for those two returned null and this test failed
    // on a selector, not on geometry. What the assertion was protecting is unchanged:
    // the thing drawn at the top of the sheet must not be cut by the sheet. That thing
    // is the first row the page actually paints.
    const paintedRows = [...sheet.querySelectorAll('.mushaf-line')].filter(
      (el) => el.getBoundingClientRect().height > 0
    );
    const topFurniture = paintedRows[0] ?? null;
    const box = sheet.getBoundingClientRect();
    const inside = (n) => {
      if (!n) return null;
      const b = n.getBoundingClientRect();
      return b.left >= box.left - 0.5 && b.right <= box.right + 0.5;
    };
    return {
      widest,
      measure: text.clientWidth,
      rows: rows.length,
      sheet: {
        w: +box.width.toFixed(1),
        h: +box.height.toFixed(1),
        x: +box.x.toFixed(1),
        y: +box.y.toFixed(1),
      },
      viewport: { w: window.innerWidth, h: window.innerHeight },
      topInside: inside(topFurniture),
      topText: (topFurniture?.textContent ?? '').trim().slice(0, 24),
    };
  });
  // The sheet is the screen: no band above it and none beside it.
  expect(m.sheet.w, 'the sheet is the viewport width').toBe(m.viewport.w);
  expect(m.sheet.h, 'the sheet is the viewport height').toBe(m.viewport.h);
  expect(m.sheet.x).toBe(0);
  expect(m.sheet.y).toBe(0);
  // One pixel of slack for sub-pixel rounding, and not a pixel more.
  expect(m.widest - m.measure, 'the widest row is inside the measure').toBeLessThanOrEqual(1);
  // The page's top furniture sits inside the sheet, not cut by it.
  expect(m.topInside, 'the first drawn row is not clipped by the sheet').toBe(true);
  expect(m.topText.length, 'the first drawn row carries text').toBeGreaterThan(0);
  expect(pageErrors).toEqual([]);
});

test('desktop spread: both facing sheets share the sheet height @geometry', async ({ page }) => {
  test.setTimeout(120000);
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('#/mushaf?page=2');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
  // (2026-12-28) THE WINDOWED CONTRACT, SO LEAVE FULLSCREEN FIRST. The mushaf opens
  // fullscreen, where the spread fills the viewport - each facing page measured
  // 640x800, a ratio of 1.2500, which is the viewport's shape and not the print's.
  // Every other case in this file calls leaveFullscreen(); this one did not, so it
  // was measuring the fullscreen spread against the windowed print contract.
  await leaveFullscreen(page);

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
  // Each facing page is the print page: height / width = 1.4147. Measured at
  // 1280: 470.4 x 665.5 per page, book 964.8 x 665.5. This used to be 1364.9
  // tall - twice the print's height - because the page's floor resolved
  // against the two-page book; the spread's floor is measured from the page
  // now, and the EXPECTED_DEFECTS line that recorded it was deleted when it
  // closed, which is the rule that list carries.
  for (let i = 0; i < m.count; i += 1) {
    const ratio = m.heights[i] / m.widths[i];
    expect(
      Math.abs(ratio - PRINT_RATIO),
      `a facing page is the print page: ${ratio.toFixed(4)}`
    ).toBeLessThan(0.02);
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
  // (2026-12-28) no toggle click: arriving IS fullscreen now, and clicking the
  // toggle would leave it. The contract asserted here - the windowed floor does
  // not leak into the fullscreen geometry - is unchanged.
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
