import { test, expect } from './fixtures.js';

/**
 * mushaf-fit-continuity.spec.js - (B160) a fullscreen page turn never leaves the
 * sheet without a scale.
 *
 * The auto-fit engine commits a measured --mushaf-fit-scale on the page wrap,
 * and the stylesheet sizes the page text from it (quran.css, `.mushaf-page__text`
 * -> font-size: calc(1.65rem * var(--mushaf-fit-scale, var(--mushaf-font-scale, 1)))).
 * The cause, measured 2026-12-10, is not what the first diagnosis said. A
 * fullscreen page turn never touches the fit engine's lifecycle: counted at the
 * top of deactivateMushafAutoFit, it is called zero times across a turn, and
 * updateMushafAutoFitLifecycle answers "run" on every dispatch of it. The value
 * was dropped by the RENDER - the fullscreen view rewrote the wrap's style
 * attribute without the scale, and the engine's next commit put it back 166ms
 * later. Recorded as the wrap's style-write sequence, 1 0 1 1 1: the second
 * write's previous style attribute carried no scale.
 *
 * So this is a JS-written attribute on a template-owned element, and the fix is
 * that the view renders the fit the engine last committed back into its own
 * style attribute, keyed on the box and the zoom decision it was measured under
 * (domain/mushafFit.js). The engine stays the only writer of the value.
 *
 * This spec is the permanent form of the symptom measurement (v5.17.256, phone,
 * one frame with no scale, widest empty window 149ms idle, 23-180ms under load,
 * wrap never replaced): it samples the current wrap once per painted frame
 * across a page turn and asserts the scale is never empty and the node is never
 * replaced, recording the widest empty window it saw.
 *
 * Its resolution is the frame rate, so it cannot see a gap shorter than a
 * frame. The millisecond probe used to close the window - a 1ms timer plus a
 * MutationObserver on the wrap's style attribute - is what proves the window is
 * closed rather than merely small: 166ms on the pre-fix tree, zero empty
 * samples in ~190 ticks on this one.
 */

const KEY = 'nurAlDhikr:v2:state';
const WRAP = '[data-mushaf-fs] .mushaf-page-wrap';

async function openFullscreenMushaf(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('#/mushaf?page=1');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
  // (2026-12-28) ARRIVING IS FULLSCREEN. This used to click the toggle to enter
  // fullscreen, but the mushaf opens in fullscreen now, so that click would have
  // LEFT it - and it could not be made at all: the chrome opens hidden
  // (body.mushaf-fs-idle gives .mushaf-fs-exit visibility:hidden), so Playwright
  // sat out its timeout on a control that is not visible. The route is the entry.
  await expect
    .poll(() => page.evaluate(() => document.body.classList.contains('is-mushaf-fullscreen')), {
      timeout: 15000,
    })
    .toBe(true);
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            document.querySelector('[data-mushaf-fs] .mushaf-page-wrap')?.dataset.mushafFit ?? ''
        ),
      { timeout: 15000 }
    )
    .toBe('committed');
}

/**
 * (2026-12-28) THE CHROME OPENS HIDDEN, SO A CLICK ON IT NEEDS A GESTURE FIRST.
 * body.mushaf-fs-idle gives the control bar and the exit button visibility:hidden
 * (assets/css/quran.css), because the mushaf opens with nothing drawn over the
 * page. Playwright checks visibility BEFORE it moves the mouse, so a click on a
 * faded control never gets far enough to reveal it: the wait and the reveal
 * deadlock and the test dies on its timeout. A pointer MOVING over the page is
 * the reader's own route back (app/fullscreen.js chromeActivity), and a move is
 * not a tap, so it opens no verse.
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

test.describe('fullscreen mushaf fit continuity', () => {
  test('a page turn never leaves the sheet without a scale, and never replaces the wrap @state', async ({
    page,
  }) => {
    test.setTimeout(120000);
    await openFullscreenMushaf(page);

    const run = await page.evaluate(
      async ([wrapSel]) => {
        const wrap = () => document.querySelector(wrapSel);
        const first = wrap();
        if (!first) return { error: 'no wrap before the turn' };
        // Identity token: a replaced node cannot carry it.
        first.__b160 = 'A';

        const samples = [];
        let running = true;
        const tick = () => {
          const w = wrap();
          samples.push({
            t: performance.now(),
            same: w ? w.__b160 === 'A' : false,
            fit: w ? w.style.getPropertyValue('--mushaf-fit-scale') : '',
            marker: w ? (w.dataset.mushafFit ?? '') : '',
          });
          if (running) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);

        const next = document.querySelector('[data-action="mushaf-next"]');
        if (!next) return { error: 'no mushaf-next control' };
        const started = performance.now();
        next.click();
        // Sample for a span, not a frame count. The turn re-lays out a full page
        // every frame, so the frame rate here is ~15fps even on an idle box and
        // lower under a loaded CI worker: waiting for a fixed number of frames
        // is an unbounded wait, and a fixed 700ms can yield only a handful.
        // Take the longer of a short span and 8 frames, capped so a starved
        // worker cannot hang the test.
        while (
          performance.now() - started < 800 ||
          (samples.length < 8 && performance.now() - started < 3000)
        ) {
          await new Promise((r) => requestAnimationFrame(() => r()));
        }
        running = false;
        await new Promise((r) => requestAnimationFrame(() => r()));

        // Widest empty window, and the frames before/after it.
        let widest = 0;
        let emptyFrom = null;
        for (const s of samples) {
          if (s.fit === '') {
            if (emptyFrom === null) emptyFrom = s.t;
          } else if (emptyFrom !== null) {
            widest = Math.max(widest, s.t - emptyFrom);
            emptyFrom = null;
          }
        }
        if (emptyFrom !== null)
          widest = Math.max(widest, samples[samples.length - 1].t - emptyFrom);
        return {
          frames: samples.length,
          emptyFrames: samples.filter((s) => s.fit === '').length,
          replacedFrames: samples.filter((s) => !s.same).length,
          widestEmptyMs: Math.round(widest),
          firstFit: samples[0]?.fit ?? '',
          lastFit: samples[samples.length - 1]?.fit ?? '',
        };
      },
      [WRAP]
    );

    expect(run.error, 'the page turn ran').toBeUndefined();
    // Loose on purpose: this proves sampling happened, it is not the claim.
    // The claim is zero empty frames, asserted next.
    expect(run.frames, 'frames were sampled across the turn').toBeGreaterThan(3);
    expect(
      run.replacedFrames,
      'the wrap node is patched in place, not replaced, across a page turn'
    ).toBe(0);
    expect(
      run.emptyFrames,
      `frames rendered without a scale (widest empty window ${run.widestEmptyMs}ms)`
    ).toBe(0);
    expect(run.firstFit, 'a scale before the turn').not.toBe('');
    expect(run.lastFit, 'a scale after the turn').not.toBe('');
  });

  test('leaving fullscreen leaves no fit scale behind on a live wrap @state', async ({ page }) => {
    test.setTimeout(120000);
    await openFullscreenMushaf(page);

    await revealChrome(page);
    await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click();
    await expect
      .poll(() => page.evaluate(() => document.body.classList.contains('is-mushaf-fullscreen')), {
        timeout: 15000,
      })
      .toBe(false);
    await page.waitForTimeout(300);

    // A committed fullscreen scale must not survive into the windowed surface,
    // where the person's own slider owns the size.
    const stale = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('.mushaf-page__text')) {
        const wrapEl = el.closest('.mushaf-page-wrap');
        if (!wrapEl) continue;
        const fit = wrapEl.style.getPropertyValue('--mushaf-fit-scale');
        if (fit !== '') out.push({ fit, fullscreen: wrapEl.closest('[data-mushaf-fs]') !== null });
      }
      return out;
    });
    expect(stale, 'no windowed wrap carries a fullscreen fit').toEqual([]);
    const persisted = await page.evaluate(
      ([key]) =>
        JSON.parse(window.localStorage.getItem(key) || '{}')?.settings?.mushafPrefs ?? null,
      [KEY]
    );
    expect(persisted, 'prefs still readable').not.toBeNull();
  });
});
