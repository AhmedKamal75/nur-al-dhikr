import { test, expect } from './fixtures.js';
import { installMushafKeyProbe, reportMushafKeyProbe } from './mushaf-swipe-probe.js';

test.setTimeout(60000);

// One pixel of slack on a layout measurement. Heights and tops are fractional -
// CI produced 700.910 against 700.406 for the same untouched page - so the
// half-pixel tolerance that toBeCloseTo(x, 0) means is an assertion that cannot
// be stable: it fails on rounding, not on a defect. Half a pixel is not
// something a reader can see. Line counts stay exact, because a lost line is
// exactly what these tests exist to catch.
// (2026-12-28) .mushaf-book MATCHES TWICE, so every presence check takes .first().
// The page carries the print's glyph layer and the text layer under it, and the
// engine keeps a measuring copy of the tree besides - two books in the DOM, one of
// them unpainted. Strict mode refuses the bare locator, and which copy is present at
// any given moment depends on the fit, which is why this failed on one line of the
// file and not the others.
const BOOK = '.mushaf-book';

const PX_SLACK = 1;
const expectSameGeometry = (actual, expected, label) =>
  expect(Math.abs(actual - expected), label).toBeLessThanOrEqual(PX_SLACK);

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/**
 * (2026-12-30) THE CHROME HAS TO BE ASKED FOR, AND THE LAYOUT DECIDES WHICH
 * CONTROL EXISTS.
 *
 * This file clicked `.mushaf-nav [data-action="mushaf-next"]` and the fullscreen
 * toggle without ever looking at what the reader has on screen. In the
 * fullscreen layout there is no `.mushaf-nav` at all - it is rendered only by
 * the windowed branch of mushafReader.js - and the fullscreen chrome fades out
 * after idle (`body.mushaf-fs-idle`), so the exit button resolves but is not
 * visible. Both clicks waited out the 60s test timeout on a control the app had
 * not drawn.
 *
 * A reader brings the chrome back with a pointer move (js/app/events.js binds
 * pointermove to resetFsControlsIdleTimer; the handle, a drag past the top and
 * the hardware back are the other routes). This does the same, and then the
 * click goes to whichever page-forward control the current layout renders.
 */
async function revealMushafChrome(page) {
  const fullscreen = await page.evaluate(() =>
    document.body.classList.contains('is-mushaf-fullscreen')
  );
  if (!fullscreen) return;
  await page.mouse.move(195, 420);
  await page.mouse.move(205, 430);
  await expect(page.locator('[data-fs-controls]')).toBeVisible({ timeout: 5000 });
}

/** The page-forward control the reader actually has, in either layout. */
const mushafNext = (page) => page.locator('[data-action="mushaf-next"]:visible').first();

/** The reader's route into the fullscreen layout, and a no-op if already there. */
async function ensureMushafFullscreen(page) {
  const fullscreen = await page.evaluate(() =>
    document.body.classList.contains('is-mushaf-fullscreen')
  );
  if (fullscreen) return;
  await page.locator('[data-action="mushaf-toggle-fullscreen"]:visible').first().click();
}

async function drag(page, client, points, { release = true } = {}) {
  const x = points[0];
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y: 360 }],
  });
  const samples = [];
  for (const next of points.slice(1)) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: next, y: 360 }],
    });
    await page.waitForTimeout(40);
    samples.push(
      await page.evaluate(() => {
        const box = (s) => {
          const el = document.querySelector(s);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x, width: r.width, page: el.dataset.page };
        };
        return {
          outgoing: box('.mushaf-drag-outgoing'),
          incoming: box('.mushaf-drag-incoming'),
          hash: location.hash,
        };
      })
    );
  }
  if (release) await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  return samples;
}

for (const lang of ['en', 'ar']) {
  test(`physical paper follows finger and commits exact adjacent pages (${lang})`, async ({
    page,
  }, testInfo) => {
    await installMushafKeyProbe(page);
    await page.addInitScript(
      (language) =>
        localStorage.setItem(
          'nurAlDhikr:v2:state',
          JSON.stringify({ settings: { language, themeMode: 'dark' } })
        ),
      lang
    );
    await page.goto('#/mushaf?page=4');
    await expect(page.locator('.mushaf-book').first()).toBeVisible({ timeout: 20000 });
    await page.evaluate(async () => {
      const { ensureMushafNavigationPages } = await import('/js/app/lazyData.js');
      await ensureMushafNavigationPages(3);
      await ensureMushafNavigationPages(5);
    });
    const client = await page.context().newCDPSession(page);
    const samples = await drag(page, client, [80, 100, 140, 180, 220], { release: false });
    samples.shift(); // Chromium first crosses its native touch slop before dispatching move.
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      expect(s.outgoing).toBeTruthy();
      expect(s.incoming.page).toBe('5');
      expectSameGeometry(s.outgoing.x - s.incoming.x, s.outgoing.width, 'pages meet at the seam');
      expect(s.hash).toContain('page=4');
      if (i) expect(s.outgoing.x).toBeGreaterThan(samples[i - 1].outgoing.x + 20);
    }
    await page.screenshot({ path: testInfo.outputPath(`mid-drag-${lang}.png`) });
    const before = samples.at(-1).outgoing.x;
    await page.evaluate(() => {
      window.__releaseFrames = [];
      const original = Element.prototype.animate;
      Element.prototype.animate = function (frames, options) {
        window.__releaseFrames.push(frames);
        return original.call(this, frames, options);
      };
    });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const frames = await page.evaluate(() => window.__releaseFrames);
    // (2026-12-30) The release starts where the paper was DRAWN, which is the
    // finger's own delta: paint() sets `g.offset = clamp(dx)` and draws the
    // outgoing surface at that offset, and finish() animates from `g.offset`.
    // The old expectation subtracted the 12px touch slop, which would have the
    // paper jump backwards at release - a jitter, not a decay. The slop decides
    // whether a drag starts at all (`Math.abs(dx) < 12` returns before
    // `g.dragging = true`); it never offsets the paint. Measured at 390x844:
    // finger 80 -> 220 draws outgoing.x 140 and animates from 140.
    expect(frames[0][0].transform).toBe(`translateX(${before}px)`);
    expect(frames[1][0].transform).toBe(`translateX(${before - samples.at(-1).outgoing.width}px)`);
    await expect(page).toHaveURL(/page=5/);
    await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
    const back = await drag(page, client, [280, 250, 210, 160]);
    expect(back.at(-1).incoming.page).toBe('4');
    await expect(page).toHaveURL(/page=4/);
    await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
    // Slow short pull cancels; reversal follows the actual finger, not its initial intent.
    await drag(page, client, [150, 165, 175]);
    await page.waitForTimeout(350);
    await expect(page).toHaveURL(/page=4/);
    const reversed = await drag(page, client, [180, 230, 200, 150, 100]);
    expect(reversed.at(-1).incoming.page).toBe('3');
    await expect(page).toHaveURL(/page=3/);
    await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/page=4/);
    await page.keyboard.press('ArrowRight');
    try {
      await expect(page).toHaveURL(/page=3/);
    } finally {
      // The probe answers the question a screenshot cannot: did the key arrive
      // and the route not move, or did the key never arrive? Prints on green
      // runs too, so a pass shows the latency the key had.
      await reportMushafKeyProbe(page, testInfo, `after-arrow-right-${lang}`);
    }
    await revealMushafChrome(page);
    await mushafNext(page).click();
    await expect(page).toHaveURL(/page=4/);
    await page.goto('#/mushaf?page=1');
    await expect(page.locator('.mushaf-book').first()).toBeVisible();
    await drag(page, client, [270, 230, 180, 120]);
    await page.waitForTimeout(350);
    await expect(page).toHaveURL(/page=1/);
    await page.goto('#/mushaf?page=604');
    await expect(page.locator('.mushaf-book').first()).toBeVisible();
    await drag(page, client, [80, 120, 170, 220]);
    await page.waitForTimeout(350);
    await expect(page).toHaveURL(/page=604/);
  });
}

for (const reduced of [true, false]) {
  test(`swipe cancellation and motion preference (${reduced ? 'reduced' : 'animated'})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.goto('#/mushaf?page=4');
    await expect(page.locator('.mushaf-book').first()).toBeVisible({ timeout: 20000 });
    await page.evaluate(async () => {
      const { ensureMushafNavigationPages } = await import('/js/app/lazyData.js');
      await ensureMushafNavigationPages(5);
    });
    const client = await page.context().newCDPSession(page);
    await drag(page, client, [80, 110, 150, 200]);
    await expect(page).toHaveURL(/page=5/);
    await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
    // A native cancellation is not a completed turn.
    await drag(page, client, [80, 110, 150, 200], { release: false });
    await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
    await expect(page).toHaveURL(/page=5/);
    // A route exit while a finger is down removes its temporary papers.
    await drag(page, client, [80, 110, 150, 200], { release: false });
    await page.evaluate(() => {
      location.hash = '#/home';
    });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page).toHaveURL(/home/);
    await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
    await expect(page.locator('body')).not.toHaveClass(/is-mushaf-dragging/);
  });
}

test('vertical scroll, pinch and animation-off preserve navigation', async ({ page }) => {
  await page.goto('#/mushaf?page=4');
  await expect(page.locator('.mushaf-book').first()).toBeVisible({ timeout: 20000 });
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: 180, y: 400 }],
  });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: 182, y: 330 }],
  });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page).toHaveURL(/page=4/);
  await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
  const scaleBefore = await page.evaluate(async () => {
    const { store } = await import('/js/core/state.js');
    return store.getState().settings.mushafPrefs.fontScale;
  });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: 130, y: 360 },
      { x: 230, y: 360 },
    ],
  });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: 120, y: 360 },
      { x: 240, y: 360 },
    ],
  });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: 110, y: 360 },
      { x: 250, y: 360 },
    ],
  });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page).toHaveURL(/page=4/);
  await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
  const scaleAfter = await page.evaluate(async () => {
    const { store } = await import('/js/core/state.js');
    return store.getState().settings.mushafPrefs.fontScale;
  });
  expect(scaleAfter).toBeGreaterThan(scaleBefore);
  await page.evaluate(async () => {
    const { store, actions } = await import('/js/core/state.js');
    store.dispatch(actions.updateMushafPrefs({ pageFlipAnimation: false }));
  });
  await drag(page, client, [80, 110, 150, 200]);
  await expect(page).toHaveURL(/page=5/);
  await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
});

test('a missing adjacent page never substitutes another page during drag', async ({ page }) => {
  await page.route('**/data/mushaf/5.json*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.abort();
  });
  await page.goto('#/mushaf?page=4');
  await expect(page.locator('.mushaf-book').first()).toBeVisible({ timeout: 20000 });
  const client = await page.context().newCDPSession(page);
  await drag(page, client, [80, 110, 150, 200]);
  await page.waitForTimeout(350);
  await expect(page).toHaveURL(/page=4/);
  await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
});

test('fullscreen paper follows the finger and rapid second gestures cannot double-commit', async ({
  page,
}, testInfo) => {
  await page.goto('#/mushaf?page=4');
  await expect(page.locator('.mushaf-book').first()).toBeVisible({ timeout: 20000 });
  // (2026-12-28) ARRIVING IS FULLSCREEN. This clicked the toggle to ENTER, but the
  // mushaf opens in fullscreen now, so the click would have left it - and it could not
  // be made at all: the chrome opens hidden (body.mushaf-fs-idle) and Playwright waits
  // out its timeout on a control that is not visible. The route is the entry.
  await expect(page.locator('body')).toHaveClass(/is-mushaf-fullscreen/);
  await page.evaluate(async () => {
    const { ensureMushafNavigationPages } = await import('/js/app/lazyData.js');
    await ensureMushafNavigationPages(5);
  });
  const client = await page.context().newCDPSession(page);
  const samples = await drag(page, client, [80, 110, 150, 200], { release: false });
  expect(samples.at(-1).incoming.page).toBe('5');
  await page.screenshot({ path: testInfo.outputPath('fullscreen-mid-drag.png') });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: 80, y: 360 }],
  });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: 200, y: 360 }],
  });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page).toHaveURL(/page=5/);
  await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
});

for (const language of ['en', 'ar']) {
  test(`fullscreen drag preserves fitted font, lines and vertical geometry (${language})`, async ({
    page,
  }, testInfo) => {
    await page.addInitScript(
      (lang) =>
        localStorage.setItem(
          'nurAlDhikr:v2:state',
          JSON.stringify({ settings: { language: lang, themeMode: 'dark' } })
        ),
      language
    );
    await page.goto('#/mushaf?page=4');
    await expect(page.locator('.mushaf-book').first()).toBeVisible({ timeout: 20000 });
    await ensureMushafFullscreen(page);
    await expect(page.locator('body')).toHaveClass(/is-mushaf-fullscreen/);
    await page.evaluate(async () => {
      await document.fonts.ready;
      const { ensureMushafNavigationPages } = await import('/js/app/lazyData.js');
      await ensureMushafNavigationPages(5);
      const { refreshMushafFit } = await import('/js/app/autoFit.js');
      refreshMushafFit();
    });
    const geometry = async (selector) =>
      page.locator(selector).evaluate((el) => {
        const text = el.querySelector('.mushaf-page__text');
        const r = text.getBoundingClientRect();
        // (2026-12-30) THE DRAWN ROW, not the block that holds it. The block's
        // font-size is what --mushaf-fit-scale moves, and on a revealed glyph
        // page nothing draws it: the rows are sized by --mushaf-glyph-size in
        // css (quran.css:4968), so four different scales leave the page
        // byte-identical. The font comparison below therefore reads the glyph
        // row - the thing a reader actually sees change size - and the block
        // font is kept only for the fallback, where it is the drawn thing.
        const glyphRow = text.querySelector('.mushaf-glyph-line');
        const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
        const tops = new Set();
        let node;
        while ((node = walker.nextNode())) {
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const rect of range.getClientRects())
            if (rect.width > 0) tops.add(Math.round(rect.top));
        }
        return {
          font: parseFloat(getComputedStyle(text).fontSize),
          drawnFont: glyphRow ? parseFloat(getComputedStyle(glyphRow).fontSize) : null,
          drawnWidth: glyphRow
            ? Math.round(glyphRow.getBoundingClientRect().width * 100) / 100
            : null,
          top: r.top,
          height: r.height,
          scroll: text.scrollHeight,
          lines: tops.size,
        };
      });
    // (2026-12-07) Wait for the fit to have COMMITTED, not for a clock. The fit
    // writes --mushaf-fit-scale and stamps wrap.dataset.mushafFit='committed'
    // (js/app/autoFit.js:152-156; the attribute itself is written at :156, and the
    // comment there is explicit that a non-empty var alone cannot tell a settled
    // fit from a measurement in progress), and
    // the drag clone copies the scale from the original wrap at drag start
    // (js/app/mushafSwipe.js:70-71). A read taken before the commit measures
    // 1.65rem with no scale - 26.4px at the suite's 16px root - while the clone
    // then carries the committed 17.9256px, and the difference is exactly the
    // 8.4744 that failed on main at 0d4632f (run 47714144604). The 450ms below
    // stays for the fullscreen entrance animation only; the fit is no longer on
    // a clock.
    await page.waitForFunction(
      () => !!document.querySelector('#main .mushaf-page-wrap[data-mushaf-fit="committed"]'),
      null,
      { timeout: 15000 }
    );
    await page.waitForTimeout(450); // Let the fullscreen entrance finish before measuring its fixed geometry.
    const before = await geometry('#main .mushaf-book');
    const client = await page.context().newCDPSession(page);
    await drag(page, client, [80, 110, 150, 200], { release: false });
    const outgoing = await geometry('.mushaf-drag-outgoing');
    const incoming = await geometry('.mushaf-drag-incoming');
    // `scroll` (scrollHeight) and the block `font` are both inert on a drawn page
    // and were removed rather than kept as decoration: the drawn row is the only
    // thing a reader can see change. `drawnFont` is --mushaf-glyph-size, a
    // constant, so it is documentation in the geometry object and not an
    // assertion - `drawnWidth` and `top` are the two that can fail.
    for (const key of ['top', 'height'])
      expectSameGeometry(outgoing[key], before[key], `outgoing ${key}`);
    expect(outgoing.lines, 'outgoing lines').toBe(before.lines);
    expect(outgoing.drawnWidth, 'outgoing drawn row width').toBeCloseTo(before.drawnWidth, 1);
    expect(incoming.scroll).toBeLessThanOrEqual(incoming.height + 1);
    await page.screenshot({ path: testInfo.outputPath(`fitted-mid-${language}.png`) });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page).toHaveURL(/page=5/);
    await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
    const settled = await geometry('#main .mushaf-book');
    for (const key of ['top', 'height'])
      expectSameGeometry(settled[key], incoming[key], `incoming/settled ${key}`);
    expect(settled.lines, 'incoming/settled lines').toBe(incoming.lines);
    // The page a reader sees must be the same page at the same drawn size on
    // both sides of the settle - that is what "nothing moves when the drag
    // ends" means, and it is the thing the block font-size only appeared to
    // measure.
    expect(settled.drawnWidth, 'incoming/settled drawn row width').toBeCloseTo(
      incoming.drawnWidth,
      1
    );
  });
}

for (const mode of ['windowed', 'manual', 'madinah']) {
  test(`drag retains paper context and scrolled geometry (${mode})`, async ({ page }, testInfo) => {
    await page.addInitScript(
      (paper) =>
        localStorage.setItem(
          'nurAlDhikr:v2:state',
          JSON.stringify({
            settings: {
              language: 'ar',
              themeMode: 'light',
              mushafPrefs: {
                paper,
                font: 'scheherazade',
                fontScale: 1.3,
                lineSpacing: 1.1,
                autoFit: false,
              },
            },
          })
        ),
      mode === 'madinah' ? 'madinah' : 'night'
    );
    await page.goto('#/mushaf?page=4');
    await expect(page.locator('.mushaf-book').first()).toBeVisible({ timeout: 20000 });
    if (mode === 'manual') {
      // (2026-12-28) THE TOGGLE HAS TO BE REVEALED BEFORE IT CAN BE CLICKED. The
      // mushaf opens in fullscreen with the chrome hidden (body.mushaf-fs-idle:
      // visibility:hidden on the control bar), so this click waited out its full
      // timeout and this mode never measured anything at all - a red that had not
      // run. A pointer moving over the page is the reader's route back.
      // The mushaf already opens in fullscreen, so the mode needs no entry at all:
      // the class is the entry. Clicking the toggle here LEFT fullscreen (measured:
      // body became "is-mushaf-view mushaf-fs-idle reader-fs-idle"), which is why
      // this branch used to sit out its timeout on a hidden control instead.
      await expect(page.locator('body')).toHaveClass(/is-mushaf-fullscreen/);
      await page.waitForTimeout(450);
    }
    await page.evaluate(async () => {
      await document.fonts.ready;
      const { ensureMushafNavigationPages } = await import('/js/app/lazyData.js');
      await ensureMushafNavigationPages(5);
      if (document.body.classList.contains('is-mushaf-fullscreen')) {
        const { refreshMushafFit } = await import('/js/app/autoFit.js');
        refreshMushafFit();
        document.querySelector('.mushaf-page__text').scrollTop = 90;
      } else window.scrollTo(0, 180);
    });
    const measure = async (selector) =>
      page.locator(selector).evaluate((el) => {
        const text = el.querySelector('.mushaf-page__text'),
          marker = el.querySelector('.mushaf-ayah__marker');
        const c = getComputedStyle(text),
          r = text.getBoundingClientRect();
        return {
          font: c.fontSize,
          spacing: c.wordSpacing,
          line: c.lineHeight,
          color: c.color,
          top: r.top,
          height: r.height,
          scroll: text.scrollTop,
          marker: getComputedStyle(marker).backgroundColor,
        };
      });
    // Measure the settled paper, not an intermediate fullscreen entrance frame.
    await page.evaluate(async () => {
      await Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => {}))
      );
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const before = await measure('#main .mushaf-book');
    const client = await page.context().newCDPSession(page);
    await drag(page, client, [80, 110, 150, 200], { release: false });
    const outgoing = await measure('.mushaf-drag-outgoing');
    const incoming = await measure('.mushaf-drag-incoming');
    for (const key of ['font', 'spacing', 'line', 'color', 'marker', 'scroll'])
      expect(outgoing[key], key).toBe(before[key]);
    expectSameGeometry(outgoing.top, before.top, 'outgoing top');
    expectSameGeometry(outgoing.height, before.height, 'outgoing height');
    await page.screenshot({ path: testInfo.outputPath(`context-${mode}.png`) });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page).toHaveURL(/page=5/);
    await expect(page.locator('.mushaf-drag-stage')).toHaveCount(0);
    const settled = await measure('#main .mushaf-book');
    for (const key of ['font', 'spacing', 'line', 'color', 'marker', 'height'])
      expect(settled[key], key).toBe(incoming[key]);
  });
}
