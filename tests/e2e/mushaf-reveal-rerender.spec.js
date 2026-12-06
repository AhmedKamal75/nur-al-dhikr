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
  // The reveal's own timer is a closure variable, so it cannot be read from the
  // page without changing app code. What it does IS observable: every scroll
  // commit, and every replacement of the target node that could cancel one.
  // Installed before the first navigation so the reveal's own scroll is on the
  // record, not just the re-scrolls after it. Annotated on every run, pass or
  // fail: a green that cannot say whether the scroll committed tells us nothing
  // about the load it ran under.
  await page.addInitScript(() => {
    const SEL = '.mushaf-ayah--target[data-surah="2"][data-ayah="255"]';
    const P = { t0: performance.now(), scrolls: [], removals: [], adds: [] };
    window.__revealProbe = P;
    const at = () => Math.round(performance.now() - P.t0);
    const isTarget = (n) => n && n.nodeType === 1 && n.matches && n.matches(SEL);
    window.addEventListener(
      'scroll',
      () => P.scrolls.push({ at: at(), y: Math.round(window.scrollY) }),
      { passive: true }
    );
    new MutationObserver((records) => {
      for (const r of records) {
        // A container swap takes the ayah with it, so a direct-node check alone
        // reads zero removals for the most common re-render shape.
        for (const n of r.removedNodes) {
          if (isTarget(n) || (n.querySelector && n.querySelector(SEL))) P.removals.push(at());
        }
        for (const n of r.addedNodes) {
          if (isTarget(n) || (n.querySelector && n.querySelector(SEL))) P.adds.push(at());
        }
      }
    }).observe(document, { childList: true, subtree: true });
  });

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
  const probe = await page.evaluate(() => window.__revealProbe || null);
  const lastScroll = probe && probe.scrolls.length ? probe.scrolls[probe.scrolls.length - 1] : null;
  const lastRemoval =
    probe && probe.removals.length ? probe.removals[probe.removals.length - 1] : null;
  // Annotated on every run, pass or fail: a green that cannot say whether the
  // scroll committed tells us nothing about the load it ran under.
  const observed = {
    ...after,
    scrollCommits: probe ? probe.scrolls.length : null,
    lastScrollY: lastScroll ? lastScroll.y : null,
    lastScrollAtMs: lastScroll ? lastScroll.at : null,
    targetRemovals: probe ? probe.removals.length : null,
    lastRemovalAtMs: lastRemoval,
    scrollBeforeLastRemoval: lastScroll && lastRemoval ? lastScroll.at < lastRemoval : null,
  };
  test.info().annotations.push({
    type: 'reveal-rerender-observed',
    description: JSON.stringify(observed),
  });
  expect(
    after.inView,
    `the verse must still be on screen after the re-render, got ${JSON.stringify(observed)}`
  ).toBe(true);
});
