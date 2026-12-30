/**
 * e2e/player-fs-min.spec.js — (sweep) minimize from mushaf fullscreen:
 * the fs console carries a minimize chevron, the slim pill overlays the
 * book (exactly one chrome — the rows yield), and restore brings the
 * session console back with audio untouched.
 */
import { test, expect } from './fixtures.js';

test('player fs minimize: pill overlays the book, restore returns', async ({ page }) => {
  // Audio session start dominates the clock (network fetch + engine
  // warmup), like the other audio specs — 120s, same as mushaf-zoom.
  test.setTimeout(120000);
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  // Page 4 sits mid-Baqarah: its fullscreen spread is single-surah, so
  // the transport carries direct from-here play (page 2's spread opens
  // the surah picker instead — covered by the picker unit pins).
  await page.goto('#/mushaf?page=4');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await page.waitForTimeout(2000);
  // (2026-12-30) THERE IS NO ENTER STEP ANY MORE. Arriving at the mushaf IS
  // fullscreen (c9e45f3f, "the page is the landing state"), so the old first step
  // clicked the toggle to enter a mode the route was already in - and on this head
  // that click LEAVES fullscreen, while at rest the control is not even in the DOM
  // on page 4 (measured: absent at rest and after a pointer move). The contract this
  // spec is about - minimize from the fullscreen console, the pill overlays the
  // book, restore returns - is unchanged; only the way in was stale.
  await expect(page.locator('body.is-mushaf-fullscreen')).toBeAttached({ timeout: 8000 });
  // Start a verse session from the fullscreen play button. Two distinct pointer
  // moves first, and only once the controls are in the DOM: the bar is faded at rest
  // and a move is what a reader makes to bring it back, but a move that lands while
  // the app is still booting finds no listener bound yet, and a move to the same
  // coordinates as the last one is not a move at all. Measured on this head: one
  // move over a drawn bar takes the play control from `visibility:hidden` to visible
  // 44x44 on the next frame.
  await expect(page.locator('.mushaf-fs-controls')).toBeAttached({ timeout: 15000 });
  await page.mouse.move(195, 400);
  await page.mouse.move(300, 500);
  const fsPlay = page.locator('.mushaf-fs-controls [data-action="surah-play"]').first();
  await expect(fsPlay).toBeVisible({ timeout: 8000 });
  await fsPlay.click();
  const fsConsole = page.locator('.mushaf-fs-console');
  await expect(fsConsole).toBeAttached({ timeout: 20000 });
  await page.mouse.move(200, 400);
  await expect(fsConsole).toBeVisible({ timeout: 8000 });
  // The fs console carries minimize.
  const fsMin = fsConsole.locator('[data-action="player-min-toggle"]').first();
  await expect(fsMin).toBeVisible({ timeout: 8000 });
  await fsMin.click();
  // Pill overlays the book; the full rows yield (exactly one chrome).
  await expect(page.locator('.player-bar--min')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('.mushaf-fs-console')).toHaveCount(0, { timeout: 5000 });
  // Restore from the pill → session console back, position kept.
  await page.locator('.player-bar--min [data-action="player-min-toggle"]').click();
  await expect(page.locator('.mushaf-fs-console')).toBeVisible({ timeout: 10000 });
  expect(pageErrors).toEqual([]);
});
