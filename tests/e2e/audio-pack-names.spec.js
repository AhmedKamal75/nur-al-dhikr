/**
 * e2e/audio-pack-names.spec.js — every grid on the audio page names its surahs.
 *
 * B187 named the surah download grid. The verse-pack grid next door is built by
 * a second cell template and kept numbers only, so the note's sentence ("the
 * audio grid listed surahs by number alone. It names them now") was true of one
 * grid on the page and false of the other — measured on the served 5.17.333
 * build, where a fresh visit renders only the pack grid.
 *
 * The pack grid is the one a reader meets first, so the name has to be there.
 */
import { test, expect } from './fixtures.js';

for (const lang of ['en', 'ar']) {
  test(`the verse-pack grid names its surahs at 360 (${lang}) @geometry`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.addInitScript((L) => {
      const KEY = 'nurAlDhikr:v2:state';
      let s = {};
      try {
        s = JSON.parse(localStorage.getItem(KEY) || '{}');
      } catch {
        s = {};
      }
      s.settings = { ...(s.settings || {}), language: L };
      localStorage.setItem(KEY, JSON.stringify(s));
    }, lang);

    await page.goto('#/audio');
    await expect(page.locator('#main')).not.toBeEmpty({ timeout: 30000 });

    const grid = page
      .locator('.dl-grid')
      .filter({ has: page.locator('.dl-cell') })
      .last();
    await grid.scrollIntoViewIfNeeded().catch(() => {});

    const m = await grid.evaluate((g) => {
      const cells = Array.from(g.querySelectorAll('.dl-cell'));
      const names = cells.map((c) => c.querySelector('.dl-cell__name'));
      const shown = names.filter((n) => {
        if (!n) return false;
        const r = n.getBoundingClientRect();
        return getComputedStyle(n).display !== 'none' && r.width > 0 && r.height > 0;
      });
      return {
        cells: cells.length,
        withName: names.filter(Boolean).length,
        shown: shown.length,
        sample: shown.slice(0, 3).map((n) => n.textContent.trim()),
        overflow: shown.filter((n) => n.scrollWidth > n.clientWidth + 1).length,
        columns: getComputedStyle(g).gridTemplateColumns.split(' ').length,
      };
    });

    expect(m.cells).toBe(114);
    expect(m.withName, 'a cell in this grid has no name element').toBe(114);
    expect(m.shown, 'the names are in the DOM but not on screen').toBe(114);
    expect(m.overflow, 'a name is wider than its cell').toBe(0);
    expect(m.columns).toBe(3);
    expect(m.sample.join(' ')).not.toMatch(/^\d+$/);
  });
}
