import { test, expect } from './fixtures.js';

/**
 * A TAP ON A WORD BRINGS THE CHROME BACK, AND STILL OPENS THE WORD.
 *
 * Measured before this change, in fullscreen with the bar faded: a touch tap on
 * PAPER brought the bar back and opened nothing, while a touch tap on a WORD
 * opened the word study and left mushaf-fs-idle set - the chrome away while a
 * modal sat over the page. The cause was one early return in chromeActivity
 * (js/app/events.js), which skipped the idle-timer reset for any pointerdown on
 * a glyph.
 *
 * This is a TOUCH test on a touch context, because the fault was on the finger
 * path and the mushaf specs had been tapping with a mouse.
 */
test.use({ hasTouch: true });

test('a touch tap on a word brings the bar back and opens the word @geometry', async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(() =>
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({ settings: { language: 'en', reduceMotion: true } })
    )
  );
  await page.goto('#/mushaf?page=1');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });

  const toggle = page
    .locator('[data-action="toggle-mushaf-fullscreen"], [data-action="mushaf-fullscreen-toggle"]')
    .first();
  if (await toggle.count()) await toggle.tap().catch(() => {});
  await page.waitForTimeout(600);
  expect(
    await page.evaluate(() => document.body.classList.contains('is-mushaf-fullscreen')),
    'the page is in fullscreen'
  ).toBe(true);

  // Arm the fade: it follows pointer activity, and arriving in fullscreen means
  // no activity has happened yet.
  await page.mouse.move(120, 320);
  await expect
    .poll(async () => page.evaluate(() => document.body.classList.contains('mushaf-fs-idle')), {
      timeout: 15000,
    })
    .toBe(true);

  const word = await page.evaluate(() => {
    for (const g of document.querySelectorAll('.mushaf-glyph[data-action="word-tap"]')) {
      const r = g.getBoundingClientRect();
      if (r.width > 20 && r.y > 60 && r.bottom < innerHeight - 40) {
        return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
      }
    }
    return null;
  });
  expect(word, 'a word on the page').not.toBeNull();

  await page.touchscreen.tap(word.x, word.y);
  await page.waitForTimeout(900);

  const after = await page.evaluate(async () => {
    const { store } = await import('/js/core/state.js');
    const s = store.getState();
    return {
      idle: document.body.classList.contains('mushaf-fs-idle'),
      word: Boolean(s.activeWordStudy),
    };
  });
  expect(after.word, 'the word study still opens').toBe(true);
  expect(after.idle, 'the chrome came back with it').toBe(false);
});
