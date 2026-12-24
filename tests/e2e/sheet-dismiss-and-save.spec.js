import { test, expect } from './fixtures.js';

/** (5.17.335) The dismissal rule and the failed-save rule, each proved alone.
 *
 *  Both come from gate 51582645199: `recovery-gift-lists.spec.js:88` found the
 *  sadaqah sheet gone after a tap on Save. The trace showed the editor closed
 *  during the save, with no failed request and no page error, so the close came
 *  from one of the two paths these tests pin:
 *
 *  - the backdrop rule fired on the click target alone, so a press that began
 *    inside the sheet and finished on the overlay closed it;
 *  - the save's `catch` closed the sheet on any failure, taking the reader's
 *    typed note with it and saying nothing.
 *
 *  Each test reddens on the code before the fix and passes after it. Neither
 *  touches a timeout: they assert state, not timing.
 */

async function openSadaqahSheet(page) {
  await page.addInitScript(() =>
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({ settings: { language: 'en', themeMode: 'dark', reduceMotion: true } })
    )
  );
  await page.goto('#/home');
  await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 20000 });
  await page.evaluate(async () => {
    const { clickHandlers } = await import('/js/app/handlers/worship.js');
    await clickHandlers['sadaqah-open-editor']();
  });
  await expect(page.locator('.modal-overlay')).toBeVisible({ timeout: 10000 });
}

test('a press inside the sheet that ends on the overlay does not dismiss it', async ({ page }) => {
  await openSadaqahSheet(page);
  await page.locator('[name="note"]').fill('Half-typed note');

  // Press on the note field, release on the backdrop. The browser can land the
  // release there when a re-render replaces the sheet under the pointer.
  await page.evaluate(() => {
    const input = document.querySelector('[name="note"]');
    const overlay = document.querySelector('.modal-overlay');
    input.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  await expect(page.locator('.modal-overlay')).toBeVisible();
  await expect(page.locator('[name="note"]')).toHaveValue('Half-typed note');
});

test('a press that starts and ends on the overlay still dismisses it', async ({ page }) => {
  await openSadaqahSheet(page);

  await page.evaluate(() => {
    const overlay = document.querySelector('.modal-overlay');
    overlay.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  await expect(page.locator('.modal-overlay')).toHaveCount(0);
});

test('a save that fails keeps the sheet open, the note, and says so', async ({ page }) => {
  await openSadaqahSheet(page);
  await page.locator('[name="note"]').fill('Note that must survive');

  // Make the post-save re-render throw. The list is replaced with
  // `list.outerHTML = ...`, so an own setter that throws is the failure the
  // handler's catch exists for.
  await page.evaluate(() => {
    const list = document.querySelector('[data-gift-list]');
    Object.defineProperty(list, 'outerHTML', {
      configurable: true,
      get() {
        return '';
      },
      set() {
        throw new Error('render failed');
      },
    });
  });

  await page.locator('form[data-form="sadaqah-entry"] [type="submit"]').click();

  await expect(page.locator('.modal-overlay')).toBeVisible();
  await expect(page.locator('[name="note"]')).toHaveValue('Note that must survive');
  await expect(page.locator('[role="status"], [role="alert"], .toast').first()).toContainText(
    /Something went wrong/i
  );
});
