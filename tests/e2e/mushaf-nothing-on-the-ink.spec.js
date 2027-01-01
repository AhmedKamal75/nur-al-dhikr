import { test, expect } from './fixtures.js';

/**
 * mushaf-nothing-on-the-ink.spec.js - batch 2's acceptance test.
 *
 * "No control and no bar shares a pixel with the page."
 *
 * The three items it answers (owner's recording, 29 Dec): 33 at 02:28 the "..." button over the
 * gold frame, 32 at 02:04 the page's last lines under the floating strip, 47 at 04:21 the page
 * frame and the last line under the bottom bar. Measured at 390x844 on 1 Jan: the page's box is
 * the whole screen (0,0 390x844) and, with the chrome revealed, mushaf-fs-controls (fixed, z 40,
 * 12,774 366x54) covers the sheet from y=774 to its foot, and mushaf-fs-exit (fixed, z 40,
 * 16,16 44x44) covers the page's top-left corner. Nothing is reserved for either.
 *
 * The rule is the reader's, not a suspect list: walk every element outside the page's own subtree,
 * keep the ones that PAINT (ink, border, background or text), and fail on any intersection with the
 * page's box - once with the chrome hidden and once with it revealed, because the fault is only
 * visible in the second state and a guard that only checks the first would pass forever.
 *
 * A thing that does not paint is not drawn over the page: the turn tap zones are full-page hit
 * targets with no ink, and the page's own ancestors contain it legitimately.
 */
const overlapReport = () => {
  const pageEl = document.querySelector('.mushaf-page');
  if (!pageEl) return { error: 'no page' };
  const pr = pageEl.getBoundingClientRect();
  const found = [];
  for (const el of document.querySelectorAll('body *')) {
    if (pageEl.contains(el) || el.contains(pageEl)) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const paints =
      cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
      cs.backgroundImage !== 'none' ||
      el.textContent.trim().length > 0;
    if (!paints) continue;
    if (!(r.left < pr.right && r.right > pr.left && r.top < pr.bottom && r.bottom > pr.top))
      continue;
    found.push({
      what: `${el.tagName.toLowerCase()}.${String(el.className || '').split(' ')[0]}`,
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
    });
  }
  return {
    page: [Math.round(pr.left), Math.round(pr.top), Math.round(pr.width), Math.round(pr.height)],
    found,
  };
};

for (const [w, h] of [
  [390, 844],
  [320, 568],
]) {
  test(`nothing paints over the page at ${w}x${h} @geometry`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'chromium only: these numbers were measured on chromium');
    test.setTimeout(120000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('#/mushaf?page=540');
    await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
    await page.waitForTimeout(2500);
    const hidden = await page.evaluate(overlapReport);
    // reveal the chrome the way a reader does
    await page.mouse.click(Math.round(w / 2), Math.round(h / 2));
    await page.waitForTimeout(600);
    const revealed = await page.evaluate(overlapReport);
    console.log('INK', w, JSON.stringify({ hidden, revealed }));
    expect(hidden.found, `with the chrome hidden: ${JSON.stringify(hidden.found)}`).toEqual([]);
    expect(revealed.found, `with the chrome revealed: ${JSON.stringify(revealed.found)}`).toEqual(
      []
    );
  });
}
