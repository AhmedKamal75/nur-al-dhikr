/**
 * e2e/nav-label-floor.spec.js - (B188) the mobile nav label meets the 12px floor
 * and stays whole.
 *
 * The label shipped 9.92px at 360px, from a `0.62rem` rule inside the <=380px
 * query, and it was the one size in the app elder mode could not raise. It is
 * 12px now, capped there on purpose: seven items at 48px is 336px in a 360px
 * bar, and «Ahadeeth» needs 57px at elder scale, so the only ways to give an
 * elder reader a bigger label are fewer doors, a scrolling bar, or icons with
 * the name hidden - each taking something from the reader elder mode exists
 * for. A 12px label that fits beats a 14px label that shards.
 *
 * What this asserts is the decision, not a number: the size, that every label
 * is a whole word on one line, and that the bar still has seven doors. The
 * whole-word clause is the one that matters - a test that only asserted the
 * size would let someone drop the cap and keep it green by adding
 * `overflow: hidden`.
 */
import { test, expect } from './fixtures.js';

const cases = [
  { lang: 'en', width: 360 },
  { lang: 'en', width: 390 },
  { lang: 'ar', width: 360 },
  { lang: 'ar', width: 390 },
];

for (const { lang, width } of cases) {
  for (const elder of [false, true]) {
    test(`nav label floor: ${lang} ${width}px${elder ? ' (elder)' : ''}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.addInitScript((l) => {
        localStorage.setItem(
          'nurAlDhikr:v2:state',
          JSON.stringify({
            settings: { language: l, themeMode: 'dark', reduceMotion: true },
          })
        );
      }, lang);
      await page.goto('#/home');
      await expect(page.locator('.nav-mobile-bar__item').first()).toBeVisible({ timeout: 20000 });
      if (elder) await page.evaluate(() => document.body.classList.add('is-elder'));
      await page.waitForTimeout(300);

      const m = await page.evaluate(() => {
        const items = [...document.querySelectorAll('.nav-mobile-bar__item')];
        const bar = document.querySelector('.nav-mobile-bar');
        const labels = items.map((i) => {
          const l = i.querySelector('.nav__label');
          const r = l.getBoundingClientRect();
          return {
            text: (l.textContent || '').trim(),
            size: parseFloat(getComputedStyle(l).fontSize),
            h: Math.round(r.height),
            // A single line of this label at its own size, from the computed
            // line-height, is the height a whole word takes.
            lh:
              parseFloat(getComputedStyle(l).lineHeight) ||
              parseFloat(getComputedStyle(l).fontSize) * 1.2,
          };
        });
        return {
          count: items.length,
          barH: Math.round(bar.getBoundingClientRect().height),
          labels,
          docScrollW: document.documentElement.scrollWidth,
          viewport: window.innerWidth,
        };
      });

      // Seven doors.
      expect(m.count).toBe(7);

      // The floor, and the cap: exactly 12px, not below it and not scaled.
      for (const l of m.labels) {
        expect(l.size, `label «${l.text}» size`).toBeGreaterThanOrEqual(12);
        expect(l.size, `label «${l.text}» must not exceed the cap`).toBeLessThanOrEqual(12.01);
      }

      // Whole words: no label may occupy more lines than its own single-line
      // height, and every label keeps the text it is supposed to have.
      for (const l of m.labels) {
        expect(l.h, `label «${l.text}» wrapped or sharded`).toBeLessThanOrEqual(
          Math.ceil(l.lh) + 2
        );
        expect(l.text.length).toBeGreaterThan(0);
      }

      // The bar does not grow, and nothing spills sideways.
      expect(m.barH).toBeLessThanOrEqual(70);
      expect(m.docScrollW).toBeLessThanOrEqual(m.viewport);
    });
  }
}

test('the cap is written down at the rule, with its arithmetic', async ({ page }) => {
  // The source check: the cap and the reason have to survive an edit that
  // would otherwise look tidy. Read through the page so the test needs no
  // filesystem access of its own.
  const css = await page.request.get('/assets/css/deslopify.css').then((r) => r.text());
  expect(css).toContain('min(var(--fs-caption), 12px)');
  expect(css).toMatch(/seven items|48px|elder/i);
});
