/**
 * strip-layout.spec.js — the strip must not cost the page its width (B133)
 *
 * The strip is mounted as `#app`'s FIRST child (js/ui/staleBanner.js:113).
 * Below 960px that is a column, so the strip is a band above the page and
 * nothing else changes. From 960px up `#app` is a ROW, and until v5.17.240 the
 * strip became a flex item competing for the width: it sized to its own
 * max-content (719px at 1024, 1118px at 1440 for the stale strip) and `#main`
 * (`flex:1`, basis 0) was squeezed to 41px at 1024 and 58px at 1440, so every
 * view behind any strip collapsed to zero width. Nothing overflowed, so no
 * existing probe caught it: document slack stayed 0 the whole time.
 *
 * Two invariants, in every mode, at every viewport the matrix runs:
 *
 * 1. `#main` keeps the width it has with no strip at all. This is the bug
 *    itself, and it is measured against the same page rather than a constant.
 * 2. The strip's box is its CONTENT's height, not the height of the flex line
 *    it happens to sit on. On the broken tree the strip was 4846px tall at
 *    1024 - the row's height - while its content was 69px, which is what a
 *    two-rule flex fix would bring straight back. Measured by moving the strip
 *    to `body` for one synchronous read and back: same element, same CSS, no
 *    flex parent, so the difference can only be the container.
 *
 * And, where the chrome is fixed, that the strip is neither under the topbar
 * nor behind the rail.
 */
import { test, expect } from '@playwright/test';

const MODES = ['stale', 'failed', 'recovery', 'future', 'parse', 'compact'];

/** Everything the assertions need, measured in one round trip. */
function probe(mode) {
  const mod = globalThis.__stripModule;
  mod.removeStaleBanner();
  mod.mountStaleBanner({ mode, lang: 'en' });
  const main = document.getElementById('main');
  const strip = document.getElementById('stale-banner');
  const topbar = document.getElementById('topbar');
  const rail = document.getElementById('bottomnav');
  const doc = document.documentElement;
  const rect = (el) => el.getBoundingClientRect();
  const inPlace = rect(strip).height;
  // The same element with the same CSS, one move away from the flex row. Two
  // synchronous DOM operations, so nothing is painted in between.
  const parent = strip.parentElement;
  const next = strip.nextSibling;
  document.body.insertBefore(strip, document.body.firstChild);
  const contentSized = rect(strip).height;
  parent.insertBefore(strip, next);
  const topbarStyle = getComputedStyle(topbar);
  const railStyle = getComputedStyle(rail);
  return {
    main: {
      left: Math.round(rect(main).left),
      width: Math.round(rect(main).width),
    },
    strip: {
      top: Math.round(rect(strip).top),
      left: Math.round(rect(strip).left),
      width: Math.round(rect(strip).width),
      height: Math.round(inPlace),
    },
    contentSized: Math.round(contentSized),
    topbar: { position: topbarStyle.position, bottom: Math.round(rect(topbar).bottom) },
    rail: {
      position: railStyle.position,
      right: Math.round(rect(rail).right),
      width: Math.round(rect(rail).width),
    },
    viewport: doc.clientWidth,
    slack: doc.scrollWidth - doc.clientWidth,
  };
}

test.describe('B133: the strip costs the page nothing', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/#/home');
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    );
    // The app's own strip module, so the mount is the one the app performs.
    await page.evaluate(async () => {
      globalThis.__stripModule = await import('/js/ui/staleBanner.js');
    });
  });

  for (const mode of MODES) {
    test(`a ${mode} strip leaves #main at its no-strip width and its own height`, async ({
      page,
    }) => {
      const baseline = await page.evaluate(() =>
        Math.round(document.getElementById('main').getBoundingClientRect().width)
      );
      const m = await page.evaluate(probe, mode);

      expect(m.main.width, `B133: a ${mode} strip squeezed #main from ${baseline}px`).toBe(
        baseline
      );
      expect(
        m.strip.height,
        `B133: the ${mode} strip is ${m.strip.height}px tall where its content is ${m.contentSized}px`
      ).toBeLessThanOrEqual(m.contentSized + 2);
      expect(m.slack, `B133: a ${mode} strip introduced horizontal overflow`).toBe(0);

      if (m.topbar.position === 'fixed' || m.topbar.position === 'absolute') {
        expect(
          m.strip.top,
          `B133: the ${mode} strip starts at ${m.strip.top}px, under the fixed topbar`
        ).toBeGreaterThanOrEqual(m.topbar.bottom - 1);
      }
      // The strip shares the content column with #main exactly: same inline
      // start, same width. This is what catches a rail whose width changed
      // under it (the collapsed rail is 84px, not 264) and an inline-axis
      // property that resolved the wrong way in RTL. "strip starts after the
      // rail" would pass while the strip hung 180px inside the page.
      expect(
        m.strip.left,
        `B133: the ${mode} strip starts at ${m.strip.left}px where #main starts at ${m.main.left}px`
      ).toBe(m.main.left);
      expect(
        m.strip.width,
        `B133: the ${mode} strip is ${m.strip.width}px wide where #main is ${m.main.width}px`
      ).toBe(m.main.width);
    });
  }

  /**
   * The rail collapses from 264px to 84px and #main follows it
   * (layout.css:439). The strip has to follow too, or the band stays where the
   * expanded rail put it and hangs 180px inside the page. Equality with #main
   * is the assertion that catches it, but only if the rail is actually
   * collapsed when it is measured, which is why this case exists.
   */
  test("with the rail collapsed the strip still shares #main's column", async ({ page }) => {
    const sideRail = await page.evaluate(() => {
      const r = document.getElementById('bottomnav').getBoundingClientRect();
      return r.width < window.innerWidth / 2;
    });
    test.skip(!sideRail, 'below the 960px breakpoint the rail is a bottom bar, not a column');
    const toggled = await page.evaluate(() => {
      const btn = document.querySelector('[data-action="nav-toggle"]');
      if (!btn) return false;
      if (document.documentElement.getAttribute('data-nav-collapsed') !== 'true') btn.click();
      return true;
    });
    expect(toggled, 'the shell must expose its rail toggle').toBe(true);
    // The rail's margin animates; measure the settled layout, not the tween.
    await page.waitForTimeout(700);
    const m = await page.evaluate(probe, 'stale');
    expect(
      m.rail.width,
      'the rail must actually be collapsed for this assertion to bite'
    ).toBeLessThan(200);
    expect(m.strip.left, `B133: collapsed, the strip starts at ${m.strip.left}px`).toBe(
      m.main.left
    );
    expect(m.strip.width, `B133: collapsed, the strip is ${m.strip.width}px wide`).toBe(
      m.main.width
    );
  });

  /**
   * A page shorter than the viewport is where `align-content: flex-start` is
   * load-bearing: without it the strip's flex line absorbs the page's free
   * space and the band grows from 69px to 103px. #/home is taller than the
   * viewport at every width, so the mode loop above cannot see that.
   */
  for (const mode of ['stale', 'future']) {
    test(`a ${mode} strip on a page shorter than the viewport keeps its content height`, async ({
      page,
    }) => {
      await page.goto('/#/my-notes');
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      );
      const m = await page.evaluate(probe, mode);
      const freeSpace = await page.evaluate(
        () => document.documentElement.clientHeight - document.documentElement.scrollHeight
      );
      expect(
        m.strip.height,
        `B133: with ${freeSpace}px of free space under a short page, the ${mode} strip is ` +
          `${m.strip.height}px tall where its content is ${m.contentSized}px`
      ).toBeLessThanOrEqual(m.contentSized + 2);
    });
  }
});
