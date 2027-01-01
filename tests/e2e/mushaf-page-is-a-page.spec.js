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
 * NOT REPRODUCED on this box: fullscreen and the reading view, at 390x844 and 320x568, hold the
 * page at the book's full width in every frame of a turn and of the exit from fullscreen. So this
 * spec is a regression guard, not a reproduction: it fails if any future change lets the page be
 * a fraction of the screen it sits in. Its red is proven by squeezing the book in the stylesheet
 * (width: 100% -> width: 20%), recorded in the commit that added it - a synthetic squeeze, which
 * proves the assertion fires, not that the app can reach it.
 */
for (const [w, h] of [
  [390, 844],
  [320, 568],
]) {
  test(`the page keeps the sheet at ${w}x${h}, in both views`, async ({ page }) => {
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
          window.__s.push({ w: Math.round(r.width), h: Math.round(r.height) });
        }
        if (window.__s.length < 400) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const btn = page.locator('[data-action="mushaf-toggle-fullscreen"]').first();
    if (await btn.count()) {
      try {
        await btn.click({ force: true, timeout: 6000 });
      } catch {
        /* the reading view is the second half; fullscreen is measured first */
      }
    }
    await page.waitForTimeout(1500);
    const samples = await page.evaluate(() => window.__s || []);
    expect(samples.length).toBeGreaterThan(10);
    const narrowest = Math.min(...samples.map((s) => s.w));
    const shortest = Math.min(...samples.map((s) => s.h));
    console.log('PAGE', w, JSON.stringify({ frames: samples.length, narrowest, shortest }));
    expect(narrowest, `narrowest page was ${narrowest}px at ${w} wide`).toBeGreaterThanOrEqual(
      Math.round(w * 0.5)
    );
    expect(shortest, `shortest page was ${shortest}px at ${w} wide`).toBeGreaterThanOrEqual(
      Math.round(w * 0.5)
    );
  });
}
