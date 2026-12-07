/**
 * future-payload-guard.spec.js — (v5.17.239, B127) the two surfaces and the
 * read-only promise, in a real browser, in both languages.
 *
 * The unit test pins the store's decision. This pins what a reader actually
 * sees and, more importantly, that the app really does not write over the
 * bytes: the payload is seeded before boot, a settings change goes through the
 * UI's own path, and the stored string is compared afterwards.
 *
 * Language: the payload cannot be read, so boot falls to a fresh install, which
 * honors the OS language once. The device locale is therefore the only thing
 * that decides the language here — the same path an Arabic-first reader takes.
 */
import { test, expect } from '@playwright/test';

import { en } from '../../js/core/i18n/en.js';
import { ar } from '../../js/core/i18n/ar.js';

const STORAGE_KEY = 'nurAlDhikr:v2:state';
const dict = { en, ar };
const locale = { en: 'en-US', ar: 'ar-EG' };

/** A payload this build cannot read: schemaVersion 3, with notes in it. */
const futurePayload = () =>
  JSON.stringify({
    schemaVersion: 3,
    appVersion: '9.9.9',
    settings: { language: 'en', themeMode: 'dark' },
    ayahNotes: { '2:255': 'a note only a newer shell can read' },
    duaJournal: [{ id: 'j1', ts: 1, date: '2026-12-07', text: 'kept', answered: false }],
  });

async function seed(page) {
  const payload = futurePayload();
  await page.addInitScript(
    ([key, value]) => {
      if (localStorage.getItem(key) !== value) localStorage.setItem(key, value);
    },
    [STORAGE_KEY, payload]
  );
  await page.goto('/#/home');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  return payload;
}

for (const language of ['en', 'ar']) {
  test.describe(`${language}: a future payload`, () => {
    test.use({ locale: locale[language] });

    test('the strip says so, offers Reload only, and cannot be hidden', async ({ page }) => {
      await seed(page);
      const strip = page.locator('#stale-banner');
      await expect(strip).toBeVisible();
      await expect(strip).toContainText(dict[language]['stale.futureBody']);
      // Reload is the only thing to do, and hiding it is not one of the options.
      await expect(strip.locator('[data-stale-action="reload"]')).toHaveCount(1);
      await expect(strip.locator('[data-stale-action="hide"]')).toHaveCount(0);
    });

    test('the notes page explains instead of showing the empty state', async ({ page }) => {
      await seed(page);
      await page.goto('/#/my-notes');
      const view = page.locator('.view--my-notes');
      await expect(view).toBeVisible({ timeout: 10000 });

      await expect(view.locator('.view__title')).toHaveText(dict[language]['notes.futureTitle']);
      await expect(view.locator('.view__subtitle')).toHaveText(dict[language]['notes.futureHint']);
      // "No notes yet" would be a lie about notes that exist and cannot be read.
      await expect(view).not.toContainText(dict[language]['notes.emptyTitle']);
      await expect(view.locator('.my-notes__list')).toHaveCount(0);
    });
  });
}

test.describe('en: the bytes are never written over', () => {
  test.use({ locale: locale.en });

  test('a real settings change does not reach the stored payload', async ({ page }) => {
    const payload = await seed(page);

    // The app's own path: the language toggle dispatches a settings update,
    // which is a persisted slice and schedules a save. Wait for the language to
    // land in the document, then flush on pagehide — the same synchronous flush
    // the app uses when a tab closes — so the write would have happened if it
    // could.
    await page.locator('[data-action="quick-language-toggle"]').first().click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));

    const after = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
    expect(after, 'the stored bytes must still be the ones this build cannot read').toBe(payload);
  });
});
