/**
 * e2e/lazy-sheets.spec.js — v5.2.18 kept in-tree (was a temporary probe).
 * Every on-demand modal/sheet chunk must open with real content in a
 * real browser. Unit tests pin the builders; only the browser proves
 * the dynamic import + openModal path they travel.
 */
import { test, expect } from './fixtures.js';

test('sheets: drill from more-sheet through track to plan, plus study', async ({ page }) => {
  // (v5.17.2, matrix) same rationale as follow.spec.js: a long drill with
  // fixed sleeps across four routes. Triple the budget; assertions intact.
  test.slow();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  await page.goto('#/mushaf?page=2');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  // (2026-12-29) WAIT FOR THE PAGE, NOT FOR #main. A loading skeleton fills #main
  // too, so this used to look for the next control while the mushaf was still
  // fetching - and a missing control and a control that has not been drawn yet
  // look identical to a locator. The article with its own page number is the
  // page itself.
  await expect(
    page.locator('.view--mushaf .mushaf-page[data-page]:not(.mushaf-page--pending)').first()
  ).toBeVisible({ timeout: 30000 });
  // THE MUSHAF OPENS FULLSCREEN, and in fullscreen the windowed topbar's
  // mushaf-more does not exist: the fullscreen bar carries settings, jump, page
  // find and the exit, not the ⋯ sheet. Leave fullscreen first so the drill path
  // this spec was written for is the one it walks.
  //
  // (2026-12-30) AND THE EXIT IS NOT CLICKABLE UNTIL THE CHROME IS REVEALED. At
  // rest in fullscreen the bar is `visibility:hidden` (body.mushaf-fs-idle) and a
  // pointer move or a tap brings it back - that is the mode's stated design ("the
  // page and nothing else"), not a defect. Playwright will not move the pointer to
  // an element it reads as invisible, and the reveal needs exactly that pointer
  // move, so the click deadlocked against the reveal it required. One pointer move
  // is what a reader does, and it is the whole fix; the control is interactive on
  // the same frame it appears (measured: 0ms to visible after the move).
  await page.mouse.move(200, 400);
  await page.mouse.move(220, 420);
  const exitFs = page.locator('[data-action="mushaf-toggle-fullscreen"]').first();
  if (await exitFs.count()) {
    await expect(exitFs, 'the pointer move reveals the exit control').toBeVisible({
      timeout: 8000,
    });
    await exitFs.click();
    await expect(page.locator('.view--mushaf-fullscreen')).toHaveCount(0, { timeout: 10000 });
  }
  const moreBtn = page.locator('#main [data-action="mushaf-more"]').first();
  await expect(moreBtn).toBeVisible({ timeout: 20000 });

  await moreBtn.click();
  await expect(page.locator('.modal__body')).not.toBeEmpty({ timeout: 8000 });
  await page.locator('.modal [data-action="mushaf-open-jump"]').first().click();
  await expect(page.locator('.modal__body')).not.toBeEmpty({ timeout: 8000 });
  await page.locator('.modal__close').first().click();
  await expect(page.locator('.modal__body')).toHaveCount(0, { timeout: 5000 });

  await moreBtn.click();
  await expect(page.locator('.modal__body')).not.toBeEmpty({ timeout: 8000 });
  await page.locator('.modal [data-action="mushaf-open-track"]').first().click();
  await expect(page.locator('.modal__body')).not.toBeEmpty({ timeout: 8000 });
  await page.locator('.modal [data-action="khatma-open-plan"]').first().click();
  await expect(page.locator('.modal__body')).not.toBeEmpty({ timeout: 8000 });
  await page.locator('.modal__close').first().click();
  await expect(page.locator('.modal__body')).toHaveCount(0, { timeout: 5000 });

  // The ayah-study modal travels its own on-demand chunk (lazyData).
  await page.goto('#/quran?id=112');
  await expect(page.locator('.ayah-card').first()).toBeVisible({ timeout: 20000 });
  await page.locator('[data-action="tafsir-open"]').first().click();
  await expect(page.locator('.modal__body')).not.toBeEmpty({ timeout: 8000 });
  await page.locator('.modal__close').first().click();

  // The hadith leaf is optional Home content after the sparse-home redesign.
  // Opt into it through Settings, then prove the lazy leaf renders.
  await page.goto('#/hadith');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await page.waitForTimeout(1000);
  await page.goto('#/settings');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  const content = page.locator('#settings-sec-content');
  if ((await content.getAttribute('open')) == null) await content.locator('summary').click();
  const hadithToggle = page.locator('input[data-action="home-panel-toggle"][data-id="hadith"]');
  await expect(hadithToggle).toBeVisible({ timeout: 10000 });
  if (!(await hadithToggle.isChecked())) await hadithToggle.check({ force: true });
  await page.goto('#/home');
  await page.waitForTimeout(1500);
  const home = await page.locator('#main').innerHTML();
  expect(home.includes('panel--hadith-daily'), 'opted-in Home renders the daily hadith card').toBe(
    true
  );

  expect(pageErrors, `uncaught exceptions: ${pageErrors.join('\n')}`).toEqual([]);
  expect(consoleErrors, `console errors: ${consoleErrors.join('\n')}`).toEqual([]);
});
