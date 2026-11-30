/**
 * e2e/export-writing.spec.js (v5.17.194, C26) — "Export my writing" in a real
 * browser: Settings > Data and the journal link hand out the same plain-text
 * file; an empty device says so instead of downloading.
 */
import { test, expect } from '@playwright/test';

const seed = (page, extra) =>
  page.addInitScript((extra) => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({ settings: { language: 'en', reduceMotion: true }, ...extra })
    );
  }, extra);

const WRITING = {
  duaJournal: [
    { id: 'd1', ts: 1700000000000, date: '2026-11-02', text: 'my dua words', answered: true },
  ],
  ayahNotes: { '2:255': 'my ayah words' },
  hadithNotes: { 'nawawi:1': 'my hadith words' },
  calendarNotes: [
    {
      id: 'c1',
      title: 'Fast',
      body: 'my calendar words',
      startDate: '2026-12-01',
      recurrence: 'once',
    },
  ],
};

async function openData(page) {
  await page.goto('#/settings');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  const d = page.locator('#settings-sec-data');
  if ((await d.getAttribute('open')) == null) await d.locator('summary').click();
}

test("Settings > Data downloads one text file of the person's own words", async ({ page }) => {
  await seed(page, WRITING);
  await openData(page);
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-action="export-writing"]').click(),
  ]);
  expect(dl.suggestedFilename()).toMatch(/^nur-al-dhikr-writing-\d{4}-\d{2}-\d{2}\.txt$/);
  const body = await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8');
  for (const s of [
    'my dua words',
    'my ayah words',
    'my hadith words',
    'my calendar words',
    // Straight from Settings the name metadata is not loaded yet; the export loads it first.
    'Al-Baqarah 2:255',
    'Forty Hadith of an-Nawawi',
  ]) {
    expect(body).toContain(s);
  }
});

test('the journal link gives the same file', async ({ page }) => {
  await seed(page, WRITING);
  await page.goto('#/journal');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  const [dl] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-action="journal-export"]').first().click(),
  ]);
  expect(dl.suggestedFilename()).toMatch(/^nur-al-dhikr-writing-/);
  const body = await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8');
  expect(body).toContain('my ayah words');
});

test('nothing written: says so, downloads nothing', async ({ page }) => {
  await seed(page, {});
  await openData(page);
  let downloaded = false;
  page.on('download', () => (downloaded = true));
  await page.locator('[data-action="export-writing"]').click();
  await expect(
    page
      .locator('.toast, [role="status"]')
      .filter({ hasText: /Nothing you have written/ })
      .first()
  ).toBeVisible();
  expect(downloaded).toBe(false);
});

test('names are warmed while Settings renders, before any click', async ({ page }) => {
  await seed(page, WRITING);
  await openData(page);
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const { store } = await import('/js/core/state.js');
          const st = store.getState();
          return Boolean(st.quran.meta) && Boolean(st.hadith.index);
        }),
      { timeout: 20000 }
    )
    .toBe(true);
});
