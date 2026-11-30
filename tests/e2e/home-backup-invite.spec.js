/**
 * e2e/home-backup-invite.spec.js (C30) — the backup invitation on Home.
 * A returning reader with saved things and no backup sees one calm card
 * with one door; the door is the Settings export action (a real download),
 * which clears the card; "dismiss" hides it for today and survives a reload.
 * A reader with nothing saved never sees it. EN and AR at phone width.
 */
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, acceptDownloads: true });

const seed = (
  page,
  {
    lang = 'en',
    favorites = ['adh-mor-001', 'adh-mor-003a', 'adh-mor-003b', 'adh-mor-003c', 'adh-mor-010'],
  } = {}
) =>
  page.addInitScript(
    ([l, favs]) => {
      if (sessionStorage.getItem('seeded')) return; // reloads keep their own state
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({
          settings: { language: l, reduceMotion: true, offlineEssentialsAuto: false },
          favorites: favs,
          statistics: { totalRecitations: 40 },
          history: [{ itemId: 'adh-mor-003a', categoryId: 'morning', ts: Date.now() }],
        })
      );
    },
    [lang, favorites]
  );

const card = (page) => page.locator('[data-home-invite="backup"]');

for (const lang of ['en', 'ar']) {
  test(`backup invitation: shows, one door downloads a backup and clears it (${lang})`, async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await seed(page, { lang });
    await page.goto('#/library');
    await expect(card(page)).toBeVisible({ timeout: 20000 });
    await card(page).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `/downloads/c30-backup-invite-${lang}-390.png` });

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      card(page).locator('[data-action="export-backup"]').click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.json$/);
    await expect(card(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('backup invitation: dismiss hides it for today and survives a reload', async ({ page }) => {
  await seed(page);
  await page.goto('#/library');
  await expect(card(page)).toBeVisible({ timeout: 20000 });
  await card(page).locator('[data-action="home-invite-dismiss"]').click();
  await expect(card(page)).toHaveCount(0);
  // the persist is debounced: reload only once the dismissal is on disk
  await page.waitForFunction(
    () =>
      !!JSON.parse(localStorage.getItem('nurAlDhikr:v2:state') || '{}').settings?.dismissedInvites
        ?.backup,
    null,
    { timeout: 10000 }
  );
  await page.reload();
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await page.waitForTimeout(1000);
  await expect(card(page)).toHaveCount(0);
});

test('backup invitation: a reader with nothing saved never sees it', async ({ page }) => {
  await seed(page, { favorites: [] });
  await page.goto('#/library');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await page.waitForTimeout(1000);
  await expect(card(page)).toHaveCount(0);
});
