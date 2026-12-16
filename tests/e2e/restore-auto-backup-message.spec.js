/**
 * tests/e2e/restore-auto-backup-message.spec.js — C72.
 *
 * The Restore auto-backup action used to return silently when the on-device
 * snapshot had nothing readable in it: a saved timestamp, a visible button, and
 * nothing at all when it was tapped. The read cannot tell a missing snapshot
 * from an unreadable one, so the message says only that it could not be opened
 * and points at Import Backup.
 *
 * The three cases that decide whether this is right:
 *  1. saved timestamp, no readable snapshot -> the new message, no confirmation,
 *     no change to saved data (both missing and unreadable storage);
 *  2. a snapshot that reaches the parser and fails still uses the existing error
 *     path, including the future-version message;
 *  3. a valid snapshot still opens the existing confirmation, and nothing
 *     restores before it is accepted.
 */
import { test, expect } from '@playwright/test';

/** A real built-in library item id, so the library index keeps it. */
const SEEDED_FAVORITE = 'adh-mor-001';

const STATE_KEY = 'nurAlDhikr:v2:state';
const AUTO_KEY = 'nur-al-dhikr-auto-backup';

const MESSAGE = {
  en: "Couldn't open the backup on this device. If you saved a backup file, use Import Backup in Settings.",
  ar: 'تعذّر فتح النسخة الاحتياطية على هذا الجهاز. إذا كنت قد حفظت ملف نسخة احتياطية، فاختر «استيراد نسخة احتياطية» من الإعدادات.',
};
const FUTURE = {
  en: 'This backup is from a newer version of Nūr al-Dhikr — update the app to import it.',
  ar: 'هذه النسخة الاحتياطية من إصدار أحدث من نور الذكر — حدّث التطبيق لاستيرادها.',
};

/** Seed a state with a saved auto-backup timestamp and one favorite. */
async function seed(page, { lang, snapshot }) {
  await page.addInitScript(
    ({ key, autoKey, language, snap }) => {
      const state = {
        settings: { language, themeMode: 'light', reduceMotion: true },
        backupMeta: { lastAutoBackupAt: Date.now() - 60_000 },
        // `favorites` holds custom-library ITEM IDS, not ayah references:
        // toggleFavorite is dispatched only from the item handlers and forms
        // with an itemId, and ayah references live in `ayahBookmarks`. An ayah
        // ref seeded here is dangling by definition and PRUNE_DANGLING_REFS
        // (slices/shell.js) removes it at the first library index load, so this
        // fixture uses a real built-in item id from data/adhkar.json instead.
        // The assertion below then has something a wipe would actually remove.
        // Inlined, not a module constant: seed() runs inside the page, where
        // module scope does not exist.
        favorites: ['adh-mor-001'],
      };
      localStorage.setItem(key, JSON.stringify(state));
      // Record every toast the app shows: the pill auto-dismisses after 2.2 s,
      // and under parallel load an assertion can lose that race. This is the
      // record of what the person was actually told.
      window.__toasts = [];
      const watch = () => {
        const root = document.getElementById('toast-root');
        if (!root) return setTimeout(watch, 20);
        new MutationObserver((records) => {
          for (const r of records) {
            for (const node of r.addedNodes) {
              if (node.nodeType === 1 && node.classList.contains('toast')) {
                window.__toasts.push(node.textContent.trim());
              }
            }
          }
        }).observe(root, { childList: true });
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', watch, { once: true });
      } else {
        watch();
      }
      if (snap === null) localStorage.removeItem(autoKey);
      else if (snap !== undefined) localStorage.setItem(autoKey, snap);
    },
    { key: STATE_KEY, autoKey: AUTO_KEY, language: lang, snap: snapshot }
  );
}

/**
 * The saved favourites, as the app itself persisted them, read only once the
 * snapshot has settled. The app rewrites the state key shortly after boot and
 * again after any dispatch, so a single read can land either side of a write
 * and compare two different things. Two consecutive equal reads, 250 ms apart,
 * is the settled value.
 */
async function favoritesOf(page) {
  const read = () =>
    page.evaluate((k) => {
      const raw = localStorage.getItem(k);
      return JSON.stringify(JSON.parse(raw || '{}').favorites ?? null);
    }, STATE_KEY);
  let previous = await read();
  for (let attempt = 0; attempt < 20; attempt++) {
    await page.waitForTimeout(250);
    const next = await read();
    if (next === previous) return next;
    previous = next;
  }
  return previous;
}

/** Open Settings, expand the data panel, click Restore auto-backup. */
async function tapRestore(page) {
  await page.goto('./#/settings');
  const button = page.locator('[data-action="restore-auto-backup"]').first();
  const panel = page
    .locator('details.settings-acc')
    .filter({ has: page.locator('[data-action="restore-auto-backup"]') })
    .first();
  // The Settings view re-renders after boot (the storage estimate lands late),
  // and a re-render closes the disclosure again. So open it, and if the click
  // loses the race with a re-render, open it again and retry - the retry is of
  // the affordance, never of the assertion.
  await button.waitFor({ state: 'attached', timeout: 20000 });
  let before = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    if ((await panel.count()) && !(await panel.evaluate((el) => el.open))) {
      await panel.locator('summary').first().click({ timeout: 10000 });
    }
    await expect(button).toBeVisible({ timeout: 20000 });
    before = await favoritesOf(page);
    try {
      await button.click({ timeout: 8000 });
      break;
    } catch (err) {
      if (attempt === 2) throw err;
      await page.waitForTimeout(200);
    }
  }
  return { button, before };
}

// Serial: every case drives a full Settings render against one static server,
// and run concurrently they contend for it — the click and the 2.2 s toast then
// race the render, which is a harness artefact and not a product failure. Same
// reason the offline-essentials spec is serial.
test.describe.configure({ mode: 'serial' });

for (const lang of ['en', 'ar']) {
  test(`a saved timestamp with no readable snapshot explains itself (${lang})`, async ({
    page,
  }) => {
    await seed(page, { lang, snapshot: null });
    const { before } = await tapRestore(page);
    // If this id ever stops being a real library item the prune drops it and the
    // state comparison below would pass by comparing nothing to nothing, so the
    // fixture proves itself here.
    expect(JSON.parse(before)).toEqual([SEEDED_FAVORITE]);
    // The message is what this test exists for, so it is asserted first and a
    // future failure names the message rather than the state.
    await expect
      .poll(() => page.evaluate(() => window.__toasts || []), { timeout: 10000 })
      .toContain(MESSAGE[lang]);
    // No confirmation, and nothing restored.
    await expect(page.locator('[data-action="import-backup-confirmed"]')).toHaveCount(0);
    expect(await favoritesOf(page)).toBe(before);
  });

  test(`an unreadable snapshot gets the same message, not a silent return (${lang})`, async ({
    page,
  }) => {
    // Present, parses as JSON, but carries nothing usable as backup data.
    await seed(page, { lang, snapshot: JSON.stringify({ backup: {} }) });
    await tapRestore(page);
    await expect
      .poll(() => page.evaluate(() => window.__toasts || []), { timeout: 10000 })
      .toContain(MESSAGE[lang]);
    await expect(page.locator('[data-action="import-backup-confirmed"]')).toHaveCount(0);
  });
}

test('a snapshot that reaches the parser still uses the existing error path', async ({ page }) => {
  // A future-version payload: the handler parses it and must keep the existing
  // future-version message, not the new one.
  const snap = JSON.stringify({
    backup: { kind: 'nur-al-dhikr-backup', schemaVersion: 999, appVersion: '99.0.0', data: {} },
  });
  await seed(page, { lang: 'en', snapshot: snap });
  await tapRestore(page);
  await expect
    .poll(() => page.evaluate(() => window.__toasts || []), { timeout: 10000 })
    .toContain(FUTURE.en);
  await expect(page.locator('[data-action="import-backup-confirmed"]')).toHaveCount(0);
});

test('a valid snapshot still opens the confirmation before anything restores', async ({ page }) => {
  const snap = JSON.stringify({
    backup: {
      kind: 'nur-al-dhikr-backup',
      schemaVersion: 3,
      appVersion: '5.17.279',
      exportedAt: new Date().toISOString(),
      data: { favorites: [{ surah: 1, ayah: 1 }] },
    },
  });
  await seed(page, { lang: 'en', snapshot: snap });
  const { before } = await tapRestore(page);
  const confirm = page.locator('[data-action="import-backup-confirmed"]');
  await expect(confirm).toBeVisible({ timeout: 5000 });
  // Nothing restored yet: the saved favorites are untouched.
  expect(await favoritesOf(page)).toBe(before);
});
