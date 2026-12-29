/**
 * mushaf-kashida-cost.spec.js — (5.17.385, permanent)
 *
 * The kashida pass used to insert ONE tatweel per iteration and re-measure the
 * row after each one, up to 600 times. Every one of those re-measures is a forced
 * layout of the row's children, so a page whose rows sit short of the measure ran
 * the loop to exhaustion: 380-940 layouts and a 778-877ms long task on every turn
 * of Al-Baqarah's opening pages, against 98-118 layouts on a page whose rows are
 * nearly full. Same code, same viewport - the cost was a property of the loop.
 *
 * The pass now measures each row once, learns one tatweel's worth once, and writes
 * in one batch with at most two correction rounds. This spec pins the cost on BOTH
 * kinds of page, because a guard that only watched page 13 would have been green
 * while the reader waited a second on page 4.
 */
import { test, expect } from '@playwright/test';

const VIEWPORT = { width: 390, height: 844 };
// Measured on the shipped tree: 378-937 layouts and 1.0-2.5s of task time per
// turn on the dense pages. The ceiling below is a real reduction, not a target.
const MAX_LAYOUTS_PER_TURN = 160;
const MAX_TASK_SECONDS_PER_TURN = 0.9;

async function openPage(page, pageNumber) {
  await page.setViewportSize(VIEWPORT);
  await page.goto(`/#/mushaf?page=${pageNumber}`);
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 60000 });
  await page.waitForFunction(
    () => {
      const host = document.querySelector('.mushaf-glyph-host');
      return !!host && (host.dataset.revealed === '1' || !!host.dataset.glyphFallback);
    },
    null,
    { timeout: 45000 }
  );
  // let the fit settle before anything is measured
  await page.waitForTimeout(2500);
}

const metricsOf = async (cdp) => {
  const raw = await cdp.send('Performance.getMetrics');
  const out = {};
  for (const m of raw.metrics) out[m.name] = m.value;
  return out;
};

/**
 * Turn the page the way a phone reader does, and prove the turn happened.
 *
 * At 390x844 the app opens the fullscreen reader (body.mushaf-fs-idle), where
 * there is no `.mushaf-nav`: the chevron is the edge tap zone, inside an
 * aria-hidden wrapper with pointer-events:none. Neither a locator click nor
 * locator.boundingBox() is that reader's gesture - the first timed out, the
 * second answered null - so the tap is a real touch at the zone's own box,
 * read in the page.
 *
 * The retry is not flake tolerance: the fullscreen chrome re-renders and
 * replaces the zone's node, and a box read one frame before a replacement is
 * legitimately zero. Each attempt taps and then waits for the route to change,
 * which is the only thing that proves the turn happened - a turn that silently
 * did nothing would otherwise be measured as the cost of nothing.
 */
async function turnPage(page) {
  const hashOf = () => page.evaluate(() => location.hash);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const before = await hashOf();
    for (let wait = 0; wait < 20; wait += 1) {
      const target = await page.evaluate(() => {
        const el =
          document.querySelector('.mushaf-fs-tap--next') ||
          document.querySelector('.mushaf-nav [data-action="mushaf-next"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      });
      if (target && target.width > 0 && target.height > 0) {
        // A mouse click, not touchscreen.tap: this project's context is Desktop
        // Chrome and has no touch support, so touchscreen.tap throws. The click
        // is a real pointer sequence through the same delegated handler; the
        // touch-specific gestures are the separate verse-first guard's job.
        await page.mouse.click(target.x + target.width / 2, target.y + target.height / 2);
        break;
      }
      await page.waitForTimeout(100);
    }
    try {
      await expect.poll(hashOf, { timeout: 5000 }).not.toBe(before);
      return;
    } catch {
      /* the tap landed on a node that was being replaced - try again */
    }
  }
  throw new Error('could not turn the page: no control with a box, or the route never changed');
}

for (const pageNumber of [4, 13]) {
  test(`MKC-${pageNumber} @geometry the kashida pass costs the same on page ${pageNumber}`, async ({
    page,
  }) => {
    await openPage(page, pageNumber);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');

    const before = await metricsOf(cdp);
    await turnPage(page);
    await page.waitForTimeout(2500);
    const after = await metricsOf(cdp);

    const layouts = (after.LayoutCount ?? 0) - (before.LayoutCount ?? 0);
    const task = (after.TaskDuration ?? 0) - (before.TaskDuration ?? 0);
    console.log(`MKC-${pageNumber} layouts=${layouts} task=${task.toFixed(3)}s`);

    expect(layouts, `page ${pageNumber} turn: forced layouts`).toBeLessThan(MAX_LAYOUTS_PER_TURN);
    expect(task, `page ${pageNumber} turn: main-thread task time`).toBeLessThan(
      MAX_TASK_SECONDS_PER_TURN
    );

    // And the page is still justified: every verse row lands on its measure, or
    // says in its own data why it could not (the gap floor, or its residual).
    const worst = await page.evaluate(() => {
      const text = document.querySelector('.mushaf-page__text');
      const measure = text ? text.clientWidth - 2.5 : 0;
      let worst = 0;
      for (const row of document.querySelectorAll('.mushaf-line')) {
        if (
          row.classList.contains('mushaf-line--banner') ||
          row.classList.contains('mushaf-line--basmala') ||
          row.classList.contains('mushaf-line--centered')
        )
          continue;
        if (row.dataset.kashidaSlack || row.dataset.kashidaFloorBound) continue;
        const els = [...row.children].filter((el) => el.getBoundingClientRect().width > 0);
        if (!els.length) continue;
        const rects = els.map((el) => el.getBoundingClientRect());
        const ink = Math.max(...rects.map((r) => r.right)) - Math.min(...rects.map((r) => r.left));
        worst = Math.max(worst, Math.abs(measure - ink));
      }
      return worst;
    });
    expect(worst, 'every row that did not report a reason lands on the measure').toBeLessThan(3);
  });
}
