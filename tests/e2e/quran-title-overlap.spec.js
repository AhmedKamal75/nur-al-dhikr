/**
 * e2e/quran-title-overlap.spec.js (v5.17.199, C28) — the Qur'an page title
 * must not sit under the Mushaf View / Reciters buttons (it did from v5.17.23:
 * the title box overflowed a zero-width start column).
 */
import { test, expect } from '@playwright/test';

for (const [lang, width] of [
  ['en', 390],
  ['en', 320],
  ['ar', 390],
  ['en', 1280],
]) {
  test(`Qur'an title clears the action buttons (${lang} ${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript((l) => {
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({ settings: { language: l, offlineEssentialsAuto: false } })
      );
    }, lang);
    await page.goto('#/quran');
    await expect(page.locator('#main .quran-topbar .view__title')).toBeVisible({ timeout: 20000 });
    const boxes = await page.evaluate(() => {
      const r = (e) => {
        const b = e.getBoundingClientRect();
        return { l: b.left, t: b.top, r: b.right, b: b.bottom };
      };
      const bar = document.querySelector('#main .quran-topbar');
      return {
        title: r(bar.querySelector('.view__title')),
        actions: [...bar.querySelectorAll('.quran-topbar__actions > *')].map(r),
      };
    });
    expect(boxes.actions.length).toBeGreaterThan(0);
    for (const a of boxes.actions) {
      const overlap =
        Math.min(a.r, boxes.title.r) - Math.max(a.l, boxes.title.l) > 1 &&
        Math.min(a.b, boxes.title.b) - Math.max(a.t, boxes.title.t) > 1;
      expect(overlap, 'an action button covers the title').toBe(false);
    }
  });
}
