/**
 * mushaf-location-header.spec.js — the Mushaf header stays readable and its
 * controls stay hittable at every width and in both languages.
 *
 * The 44px control claim is a CSS-px property of the settled layout. This file
 * read it off `getBoundingClientRect()` while the view was still entering, and
 * on 2026-12-07 that went red twice with the same number and a different test
 * each time: "ar, 430px" once on the gate (run 47784496615) and "ar, 1280px"
 * once on a probe (run 47789022715), both `Expected: >= 44`,
 * `Received: 43.99999237060547`.
 *
 * What the numbers say:
 *
 *  - The shortfall is exactly 2^-17, ratio 0.999999827, and it appears only
 *    while `#main[data-view-enter]` is set. That attribute gates the `viewIn`
 *    entrance (assets/css/animations.css:20): the animation is translateY 6px
 *    to 0 over 280ms, and the attribute is held for VIEW_ENTER_MS = 350ms
 *    (js/app/renderer.js:325), so the window is 350ms and the animation inside
 *    it is 280ms.
 *  - In the probe run exactly one of the six tests had the attribute at the
 *    read, and that one failed; the other five read 44.000000 with an empty
 *    transform chain. `offsetHeight` was 44 in all six, including the failing
 *    one, so the layout box never changed.
 *  - A fractional ancestor translate alone is NOT sufficient: forcing
 *    `translateY(1.09733px)` and running a live 300ms transform animation both
 *    read exactly 44.000000 on a local runner across 40 sampled frames. The
 *    shortfall has only ever been observed on the CI runner.
 *  - The best explanation is float precision through the composited layer the
 *    animation promotes: the rect loses 2^-17, the layout height does not. That
 *    is an inference from the numbers, not a measured internal, and this file
 *    does not depend on it being right.
 *
 * So the fix is the clock, not the claim: `settleEntrance` (tests/e2e/_geometry.js)
 * waits for the entrance window to close and asserts that it did, and the
 * assertion runs on the settled rect. A settled rect is exact - 44.000000 in
 * every settled read on the probe run and locally - and it holds the claim at
 * its real value: at `--touch-target: 43.6px` it reads 43.5938 and fails.
 * `offsetWidth` / `offsetHeight` are printed as evidence rather than asserted
 * on, because they round to integers and read 44 at 43.6px, so they cannot
 * distinguish a control a hair under the floor from one on it.
 *
 * Rule for every geometry spec: no geometry assertion inside the
 * `data-view-enter` window. The wait costs at most the attribute's 350ms
 * lifetime, and usually nothing, because boot and `fonts.ready` outlast it.
 */
import { test, expect } from './fixtures.js';

import { settleEntrance } from './_geometry.js';

for (const width of [390, 430, 1280]) {
  for (const lang of ['en', 'ar']) {
    test(`Mushaf location and controls stay readable (${lang}, ${width}px) @geometry`, async ({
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
              // Evidence, not the claim: offsetWidth/offsetHeight round to
              // integers (44 at --touch-target: 43.6px), so they cannot tell a
              // control just under the floor from one on it. Printed so a
              // future failure can separate a layout change from a transform
              // artefact in one look.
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
        expect(control.width, evidence).toBeGreaterThanOrEqual(44);
        expect(control.height, evidence).toBeGreaterThanOrEqual(44);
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
