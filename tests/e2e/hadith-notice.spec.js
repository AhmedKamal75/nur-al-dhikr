/**
 * e2e/hadith-notice.spec.js (v5.17.325, C120) — the hadith reveal's give-up.
 *
 * The hadith reveal was the third one with its own loop. It is the shared watch
 * now, and a watch that ends without the card on screen says so: the same
 * sentence shape as the verse notice, naming the hadith the way the card does
 * ("Nawawi 30"), in a slot that exists on arrival and is never dismissible.
 *
 * These pin no viewport on purpose: they are about the notice, not about a
 * layout at a width, so they belong to the state tier and run on desktop alone.
 */
import { test, expect } from './fixtures.js';

const seed = (page) =>
  page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', reduceMotion: true, offlineEssentialsAuto: false },
      })
    );
  });

async function boot(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page);
}

test('a successful hadith reveal leaves the give-up silent @state', async ({ page }) => {
  await boot(page);
  await page.goto('#/hadith/nawawi?n=30');
  await expect(page.locator('#hadith-30')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#hadith-30')).toBeInViewport({ timeout: 15000 });
  // A suite that only knows what happens when the reveal fails will happily ship
  // a notice that always shows.
  await expect(page.locator('#hadith-notice')).toBeHidden();
  expect((await page.locator('#hadith-notice').innerText()).trim()).toBe('');
});

test('the hadith give-up is visible wherever the failure leaves the reader @state', async ({
  page,
}) => {
  await boot(page);
  await page.goto('#/hadith/nawawi?n=30');
  await expect(page.locator('#hadith-30')).toBeInViewport({ timeout: 20000 });
  // A failure does not leave the reader at the top: the watch is still trying to
  // reach the card, so the page sits near it. Say what the app says when it
  // cannot, and the sentence has to be on screen from there.
  await page.keyboard.press('End');
  await page.waitForTimeout(400);
  await page.evaluate(async () => {
    const m = await import('/js/ui/readerNotice.js');
    m.noteHadithRevealFailed('Nawawi', '30', 'en');
  });
  const notice = page.locator('#hadith-notice');
  await expect(notice).toBeVisible({ timeout: 5000 });
  await expect(notice).toBeInViewport({ timeout: 5000 });
  await expect(notice).toContainText('Nawawi 30');
});
