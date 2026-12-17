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
        const node = el.querySelector(sel);
        const { left, right, top, height } = node.getBoundingClientRect();
        // The glyph is pinned to its action, not to its side: mushaf order in
        // both locales, so the row mirrors and the pair keeps pointing the way
        // the book underneath does. These two paths are chevronRight and
        // chevronLeft in js/core/icons.js.
        return {
          left,
          right,
          middle: top + height / 2,
          glyph: node.querySelector('svg path')?.getAttribute('d') ?? null,
        };
      })
    );
    const [left, right] = language === 'ar' ? [next, prev] : [prev, next];
    expect(left.right).toBeLessThanOrEqual(ref.left);
    expect(ref.right).toBeLessThanOrEqual(right.left);
    expect(Math.abs(prev.middle - ref.middle)).toBeLessThan(2);
    expect(Math.abs(next.middle - ref.middle)).toBeLessThan(2);
    expect(prev.glyph, 'previous points back in mushaf order').toBe('M9 5l7 7-7 7');
    expect(next.glyph, 'next points forward in mushaf order').toBe('M15 5 8 12l7 7');
    // The glyph cannot explain itself in a non-RTL language, so the rule rides
    // in the accessible name there and only there. The tooltip stays short.
    const note = 'Pages and ayahs follow mushaf order \u2014 right to left in both languages';
    const prevBtn = nav.locator('[data-dir="prev"]');
    const nextBtn = nav.locator('[data-dir="next"]');
    const short =
      language === 'ar' ? ['الآية السابقة', 'الآية التالية'] : ['Previous ayah', 'Next ayah'];
    expect(await prevBtn.getAttribute('title')).toBe(short[0]);
    expect(await nextBtn.getAttribute('title')).toBe(short[1]);
    expect(await prevBtn.getAttribute('aria-label')).toBe(
      language === 'ar' ? short[0] : `${short[0]}. ${note}`
    );
    expect(await nextBtn.getAttribute('aria-label')).toBe(
      language === 'ar' ? short[1] : `${short[1]}. ${note}`
    );
  });
}
