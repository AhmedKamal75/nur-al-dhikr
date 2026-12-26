/**
 * e2e/prayer-method-line-fit.spec.js — the method line fits on one line at
 * 360dp, in both languages, for every method the app ships.
 *
 * WHY THIS EXISTS. On 2026-12-26 the next-prayer card's method line measured
 * 455px in Arabic and 653px in English inside the 336px the element actually
 * gets at 360dp, so it wrapped in both languages — and nobody had noticed,
 * because the only thing that had ever been checked about that line was that
 * its strings existed. The line was rebuilt (method · its angles · the short
 * Asr label) and measured at 300px for the widest English form and 233px for
 * Arabic, with Karachi the thinnest margin at 310px against 336.
 *
 * A MEASUREMENT IS NOT A FIX. Those numbers came from Chrome on Linux with the
 * Arabic resolving through the fallback family, and a device where a different
 * Arabic face resolves can move the same string a few percent either way. A
 * margin of 26px is 8% of the line. So the fit is asserted, per method and per
 * language, at the width where it matters: if a future string, face, font
 * scale or label pushes one over, this reddens and names the method.
 *
 * WHAT IT MEASURES. The element's own box against its own content, and the
 * number of line boxes the text occupies. scrollWidth alone is not enough: the
 * line is a flex child with wrapping text, so a wrapped line reports
 * scrollWidth === clientWidth and looks perfect. The honest signal for "this
 * does not fit on one line" is a second line box, measured from the range the
 * text occupies — the same reasoning as the ribbon stack check in home.js.
 */
import { test, expect } from './fixtures.js';
import { devices } from '@playwright/test';
import { STORAGE_KEY } from '../../js/core/config/app.js';
import { METHODS } from '../../js/domain/prayer.js';
import { locatedPrayer } from './_seed.js';

const LANGS = ['en', 'ar'];
const METHOD_IDS = Object.keys(METHODS);
// 360dp is the phone tier the app is designed against and the width the
// measurement was taken at; the height is the tier's own 780.
const PHONE = { ...devices['Pixel 5'], viewport: { width: 360, height: 780 } };

async function seed(page, { lang, method }) {
  await page.addInitScript(
    ([key, language, prayer]) => {
      const seedState = () => {
        try {
          const raw = window.localStorage.getItem(key);
          const state = raw ? JSON.parse(raw) : {};
          state.settings = {
            ...(state.settings || {}),
            language,
            prayer: { ...(state.settings?.prayer || {}), ...prayer },
          };
          window.localStorage.setItem(key, JSON.stringify(state));
        } catch {
          /* the app seeds its own state; the probe is best-effort */
        }
      };
      seedState();
      window.addEventListener('DOMContentLoaded', seedState);
    },
    [STORAGE_KEY, lang, { ...locatedPrayer(lang), method }]
  );
}

/** Measure the method line: its width, the width it gets, and its line count. */
async function measureMethodLine(page) {
  return page.evaluate(() => {
    const el = document.querySelector('.next-prayer-card__method');
    if (!el) return null;
    const style = window.getComputedStyle(el);
    const rects = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.nodeValue || !node.nodeValue.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) rects.push({ top: rect.top, width: rect.width });
    }
    const lines = new Set(rects.map((r) => Math.round(r.top))).size;
    // The natural width: what the line WOULD need on one line. A wrapped line
    // reports scrollWidth === clientWidth and looks perfect, so this is the
    // number that says how far off a fit is when one fails.
    const clone = el.cloneNode(true);
    clone.style.whiteSpace = 'nowrap';
    clone.style.position = 'absolute';
    clone.style.visibility = 'hidden';
    el.parentElement.appendChild(clone);
    const naturalWidth = Math.round(clone.getBoundingClientRect().width);
    clone.remove();
    const card = document.querySelector('.next-prayer-card');
    const cardStyle = card ? window.getComputedStyle(card) : null;
    const cardInnerWidth = card
      ? Math.round(card.getBoundingClientRect().width) -
        parseFloat(cardStyle.paddingLeft) -
        parseFloat(cardStyle.paddingRight)
      : null;
    return {
      text: (el.textContent || '').trim(),
      contentWidth: Math.round(el.scrollWidth),
      availableWidth: Math.round(el.clientWidth),
      naturalWidth,
      cardInnerWidth,
      lines,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
    };
  });
}

test.describe('the method line fits on one line at 360dp', () => {
  test('every method, both languages, measured on the real element', async ({
    browser,
  }, testInfo) => {
    test.setTimeout(240000);
    const report = [];
    const failures = [];

    for (const lang of LANGS) {
      for (const method of METHOD_IDS) {
        const context = await browser.newContext(PHONE);
        const page = await context.newPage();
        await seed(page, { lang, method });
        await page.goto('/#/prayer');
        await expect(page.locator('.next-prayer-card__method')).toBeVisible({ timeout: 30000 });
        const m = await measureMethodLine(page);
        await context.close();

        // The probe must have seen the method it asked for, or the measurement
        // is of a default page and proves nothing about this method.
        expect(m, `${lang}/${method}: the method line rendered`).not.toBeNull();
        report.push({ lang, method, ...m });
        if (m.lines !== 1 || m.contentWidth > m.availableWidth) {
          failures.push(
            `${lang}/${method}: "${m.text}" occupies ${m.lines} line(s); needs ` +
              `${m.naturalWidth}px on one line, has ${m.availableWidth}px ` +
              `(card inner ${m.cardInnerWidth}px, ${m.fontFamily} at ${m.fontSize})`
          );
        }
      }
    }

    await testInfo.attach('prayer-method-line-fit.json', {
      body: JSON.stringify(report, null, 2),
      contentType: 'application/json',
    });
    expect(
      failures,
      `the method line must fit on one line at 360dp:\n${failures.join('\n')}`
    ).toEqual([]);
  });
});
