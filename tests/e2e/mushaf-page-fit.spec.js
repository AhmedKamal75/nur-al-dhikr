import { test, expect } from '@playwright/test';

/**
 * Every page of the mushaf fits its own page.
 *
 * (v5.18.1) The page became a fixed page - the print's 1.4147 height over
 * width, fifteen lines, the print's measure - so a page whose content is
 * taller than that has nowhere to go. `overflow: hidden` on the sheet
 * would cut the overflow off, and a cut-off line is a lost line of Qur'an,
 * which is the one thing this surface must never do. The sheet therefore
 * floors its height at the print's ratio (min-block-size: 141.47cqw) and
 * grows when a page needs more, so the defect shows as a page that is
 * visibly too tall rather than as missing text.
 *
 * This walks all 604 pages and proves the second half of that: nothing
 * inside a page is drawn below the page's own bottom edge. It does not
 * assert the ratio - the pages that still overflow are a content problem
 * (the print's line division is not in our data yet), and this test's job
 * is to make sure the overflow is visible instead of silent.
 */
/**
 * (2026-12-26) Wait for THE PAGE, not for a page.
 *
 * The old wait was "an ayah exists on screen", which the previous page's
 * content satisfies on its face - a measurement that could land on the page
 * before the one it asked for. Measured before believing it: seven hash
 * navigations, polling at 1ms, reading the resolved page the instant the old
 * wait returned - zero stale reads, because this renderer tears the book down
 * before it draws the next page, so there is no window in which old ayahs are
 * on screen. So the race was not observed, and this is not a fix for a defect
 * that was happening.
 *
 * It is still the right wait: `.mushaf-book[data-mushaf-page]` carries the page
 * the renderer RESOLVED to, so the wait cannot be satisfied by content that was
 * already there even if that teardown ever changes - and if the page does not
 * arrive, this times out and says so instead of measuring the wrong page
 * quietly.
 */
async function settled(page, n) {
  await page.waitForFunction(
    (want) => {
      const book = document.querySelector('.mushaf-book');
      if (!book || book.dataset.mushafPage !== String(want)) return false;
      return document.querySelectorAll('.mushaf-page__text .mushaf-ayah').length > 0;
    },
    n,
    { timeout: 30_000 }
  );
}

test('no page of the mushaf loses a line to the page edge @geometry', async ({ page }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/mushaf?page=1');
  await settled(page, 1);
  await page.evaluate(() => document.fonts.ready);

  const failures = [];
  const ratios = [];
  for (let p = 1; p <= 604; p++) {
    await page.evaluate((n) => {
      location.hash = `#/mushaf?page=${n}`;
    }, p);
    await settled(page, p);
    const m = await page.evaluate(() => {
      const art = document.querySelector('.mushaf-page');
      const artR = art.getBoundingClientRect();
      let deepest = 0;
      for (const el of art.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.height === 0 || r.width === 0) continue;
        if (r.bottom > deepest) deepest = r.bottom;
      }
      return {
        w: artR.width,
        h: artR.height,
        bottom: artR.bottom,
        deepest,
        clipped: getComputedStyle(art).overflow,
      };
    });
    if (m.deepest > m.bottom + 1) {
      failures.push({ page: p, overhang: +(m.deepest - m.bottom).toFixed(1), overflow: m.clipped });
    }
    ratios.push(+(m.h / m.w).toFixed(2));
  }

  expect(
    failures,
    `pages drawing below their own edge: ${JSON.stringify(failures.slice(0, 8))}`
  ).toEqual([]);
  // Informational: how many pages are taller than the print's page.
  const taller = ratios.filter((r) => r > 1.45).length;
  console.log(`pages taller than 1.45: ${taller} of ${ratios.length}`);
});
