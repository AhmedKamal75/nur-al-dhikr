/**
 * mushaf-location-header.spec.js — the Mushaf header stays readable and its
 * controls stay hittable at every width and in both languages.
 *
 * The 44px control claim is a CSS-px property of the layout box, and this file
 * used to read it off `getBoundingClientRect()`. That measured the transformed
 * rect instead, and on 2026-12-07 the gate went red twice on it with the same
 * number and a different test each time: "ar, 430px" in run 47784496615 and
 * "ar, 1280px" in probe run 47789022715, both `Expected: >= 44`,
 * `Received: 43.99999237060547`, on a spec whose only difference was which
 * test happened to read inside the view entrance window.
 *
 * What the numbers say, and what they do not:
 *
 *  - The shortfall is exactly 2^-17 and the ratio is 0.999999827. It appears
 *    only while `#main[data-view-enter]` is set, which runs `viewIn`
 *    (assets/css/animations.css:20): translateY 6px to 0 over 280ms, with the
 *    attribute held for VIEW_ENTER_MS = 350ms (js/app/renderer.js:325). In
 *    probe run 47789022715 exactly one of the six tests had the attribute at
 *    the read, and that one failed; the other five read 44.000000 with an
 *    empty transform chain. `offsetHeight` was 44 in all six, including the
 *    failing one, so the layout box never changed.
 *  - A fractional ancestor translate alone is NOT sufficient: forcing
 *    `translateY(1.09733px)` and a live 300ms transform animation on a local
 *    runner both read exactly 44.000000 across 40 sampled frames. The
 *    shortfall has only ever been observed on the CI runner.
 *  - The best explanation is float precision through the composited layer the
 *    animation promotes: the rect loses 2^-17, the layout height does not.
 *    That is an inference from the numbers, not a measured internal, and this
 *    file does not depend on it being right.
 *
 * So the instrument changed rather than the claim: the minimum touch target is
 * measured on the untransformed box (`offsetWidth` / `offsetHeight`), and no
 * geometry is read at all until the entrance window has closed, asserted
 * rather than assumed. The 44 CSS px claim is unchanged.
 *
 * The rule this file follows, and the one every other geometry spec should:
 * no geometry assertion inside the `data-view-enter` window. Waiting costs
 * 350ms and takes a clock out of the measurement.
 */
import { test, expect } from '@playwright/test';

/**
 * Geometry may only be read once the view entrance has finished: while
 * `#main[data-view-enter]` is set the view carries an animated transform, and a
 * rect read through that composited layer came back 2^-17 short on CI. Waiting
 * is the fix; asserting that we waited is what keeps it from silently becoming
 * a flake again if a future change removes the wait.
 */
async function settleEntrance(page) {
  await page.waitForFunction(
    () => !document.querySelector('#main')?.hasAttribute('data-view-enter'),
    null,
    { timeout: 5000 }
  );
  const stillEntering = await page.evaluate(
    () => document.querySelector('#main')?.hasAttribute('data-view-enter') ?? null
  );
  expect(stillEntering, 'the view entrance must have finished before geometry is read').toBe(false);
}

for (const width of [390, 430, 1280]) {
  for (const lang of ['en', 'ar']) {
    test(`Mushaf location and controls stay readable (${lang}, ${width}px)`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript((language) => {
        localStorage.setItem(
          'nurAlDhikr:v2:state',
          JSON.stringify({ settings: { language, themeMode: 'dark' } })
        );
      }, lang);
      await page.goto('#/mushaf?page=561');
      const title = page.locator('.mushaf-topbar__title');
      await expect(title).toBeVisible({ timeout: 20000 });
      await page.evaluate(() => document.fonts.ready);
      await settleEntrance(page);
      const measured = await title.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const header = el.closest('header').getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(el);
        // (v5.17.230) A 43.99999237060547 height was reported once in CI with no
        // reproduction locally. That value is 44 minus 2^-17, the signature of a
        // scale a hair under 1 rather than of a fractional layout, so a failure
        // must carry the scale evidence instead of only the number: the ratio of
        // rect height to computed height, and every ancestor that applies a
        // transform, zoom or the mushaf fit scale.
        const scaleEvidence = (node) => {
          const cs = getComputedStyle(node);
          const rect = node.getBoundingClientRect();
          const chain = [];
          let n = node;
          while (n && n !== document.documentElement.parentElement) {
            const s = getComputedStyle(n);
            const r = n.getBoundingClientRect();
            const fitVar = s.getPropertyValue('--mushaf-fit-scale').trim();
            const fitAttr = n.getAttribute('data-mushaf-fit');
            if (s.transform !== 'none' || s.zoom !== '1' || fitVar || fitAttr) {
              chain.push({
                el:
                  n.tagName.toLowerCase() +
                  (n.className ? '.' + String(n.className).split(' ').slice(0, 2).join('.') : ''),
                transform: s.transform,
                zoom: s.zoom,
                width: s.width,
                height: s.height,
                rectWidth: +r.width.toFixed(4),
                rectHeight: +r.height.toFixed(4),
                fitScaleVar: fitVar || null,
                fitAttr: fitAttr || null,
              });
            }
            n = n.parentElement;
          }
          const cssHeight = parseFloat(cs.height);
          return {
            rectHeight: +rect.height.toFixed(6),
            cssHeight,
            ratio: cssHeight ? +(rect.height / cssHeight).toFixed(9) : null,
            scaleChain: chain,
            rootFitScale:
              getComputedStyle(document.documentElement)
                .getPropertyValue('--mushaf-fit-scale')
                .trim() || null,
            rootFitAttr: document.documentElement.getAttribute('data-mushaf-fit'),
          };
        };
        return {
          clipped: el.scrollWidth > el.clientWidth + 1,
          textFits: [...range.getClientRects()].every(
            (r) => r.left >= box.left - 1 && r.right <= box.right + 1
          ),
          headerFits: header.left >= 0 && header.right <= innerWidth,
          controls: [...el.closest('header').querySelectorAll('.icon-btn')].map((button) => {
            const r = button.getBoundingClientRect();
            return {
              label: button.getAttribute('aria-label'),
              width: r.width,
              height: r.height,
              // The claim is a CSS-px property of the layout box; the rect is
              // kept only for on-screen placement (left/right/separate).
              offsetWidth: button.offsetWidth,
              offsetHeight: button.offsetHeight,
              separate: r.top >= box.bottom - 1 || r.bottom <= box.top + 1,
              left: r.left,
              right: r.right,
              scale: scaleEvidence(button),
            };
          }),
        };
      });
      expect(measured.clipped).toBe(false);
      expect(measured.textFits).toBe(true);
      expect(measured.headerFits).toBe(true);
      expect(measured.controls).toHaveLength(6);
      for (const control of measured.controls) {
        const evidence = `${control.label}: ${JSON.stringify(control.scale)}`;
        expect(control.label).toBeTruthy();
        expect(control.offsetWidth, evidence).toBeGreaterThanOrEqual(44);
        expect(control.offsetHeight, evidence).toBeGreaterThanOrEqual(44);
        expect(control.left).toBeGreaterThanOrEqual(0);
        expect(control.right).toBeLessThanOrEqual(width);
        if (width <= 560) expect(control.separate).toBe(true);
      }
      for (let i = 1; i < measured.controls.length; i++) {
        const a = measured.controls[i - 1];
        const b = measured.controls[i];
        expect(lang === 'ar' ? b.right <= a.left + 1 : a.right <= b.left + 1).toBe(true);
      }
      await page.screenshot({ path: testInfo.outputPath(`location-${lang}-${width}.png`) });
    });
  }
}
