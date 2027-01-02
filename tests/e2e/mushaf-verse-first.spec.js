/**
 * mushaf-verse-first.spec.js — (5.17.384, permanent)
 *
 * The council's decision, driven rather than recalled: a tap on a verse opens
 * the verse and leaves the chrome alone; the chrome comes back on a gesture of
 * its own (a drag or scroll up past the top, and the handle in the furniture);
 * and the page never moves under the finger.
 *
 * Written to the state the gesture depends on - the bar's idle class - and to a
 * wait for the surface rather than a sleep, because the study sheet is fetched
 * after the tap and took 2.0s on page 3 and 3.5s on page 4 on a cold page. That
 * timing is exactly what made the 5.17.383 guard green alone and red in its own
 * file.
 */
import { test, expect } from '@playwright/test';

test.use({ hasTouch: true });

const VIEWPORT = { width: 390, height: 844 };

/** Wait for the fullscreen bar to be faded, which is the state a reader reads in. */
async function barFaded(page) {
  await page
    .waitForFunction(() => document.body.classList.contains('mushaf-fs-idle'), null, {
      timeout: 20000,
    })
    .catch(() => {});
  return page.evaluate(() => document.body.classList.contains('mushaf-fs-idle'));
}

test('MVF-01 @geometry a tap on a verse opens it and leaves the chrome alone', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await page.goto('/#/mushaf?page=3');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 60000 });
  await page.waitForFunction(
    () => {
      const host = document.querySelector('.mushaf-glyph-host');
      return !!host && (host.dataset.revealed === '1' || !!host.dataset.glyphFallback);
    },
    null,
    { timeout: 45000 }
  );
  const revealed = await page.evaluate(
    () => document.querySelector('.mushaf-glyph-host')?.dataset.revealed === '1'
  );
  test.skip(!revealed, 'the print page never drew here, so there is no verse to tap');

  expect(await barFaded(page), 'the bar is faded before the tap').toBe(true);

  const word = page.locator('.mushaf-glyph[data-ayah]').nth(4);
  await word.waitFor({ state: 'visible', timeout: 15000 });
  const before = await word.boundingBox();
  expect(before, 'the verse has a box, so this is a real pointer target').not.toBeNull();
  // The page's own box, so "it did not move under the finger" is measured on a
  // node that survives the re-render the sheet's opening causes.
  const pageBox = () =>
    page.evaluate(() => {
      const el = document.querySelector('.mushaf-page');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y) };
    });
  const pageBefore = await pageBox();

  // ONE tap, and a TOUCH tap: a mouse click is preceded by a pointermove, and a
  // pointermove over the page is the mouse's own route to the chrome (it is not
  // a tap, and it is not what this spec is measuring).
  await page.touchscreen.tap(before.x + before.width / 2, before.y + before.height / 2);

  const surface = page.locator('.modal__body, .mushaf-tray');
  await surface.first().waitFor({ state: 'visible', timeout: 15000 });
  await expect(surface.first(), 'the verse opens on one tap').toBeVisible();
  expect(
    await page.evaluate(() => document.body.classList.contains('mushaf-fs-idle')),
    'and the chrome stays hidden - the tap was for the verse, not for the toolbar'
  ).toBe(true);

  // The page must not move under the finger. Measured on the page's own box, not
  // on the verse's node: opening the sheet re-renders the page, so a locator that
  // holds a glyph waits forever for a node that no longer exists.
  const pageAfter = await pageBox();
  expect(pageAfter, 'the page is still drawn').not.toBeNull();
  expect(
    Math.abs(pageAfter.y - pageBefore.y) + Math.abs(pageAfter.x - pageBefore.x),
    'the page did not move under the finger when the sheet opened'
  ).toBeLessThan(2);
});

test('MVF-02 @geometry the chrome comes back on a gesture, not on a tap', async ({ page }) => {
  await page.setViewportSize(VIEWPORT);
  await page.goto('/#/mushaf?page=3');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 60000 });
  await page.waitForTimeout(2500);

  expect(await barFaded(page), 'the bar is faded before the gesture').toBe(true);

  // A drag down past the top - the touch shape of سورة's scroll-up.
  await page.mouse.move(195, 300);
  await page.mouse.down();
  await page.mouse.move(195, 420, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  expect(
    await page.evaluate(() => document.body.classList.contains('mushaf-fs-idle')),
    'a drag past the top brings the chrome back'
  ).toBe(false);

  // (2026-12-28, 5.17.387) THE HANDLE IS NOT DRAWN AT REST. body.mushaf-fs-idle
  // gives it opacity:0 AND pointer-events:none (assets/css/quran.css:2220), because
  // leaving it drawn put a grey pill on the printed page - so a click aimed at it
  // from idle lands on the paper, which is what this test was hitting. The reader's
  // way back from idle is a gesture, and a pointer MOVING over the page is one:
  // 5.17.387 made a move a reveal again while keeping a pointerdown on a glyph a
  // tap on that verse.
  await page.waitForFunction(() => document.body.classList.contains('mushaf-fs-idle'), null, {
    timeout: 15000,
  });
  await page.mouse.move(195, 300);
  await page.mouse.move(210, 340, { steps: 5 });
  await page.waitForTimeout(400);
  expect(
    await page.evaluate(() => document.body.classList.contains('mushaf-fs-idle')),
    'a pointer moving over the page brings the chrome back'
  ).toBe(false);

  // And the handle, once the chrome is up: it is a control a reader can aim at
  // without aiming at a word, and tapping it must keep the chrome rather than let
  // the three-second fade take it.
  await page.locator('[data-action="mushaf-reveal-chrome"]').first().click();
  await page.waitForTimeout(400);
  expect(
    await page.evaluate(() => document.body.classList.contains('mushaf-fs-idle')),
    'the handle keeps the chrome up'
  ).toBe(false);
});
