import { test, expect } from './fixtures.js';

/** (5.17.335) The guarded path, proved separately from the unguarded one.
 *
 *  `sheet-dismiss-and-save.spec.js` pins the dismissal rule on the sadaqah
 *  sheet, which has no discard guard. That is why 5.17.334 shipped a regression
 *  nobody saw: on the three editor sheets that DO carry
 *  `form[data-editor-discard-guard]` - the item, category and library editors -
 *  a press in a field followed by a mis-aimed tap on the backdrop closed the
 *  sheet and threw the typing away.
 *
 *  The mechanism was one click read twice. `isBackdropDismissal` cleared the
 *  press when it answered. The guard's capture listener read first, concluded
 *  "the press started inside the sheet", and declined - a decline that does not
 *  stop propagation - so the app's click delegation read the SAME click, found
 *  no press, and the tri-state fallback read "no evidence" as "dismiss". The
 *  first reader destroyed the evidence for the second.
 *
 *  So these tests are about a guarded sheet and its unguarded sibling, not about
 *  the sadaqah sheet:
 *   1. guarded, press in a field, click on the backdrop -> the sheet stays, with
 *      the typing intact (this is the regression; it fails on 5.17.334);
 *   2. guarded, a press that really starts on the backdrop -> the guard asks
 *      before anything is thrown away;
 *   3. unguarded, a press that really starts on the backdrop -> it dismisses,
 *      which is the opposite outcome on the same gesture, from the same rule;
 *   4. unguarded, a click with no press at all -> it dismisses, which is how
 *      assistive-technology activation closes a sheet.
 */

const SEED = {
  settings: { language: 'en', themeMode: 'light', reduceMotion: true },
  // Any truthy entry makes the editor route an item into the custom path, which
  // is the path that renders `data-editor-discard-guard`.
  customContent: {
    'e2e-library': {
      metadata: { id: 'e2e-library', name: { en: 'E2E', ar: 'اختبار' } },
      categories: [{ id: 'e2e-category', name: { en: 'E2E', ar: 'اختبار' }, items: [] }],
    },
  },
};

async function boot(page) {
  await page.addInitScript((seed) => {
    localStorage.setItem('nurAlDhikr:v2:state', JSON.stringify(seed));
  }, SEED);
  await page.goto('#/home');
  await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 20000 });
}

/** A sheet that carries the discard guard: the custom item editor. */
async function openGuardedEditor(page) {
  await page.evaluate(async () => {
    const { clickHandlers } = await import('/js/app/handlers/content.js');
    clickHandlers['content-new-item']({
      libraryId: 'e2e-library',
      categoryId: 'e2e-category',
    });
  });
  await expect(page.locator('form[data-editor-discard-guard]')).toBeVisible({ timeout: 10000 });
}

/** A sheet with no guard on the same form: a bundled card's editor.
 *
 *  The handler resolves the card through the library catalog, so it can only
 *  open once the catalog is loaded. This used to dispatch straight after the
 *  chrome appeared and passed only where the timing happened to work - it failed
 *  under the evidence matrix's parallel load on the tablet project, the first
 *  place it ever ran under real contention. The wait is for the reader-visible
 *  proof that the catalog is in: the Home screen's own link into a bundled
 *  category, which is drawn from the catalog and nowhere else.
 */
async function openUnguardedEditor(page) {
  await expect(page.locator('a[href*="#/category/morning"]').first()).toBeVisible({
    timeout: 20000,
  });
  await page.evaluate(async () => {
    const { clickHandlers } = await import('/js/app/handlers/content.js');
    clickHandlers['content-edit-item']({
      categoryId: 'morning',
      itemId: 'adh-mor-001',
    });
  });
  await expect(page.locator('form[data-form="item"]')).toBeVisible({ timeout: 10000 });
  expect(await page.locator('form[data-editor-discard-guard]').count()).toBe(0);
}

test('a mis-aimed tap does not throw away typing in a guarded sheet', async ({ page }) => {
  await boot(page);
  await openGuardedEditor(page);
  const field = page.locator('form[data-editor-discard-guard] [name="titleEn"]');
  await field.fill('Typed and not saved');

  // Press inside the field, release on the backdrop. This is the gesture that
  // closed the sheet on 5.17.334.
  await page.evaluate(() => {
    const input = document.querySelector('form[data-editor-discard-guard] [name="titleEn"]');
    const overlay = document.querySelector('.modal-overlay');
    input.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    input.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  await expect(page.locator('form[data-editor-discard-guard]')).toBeVisible();
  await expect(field).toHaveValue('Typed and not saved');
});

test('a press that starts on the backdrop asks before discarding a guarded sheet', async ({
  page,
}) => {
  await boot(page);
  await openGuardedEditor(page);
  await page.locator('form[data-editor-discard-guard] [name="titleEn"]').fill('Also unsaved');

  await page.evaluate(() => {
    const overlay = document.querySelector('.modal-overlay');
    overlay.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    overlay.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  // The guard replaces the form with its keep/discard prompt; nothing is gone yet.
  await expect(page.locator('.editor-discard')).toBeVisible();
  await expect(page.locator('form[data-editor-discard-guard]')).toBeHidden();
});

test('a press that starts on the backdrop still dismisses an unguarded sheet', async ({ page }) => {
  await boot(page);
  await openUnguardedEditor(page);

  await page.evaluate(() => {
    const overlay = document.querySelector('.modal-overlay');
    overlay.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    overlay.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  await expect(page.locator('.modal-overlay')).toHaveCount(0);
});

test('a click with no press at all still dismisses an unguarded sheet', async ({ page }) => {
  await boot(page);
  await openUnguardedEditor(page);

  // No pointerdown: this is how an assistive-technology activation arrives, and
  // "no evidence" has to stay a dismissal or a screen-reader user cannot close
  // a sheet.
  await page.evaluate(() => {
    document
      .querySelector('.modal-overlay')
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  await expect(page.locator('.modal-overlay')).toHaveCount(0);
});

test('a cancelled gesture cannot answer the next click', async ({ page }) => {
  await boot(page);
  await openUnguardedEditor(page);

  // A press the browser cancels (a scroll takes over, the pointer is lost) leaves
  // no evidence behind: the next click, which has no press of its own, is unknown
  // and has to dismiss.
  await page.evaluate(() => {
    const field = document.querySelector('.modal-overlay input');
    field.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    field.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
    document
      .querySelector('.modal-overlay')
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  await expect(page.locator('.modal-overlay')).toHaveCount(0);
});

test('a gesture that never completes cannot answer a later click', async ({ page }) => {
  await boot(page);
  await openUnguardedEditor(page);

  // Press in the field and release outside the window: no pointerup reaches the
  // document and no click follows. The press must not sit pending and answer the
  // next click, which is how a stale press would become a lost note one click
  // later.
  await page.evaluate(() => {
    const field = document.querySelector('.modal-overlay input');
    field.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    document
      .querySelector('.modal-overlay')
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  await expect(page.locator('.modal-overlay')).toHaveCount(0);
});

test('the press of one click does not answer the click after it', async ({ page }) => {
  await boot(page);
  await openGuardedEditor(page);
  const field = page.locator('form[data-editor-discard-guard] [name="titleEn"]');
  await field.fill('Still here after two clicks');

  // Click 1: press inside the field, release, then a mis-aimed click on the
  // backdrop. The sheet survives with its content.
  await page.evaluate(() => {
    const input = document.querySelector('form[data-editor-discard-guard] [name="titleEn"]');
    const overlay = document.querySelector('.modal-overlay');
    input.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    input.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await expect(field).toHaveValue('Still here after two clicks');

  // Click 2: a press that genuinely starts on the backdrop. If click 1's press had
  // leaked into this click, the guard would read "started inside" and stay silent.
  await page.evaluate(() => {
    const overlay = document.querySelector('.modal-overlay');
    overlay.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    overlay.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

  await expect(page.locator('.editor-discard')).toBeVisible();
});
