/**
 * tests/e2e/count-grouping-sweep.spec.js — a grouped count must not break its
 * container. @geometry
 *
 * A separator adds a character, and a tile sized for "7580" can clip "7,580".
 * The hadith list is measured by hadith-count-grouping; this walks the other
 * screens where a count reaches four digits — search, statistics, the journal —
 * at 390x844 in both locales, and asserts that every count-bearing line fits
 * the box it is in: no horizontal scroll, no glyph outside the element's own
 * rect, and nothing wider than the viewport.
 */
import { test, expect } from './fixtures.js';

const SELECTORS = [
  '.view__meta',
  '.stat-card__value',
  '.ranked-row__value',
  '.panel__subtext',
  '.category-tile__count',
  '.mood-tile__count',
  '.chip__count',
  '.search-pager',
  '.hadith-tile__count',
];

const ROUTES = [
  { name: 'search', hash: './#/search?q=%D8%A7%D9%84%D9%84%D9%87' },
  { name: 'statistics', hash: './#/statistics' },
  { name: 'journal', hash: './#/journal' },
];

for (const lang of ['en', 'ar']) {
  for (const route of ROUTES) {
    test(`${route.name} counts fit their box (${lang}) @geometry`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.addInitScript((language) => {
        localStorage.setItem(
          'nurAlDhikr:v2:state',
          JSON.stringify({ settings: { language, themeMode: 'dark', reduceMotion: true } })
        );
      }, lang);
      await page.goto(route.hash);
      // Wait on the condition, never on the clock. A fixed 2500ms lost the race
      // against the search index on a clean checkout, which made the sweep red
      // before any mutation and the mutation-red worthless: it failed the same
      // way with the code correct. The count has to be on screen before the
      // overflow measurement means anything.
      await expect(page.locator('.view').first()).toBeVisible({ timeout: 20000 });
      if (route.name === 'search') {
        await expect(page.locator('.view__meta').first()).toContainText(
          lang === 'ar' ? '\u066C' : /[0-9],[0-9]{3}/,
          { timeout: 20000 }
        );
      } else {
        await page.waitForFunction(
          () =>
            document.querySelectorAll('.view__meta, .stat-card__value, .panel__subtext').length > 0,
          null,
          { timeout: 20000 }
        );
      }

      const bad = await page.evaluate((selectors) => {
        const out = [];
        for (const sel of selectors) {
          for (const el of document.querySelectorAll(sel)) {
            const text = (el.textContent || '').trim();
            if (!text) continue;
            const style = getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            const range = document.createRange();
            range.selectNodeContents(el);
            const outside = [...range.getClientRects()].some(
              (x) => x.left < r.left - 1 || x.right > r.right + 1
            );
            const scrolls = el.scrollWidth > el.clientWidth + 1;
            const pastViewport = r.right > window.innerWidth + 1 || r.left < -1;
            if (outside || scrolls || pastViewport) {
              out.push({
                sel,
                text: text.slice(0, 60),
                outside,
                scrolls,
                pastViewport,
                w: Math.round(r.width),
                scrollW: el.scrollWidth,
              });
            }
          }
        }
        return out;
      }, SELECTORS);

      expect(
        bad,
        `count lines that do not fit on ${route.name} (${lang}): ${JSON.stringify(bad)}`
      ).toEqual([]);

      // The sweep is only worth something if a grouped count was actually on
      // screen: a screen with nothing above 999 proves nothing about a
      // separator. The search meta carries the total found, which is the one
      // count on these three routes that reaches four digits with real data.
      const grouped = await page.evaluate((selectors) => {
        const found = [];
        for (const sel of selectors) {
          for (const el of document.querySelectorAll(sel)) {
            const text = (el.textContent || '').trim();
            if (/[0-9][,\u066C][0-9]{3}|[\u0660-\u0669][\u066C][\u0660-\u0669]{3}/.test(text))
              found.push(text.slice(0, 60));
          }
        }
        return found;
      }, SELECTORS);
      testInfo.annotations.push({
        type: 'grouped-counts-seen',
        description: JSON.stringify(grouped),
      });
      if (route.name === 'search') {
        expect(
          grouped.length,
          `no grouped count on screen for ${route.name} (${lang})`
        ).toBeGreaterThan(0);
      }
      await page.screenshot({ path: testInfo.outputPath(`${route.name}-${lang}.png`) });
    });
  }
}
