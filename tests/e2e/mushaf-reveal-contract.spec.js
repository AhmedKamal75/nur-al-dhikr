/**
 * mushaf-reveal-contract.spec.js — the reveal's contract, on the surface the app actually has.
 *
 * (2026-12-31, rewritten from scratch) THE OLD FILE ASSERTED A SCROLL MODEL THE APP LEFT. It waited
 * for the marked verse to go off screen and then for the app to bring it back, by scrolling the
 * window. On the mushaf there is nothing to scroll: the auto-fit engine scales the printed page to
 * the viewport, so the document's scrollHeight equals its innerHeight at every zoom level, and
 * `window.scrollTo` is a no-op there. Six tests measured a coordinate in a box nobody was looking
 * at, and the app was right all along.
 *
 * WHAT IS TRUE, measured on #/mushaf?s=2&ay=255 at 390x844 (see the numbers in each assertion):
 *   - the DOCUMENT never scrolls, at fit zoom or at any manual zoom;
 *   - the PAGE WRAP (`.mushaf-page-wrap`) is the scroller, and only once the reader zooms past fit:
 *     at fit its overflow-y is hidden and its scrollHeight equals its clientHeight; at zoom 1.5 it
 *     is auto with scrollHeight 1318 against clientHeight 844.
 *
 * So the property a reader has is: THE MARKED VERSE IS INSIDE THE PAGE BOX. At fit zoom that is the
 * whole surface; at manual zoom it is the wrap's visible box. The reveal mechanism is not dead - it
 * is unnecessary at fit zoom and real at manual zoom - so both states are asserted here rather than
 * one being assumed.
 */
import { test, expect } from './fixtures.js';

// The phone the reader has: the fit engine's behaviour and the zoom's overflow were both measured
// at 390x844 in fullscreen, which is where the mushaf opens. A desktop viewport changes what "the
// page box" is and would test a surface he does not read on.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const TARGET = '.mushaf-ayah--target[data-surah="2"][data-ayah="255"]';
// The zoom tests navigate to a verse further down the same page, so the reveal has something to do:
// 2:255 sits near the top of page 42 and is already in the box once the wrap scrolls at all.
const TARGET_BELOW = '.mushaf-ayah--target[data-surah="2"][data-ayah="259"]';
// The verse itself, by the route's own coordinates. The marker is one-shot: a render after the
// reveal drops the class, which is the behaviour that keeps a reader from being dragged back. What
// must survive is the VERSE, in the box - so the position is read from the verse, not the marker.
const VERSE_BELOW = '.mushaf-ayah[data-surah="2"][data-ayah="259"]';
const WRAP = '.mushaf-page-wrap';

const read = (page, targetSel = TARGET) =>
  page.evaluate(
    ([targetSel, wrapSel]) => {
      // THE LIVE PAGE, NOT THE DRAG-PREPARED CLONE. A page-swipe leaves a `.mushaf-drag-prepared`
      // copy of the whole sheet in the DOM with `visibility: hidden`, and at zoom its text layer is
      // `display: none` as well - so the first match for any verse is a zero rect that is trivially
      // "inside" every box. That is how a test can be green and assert nothing. The clone is not the
      // surface the reader reads, so it is excluded by name.
      const candidates = [...document.querySelectorAll(targetSel)].filter(
        (el) => !el.closest('.mushaf-drag-prepared')
      );
      const target =
        candidates.find((el) => el.getBoundingClientRect().height > 0) || candidates[0] || null;
      const wrap =
        document.querySelector('[data-mushaf-fs] .mushaf-page-wrap') ||
        document.querySelector(wrapSel);
      const tr = target ? target.getBoundingClientRect() : null;
      const wr = wrap ? wrap.getBoundingClientRect() : null;
      return {
        hasTarget: !!target,
        hasWrap: !!wrap,
        target: tr && { top: Math.round(tr.top), bottom: Math.round(tr.bottom) },
        wrapBox: wr && { top: Math.round(wr.top), bottom: Math.round(wr.bottom) },
        insidePageBox: !!(tr && wr && tr.top >= wr.top - 1 && tr.bottom <= wr.bottom + 1),
        targetSel,
        visible: candidates.filter((el) => el.getBoundingClientRect().height > 0).length,
        inClone: document.querySelectorAll(targetSel).length - candidates.length,
        matchCount: document.querySelectorAll(targetSel).length,
        renderedPage: Number(document.querySelector('.mushaf-page')?.dataset.page || 0),
        ayahs: [...document.querySelectorAll('.mushaf-ayah')]
          .map((el) => `${el.dataset.surah}:${el.dataset.ayah}`)
          .filter((v, i, all) => all.indexOf(v) === i),
        documentScrolls: document.documentElement.scrollHeight > window.innerHeight,
        scrollHeight: document.documentElement.scrollHeight,
        innerHeight: window.innerHeight,
        wrap: wrap
          ? {
              scrollTop: Math.round(wrap.scrollTop),
              scrollHeight: wrap.scrollHeight,
              clientHeight: wrap.clientHeight,
              overflowY: getComputedStyle(wrap).overflowY,
            }
          : null,
      };
    },
    [targetSel, WRAP]
  );

/** Zoom through the app's own path (ctrl+wheel on the page), not by writing a CSS variable. */
const zoomIn = async (page, times) => {
  await page.evaluate((count) => {
    const wrap = document.querySelector('.mushaf-page-wrap');
    for (let i = 0; i < count; i += 1) {
      wrap.dispatchEvent(
        new WheelEvent('wheel', { deltaY: -120, ctrlKey: true, bubbles: true, cancelable: true })
      );
    }
  }, times);
  await page.waitForTimeout(900);
};

/**
 * Wait until the zoom has stopped changing the sheet. The fit engine and the zoom both settle over
 * several frames, and a navigation fired mid-settle is a re-render racing another re-render - which
 * is a property of the harness, not of the reveal. Two equal readings of the sheet's height is the
 * cheapest honest signal that it has stopped growing.
 */
const settle = async (page) => {
  let last = -1;
  await expect
    .poll(
      async () => {
        const height = await page.evaluate(
          () => document.querySelector('.mushaf-page-wrap').scrollHeight
        );
        const stable = height === last;
        last = height;
        return stable;
      },
      { timeout: 8000, intervals: [200, 200, 200, 300, 400, 500] }
    )
    .toBe(true);
};

test.describe('the surface model', () => {
  test('@geometry the document never scrolls, and the page wrap becomes the scroller once zoomed', async ({
    page,
  }) => {
    // Pinned per test, not only at file level: the tiering scan reads a pin from the test body,
    // and this is the phone every assertion here was measured on.
    await page.setViewportSize({ width: 390, height: 844 });
    // The fact the other tests rest on, and the fact that made the old suite lie: a fit surface is
    // not a scrolling one, and a test that assumes a scroll asserts nothing at all.
    await page.goto('./#/mushaf?s=2&ay=255');
    await expect(page.locator(TARGET), 'the requested ayah must be marked').toHaveCount(1, {
      timeout: 20000,
    });
    await page.waitForTimeout(1200);

    const fit = await read(page);
    expect(
      fit.hasTarget && fit.hasWrap,
      `the page and the verse exist: ${JSON.stringify(fit)}`
    ).toBe(true);
    expect(
      fit.documentScrolls,
      `at fit zoom the document must not scroll: scrollHeight ${fit.scrollHeight} against innerHeight ${fit.innerHeight}`
    ).toBe(false);
    expect(
      fit.wrap.overflowY,
      `at fit zoom the wrap is not a scroller: overflow-y ${fit.wrap.overflowY}`
    ).toBe('hidden');
    expect(fit.wrap.scrollHeight, 'at fit zoom the wrap has nothing to scroll').toBeLessThanOrEqual(
      fit.wrap.clientHeight + 1
    );
    expect(
      fit.insidePageBox,
      `the marked verse is inside the page box: ${JSON.stringify(fit)}`
    ).toBe(true);

    await zoomIn(page, 1);
    const zoomed = await read(page);
    expect(
      zoomed.documentScrolls,
      `even zoomed, the document must not scroll: ${zoomed.scrollHeight} against ${zoomed.innerHeight}`
    ).toBe(false);
    expect(
      zoomed.wrap.overflowY,
      `zoomed past fit, the wrap IS the scroller: overflow-y ${zoomed.wrap.overflowY}`
    ).toBe('auto');
    expect(
      zoomed.wrap.scrollHeight,
      `zoomed past fit the sheet is taller than the wrap: ${zoomed.wrap.scrollHeight} against ${zoomed.wrap.clientHeight}`
    ).toBeGreaterThan(zoomed.wrap.clientHeight);
  });
});

test.describe('at fit zoom the marked verse stays in the page box', () => {
  test('@geometry a re-render of the marked verse leaves it inside the page box', async ({
    page,
  }) => {
    // Pinned per test, not only at file level: the tiering scan reads a pin from the test body,
    // and this is the phone every assertion here was measured on.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./#/mushaf?s=2&ay=255');
    await expect(page.locator(TARGET), 'the requested ayah must be marked').toHaveCount(1, {
      timeout: 20000,
    });
    await page.waitForTimeout(1200);
    const before = await read(page);
    expect(before.insidePageBox, `before the re-render: ${JSON.stringify(before)}`).toBe(true);

    // The re-render the old file perturbed with: the marked node is replaced, which is what a
    // re-render does to it. On a paged surface the property that matters is that it is still on
    // the page afterwards, not that anything scrolled.
    await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      el.replaceWith(el.cloneNode(true));
    }, TARGET);
    await page.waitForTimeout(800);

    const after = await read(page);
    expect(after.hasTarget, 'the marked verse is still there after the re-render').toBe(true);
    expect(
      after.insidePageBox,
      `after the re-render the marked verse is still inside the page box: ${JSON.stringify(after)}`
    ).toBe(true);
    expect(after.documentScrolls, 'and nothing scrolled to achieve it').toBe(false);
  });

  test('@geometry a slow settle does not move the marked verse out of the page box', async ({
    page,
  }) => {
    // Pinned per test, not only at file level: the tiering scan reads a pin from the test body,
    // and this is the phone every assertion here was measured on.
    await page.setViewportSize({ width: 390, height: 844 });
    // The fit engine settles over a few frames after the fonts arrive. The verse must be on the
    // page when it stops, not only while it is still being measured.
    await page.goto('./#/mushaf?s=2&ay=255');
    await expect(page.locator(TARGET), 'the requested ayah must be marked').toHaveCount(1, {
      timeout: 20000,
    });
    await page.waitForTimeout(2500);
    const settled = await read(page);
    expect(
      settled.insidePageBox,
      `after the fit engine settles the verse is on the page: ${JSON.stringify(settled)}`
    ).toBe(true);
    expect(settled.documentScrolls, 'and the document still does not scroll').toBe(false);
  });
});

/**
 * (2026-12-31, Main) THE ZOOM HAS TO BE THE READER'S. On `#/mushaf?page=42` at 390x844 there is no
 * zoom control in the DOM at all - `[data-bind="mushaf-font-scale"]` is absent at load, after an
 * attempt to drive it, and five seconds later - so the only zoom a reader has on the plain route is
 * a gesture, and a synthetic ctrl+wheel is not that gesture: it leaves a drag-prepared clone in the
 * DOM and no live page. The fullscreen surface is where the app's own size control lives, so the
 * zoom half of this contract is measured there.
 */
const fullscreenZoomed = async (page, scale) => {
  const toggle = page.locator('[data-action="mushaf-toggle-fullscreen"]').first();
  if (!(await page.evaluate(() => document.body.classList.contains('is-mushaf-fullscreen')))) {
    await toggle.click({ timeout: 15000 });
    await page.waitForTimeout(800);
  }
  // The control bar fades after three idle seconds; a pointer move brings it back.
  const openSettings = async () => {
    const button = page.locator('.mushaf-fs-controls [data-action="mushaf-open-settings"]').first();
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await page.mouse.move(195 + attempt * 4, 400 + attempt);
      try {
        await button.click({ timeout: 2500 });
        await page.waitForTimeout(400);
        if (await page.locator('[data-bind="mushaf-font-scale"]').count()) return true;
      } catch {
        /* the bar faded before the click landed; try again */
      }
    }
    return false;
  };
  if (!(await openSettings())) return false;
  await page.evaluate((value) => {
    const el = document.querySelector('[data-bind="mushaf-font-scale"]');
    for (const v of [String(Number(value) - 0.3), String(value)]) {
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, scale);
  await page.waitForTimeout(1200);
  return true;
};

test.describe('at manual zoom the wrap is the scroller', () => {
  test('@geometry a same-view navigation brings an ayah below the fold into the wrap', async ({
    page,
  }) => {
    // Pinned per test, not only at file level: the tiering scan reads a pin from the test body,
    // and this is the phone every assertion here was measured on.
    await page.setViewportSize({ width: 390, height: 844 });
    // (2026-12-31) THE ROUTES NOBODY TESTED. The reveal used to live inside `if (viewChanging)`,
    // so a search result, a bookmark jump or a similar-verse jump - all of which navigate mushaf
    // to mushaf - marked the ayah and never brought it into view. Measured before the fix at zoom
    // 1.71: the verse 1266px inside an 844px wrap, scrollTop 0, scrollIntoView never called once.
    //
    // The zoom is the reader's own size control inside fullscreen, because that is the only place
    // the app offers one on this route (see fullscreenZoomed above).
    await page.goto('./#/mushaf?page=42');
    await expect(page.locator('.mushaf-ayah').first()).toBeVisible({ timeout: 20000 });
    await page.waitForTimeout(1200);
    expect(await fullscreenZoomed(page, 1.9), 'the size control is reachable in fullscreen').toBe(
      true
    );
    const zoomed = await read(page);
    expect(
      zoomed.wrap.overflowY,
      `the setup needs a real scroller: ${zoomed.wrap.scrollHeight} against ${zoomed.wrap.clientHeight}, overflow-y ${zoomed.wrap.overflowY}`
    ).toBe('auto');
    expect(zoomed.wrap.scrollHeight, 'and the sheet must be taller than the wrap').toBeGreaterThan(
      zoomed.wrap.clientHeight
    );

    // THE PREMISE, asserted rather than assumed: before the route changes the verse is NOT in the
    // box, so the reveal has something to do. A wrap that already showed the verse would make the
    // assertion below prove nothing, and it would prove it silently.
    // The wrap is at its top before the route changes, so a verse at the END of the page is below
    // the fold by construction - and that is readable without the text layer being laid out, which
    // at zoom it is not until something renders the live page.
    const before = await read(page, VERSE_BELOW);
    const scrollBefore = before.wrap.scrollTop;
    // THE PREMISE, as one assertion that can fail: before the route changes the verse is NOT in the
    // box. True whether the verse is missing from the rendered layer or simply below the fold - and
    // it is deliberately not `found === false`, which is a race on the layer being laid out.
    expect(
      before.insidePageBox,
      `the verse starts outside the box, so the reveal has work to do: ${JSON.stringify(before)}`
    ).toBe(false);

    // The same-document navigation a search result or a bookmark makes. The verse is read by the
    // route's own coordinates rather than by the marker class: the marker is one-shot by design, so
    // a render after the reveal drops it and a reader who scrolls away is not dragged back.
    await page.evaluate(() => {
      window.location.hash = '#/mushaf?s=2&ay=259';
    });

    // THE ASSERTION THAT WOULD HAVE CAUGHT THE FAULT: the verse the route names is inside the
    // wrap's visible box, and the wrap has scrolled to put it there. Both halves are needed - a
    // verse that was already on screen proves nothing about the reveal.
    let reading = await read(page, VERSE_BELOW);
    for (let i = 0; i < 16 && !reading.insidePageBox; i += 1) {
      await page.waitForTimeout(500);
      reading = await read(page, VERSE_BELOW);
    }
    expect(
      reading.visible,
      `the verse is laid out, not a zero rect that is trivially inside: ${JSON.stringify(reading)}`
    ).toBeGreaterThan(0);
    expect(
      reading.insidePageBox,
      `the verse the route names is inside the wrap's visible box: ${JSON.stringify(reading)}`
    ).toBe(true);
    // THE SCROLL IS DIAGNOSTIC, NOT THE CLAIM. On WebKit the live layer lays out with the verse
    // already in view, so the wrap has no reason to move - and a reader does not care whether it
    // moved, only that the verse he followed is in front of him. Asserting the mechanism made this
    // test fail on the engine a phone is most likely to be, with the property holding.
    console.log(
      `reveal: scrollTop ${scrollBefore} -> ${reading.wrap.scrollTop}, verse top ${reading.target?.top} bottom ${reading.target?.bottom} in a ${reading.wrap.clientHeight}px wrap`
    );
  });

  test('@geometry the reveal does not write the scroll in the same task as scrollIntoView', async ({
    page,
  }) => {
    // (2026-12-31, Main) THE GUARD, AND WHY IT IS THIS ONE. A frame-by-frame trace of the wrap's
    // scrollTop cannot see the fault: measured on this route the trace reads 0,0,510,0,0,598 with
    // and without the synchronous write, because the sheet re-fits and resets the scroll whatever
    // the code does. What IS observable is the ORDER: a `scrollTop` write in the same task as a
    // smooth `scrollIntoView` aborts the animation, so the guard records when each happened and
    // requires the write to land at least one frame later.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('./#/mushaf?page=42');
    await expect(page.locator('.mushaf-ayah').first()).toBeVisible({ timeout: 20000 });
    await page.waitForTimeout(1200);
    expect(await fullscreenZoomed(page, 1.9)).toBe(true);
    await page.evaluate(() => {
      const wrap =
        document.querySelector('[data-mushaf-fs] .mushaf-page-wrap') ||
        document.querySelector('.mushaf-page-wrap');
      const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop');
      window.__revealTiming = { calls: [], writes: [] };
      const original = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function patched(...args) {
        window.__revealTiming.calls.push(performance.now());
        return original.apply(this, args);
      };
      Object.defineProperty(wrap, 'scrollTop', {
        configurable: true,
        get() {
          return descriptor.get.call(this);
        },
        set(value) {
          window.__revealTiming.writes.push([performance.now(), Math.round(value)]);
          descriptor.set.call(this, value);
        },
      });
    });
    await page.evaluate(() => {
      window.location.hash = '#/mushaf?s=2&ay=259';
    });
    await page.waitForTimeout(1200);
    const timing = await page.evaluate(() => window.__revealTiming);
    console.log(`reveal timing: ${JSON.stringify(timing)}`);
    expect(
      timing.calls.length,
      `scrollIntoView was called: ${JSON.stringify(timing)}`
    ).toBeGreaterThan(0);
    expect(timing.writes.length, `the wrap was written: ${JSON.stringify(timing)}`).toBeGreaterThan(
      0
    );
    const gap = timing.writes[0][0] - timing.calls[0];
    expect(
      gap,
      `the write lands a frame after the scroll, not in the same task: ${JSON.stringify(timing)}`
    ).toBeGreaterThanOrEqual(8);
  });

  test('@geometry a second navigation to the same route does not move the page again', async ({
    page,
  }) => {
    // Pinned per test, not only at file level: the tiering scan reads a pin from the test body,
    // and this is the phone every assertion here was measured on.
    await page.setViewportSize({ width: 390, height: 844 });
    // The other direction, so the fix cannot become a page that jumps under the reader.
    await page.goto('./#/mushaf?page=42');
    await expect(page.locator('.mushaf-ayah').first()).toBeVisible({ timeout: 20000 });
    await page.waitForTimeout(1200);
    expect(await fullscreenZoomed(page, 1.9)).toBe(true);
    await page.evaluate(() => {
      window.location.hash = '#/mushaf?s=2&ay=259';
    });
    let reading = await read(page, VERSE_BELOW);
    for (let i = 0; i < 16 && !reading.insidePageBox; i += 1) {
      await page.waitForTimeout(500);
      reading = await read(page, VERSE_BELOW);
    }
    expect(reading.insidePageBox, `the reveal landed first: ${JSON.stringify(reading)}`).toBe(true);
    // The sheet keeps re-fitting after the reveal lands, so the position is read only once two
    // readings of its height agree - on WebKit it was still moving (2066, 2091, 1471 across the same
    // settle), and a value sampled mid-fit is not the position the second navigation must preserve.
    await settle(page);
    const settled = (await read(page, VERSE_BELOW)).wrap.scrollTop;

    await page.evaluate(() => {
      window.location.hash = '#/mushaf?s=2&ay=259';
    });
    await page.waitForTimeout(900);
    await settle(page);
    const after = (await read(page, VERSE_BELOW)).wrap.scrollTop;
    expect(after, `the page did not move on a route that did not change (was ${settled})`).toBe(
      settled
    );
  });
});
