import { test, expect } from './fixtures.js';

/**
 * e2e/tafsir-tray-fit.spec.js — (5.17.347) the tafsir panel fills its tray and
 * never runs past it.
 *
 * The recorded defect was 694px of panel inside a 337px tray at 393x852, with
 * the commentary clipped mid-word and the second tab cut mid-label. The cause
 * recorded for it was a `max-width: 78ch`, and that was wrong: measured at the
 * head, `max-width: none !important` changes nothing. The panel went 694.08 to
 * 327 in one commit (27c69dec) because it became a STRETCHED FLEX CHILD of
 * .mushaf-tray, which is a flex column — a stretched child already equals its
 * container's inner width, so a max-width above that width can never bind.
 *
 * So the property here is not a number and not a measure unit. It is that the
 * panel's box IS its tray's inner box, at every width the suite runs. If a
 * later change makes the tray a row, or gives the panel a display that does not
 * stretch, this fails — which is the whole point, because the line that used to
 * claim it was handled was a line that did nothing.
 *
 * The tab assertion is the visible-rect property, not scrollWidth: every tab's
 * children sit inside its padding box. A scrollWidth excess of 2-4px on these
 * buttons is padding arithmetic inside a scrolling strip, and no glyph is
 * outside its button — measured at 393 and at 320, where the name sits 91px
 * inside and the category chip 1px inside or exactly on the edge.
 */
async function openTafsir(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.goto('#/mushaf?page=2');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
  await page.locator('[data-action="mushaf-ayah-tap"]').first().click();
  // (2026-12-30) THE CONTROL THIS CLICKED NO LONGER EXISTS, AND THE ASSERTION WAS
  // NEVER THE PROBLEM. `[data-action="tafsir-open"]` left the study modal in
  // 5.17.293 (e2bc291d) when the commentary became tabs inside it; the spec kept
  // clicking it and had been red since. Measured at 393x852 on the head before
  // this change: the panel opens from a `tafsir-tab`, is visible, and is 327px
  // inside a 327px tray - the property below held the whole time. So the path is
  // repaired and the assertion is untouched.
  const tab = page.locator('[data-action="tafsir-tab"]').first();
  await expect(tab).toBeVisible({ timeout: 20000 });
  await tab.click();
  await expect(page.locator('.tafsir-panel').first()).toBeVisible({ timeout: 20000 });
}

const geometry = (page) =>
  page.evaluate(() => {
    const panel = document.querySelector('.tafsir-panel');
    const tray = panel.closest('.mushaf-tray') || panel.parentElement;
    const cs = getComputedStyle(tray);
    const trayRect = tray.getBoundingClientRect();
    const inner =
      trayRect.width - parseFloat(cs.paddingInlineStart) - parseFloat(cs.paddingInlineEnd);
    const pr = panel.getBoundingClientRect();
    const tabs = [...document.querySelectorAll('.tafsir-tab')].map((t) => {
      const br = t.getBoundingClientRect();
      const padEnd = parseFloat(getComputedStyle(t).paddingInlineEnd);
      const padStart = parseFloat(getComputedStyle(t).paddingInlineStart);
      const kids = [...t.children].map((c) => {
        const r = c.getBoundingClientRect();
        return { left: r.left, right: r.right };
      });
      return {
        box: { left: br.left + padStart, right: br.right - padEnd },
        kids,
        w: br.width,
      };
    });
    return {
      panelW: pr.width,
      trayInner: inner,
      panelRight: pr.right,
      trayRight: trayRect.right,
      vw: document.documentElement.clientWidth,
      tabs,
    };
  });

for (const [width, height] of [
  [393, 852],
  [320, 800],
  [1440, 900],
]) {
  test(`the tafsir panel is its tray's inner width at ${width}px`, async ({ page }) => {
    test.setTimeout(120000);
    await openTafsir(page, width, height);
    const m = await geometry(page);
    expect(
      Math.abs(m.panelW - m.trayInner),
      `the panel fills its tray: panel ${m.panelW.toFixed(1)} against tray inner ${m.trayInner.toFixed(1)}`
    ).toBeLessThanOrEqual(1);
    expect(m.panelRight, 'and the panel stays inside the viewport').toBeLessThanOrEqual(m.vw + 1);
    // The visible-rect property: nothing a reader can see is outside its tab.
    for (const t of m.tabs) {
      for (const k of t.kids) {
        expect(
          k.right - t.box.right,
          `a tab's content is inside its padding box (tab ${t.w.toFixed(1)}px wide)`
        ).toBeLessThanOrEqual(1);
        expect(k.left - t.box.left, 'and not out the other side').toBeGreaterThanOrEqual(-1);
      }
    }
  });
}
