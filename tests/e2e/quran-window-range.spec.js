import { test, expect } from '@playwright/test';

/**
 * (v5.17.253, C53) The reader says which verses it is showing.
 *
 * The header's count line states the slice when the reader has a window on
 * screen, and the whole-surah count otherwise. The second test is the one
 * that matters most: expanding until the surah is whole must change the
 * words and nothing else, because the line it replaces is the same line in
 * the same row. A version that added a row would move the list here.
 */
test.use({ viewport: { width: 390, height: 844 } });

function geometry() {
  const header = document.querySelector('.quran-reader__header');
  const list = document.querySelector('.ayah-list');
  return {
    headerH: header ? +header.getBoundingClientRect().height.toFixed(2) : null,
    listTop: list ? +(list.getBoundingClientRect().top + window.scrollY).toFixed(2) : null,
  };
}

test('a windowed surah states its range; expanding changes the words and nothing else', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', themeMode: 'light', reduceMotion: true },
      })
    );
  });
  // surah 51 has 60 verses: the first window is 1-30, one expand makes it whole.
  await page.goto('#/quran/51');
  const meta = page.locator('.quran-reader__meta');
  await expect(meta).toContainText('Verses 1\u201330 of 60', { timeout: 40000 });

  const before = await page.evaluate(geometry);
  await page.screenshot({ path: test.info().outputPath('c53-windowed.png') });

  const expand = page.locator('[data-action="quran-window-expand"][data-dir="down"]');
  await expect(expand).toHaveCount(1);
  await expand.click();

  await expect(meta).toContainText('60 verses');
  await expect(meta).not.toContainText('of 60');
  const after = await page.evaluate(geometry);
  await page.screenshot({ path: test.info().outputPath('c53-expanded.png') });

  expect(after.headerH).toBe(before.headerH);
  expect(after.listTop).toBe(before.listTop);
});

test('a deep link into a long surah states the slice it landed in, and still centres', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', themeMode: 'light', reduceMotion: true },
      })
    );
  });
  await page.goto('#/quran/2?ay=255');
  await expect(page.locator('.quran-reader__meta')).toContainText('Verses 245\u2013274 of 286', {
    timeout: 40000,
  });
  await expect(page.locator('#ayah-255')).toBeInViewport({ timeout: 20000 });
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const el = document.getElementById('ayah-255');
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return Math.abs((r.top + r.bottom) / 2 - window.innerHeight / 2);
        }),
      { timeout: 20000 }
    )
    .toBeLessThan(120);
});

test('a surah with no window states its count and no range', async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', themeMode: 'light', reduceMotion: true },
      })
    );
  });
  await page.goto('#/quran/1');
  const meta = page.locator('.quran-reader__meta');
  await expect(meta).toContainText('7 verses', { timeout: 40000 });
  await expect(meta).not.toContainText('of 7');
});
