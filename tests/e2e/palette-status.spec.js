/**
 * e2e/palette-status.spec.js (C39) — the palette's one status line: a count
 * once the search settles (summed over groups, truncated ones included), and
 * a no-results line that names what was searched. Polite live region.
 */
import { test, expect } from './fixtures.js';

test.use({ viewport: { width: 390, height: 844 } });

for (const lang of ['en', 'ar']) {
  test(`palette announces a count, then what was searched (${lang})`, async ({ page }) => {
    await page.addInitScript(
      (language) =>
        localStorage.setItem(
          'nurAlDhikr:v2:state',
          JSON.stringify({
            settings: {
              language,
              reduceMotion: true,
              customReciters: Array.from({ length: 125 }, (_, i) => ({
                id: `p${i}`,
                nameEn: `PaletteTest ${i}`,
                nameAr: `اختبار خاص ${i}`,
                server: `https://example.com/${i}`,
              })),
            },
            duaJournal: Array.from({ length: 8 }, (_, i) => ({
              id: `j${i}`,
              text: `PaletteTest اختبار خاص ${i}`,
              date: '2026-11-24',
            })),
          })
        ),
      lang
    );
    await page.goto('#/home');
    await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 20000 });
    await page.locator('[data-action="open-palette"]').click();
    const status = page.locator('#palette-status');
    await expect(status).toHaveAttribute('role', 'status');
    await expect(status).toHaveAttribute('aria-live', 'polite');
    await expect(status).toHaveText('');
    const input = page.locator('#palette-input');
    await input.fill(lang === 'en' ? 'PaletteTest' : 'اختبار خاص');
    // 125 reciters match, though only a few rows are shown: the count is the group total.
    // (v5.17.301) the 11+ form carries its tanwīn from the count table
    const n = lang === 'en' ? /^125 results$/ : /^١٢٥ نتيجةً$/;
    await expect(status).toHaveText(n, { timeout: 5000 });
    await input.fill('zzqxjvwk');
    await expect(status).toContainText(lang === 'en' ? 'No results. Searched' : 'لا توجد نتائج', {
      timeout: 5000,
    });
    await expect(status).toContainText(lang === 'en' ? 'hadith books' : 'كتب الحديث');
    await input.fill('');
    await expect(status).toHaveText('');
  });
}
