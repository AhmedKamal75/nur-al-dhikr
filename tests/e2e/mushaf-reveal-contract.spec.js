/**
 * mushaf-reveal-contract.spec.js — the reveal's contract, asserted without a race.
 *
 * v5.17.235. The mushaf reveals a deep-linked verse with ONE scrollIntoView
 * (renderer.js revealMushafTarget) and nothing re-runs it when the page
 * re-renders. A re-render that leaves the marked ayah off-screen is exactly what
 * CI caught on #141 (mushaf-deep-link.spec.js:61, run 47641627502 attempt 2):
 * every poll sample resolved the node as visible, every sample measured it out
 * of view.
 *
 * The load-dependent race is hard to reproduce on a quiet box, so this asserts
 * the PROPERTY instead of the race: after a re-render leaves the target
 * off-screen, the app must bring it back. It fails on v5.17.234 by construction,
 * because no code path puts it back, and it keeps the fix honest afterwards.
 */
import { test, expect } from '@playwright/test';

const TARGET = '.mushaf-ayah--target[data-surah="2"][data-ayah="255"]';

const box = (page) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { found: false };
    const r = el.getBoundingClientRect();
    return { found: true, inView: r.top < innerHeight && r.bottom > 0, top: Math.round(r.top) };
  }, TARGET);

test('a re-render that leaves the marked verse off-screen brings it back', async ({ page }) => {
  test.setTimeout(60000);
  await page.goto('./#/mushaf?s=2&ay=255');
  await expect(page.locator(TARGET), 'the requested ayah must be marked').toHaveCount(1, {
    timeout: 20000,
  });

  // Disturb the page from inside the same evaluate that finds the target, so the
  // perturbation cannot drift outside the reveal window on a slow machine - the
  // first version of this test waited for the target from the driver side and
  // became flaky for exactly that reason.
  await page.evaluate(
    (sel) =>
      new Promise((resolve) => {
        const started = performance.now();
        const tick = () => {
          const el = document.querySelector(sel);
          if (el) {
            el.replaceWith(el.cloneNode(true));
            window.scrollTo(0, 0);
            return resolve(true);
          }
          if (performance.now() - started > 15000) return resolve(false);
          requestAnimationFrame(tick);
        };
        tick();
      }),
    TARGET
  );

  const after = await box(page);
  expect(after.found, 'the target must still exist after the re-render').toBe(true);

  // Nothing re-runs the reveal on 234, so this is the assertion that fails there.
  await expect.poll(async () => (await box(page)).inView, { timeout: 5000 }).toBe(true);
});

test('after the reveal window closes, the app does not drag the reader back', async ({ page }) => {
  // The guard on the fix, not a reproduction: this passes on v5.17.234 too. An
  // app that re-scrolls you to a verse while you are reading it is worse than one
  // that leaves you where you were, so the re-scroll must be windowed.
  test.setTimeout(60000);
  await page.goto('./#/mushaf?s=2&ay=255');
  await expect(page.locator(TARGET), 'the requested ayah must be marked').toHaveCount(1, {
    timeout: 20000,
  });
  await expect.poll(async () => (await box(page)).inView, { timeout: 10000 }).toBe(true);

  // Past the window (3000ms from the reveal), plus room to be sure.
  await page.waitForTimeout(4000);

  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    el.replaceWith(el.cloneNode(true));
    window.scrollTo(0, 0);
  }, TARGET);

  await page.waitForTimeout(800);
  const after = await box(page);
  expect(
    after.inView,
    `the app must not re-scroll after the window closes, got ${JSON.stringify(after)}`
  ).toBe(false);
});
