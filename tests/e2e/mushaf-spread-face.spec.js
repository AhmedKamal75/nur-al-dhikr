/**
 * e2e/mushaf-spread-face.spec.js — (5.17.378) ONE FACE FOR A SPREAD.
 *
 * Found on the live release by the competitive watch at 1280x900 in two-page
 * mode: page 299 drew the print's letterforms while its facing page 300 drew
 * the text fallback, in the same spread at the same moment, and the 2% type
 * difference it measured was the symptom rather than a rounding error.
 *
 * The rule this pins: on a spread the two pages reveal together or neither
 * does. One page in the print's face and the other in the text renderer is the
 * fault, and it is visible exactly where a reader has two pages to compare.
 *
 * What counts as a pass, per page on screen:
 *   - revealed: the glyph host is shown and the text page hidden;
 *   - waiting: neither revealed nor failed yet (a pending page);
 *   - failed: the host recorded a reason and the text page is shown.
 * A pass is: no page revealed while another is waiting or failed, and the two
 * revealed pages carry the same computed type size.
 */
import { test, expect } from './fixtures.js';

const SPREAD_VIEWPORT = { width: 1280, height: 900 };

const pagesOf = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.mushaf-page')].map((el) => {
      const host = el.querySelector('.mushaf-glyph-host');
      const root = el.querySelector('.mushaf-lines--glyph');
      const text = host && host.nextElementSibling;
      // (2026-12-29) THE SIZE THAT MATTERS IS THE GLYPH'S, not the container's.
      // The container inherits the page's text type, which is fitted per page and
      // is hidden the moment the glyph page reveals - comparing that measured the
      // text renderer, not what a reader sees. The glyph line carries
      // font-size: var(--mushaf-glyph-size), which is the type on the page.
      const line = root ? root.querySelector('.mushaf-glyph-line') : null;
      return {
        page: (el.querySelector('.mushaf-page__strip-page') || el).textContent.trim(),
        hasHost: !!host,
        revealed: !!host && host.dataset.revealed === '1',
        failed: !!host && !!host.dataset.glyphFallback,
        pending: !!el.dataset.glyphPending,
        textShown: text ? !text.hidden : false,
        size: line
          ? getComputedStyle(line).fontSize
          : root
            ? getComputedStyle(root).fontSize
            : null,
        glyphVar: root
          ? getComputedStyle(root).getPropertyValue('--mushaf-glyph-size').trim()
          : null,
        textSize: root ? getComputedStyle(root).fontSize : null,
      };
    })
  );

test.use({ viewport: SPREAD_VIEWPORT });

test('two facing pages never show one face each', async ({ page }) => {
  // (2026-12-29) A SIGNAL, NOT A SLEEP. The first version slept six seconds and
  // timed out in CI at thirty: the app's cold boot is a couple of hundred module
  // requests, so the sleep was a coin flip and the spec could not tell a pass
  // from a slow runner. The reveal decision is the thing this spec is about, so
  // it is also the thing to wait for: every page on screen has either revealed,
  // recorded a reason it could not, or said it is still waiting. A spread left
  // with one page revealed and one still waiting satisfies this wait at once and
  // is then caught by the assertion below - the wait must not hide the fault.
  test.setTimeout(120000);
  await page.goto('/#/mushaf?page=299', { waitUntil: 'load' });
  await page.waitForFunction(
    () => {
      const pages = [...document.querySelectorAll('.mushaf-page')];
      if (!pages.length) return false;
      return pages.every((el) => {
        const host = el.querySelector('.mushaf-glyph-host');
        if (!host) return false;
        return (
          host.dataset.revealed === '1' ||
          !!host.dataset.glyphFallback ||
          el.dataset.glyphPending === '1'
        );
      });
    },
    null,
    { timeout: 45000 }
  );

  const pages = await pagesOf(page);
  expect(pages.length, 'the spread renders two pages').toBe(2);

  const revealed = pages.filter((p) => p.revealed);
  const waiting = pages.filter((p) => !p.revealed && !p.failed);
  const failed = pages.filter((p) => p.failed);

  // The fault: one page in the print's face while the other is still arriving.
  expect(
    revealed.length === 1 && waiting.length === 1,
    `one page revealed while its facing page waits: ${JSON.stringify(pages)}`
  ).toBe(false);

  // And when both are revealed they are the same type, not two renderers.
  if (revealed.length === 2) {
    const sizes = new Set(revealed.map((p) => p.size));
    expect(sizes.size, `two faces on one spread: ${JSON.stringify(pages)}`).toBe(1);
  }

  // Whatever the outcome, every page shows something: never a hole.
  for (const p of pages) {
    expect(
      p.revealed || p.textShown,
      `page ${p.page} shows neither face: ${JSON.stringify(p)}`
    ).toBe(true);
  }
  expect(failed.length === 1 && revealed.length === 1).toBe(false);
});
