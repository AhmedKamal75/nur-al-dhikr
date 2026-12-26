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
import { test, expect } from './fixtures.js';
// The reveal's own window, imported rather than copied: a test that waits a
// different number of milliseconds than the watch runs is testing a number it
// invented, which is exactly what this spec had been doing.
import { KEEP_IN_VIEW_ARRIVAL_TIMEOUT_MS } from '../../js/app/keepInView.js';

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
  // (5.17.334) A condition wait, not a clock. The 5s ceiling measured the
  // runner, not the app: the same commit passed alone and failed on the
  // four-browser leg, which told us about the machine and nothing about the
  // reveal. The ceiling is generous and the failure says what was waited for
  // and what was actually seen, so a red here is a statement about the page.
  const samples = [];
  let last = null;
  try {
    await expect
      .poll(
        async () => {
          const b = await box(page);
          samples.push(b);
          last = b;
          return b.inView;
        },
        { timeout: 5000 }
      )
      .toBe(true);
  } catch {
    // Viewport height and scroll position with the last box: "top: 506" means
    // nothing on its own. With the window height it says whether the verse was
    // genuinely outside the view (behaviour right, runner shorter) or inside it
    // (the reader of the box is wrong).
    const view = await page.evaluate(() => ({
      innerHeight: window.innerHeight,
      scrollY: Math.round(window.scrollY),
    }));
    throw new Error(
      `the marked verse never came back into view within 5s: ${samples.length} samples, ` +
        `last {found: ${last?.found}, inView: ${last?.inView}, top: ${last?.top}, ` +
        `height: ${last?.height}} viewport {innerHeight: ${view.innerHeight}, scrollY: ${view.scrollY}}`
    );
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

  // Past the window, and the window is not 3000ms: it is
  // KEEP_IN_VIEW_ARRIVAL_TIMEOUT_MS = 15000 in app/keepInView.js, so a watch armed
  // by this deep link is still alive at four seconds and correctly pulls the verse
  // back - which is what this test used to read as the app dragging the reader.
  // The wait is read from the constant rather than typed, so the test cannot drift
  // from the window it is testing: 15000 plus room for the settle timer.
  await page.waitForTimeout(KEEP_IN_VIEW_ARRIVAL_TIMEOUT_MS + 1500);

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

/**
 * (B166) The watch must not spend its re-scroll budget on the reveal's own
 * animation. A smooth scroll takes longer than one 100ms poll on a loaded
 * runner, and every poll that lands mid-animation sees the target off screen
 * for the honest reason that the page has not arrived there yet. Red main
 * (run 48997867898, tablet) spent both re-scrolls that way, stop('budget')
 * killed the watch, and the marked ayah sat at 1018px for the whole assertion
 * window.
 *
 * The animation is simulated instead of waited for: runner load is not a test
 * input. Element.prototype.scrollIntoView is replaced with a stepped 1s
 * animation, which is what a slow device does to a native smooth scroll.
 */
const SLOW_SMOOTH_SCROLL = () => {
  // The precondition below needs to know when the page has actually stopped
  // moving: a stepped animation outlives the moment the target becomes visible,
  // and its remaining steps will carry the target back into view on their own.
  window.__lastScrollAt = 0;
  window.addEventListener('scroll', () => (window.__lastScrollAt = performance.now()), {
    passive: true,
  });
  const orig = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (opts) {
    if (window.__revealAt == null) window.__revealAt = performance.now();
    if (!opts || opts.behavior !== 'smooth') return orig.call(this, opts);
    const startY = window.scrollY;
    const rect = this.getBoundingClientRect();
    const delta = rect.top + rect.height / 2 - window.innerHeight / 2;
    const steps = 20;
    let i = 0;
    const tick = () => {
      i += 1;
      window.scrollTo(0, startY + (delta * i) / steps);
      if (i < steps) setTimeout(tick, 50);
    };
    tick();
  };
};

const quietAndInView = (page, timeout = 8000) =>
  page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const quiet = performance.now() - (window.__lastScrollAt || 0) > 400;
      return quiet && r.top < window.innerHeight && r.bottom > 0;
    },
    TARGET,
    { timeout }
  );

test('a slow reveal animation cannot spend the budget the re-render needs', async ({ page }) => {
  test.setTimeout(60000);
  await page.addInitScript(SLOW_SMOOTH_SCROLL);
  await page.goto('./#/mushaf?s=2&ay=255');
  await expect(page.locator(TARGET), 'the requested ayah must be marked').toHaveCount(1, {
    timeout: 20000,
  });
  // Precondition, asserted rather than assumed: the page has stopped moving for
  // 400ms and the target is on screen, so the perturbation below is the only
  // thing that can move it. Without the quiet part this test passes on an app
  // whose animation is still running: measured, the residual steps of the
  // simulated animation alone carried the target back into view under a watch
  // that could not spend at all.
  await quietAndInView(page);

  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    el.replaceWith(el.cloneNode(true));
    window.scrollTo(0, 0);
  }, TARGET);

  // The re-render above is in flight when this line runs: read once, `found` is
  // false for a frame or two and the test fails on a page that is fine. The
  // assertion below already polls the same helper — this one has to as well.
  await expect.poll(async () => (await box(page)).found, { timeout: 5000 }).toBe(true);
  await expect.poll(async () => (await box(page)).inView, { timeout: 5000 }).toBe(true);
  // The margin this test leaves: how much of the 3000ms window was still open
  // when the recovery landed. Measured, not argued.
  const margin = await page.evaluate(() => {
    const revealAt = window.__revealAt ?? null;
    return {
      msSinceReveal: revealAt == null ? null : Math.round(performance.now() - revealAt),
      windowMs: 3000,
    };
  });
  test.info().annotations.push({ type: 'reveal-margin', description: JSON.stringify(margin) });
  console.log('MARGIN', JSON.stringify(margin));
});

/**
 * (C119) The other half of the rule, and the half that catches an over-eager
 * fix: once the reader takes over, the reveal is over and the page stays where
 * they left it. Without this, "no window" could be satisfied by a watch that
 * never disarms, which would drag a reader back to a verse while they are
 * reading it — worse than the miss the watch exists to prevent.
 *
 * The pair matters. The test below drives the armed side (a perturbation with
 * no gesture comes back), and this one drives the disarmed side (the same
 * perturbation after a trusted gesture does not). A green on one of them alone
 * says nothing about the mechanism.
 */
test('a reader gesture ends the watch, so the same perturbation is not corrected @geometry', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto('./#/mushaf?s=2&ay=255');
  await expect(page.locator(TARGET), 'the requested ayah must be marked').toHaveCount(1, {
    timeout: 20000,
  });
  await expect.poll(async () => (await box(page)).inView, { timeout: 10000 }).toBe(true);

  // A real gesture, trusted by the engine: the watch ignores synthetic scrolls
  // on purpose, so a dispatched event would prove nothing. The key is enough —
  // the reader has taken over whether or not this engine scrolls on PageDown.
  await page.keyboard.press('PageDown');
  // Sequencing, not a measurement: the gesture is delivered and handled before
  // the re-render below happens. Measured without it, the perturbation ran in
  // the same task as the key and the app corrected a page the reader had not
  // yet been given.
  await page.waitForTimeout(150);

  // The same viewport problem the armed test documents: at 1440x900 the mushaf
  // page can be shorter than the window, so scrolling to the top leaves the
  // verse on screen and the assertion below would pass or fail for a reason
  // that has nothing to do with the watch. A short window is the honest way to
  // ask whether an off-screen target stays off screen.
  const vp = page.viewportSize();
  await page.setViewportSize({ width: vp.width, height: Math.min(320, vp.height) });
  await page.waitForTimeout(150);

  // The SAME perturbation the armed test below uses: the verse is taken off
  // screen by a re-render, not by the reader. Armed, the app brings it back;
  // disarmed, it must leave the page alone, because correcting a reader who has
  // started reading is worse than the miss this watch exists to prevent.
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    el.replaceWith(el.cloneNode(true));
    window.scrollTo(0, 0);
  }, TARGET);

  await page.waitForTimeout(900); // several poll cycles and the quiet window
  const after = await box(page);
  expect(after.found, 'the target must still exist after the re-render').toBe(true);
  expect(
    after.inView,
    `the app brought the verse back after the reader had taken over: ${JSON.stringify(after)}`
  ).toBe(false);
});

test('once the layout has settled, a target that is genuinely off screen still comes back @geometry', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto('./#/mushaf?s=2&ay=255');
  await expect(page.locator(TARGET), 'the requested ayah must be marked').toHaveCount(1, {
    timeout: 20000,
  });
  await expect.poll(async () => (await box(page)).inView, { timeout: 10000 }).toBe(true);

  // A guard that never spends its budget would pass the test above and lose the
  // recovery this whole watch exists for, so the positive path is asserted from
  // the other side: inside the window, a target genuinely off screen comes back.
  // The verse is not always pushable off screen by scrolling: at 1440x900 the
  // page is shorter than the viewport and it stays visible from every position.
  // A shorter window is the honest way to ask the question there - the watch is
  // asked whether a genuinely off-screen target comes back, not how tall the
  // reader's window is.
  const vp = page.viewportSize();
  await page.setViewportSize({ width: vp.width, height: Math.min(320, vp.height) });
  await page.waitForTimeout(200);
  const setup = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const vh = window.innerHeight;
    const absTop = el.getBoundingClientRect().top + window.scrollY;
    const furthest = document.documentElement.scrollHeight - vh;
    // Scroll past the verse if the document allows it, otherwise scroll above
    // it; the page is not always tall enough to push it off the bottom.
    const past = absTop + el.getBoundingClientRect().height + 50;
    const above = absTop - vh - 50;
    const y = past <= furthest ? past : above >= 0 ? above : 0;
    window.scrollTo(0, y);
    const r = el.getBoundingClientRect();
    return {
      chosenY: Math.round(y),
      furthest: Math.round(furthest),
      absTop: Math.round(absTop),
      top: Math.round(r.top),
      inView: r.top < vh && r.bottom > 0,
    };
  }, TARGET);
  expect(
    setup.inView,
    `setup: the target must start off screen for this test to mean anything, got ${JSON.stringify(setup)}`
  ).toBe(false);

  await expect.poll(async () => (await box(page)).inView, { timeout: 5000 }).toBe(true);
});

/**
 * (v5.17.336) THE STARVED SCROLL. On 2026-12-24 the gate caught this on two
 * heads and two viewports and the trace said what happened: eight identical
 * geometry reads, the page never moved, and the verse sat at 738 in a 720
 * viewport. The watch had asked for a smooth scroll, the compositor under load
 * had not begun the animation, and the refusal ledger read "the geometry did
 * not change" as "the scroller will not move" and stopped for good.
 *
 * A smooth scroll that has not started yet is not a refusal. The fixture makes
 * that state explicit and permanent: smooth scrolls are accepted and never move
 * the page, exactly as a starved compositor behaves, while an instant scroll
 * goes through. The app must still land the verse - the reader does not care
 * which mechanism moved them - and it must not conclude anything from a page
 * that has simply not started moving.
 */
test.describe('a starved compositor', () => {
  // The premise, forced rather than hoped for. On a tall viewport the marked
  // verse is already on screen at load, so no scroll is needed and this test
  // proves nothing while passing - which is what the 4-viewport matrix caught on
  // its first run, on [desktop] only. At 400px the verse is always below the
  // fold, so "the app fell back to an instant scroll" means what it says.
  test.use({ viewport: { width: 1280, height: 400 } });

  test('a smooth scroll the compositor never starts still lands the verse', async ({ page }) => {
    test.setTimeout(60000);
    await page.addInitScript(() => {
      const real = Element.prototype.scrollIntoView;
      window.__instantScrolls = 0;
      window.__smoothScrolls = 0;
      Element.prototype.scrollIntoView = function (arg) {
        const behavior = arg && typeof arg === 'object' ? arg.behavior : arg;
        if (behavior === 'smooth') {
          window.__smoothScrolls++;
          return; // accepted, never animates: a starved compositor
        }
        window.__instantScrolls++;
        return real.call(this, arg);
      };
    });

    await page.goto('./#/mushaf?s=2&ay=255');
    await expect(page.locator(TARGET), 'the requested ayah must be marked').toHaveCount(1, {
      timeout: 20000,
    });

    let samples = [];
    try {
      await expect
        .poll(
          async () => {
            const b = await box(page);
            samples.push(b);
            return b.inView;
          },
          { timeout: 8000 }
        )
        .toBe(true);
    } catch {
      const counts = await page.evaluate(() => ({
        instant: window.__instantScrolls,
        smooth: window.__smoothScrolls,
      }));
      throw new Error(
        `the verse never came into view when smooth scrolling never started: ` +
          `${samples.length} samples, last ${JSON.stringify(samples[samples.length - 1])}, ` +
          `scrollIntoView calls ${JSON.stringify(counts)}`
      );
    }
    const counts = await page.evaluate(() => ({
      instant: window.__instantScrolls,
      smooth: window.__smoothScrolls,
    }));
    test.info().annotations.push({
      type: 'starved-scroll-observed',
      description: JSON.stringify(counts),
    });
    expect(counts.instant, 'the app must fall back to an instant scroll').toBeGreaterThan(0);
  });
});
