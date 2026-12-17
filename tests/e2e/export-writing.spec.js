/**
 * e2e/export-writing.spec.js (v5.17.194, C26) — "Export my writing" in a real
 * browser: Settings > Data and the journal link hand out the same plain-text
 * file; an empty device says so instead of downloading.
 */
import { test, expect } from './fixtures.js';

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

test('one GET each for the hadith index and quran meta, even across re-navigation', async ({
  page,
}) => {
  const hits = {};
  page.on('request', (r) => {
    // Key by the load, not by the file name: the compressed probe would put a
    // second request for the same load under a different key, and the count
    // below would then be measuring the transport.
    const u = new URL(r.url()).pathname.replace(/\.gz$/, '');
    if (/hadith\/index|quran-meta/.test(u)) hits[u] = (hits[u] || 0) + 1;
  });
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
  for (const hash of ['#/journal', '#/settings', '#/quran']) {
    await page.evaluate((h) => {
      location.hash = h;
    }, hash);
    await page.waitForTimeout(800);
  }
  const idx = Object.keys(hits).filter((u) => u.includes('hadith/index'));
  const meta = Object.keys(hits).filter((u) => u.includes('quran-meta'));
  expect(
    idx.map((u) => hits[u]),
    'hadith index requests'
  ).toEqual([1]);
  expect(
    meta.map((u) => hits[u]),
    'quran-meta requests'
  ).toEqual([1]);
});
