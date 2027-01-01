import { test, expect } from './fixtures.js';

/**
 * mushaf-page-is-a-page.spec.js - the sheet is never a block.
 *
 * The fault this guards (owner's recording, 29 Dec, 02:58-03:26): the mushaf page drawn as a
 * narrow block at the top of the screen with the rest of the sheet empty. Its height is the
 * print's ratio of its own width (quran.css:975, min-block-size: 141.47cqw resolved against the
 * book, which is the query container at :788), so a page squeezed in the row collapses in both
 * directions at once - 99px wide is 140px tall, which is what he filmed.
 *
 * THE NUMBER IS HALF. The assertion is that the page is never narrower than half the screen and
 * never shorter than half its width. A page at 51% of the screen passes this guard; half is a
 * catastrophe line, not a fit.
 *
 * CHROMIUM ONLY, AND ENFORCED. Every number here was measured on chromium and nowhere else, so the
 * spec skips on any other engine rather than reporting a result it never took.
 *
 * BOTH VIEWS, AND ASSERTED. The route opens in fullscreen; the test clicks the toggle to leave it
 * and then requires that frames were sampled in each view, so a toggle that is removed or renamed
 * fails the test instead of quietly measuring one view while the name promises two.
 *
 * NOT REPRODUCED on this box: both views at 390x844 and 320x568 hold the page at the book's full
 * width in every frame. So this is a regression guard, not a reproduction: it fails if any future
 * change lets the page be half the screen it sits in. Its red is proven by squeezing the book in
 * the stylesheet (width: 100% -> width: 20%): 73px at 390, 59px at 320, with the heights falling
 * to 213 and 204 - a synthetic squeeze, which proves the assertion fires, not that the app can
 * reach it.
 */
for (const [w, h] of [
  [390, 844],
  [320, 568],
]) {
  test(`the page keeps the sheet at ${w}x${h}, fullscreen and reading @geometry`, async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'chromium only: these numbers were measured on chromium and nowhere else'
    );
    test.setTimeout(120000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('#/mushaf?page=540');
    await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => {
      window.__s = [];
      const tick = () => {
        const pg = document.querySelector('.mushaf-page');
        if (pg) {
          const r = pg.getBoundingClientRect();
          window.__s.push({
            w: Math.round(r.width),
            h: Math.round(r.height),
            fs: !!document.querySelector('[data-mushaf-fs]'),
          });
        }
        if (window.__s.length < 400) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    // Let the sampler take the fullscreen view before the toggle: the route opens in
    // fullscreen, and the frames of that view are half of what this guard is for.
    await page.waitForTimeout(700);
    const btn = page.locator('[data-action="mushaf-toggle-fullscreen"]');
    await expect(
      btn,
      'the fullscreen toggle must exist: half this fault family is the fullscreen path'
    ).toHaveCount(1);
    await btn.first().click({ force: true, timeout: 10000 });
    await page.waitForTimeout(1500);
    const samples = await page.evaluate(() => window.__s || []);
    const inFullscreen = samples.filter((s) => s.fs);
    const inReading = samples.filter((s) => !s.fs);
    expect(inFullscreen.length, 'no fullscreen frame was sampled').toBeGreaterThan(5);
    expect(inReading.length, 'no reading frame was sampled').toBeGreaterThan(5);
    const narrowest = Math.min(...samples.map((s) => s.w));
    const shortest = Math.min(...samples.map((s) => s.h));
    console.log(
      'PAGE',
      w,
      JSON.stringify({
        frames: samples.length,
        fullscreen: inFullscreen.length,
        reading: inReading.length,
        narrowest,
        shortest,
      })
    );
    expect(narrowest, `narrowest page was ${narrowest}px at ${w} wide`).toBeGreaterThanOrEqual(
      Math.round(w * 0.5)
    );
    expect(shortest, `shortest page was ${shortest}px at ${w} wide`).toBeGreaterThanOrEqual(
      Math.round(w * 0.5)
    );
  });
}
