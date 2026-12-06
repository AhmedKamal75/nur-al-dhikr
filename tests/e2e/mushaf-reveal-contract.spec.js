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
  // The reveal's timer is a closure variable in revealMushafTarget and cannot be
  // read from the page without an app change. What it does is observable, and it
  // is the difference between two mechanisms that look identical from outside:
  // no scroll ever committed (the 40-frame budget expired before the ayah
  // existed, so no watch was installed at all) versus scrolls that committed and
  // then stopped (both re-scrolls spent, stop() permanent). Installed before the
  // first navigation so the reveal's own scroll is on the record.
  await page.addInitScript((sel) => {
    const P = { t0: performance.now(), scrolls: [], removals: [], adds: [] };
    window.__revealProbe = P;
    const at = () => Math.round(performance.now() - P.t0);
    const isTarget = (n) => n && n.nodeType === 1 && n.matches && n.matches(sel);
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
          if (isTarget(n) || (n.querySelector && n.querySelector(sel))) P.removals.push(at());
        }
        for (const n of r.addedNodes) {
          if (isTarget(n) || (n.querySelector && n.querySelector(sel))) P.adds.push(at());
        }
      }
    }).observe(document, { childList: true, subtree: true });
  }, TARGET);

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
  // Every sample is kept: the poll's own history is what says whether the verse
  // sat still at its un-scrolled position or moved and came back.
  const samples = [];
  try {
    await expect
      .poll(
        async () => {
          const b = await box(page);
          samples.push(b);
          return b.inView;
        },
        { timeout: 5000 }
      )
      .toBe(true);
  } finally {
    const probe = await page.evaluate(() => window.__revealProbe || null);
    const observed = {
      samples: samples.length,
      firstSample: samples[0] || null,
      lastSample: samples[samples.length - 1] || null,
      tops: samples.map((b) => b.top),
      scrollCommits: probe ? probe.scrolls.length : null,
      scrollY: probe ? probe.scrolls.map((x) => x.y) : null,
      lastScrollAtMs:
        probe && probe.scrolls.length ? probe.scrolls[probe.scrolls.length - 1].at : null,
      targetRemovals: probe ? probe.removals.length : null,
    };
    test.info().annotations.push({
      type: 'reveal-contract-observed',
      description: JSON.stringify(observed),
    });
  }
});

test('after the reveal window closes, the app does not drag the reader back', async ({ page }) => {
  // The guard on the fix, not a reproduction: this passes on v5.17.234 too. An
  // app that re-scrolls you to a verse while you are reading it is worse than one
  // that leaves you where you were, so the re-scroll must be windowed.
  //
  // The setup is asserted, not assumed. The first version scrolled to the top and
  // required the verse to be off screen, which is false at 1440x900: the verse
  // sits about 684px down and is visible from the very top of the page, so the
  // assertion failed with scrollY 0 and no re-scroll at all - a red that said
  // nothing about the app. The reader is now scrolled past the verse, far enough
  // that it is genuinely off screen at any viewport height, and if the setup
  // cannot put it off screen the failure says so with the numbers instead of
  // quietly testing nothing.
  test.setTimeout(60000);
  await page.goto('./#/mushaf?s=2&ay=255');
  await expect(page.locator(TARGET), 'the requested ayah must be marked').toHaveCount(1, {
    timeout: 20000,
  });
  await expect.poll(async () => (await box(page)).inView, { timeout: 10000 }).toBe(true);

  // Past the window (3000ms from the reveal), plus room to be sure.
  await page.waitForTimeout(4000);

  // Scroll as far as the document allows, then require that to be a real
  // position. "The app did not move the scroll" proves nothing at scrollY 0,
  // where a reset to the top is invisible, so the setup has to establish a
  // non-zero scroll and say so loudly if the page cannot provide one.
  const setup = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const absTop = el.getBoundingClientRect().top + window.scrollY;
    const furthest = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, furthest);
    const rect = el.getBoundingClientRect();
    return {
      scrollY: Math.round(window.scrollY),
      absTop: Math.round(absTop),
      furthest: Math.round(furthest),
      vh: window.innerHeight,
      top: Math.round(rect.top),
      inView: rect.top < window.innerHeight && rect.bottom > 0,
    };
  }, TARGET);
  expect(
    setup.scrollY,
    `setup: the document must scroll for this test to mean anything, got ${JSON.stringify(setup)}`
  ).toBeGreaterThan(0);
  test.info().annotations.push({
    type: 'reveal-scroll-setup',
    description: JSON.stringify(setup),
  });

  const before = setup.scrollY;
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    el.replaceWith(el.cloneNode(true));
  }, TARGET);
  await page.waitForTimeout(800);

  const after = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const rect = el.getBoundingClientRect();
    return {
      scrollY: Math.round(window.scrollY),
      top: Math.round(rect.top),
      inView: rect.top < window.innerHeight && rect.bottom > 0,
    };
  }, TARGET);
  test.info().annotations.push({
    type: 'reveal-scroll-after',
    description: JSON.stringify({ before, after }),
  });
  expect(
    after.scrollY,
    `the app must not move the reader after the window closes, got ${JSON.stringify({ before, after })}`
  ).toBe(before);
});
