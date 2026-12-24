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
    input.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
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
    overlay.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  await expect(page.locator('.modal-overlay')).toHaveCount(0);
});

test('a save whose list cannot refresh logs the gift once and keeps the sheet', async ({
  page,
}) => {
  await openSadaqahSheet(page);
  const count = () =>
    page.evaluate(
      async () => (await import('/js/core/state.js')).store.getState().sadaqahLog.length
    );
  const before = await count();
  await page.locator('[name="note"]').fill('Gift that must be logged once');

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

  // The entry landed: the dispatch happens before the render, so a render that
  // throws is not a failed save. Exactly one entry, and no error toast telling
  // the reader it failed when it did not.
  await expect.poll(count).toBe(before + 1);
  await expect(page.locator('.modal-overlay')).toBeVisible();
  await expect(page.locator('[name="note"]')).toHaveValue('');
  // The toast says the gift was logged, not that something went wrong: the
  // entry is saved and only the list refresh failed.
  await expect(page.locator('.toast, [role="status"], [role="alert"]').first()).toContainText(
    /not in the list yet/i
  );

  // A second press must not log a second gift from the same values. After the
  // reset the button is unavailable, so the second press has nothing to press -
  // which is the affordance, not a silence: the reader can see why.
  const save = page.locator('form[data-form="sadaqah-entry"] [type="submit"]');
  await expect(save).toBeDisabled();
  await expect.poll(count).toBe(before + 1);
});

test('a backdrop click with no press at all still dismisses the sheet', async ({ page }) => {
  // Assistive-technology activation, a synthetic click and a click after
  // pointercancel all arrive with no pointerdown. Absence of evidence has to
  // fall back to the old behaviour, or a screen-reader user has a sheet they
  // cannot close.
  await openSadaqahSheet(page);
  await page.evaluate(() => {
    const overlay = document.querySelector('.modal-overlay');
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
});

test('a submit during boot does not navigate the page away', async ({ page }) => {
  // The submit delegation used to be bound at the END of boot, after the
  // library download. The click delegation is bound before the first paint, so
  // a sheet could be opened and submitted inside that window, and with no
  // listener to stop it the browser did what a form does: a GET navigation
  // carrying every field in the URL. The sheet and the note were destroyed, and
  // the note landed in the URL bar and the history.
  //
  // The stall is the boot window itself, held open on the import boot awaits
  // before bindGlobalEvents(), so the test does not have to win a race to
  // reproduce it.
  let release;
  const stalled = new Promise((r) => (release = r));
  await page.route('**/data/catalog.json', async (route) => {
    release();
    await new Promise((r) => setTimeout(r, 20000));
    await route.continue();
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({ settings: { language: 'en', themeMode: 'dark', reduceMotion: true } })
    )
  );
  await page.goto('#/home');
  await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 20000 });
  // The stall must actually be in force before the submit, or this test proves
  // nothing: it would be the ordinary post-boot path that already worked.
  await stalled;
  await page.evaluate(async () => {
    const { clickHandlers } = await import('/js/app/handlers/worship.js');
    await clickHandlers['sadaqah-open-editor']();
  });
  await expect(page.locator('.modal-overlay')).toBeVisible({ timeout: 10000 });
  await page.locator('[name="note"]').fill('Note typed during boot');

  // Capture the count BEFORE the press. `logged > 0` proves an entry exists, not
  // that this press made it - a save that navigated nowhere and wrote nothing
  // would pass it on a state that already had one. The sibling test in this file
  // captures a before; this one now matches it.
  const before = await page.evaluate(
    async () => (await import('/js/core/state.js')).store.getState().sadaqahLog.length
  );

  await page.locator('form[data-form="sadaqah-entry"] [type="submit"]').click();

  // The save itself succeeds here, so the form legitimately resets; what must
  // not happen is the sheet going away, the gift going missing, or the note
  // reaching the URL.
  const logged = await page.evaluate(
    async () => (await import('/js/core/state.js')).store.getState().sadaqahLog.length
  );
  expect(logged).toBe(before + 1);
  await expect(page.locator('.modal-overlay')).toBeVisible();
  expect(page.url()).not.toContain('note=');
  expect(page.url()).not.toContain('amount=');
});

test('a slow press that starts in the sheet and ends on the backdrop does not dismiss it', async ({
  page,
}) => {
  // The rule is about the gesture, not about how long it took. A reader who
  // presses in a field and drags out to the backdrop is selecting text, and the
  // release can land a second or more later - a clock would call that press
  // stale and dismiss the sheet, losing the note this whole change exists for.
  await openSadaqahSheet(page);
  await page.locator('[name="note"]').fill('Note dragged over');

  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const input = document.querySelector('[name="note"]');
        const overlay = document.querySelector('.modal-overlay');
        input.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        // A real gesture releases before it clicks; the release is what tells
        // the press rule that this click belongs to this gesture.
        setTimeout(
          () => input.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })),
          1400
        );
        setTimeout(() => {
          overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          resolve();
        }, 1500);
      })
  );

  await expect(page.locator('.modal-overlay')).toBeVisible();
  await expect(page.locator('[name="note"]')).toHaveValue('Note dragged over');
});

test('an empty gift form offers no Save, and a filled one does', async ({ page }) => {
  await openSadaqahSheet(page);
  const save = page.locator('form[data-form="sadaqah-entry"] [type="submit"]');

  // Nothing typed: the button is unavailable rather than a press that does
  // nothing and says nothing.
  await expect(save).toBeDisabled();

  await page.locator('[name="note"]').fill('Food for a neighbour');
  await expect(save).toBeEnabled();

  await page.locator('[name="note"]').fill('');
  await expect(save).toBeDisabled();

  // Whitespace is not a note either, and the submit handler trims the same way.
  await page.locator('[name="note"]').fill('   ');
  await expect(save).toBeDisabled();
});
