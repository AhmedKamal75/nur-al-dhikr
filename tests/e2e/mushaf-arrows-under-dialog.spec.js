/**
 * e2e/mushaf-arrows-under-dialog.spec.js — (C81) an arrow key must not turn the
 * page behind an open dialog.
 *
 * The page-turn branch in events.js required only "the mushaf view" and "not in
 * a widget that owns its arrows", so an ArrowLeft inside the study modal, jump
 * sheet, page find or drawer reached it, turned the page under the dialog and
 * pushed a real history entry. Closing the dialog left the reader on a different
 * page, and Back walked page history instead of closing anything.
 *
 * Both halves are asserted here: the page does not move AND no history entry is
 * added, because a turn that is undone still pollutes Back. The last case is the
 * control: with no dialog open the same key still turns the page.
 */
import { test, expect } from './fixtures.js';

const pageParam = (url) =>
  new URL(url.replace(/^[^#]*/, 'http://x/')).hash.match(/page=(\d+)/)?.[1];

async function openMushaf(page) {
  await page.goto('#/mushaf?page=2');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  const ayah = page.locator('[data-action="mushaf-ayah-tap"]').first();
  await expect(ayah).toBeVisible({ timeout: 20000 });
  await ayah.click();
  // The tap opens word study; the ayah-level study modal is its continuation.
  const wordStudy = page.locator('.modal').first();
  await expect(wordStudy).toBeVisible({ timeout: 20000 });
  await wordStudy.locator('[data-action="tafsir-open"]').first().click();
  await expect(page.locator('.mushaf-ayah-detail').first()).toBeVisible({ timeout: 20000 });
}

test('an arrow under the study modal turns no page and adds no history', async ({ page }) => {
  test.setTimeout(90000);
  await openMushaf(page);
  const before = { url: page.url(), length: await page.evaluate(() => history.length) };
  expect(pageParam(before.url), 'the reader starts on page 2').toBe('2');

  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(600);

  // History first: a turn that gets undone still pollutes Back, so this is the
  // assertion that names the real damage.
  expect(await page.evaluate(() => history.length), 'no history entry was added').toBe(
    before.length
  );
  expect(pageParam(page.url()), 'the page behind the dialog did not turn').toBe('2');
  expect(page.url(), 'the URL is untouched').toBe(before.url);
  await expect(
    page.locator('.mushaf-ayah-detail').first(),
    'the dialog is still open'
  ).toBeVisible();

  // The other direction, and the jump sheet, are the same branch.
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(600);
  expect(pageParam(page.url())).toBe('2');
  expect(await page.evaluate(() => history.length)).toBe(before.length);
});

test('an arrow under the nav drawer turns no page @state', async ({ page }) => {
  test.setTimeout(90000);
  // The drawer sheet is the mobile presentation (the desktop rail collapses
  // instead), so this case runs at a phone width.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('#/mushaf?page=2');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  const before = { url: page.url(), length: await page.evaluate(() => history.length) };
  await page.locator('[data-action="nav-toggle"]').first().click();
  await expect(page.locator('body')).toHaveClass(/nav-drawer-open/, { timeout: 10000 });
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => history.length)).toBe(before.length);
  expect(pageParam(page.url())).toBe('2');
});

test('control: with no dialog open the same arrow still turns the page', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('#/mushaf?page=2');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  // #main is satisfied by the loading skeleton, which measured 2.4s before the
  // reader accepted a key on an idle machine and stretches on a loaded runner,
  // so this gate used to press into a page that was not there yet. Wait for the
  // content, as the two cases above already do; the assertion is unchanged.
  await expect(page.locator('[data-action="mushaf-ayah-tap"]').first()).toBeVisible({
    timeout: 20000,
  });
  const before = { url: page.url(), length: await page.evaluate(() => history.length) };
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('ArrowLeft');
  await expect
    .poll(() => pageParam(page.url()), { timeout: 10000 })
    .not.toBe(pageParam(before.url));
  expect(await page.evaluate(() => history.length), 'the turn pushes history').toBeGreaterThan(
    before.length
  );
});
