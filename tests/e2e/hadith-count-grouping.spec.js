/**
 * tests/e2e/hadith-count-grouping.spec.js — the counts in the
 * collections list are grouped, and the Arabic separator is U+066C.
 *
 * The tile said «٧٥٨٠ حديثًا» and the line over the grid «٣٤٢٣٩ حديثًا», so a
 * reader had to count five digits to learn the size of the collection he was
 * about to open. This asserts the rendered strings, not the helper: a fix that
 * lands in the formatter and never reaches the screen is the failure this
 * guards.
 */
import { test, expect } from './fixtures.js';

const CASES = [
  {
    lang: 'en',
    tile: '7,580 hadiths · 97 chapters',
    subtitle: '34,239 hadiths',
    other: '5,272 hadiths',
  },
  {
    lang: 'ar',
    tile: '٧٬٥٨٠ حديثًا · ٩٧ بابًا',
    subtitle: '٣٤٬٢٣٩ حديثًا',
    other: '٥٬٢٧٢ حديثًا',
  },
];

for (const c of CASES) {
  test(`the hadith list groups its counts (${c.lang}) @geometry`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((language) => {
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({ settings: { language, themeMode: 'dark', reduceMotion: true } })
      );
    }, c.lang);
    await page.goto('./#/hadith');

    const bukhari = page.locator('.hadith-tile[data-id="bukhari"] .hadith-tile__count');
    await expect(bukhari).toContainText(c.tile, { timeout: 20000 });

    await expect(page.locator('.view--hadith .view__subtitle')).toContainText(c.subtitle);
    await expect(page.locator('.hadith-tile[data-id="abudawud"] .hadith-tile__count')).toContainText(
      c.other
    );

    // No bare four-digit run survives in the list: every count line carries a
    // separator, in both locales.
    const lines = await page.locator('.hadith-tile__count').allInnerTexts();
    const bare = lines.filter((t) => /\d{4,}/.test(t) || /[٠-٩]{4,}/.test(t));
    expect(bare, `bare counts left: ${JSON.stringify(bare)}`).toEqual([]);

    await page.screenshot({ path: testInfo.outputPath(`hadith-counts-${c.lang}.png`) });
  });
}
