import { test, expect } from '@playwright/test';

/**
 * mushaf-fit-continuity.spec.js - (B160) a fullscreen page turn never leaves the
 * sheet without a scale.
 *
 * The auto-fit engine commits a measured --mushaf-fit-scale on the page wrap,
 * and the stylesheet sizes the page text from it (quran.css, `.mushaf-page__text`
 * -> font-size: calc(1.65rem * var(--mushaf-fit-scale, var(--mushaf-font-scale, 1)))).
 * A dispatch that flips the engine's lifecycle calls deactivateMushafAutoFit(),
 * which removes the var and deletes the data-mushaf-fit marker; the next
 * activation re-measures a frame later. On a fullscreen page turn that leaves
 * the sheet rendering at the fallback size until the new fit lands.
 *
 * Measured on v5.17.256 with a page turn on the phone viewport: the wrap loses
 * its scale and gets it back 58ms later on an idle box, 23-180ms under load.
 *
 * This spec is the permanent form of that measurement: it samples the current
 * wrap every animation frame across a page turn and asserts the scale is never
 * empty and the node is never replaced. It records the widest empty window it
 * saw so a failure says how bad it was, not just that it happened.
 */

const KEY = 'nurAlDhikr:v2:state';
const WRAP = '[data-mushaf-fs] .mushaf-page-wrap';

async function openFullscreenMushaf(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('#/mushaf?page=1');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
  await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click();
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

test.describe('fullscreen mushaf fit continuity', () => {
  test('a page turn never leaves the sheet without a scale, and never replaces the wrap', async ({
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

  test('leaving fullscreen leaves no fit scale behind on a live wrap', async ({ page }) => {
    test.setTimeout(120000);
    await openFullscreenMushaf(page);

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
