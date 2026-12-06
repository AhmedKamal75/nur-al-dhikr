/**
 * mushaf-reveal-rerender.spec.js — a deep link must still leave the verse on
 * screen after the mushaf re-renders.
 *
 * Root cause this pins (v5.17.235): renderer.js revealMushafTarget() waits for
 * the marked ayah across up to 40 animation frames, then scrolls it into view
 * ONCE with `behavior: scrollBehavior()` (smooth unless reduced motion). The
 * mushaf re-renders when the page document arrives and again when the fit scale
 * commits; a smooth scroll whose target node is replaced mid-flight is
 * cancelled, and nothing re-runs the reveal. The reader is left at the top with
 * the verse marked off-screen - which is what CI caught on #141
 * (mushaf-deep-link.spec.js:61, run 47641627502 attempt 2): every poll sample
 * resolved the node as visible, and every sample measured it out of view.
 */
import { test, expect } from '@playwright/test';

const inView = async (page) =>
  page.evaluate(() => {
    const el = document.querySelector('.mushaf-ayah--target[data-surah="2"][data-ayah="255"]');
    if (!el) return { found: false };
    const r = el.getBoundingClientRect();
    return {
      found: true,
      inView: r.top < innerHeight && r.bottom > 0,
      top: Math.round(r.top),
      vh: innerHeight,
      scrollY: Math.round(window.scrollY),
    };
  });

test('the marked verse stays on screen after a re-render', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('./#/mushaf?s=2&ay=255');
  await expect(
    page.locator('.mushaf-ayah--target[data-surah="2"][data-ayah="255"]'),
    'the requested ayah must be marked'
  ).toHaveCount(1, { timeout: 20000 });

  // Disturb the page while the smooth reveal scroll is still in flight: the
  // cancellation only happens if the nodes are replaced mid-animation.
  await page.evaluate(async () => {
    const { store, actions } = await import('/js/core/state.js');
    for (let i = 0; i < 3; i++) {
      store.dispatch(actions.updateSettings({ showTajweed: i % 2 === 0 }));
      await new Promise((r) => requestAnimationFrame(r));
    }
  });
  await page.waitForTimeout(1200);

  const after = await inView(page);
  expect(
    after.inView,
    `the verse must still be on screen after the re-render, got ${JSON.stringify(after)}`
  ).toBe(true);
});
