import { test, expect } from '@playwright/test';

/**
 * (C76 introduced this, C78 fixes it) Flipping "store downloads compressed"
 * clears the text corpus, exactly as the clear button does. The clear button
 * refreshes the measurement afterwards; the flip used not to, so the screen kept
 * describing the cache it had just deleted and a row went on saying
 * "Downloaded" for files that were gone.
 *
 * The badge is only wrong once the view-entry probe has landed, so this waits for
 * it before flipping: a flip within a second of opening the screen looks fine
 * because the probe has not answered yet.
 */

const KEY = 'nurAlDhikr:v2:state';
const GROUP_NAME = { en: "Qur'an text", ar: 'نص القرآن' };
const STRINGS = {
  en: { complete: 'Downloaded', missing: 'missing on this device' },
  ar: { complete: 'تم التحميل', missing: 'غير متوفرة على هذا الجهاز' },
};

const rowFor = (page, lang) =>
  page
    .locator('.offline-row')
    .filter({ has: page.locator('.offline-row__name', { hasText: GROUP_NAME[lang] }) })
    .first();

async function seedState(page, lang) {
  await page.addInitScript(
    ({ key, language }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          settings: {
            language,
            themeMode: 'light',
            reduceMotion: true,
            compressedDownloads: false,
            offline: { quran: { total: 116, done: 116, at: '2026-12-14T10:00:00.000Z' } },
          },
        })
      );
    },
    { key: KEY, language: lang }
  );
}

const seedCache = (page) =>
  page.evaluate(async () => {
    const mod = await import('/js/domain/offline.js');
    const urls = mod.quranUrls();
    const cache = await caches.open('nur-al-dhikr-probe-data');
    for (const url of urls) await cache.put(new Request(url), new Response('x'));
    return urls.length;
  });

const openGroups = async (page) => {
  await page
    .locator('.offline-row')
    .first()
    .evaluate((el) => {
      const details = el.closest('details');
      if (details) details.open = true;
    });
};

const openStorage = async (page) => {
  const details = page.locator('.offline-management-disclosure');
  if (!(await details.evaluate((el) => el.open === true))) {
    await page.locator('.offline-management-disclosure__summary').click();
  }
};

for (const lang of ['en', 'ar']) {
  test(`a storage-mode flip leaves the screen describing what is on the device (${lang})`, async ({
    page,
  }) => {
    await seedState(page, lang);
    await page.goto('./#/home');
    await page.waitForTimeout(800);
    expect(await seedCache(page)).toBeGreaterThan(0);
    await page.goto('./#/offline');
    await openGroups(page);
    // Wait for the view-entry probe to answer before touching anything, or the
    // flip happens while the screen still has no measurement to go stale.
    await expect(rowFor(page, lang)).toContainText(STRINGS[lang].complete, { timeout: 20000 });

    await openStorage(page);
    const track = page.locator(
      '.mushaf-sheet__row--toggle:has([data-action="offline-toggle-compressed"]) .switch__track'
    );
    await track.click();
    const dialog = page.locator('.confirm-dialog');
    await expect(dialog).toBeVisible();
    await page.locator('[data-action="offline-compressed-confirmed"]').click();
    await expect(dialog).toHaveCount(0);

    // The files are gone...
    await expect
      .poll(() =>
        page.evaluate(async () => (await caches.keys()).filter((n) => n.endsWith('-data')).length)
      )
      .toBe(0);
    // ...and the row must not go on saying they are here.
    await openGroups(page);
    await expect(rowFor(page, lang)).not.toContainText(STRINGS[lang].complete, { timeout: 15000 });
    await expect(rowFor(page, lang)).toContainText(STRINGS[lang].missing, { timeout: 15000 });
  });
}
