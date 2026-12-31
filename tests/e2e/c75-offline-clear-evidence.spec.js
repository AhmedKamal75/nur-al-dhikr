/**
 * tests/e2e/c75-offline-clear-evidence.spec.js — C75, on the real screen.
 *
 * Clearing downloaded study data must not leave the Offline Library telling a
 * reader their files are still there. The screen used to keep the measurement
 * taken before the clear, so a row read "Downloaded" while the app had just
 * deleted the cache, and the toast claimed the clear either way.
 *
 * Two cases decide whether this is right:
 *  1. a complete group, cleared on the same screen, reads as missing with a
 *     Repair action and never as complete, and the toast may claim the clear
 *     because the fresh check actually found nothing;
 *  2. a check that cannot run says so: the row reads "Could not check this
 *     device" and the toast says it could not confirm, rather than resolving
 *     into a confident badge in either direction.
 */
import { test, expect } from './fixtures.js';

const KEY = 'nurAlDhikr:v2:state';
const GROUP_NAME = { en: "Qur'an text", ar: 'نص القرآن' };
const rowFor = (page, lang) =>
  page
    .locator('.offline-row')
    .filter({ has: page.locator('.offline-row__name', { hasText: GROUP_NAME[lang] }) })
    .first();
const STRINGS = {
  en: {
    complete: 'Downloaded',
    unknown: 'Could not check this device',
    cleared: 'Study downloads cleared.',
    unconfirmed: 'Downloads cleared, but this device could not be checked',
    missing: 'missing on this device',
  },
  ar: {
    complete: 'تم التحميل',
    unknown: 'تعذّر التحقّق من التنزيلات على هذا الجهاز',
    cleared: 'مُسحت تحميلات الدراسة.',
    unconfirmed: 'تمّ مسح التنزيلات، لكن تعذّر التحقّق منها على هذا الجهاز.',
    missing: 'غير متوفرة على هذا الجهاز',
  },
};

async function seedState(page, lang, { complete = true } = {}) {
  await page.addInitScript(
    ({ key, language, done }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          settings: {
            language,
            themeMode: 'light',
            reduceMotion: true,
            offline: done
              ? { quran: { total: 116, done: 116, at: '2026-12-14T10:00:00.000Z' } }
              : {},
          },
        })
      );
    },
    { key: KEY, language: lang, done: complete }
  );
}

/** Fill the app's own data cache with the Qur'an text group's URLs. */
async function seedCache(page) {
  return page.evaluate(async () => {
    const mod = await import('/js/domain/offline.js');
    const urls = mod.quranUrls();
    const cache = await caches.open('nur-al-dhikr-probe-data');
    for (const url of urls) await cache.put(new Request(url), new Response('x'));
    return urls.length;
  });
}

/** The group rows live in a disclosure; open it so the row is visible. */
const openGroups = async (page) => {
  await page
    .locator('.offline-row')
    .first()
    .evaluate((el) => {
      const details = el.closest('details');
      if (details) details.open = true;
    });
};

const openClearControl = async (page) => {
  const clear = page.locator('[data-action="offline-clear-study"]');
  await clear.first().evaluate((el) => {
    const details = el.closest('details');
    if (details) details.open = true;
  });
  return clear.first();
};

/**
 * (C77) The clear now asks first. Every path that reaches the clear goes through
 * the dialog: with text on the device the probe says so, and with the Cache API
 * unreadable it says it could not tell, which also asks.
 */
const confirmClear = async (page) => {
  const dialog = page.locator('.confirm-dialog');
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await page.locator('[data-action="offline-clear-study-confirmed"]').click();
  await expect(dialog).toHaveCount(0);
};

const toasts = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[role="status"], .toast')]
      .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
  );

for (const lang of ['en', 'ar']) {
  test(`a cleared complete group stops reading as complete (${lang})`, async ({ page }) => {
    await seedState(page, lang);
    await page.goto('./#/home');
    await page.waitForTimeout(800);
    expect(await seedCache(page)).toBe(116);
    await page.goto('./#/offline');
    await openGroups(page);
    await expect(rowFor(page, lang)).toBeVisible({ timeout: 20000 });
    // The measurement of the seeded cache says complete, from the check.
    await expect(rowFor(page, lang)).toContainText(STRINGS[lang].complete, { timeout: 15000 });

    const clear = await openClearControl(page);
    await clear.click();
    await confirmClear(page);

    // The files are gone from the cache...
    await expect
      .poll(() =>
        page.evaluate(async () => (await caches.keys()).filter((n) => n.endsWith('-data')).length)
      )
      .toBe(0);
    // ...and the row says so, with a Repair action, never "Downloaded".
    //
    // (2026-12-31, Main) THIS PINNED THE SENTENCE, AND THE SENTENCE CHANGED ON PURPOSE. It waited for
    // "missing on this device", which the app uses only for a PARTIAL gap; a group with nothing on the
    // device deliberately reads "Not downloaded" (js/views/offline.js:95-99, and the comment above that
    // branch says the choice was made because both readings are confident claims). The fact the test was
    // written for is not the words - it is that a group which WAS complete no longer reads as complete,
    // and offers a way to get its files again. Asserted as that, so the next wording decision does not
    // turn it red and does not go untested.
    await expect(rowFor(page, lang)).not.toContainText(STRINGS[lang].complete);
    const status = rowFor(page, lang).locator('.offline-row__status');
    await expect(status).not.toBeEmpty({ timeout: 15000 });
    await expect(status).not.toContainText(STRINGS[lang].complete);
    // (2026-12-31, Main) THE ACTION IS PART OF THE PROPERTY, ITS WORDING IS NOT. A group with nothing
    // on the device offers Download; a group with a partial gap offers Repair. Both invite the reader to
    // get the files again, which is the fact this assertion is for.
    await expect(
      rowFor(page, lang).locator('[data-action="offline-download-group"]')
    ).toContainText(lang === 'en' ? /Repair|Download/ : /إصلاح|تنزيل|تحميل/);
    // The toast may claim the clear, because the fresh check confirmed it.
    await expect
      .poll(async () => (await toasts(page)).join(' | '))
      .toContain(STRINGS[lang].cleared);
  });

  test(`a check that cannot run says so, and the toast does not claim a clean device (${lang})`, async ({
    page,
  }) => {
    // The Cache API is unreadable in this page: keys() and open() reject.
    await page.addInitScript(() => {
      const real = window.caches;
      if (!real) return;
      const broken = {
        keys: () => Promise.reject(new Error('caches unavailable')),
        open: () => Promise.reject(new Error('caches unavailable')),
        delete: () => Promise.reject(new Error('caches unavailable')),
        match: () => Promise.reject(new Error('caches unavailable')),
        has: () => Promise.resolve(false),
      };
      Object.defineProperty(window, 'caches', { value: broken, configurable: true });
    });
    await seedState(page, lang);
    await page.goto('./#/offline');
    await openGroups(page);
    await expect(rowFor(page, lang)).toBeVisible({ timeout: 20000 });

    const clear = await openClearControl(page);
    await clear.click();
    await confirmClear(page);

    await expect(rowFor(page, lang)).toContainText(STRINGS[lang].unknown, { timeout: 15000 });
    await expect(rowFor(page, lang)).not.toContainText(STRINGS[lang].complete);
    // No synthetic zero anywhere: the row does not claim a missing count.
    await expect(rowFor(page, lang)).not.toContainText(STRINGS[lang].missing);
    await expect
      .poll(async () => (await toasts(page)).join(' | '))
      .toContain(STRINGS[lang].unconfirmed);
  });
}
