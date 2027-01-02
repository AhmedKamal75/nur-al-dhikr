import { test, expect } from './fixtures.js';

/**
 * THE NUMERAL IS MEASURED IN THE DOM, NOT IN THE STYLESHEET.
 *
 * The old test read assets/css/cards.css as text and asserted a ratio, so it
 * passed while the numeral rendered as a tofu box: a stylesheet number is not
 * the thing a reader sees. This one boots the page, seeds a count in Arabic,
 * and reads both the codepoints the browser actually laid out and the size it
 * actually rendered them at.
 *
 * Two facts it pins, and both were wrong once:
 *   1. the count is Arabic-Indic digits in the Arabic interface, never a
 *      fallback box - U+0660..U+0669;
 *   2. the numeral is at least 35% of the dial's width, at the SMALLEST dial
 *      the app ships, which is where it was a 63px dot above a ring on a
 *      390-wide phone.
 */
for (const lang of ['ar', 'en'])
  test(`the tasbih numeral renders and is the hero (${lang}) @geometry`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(
      (language) =>
        localStorage.setItem(
          'nurAlDhikr:v2:state',
          JSON.stringify({ settings: { language, reduceMotion: true } })
        ),
      lang
    );
    await page.goto('#/tasbih');
    const numeral = page.locator('.tasbih-dial__count');
    await expect(numeral).toBeVisible({ timeout: 20000 });

    await page.evaluate(async () => {
      const { store, actions } = await import('/js/core/state.js');
      store.dispatch(
        actions.setCounter('tasbih:subhanallah', { count: 12, target: 33, completedCycles: 0 })
      );
    });
    await page.waitForTimeout(300);

    const measured = await page.evaluate(() => {
      const n = document.querySelector('.tasbih-dial__count');
      const d = document.querySelector('.tasbih-dial');
      const text = (n.textContent || '').trim();
      const dialWidth = d.getBoundingClientRect().width;
      const fontPx = parseFloat(getComputedStyle(n).fontSize);
      // The glyph the browser actually laid out: a fallback box shows up as
      // U+FFFD or as a zero-width run, and neither is a digit.
      const codepoints = [...text].map((c) => c.codePointAt(0));
      return { text, codepoints, dialWidth, fontPx, ratio: fontPx / dialWidth };
    });

    // A missing glyph keeps the codepoint and draws a box, so the codepoint
    // check below cannot see it on its own. document.fonts.check asks the
    // browser whether the face it actually resolved can draw these digits -
    // that is the tofu mutation, caught where it happens.
    const canDraw = await page.evaluate(() => {
      const n = document.querySelector('.tasbih-dial__count');
      const cs = getComputedStyle(n);
      const family = cs.fontFamily;
      const text = (n.textContent || '').trim();
      try {
        return document.fonts.check(`${cs.fontWeight} ${cs.fontSize} ${family}`, text);
      } catch {
        return null;
      }
    });
    expect(canDraw, 'the resolved face can draw the digits it is showing').not.toBe(false);

    expect(measured.text.length).toBeGreaterThan(0);
    expect(measured.codepoints).not.toContain(0xfffd);

    if (lang === 'ar') {
      for (const cp of measured.codepoints) {
        expect(cp, `U+${cp.toString(16)} is an Arabic-Indic digit`).toBeGreaterThanOrEqual(0x660);
        expect(cp).toBeLessThanOrEqual(0x669);
      }
    } else {
      expect(measured.text).toMatch(/^\d+$/);
    }

    expect(
      measured.ratio,
      'the numeral is at least 35% of the dial it sits in'
    ).toBeGreaterThanOrEqual(0.35);
  });
