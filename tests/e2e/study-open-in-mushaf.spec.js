import { test, expect } from './fixtures.js';

const source = '#/quran/2?ay=255';
const note = 'The throne verse';
const metaUrl = '**/data/mushaf-meta.json';
const dialogSelector = '.mushaf-ayah-detail';

test.beforeEach(async ({ page }) => {
  await page.addInitScript((note) => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', reduceMotion: true, compressedDownloads: false },
        ayahNotes: { '2:255': note },
      })
    );
  }, note);
});

async function openStudy(page) {
  await page.goto(source);
  await page.locator('#ayah-255 [data-action="tafsir-open"]').first().click();
  const dialog = page.locator(dialogSelector);
  await expect(dialog).toBeVisible();
  return dialog;
}

test('a cold map fills the reserved slot without moving controls and opens the marked ayah', async ({
  page,
}, testInfo) => {
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  await page.route(metaUrl, async (route) => {
    await gate;
    await route.continue();
  });
  const mapRequest = page.waitForRequest((request) => request.url().endsWith('/mushaf-meta.json'));
  const dialog = await openStudy(page);
  await mapRequest;
  const slot = dialog.locator('[data-study-mushaf-slot]');
  const link = slot.getByRole('link', { name: 'Open in Mushaf' });
  await expect(link).toHaveCount(0);
  await expect(slot).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const geometry = () =>
    dialog.evaluate((el) =>
      ['.mushaf-ayah-detail__actions', '[data-study-mushaf-slot]', '.mushaf-ayah-detail__hifz'].map(
        (sel) => {
          const { x, y, width, height } = el.querySelector(sel).getBoundingClientRect();
          return [x, y, width, height];
        }
      )
    );
  await dialog.getByRole('button', { name: 'Copy link' }).focus();
  if (process.env.C80_SCREENSHOTS)
    await page.screenshot({ path: testInfo.outputPath('cold-slot.png') });
  const sizes = await geometry();
  expect(sizes[1][3]).toBeGreaterThan(0);
  release();
  await expect(link).toBeVisible();
  expect(await geometry()).toEqual(sizes);
  await expect(dialog.getByRole('button', { name: 'Copy link' })).toBeFocused();
  await expect(link).toHaveAttribute('href', '#/mushaf?page=42&s=2&ay=255');
  if (process.env.C80_SCREENSHOTS)
    await page.screenshot({ path: testInfo.outputPath('filled-slot.png') });
  const length = await page.evaluate(() => history.length);
  await link.click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/#\/mushaf\?page=42&s=2&ay=255$/);
  const target = page.locator('.mushaf-ayah--target[data-surah="2"][data-ayah="255"]');
  await expect(target).toBeInViewport({ timeout: 15000 });
  expect(await page.evaluate(() => history.length)).toBe(length + 1);
  await page.goBack();
  await expect(page).toHaveURL(/#\/quran\/2\?ay=255$/);
  await expect(dialog).toBeHidden();
});

test('a failed map leaves the reservation empty and the study controls available', async ({
  page,
}) => {
  await page.route(metaUrl, (route) => route.fulfill({ status: 503, body: 'unavailable' }));
  const failed = page.waitForResponse(
    (response) => response.url().endsWith('/mushaf-meta.json') && response.status() === 503
  );
  const dialog = await openStudy(page);
  await failed;
  await expect(dialog.locator('[data-study-mushaf-slot]')).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Open in Mushaf' })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Copy link' })).toBeVisible();
});

test('Study Mode opened over the Mushaf offers no link or reserved slot', async ({ page }) => {
  await page.goto('#/mushaf?page=2');
  await page.locator('.mushaf-ayah__marker[data-surah="1"][data-ayah="1"]').first().click();
  await page.locator('[data-action="tafsir-open"][data-surah="1"][data-ayah="1"]').last().click();
  const dialog = page.locator(dialogSelector);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-study-mushaf-slot]')).toHaveCount(0);
  await expect(dialog.getByRole('link', { name: 'Open in Mushaf' })).toHaveCount(0);
});
