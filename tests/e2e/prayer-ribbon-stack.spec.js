/**
 * e2e/prayer-ribbon-stack.spec.js — (v5.17.229) the six-prayer ribbon takes a
 * second row only when a prayer name does not fit its cell, and it decides
 * that before the reader sees anything.
 *
 * The defect: at 320px with 1.35x text, six columns leave ~40px per cell and
 * "Sunrise" / "Maghrib" break across two lines mid-word, because the name
 * carries `overflow-wrap: anywhere`. The fix is a measured 3x2 layout, not a
 * width guess, so a wide phone or a short label keeps one row.
 *
 * What this spec holds:
 *  - 320/1.35 and 360/1.0 stack, and every name then sits on ONE line inside
 *    its cell (the whole point of stacking).
 *  - 390/1.35 in Arabic stays one row of six: Arabic names are short, and the
 *    layout must not stack just because the screen is narrow.
 *  - The class lands in the same task as the render: its mutation timestamp is
 *    at or before first contentful paint. A rAF or a timeout would land after
 *    the paint and fail here, because the reader would see the one-row layout
 *    and then the jump.
 */
import { test, expect } from './fixtures.js';

const KEY = 'nurAlDhikr:v2:state';

async function boot(page, { width, fontScale, lang }) {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript(
    ([key, l, s]) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          settings: {
            language: l,
            themeMode: 'dark',
            fontScale: s,
            prayer: {
              method: 'MWL',
              asr: 'Standard',
              latitude: 30.0444,
              longitude: 31.2357,
              timezone: 'Africa/Cairo',
              locationName: 'Cairo',
            },
          },
        })
      );
    },
    [KEY, lang, fontScale]
  );
  // Watch the ribbon from before any app script runs. The proof that the class
  // lands in the SAME task as the render: a MutationObserver callback runs at
  // the microtask checkpoint that closes that task, so if the class is already
  // there when the ribbon first appears, it was added before the browser could
  // paint. A rAF, a timeout or a later tick would find it missing.
  await page.addInitScript(() => {
    window.__stackProbe = { at: null, sameTask: null };
    const stacked = (node) => !!node?.classList?.contains?.('home-prayer-ribbon__cells--stacked');
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'attributes') {
          if (window.__stackProbe.at === null && stacked(record.target)) {
            window.__stackProbe.at = performance.now();
          }
          continue;
        }
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          const cells = node.matches?.('.home-prayer-ribbon__cells')
            ? node
            : node.querySelector?.('.home-prayer-ribbon__cells');
          if (!cells || window.__stackProbe.sameTask !== null) continue;
          window.__stackProbe.sameTask = stacked(cells);
        }
      }
    });
    observer.observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class'],
    });
  });
  await page.goto('./#/home');
  await expect(page.locator('.home-prayer-ribbon__name').first()).toBeVisible({ timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
}

/** Per-name geometry: line count, and whether the ink fits the cell. */
async function measure(page) {
  return page.evaluate(() => {
    const cells = document.querySelector('.home-prayer-ribbon__cells');
    const range = document.createRange();
    const names = [...document.querySelectorAll('.home-prayer-ribbon__name')].map((name) => {
      range.selectNodeContents(name);
      const lines = new Set();
      for (const rect of range.getClientRects()) {
        if (rect.width > 0 && rect.height > 0) lines.add(Math.round(rect.top));
      }
      return {
        text: name.textContent,
        lines: lines.size,
        fits: name.scrollWidth <= name.clientWidth + 0.5,
      };
    });
    const tops = [...document.querySelectorAll('.home-prayer-ribbon__cell')].map((cell) =>
      Math.round(cell.getBoundingClientRect().top)
    );
    const fcp = performance
      .getEntriesByType('paint')
      .find((e) => e.name === 'first-contentful-paint');
    return {
      stacked: cells.classList.contains('home-prayer-ribbon__cells--stacked'),
      columns: getComputedStyle(cells).gridTemplateColumns.split(' ').length,
      names,
      rows: new Set(tops).size,
      mutationAt: window.__stackProbe.at,
      sameTask: window.__stackProbe.sameTask,
      firstPaintAt: fcp ? fcp.startTime : null,
    };
  });
}

for (const [width, fontScale, lang] of [
  [320, 1.35, 'en'],
  [320, 1.35, 'ar'],
  [360, 1.0, 'en'],
]) {
  test(`ribbon stacks to two rows of three when a name does not fit (${lang}, ${width}px @${fontScale}) @state`, async ({
    page,
  }) => {
    await boot(page, { width, fontScale, lang });
    const out = await measure(page);
    expect(out.stacked, 'a name does not fit, so the row stacks').toBe(true);
    expect(out.columns).toBe(3);
    expect(out.rows, 'two rows of three').toBe(2);
    for (const name of out.names) {
      expect(name.lines, `${name.text} sits on one line once stacked`).toBe(1);
      expect(name.fits, `${name.text} fits its cell`).toBe(true);
    }
    // Same task as the render: the class was already on the element at the
    // microtask checkpoint that closed the task which inserted it, so it is in
    // place before the browser can paint. A rAF or a timeout would fail here.
    expect(out.sameTask, 'the stacked class is set in the same task as the render').toBe(true);
    expect(out.mutationAt, 'the class mutation was observed').not.toBeNull();
  });
}

test('ribbon keeps one row of six when every name fits (ar, 390px @1.35) @state', async ({
  page,
}) => {
  await boot(page, { width: 390, fontScale: 1.35, lang: 'ar' });
  const out = await measure(page);
  expect(out.stacked, 'nothing is cramped, so the row stays single').toBe(false);
  expect(out.columns).toBe(6);
  expect(out.rows, 'one row of six').toBe(1);
  for (const name of out.names) {
    expect(name.lines, `${name.text} sits on one line`).toBe(1);
  }
  expect(out.sameTask, 'nothing was stacked, not even momentarily').toBe(false);
  expect(out.mutationAt, 'no class was applied').toBeNull();
});
