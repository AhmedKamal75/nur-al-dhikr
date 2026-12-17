import { test, expect } from './fixtures.js';

for (const language of ['en', 'ar']) {
  test(`study ayah navigation shares one row (${language})`, async ({ page }) => {
    await page.addInitScript((language) => {
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({ settings: { language, reduceMotion: true } })
      );
    }, language);
    await page.goto('#/quran/2?ay=255');
    await page.locator('#ayah-255 [data-action="tafsir-open"]').first().click();
    const nav = page.locator('.mushaf-ayah-detail__nav');
    await expect(nav).toBeVisible();
    const [prev, ref, next] = await nav.evaluate((el) =>
      ['[data-dir="prev"]', '.mushaf-ayah-detail__ref', '[data-dir="next"]'].map((sel) => {
        const { left, right, top, height } = el.querySelector(sel).getBoundingClientRect();
        return { left, right, middle: top + height / 2 };
      })
    );
    const [left, right] = language === 'ar' ? [next, prev] : [prev, next];
    expect(left.right).toBeLessThanOrEqual(ref.left);
    expect(ref.right).toBeLessThanOrEqual(right.left);
    expect(Math.abs(prev.middle - ref.middle)).toBeLessThan(2);
    expect(Math.abs(next.middle - ref.middle)).toBeLessThan(2);
  });
}
