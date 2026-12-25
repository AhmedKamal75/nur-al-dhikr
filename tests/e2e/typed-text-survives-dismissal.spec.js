import { test, expect } from './fixtures.js';

/**
 * typed-text-survives-dismissal.spec.js — the reader's typing survives a
 * dismissal, on every form that has a field, in both scopes.
 *
 * (v5.17.337, C123) 5.17.334 and 5.17.335 fixed the same defect twice: a sheet
 * that could close and throw away what was typed. Both fixes landed on the
 * CUSTOM editors, because the guard was installed by a marker the builders wrote
 * only for `scope === 'custom'`. Editing a BUNDLED card - the content most
 * readers touch - had a fully editable form and no guard at all.
 *
 * So the guard now installs from the presence of a text field, and this is the
 * test that says so. It types into each editor, dismisses it three ways - a
 * backdrop press, the Cancel control, Escape - and requires the text to still be
 * there. Then two probes in the other direction, because a guard that traps a
 * reader in a dialog is worse than the bug: a failed save must still keep the
 * text, and the modals that are meant to close silently must still close.
 */

const SEED = {
  settings: { language: 'en', themeMode: 'light', reduceMotion: true },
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

/** Open an editor by its handler, the way the UI does. */
async function open(page, handler, data) {
  await page.evaluate(
    async ({ handler, data }) => {
      const content = await import('/js/app/handlers/content.js');
      const editor = await import('/js/app/handlers/editor.js');
      const fn = content.clickHandlers[handler] || editor.clickHandlers[handler];
      if (!fn) throw new Error('no click handler named ' + handler);
      fn(data);
    },
    { handler, data }
  );
  await expect(page.locator('.modal-overlay')).toBeVisible({ timeout: 10000 });
}

async function openCustomItem(page) {
  await open(page, 'content-new-item', { libraryId: 'e2e-library', categoryId: 'e2e-category' });
  return 'form[data-form="item"]';
}

async function openBuiltinItem(page) {
  await expect(page.locator('a[href*="#/category/morning"]').first()).toBeVisible({
    timeout: 20000,
  });
  await open(page, 'content-edit-item', { categoryId: 'morning', itemId: 'adh-mor-001' });
  return 'form[data-form="item"]';
}

async function openCustomCategory(page) {
  await open(page, 'editor-new-category', { libraryId: 'e2e-library' });
  return 'form[data-form="category"]';
}

async function openBuiltinLibrary(page) {
  await expect(page.locator('a[href*="#/category/morning"]').first()).toBeVisible({
    timeout: 20000,
  });
  // The library that owns the morning category, read from the loaded catalog
  // rather than guessed: the id is data, not a constant of this test.
  const libraryId = await page.evaluate(async () => {
    const { store } = await import('/js/core/state.js');
    const docs = store.getState().library.documents || {};
    for (const [id, doc] of Object.entries(docs)) {
      const cats = doc?.categories || doc?.cat?.categories || [];
      if (cats.some((c) => c.id === 'morning') || id === 'adhkar') return id;
    }
    return Object.keys(docs)[0] || null;
  });
  await open(page, 'content-edit-library', { libraryId });
  return 'form[data-form="library"]';
}

const OPENERS = [
  ['custom item', openCustomItem],
  ['builtin item', openBuiltinItem],
  ['custom category', openCustomCategory],
  ['builtin library', openBuiltinLibrary],
];

/** The three ways a reader dismisses a sheet. */
const DISMISSALS = [
  [
    'backdrop press',
    async (page) => {
      await page.evaluate(() => {
        const overlay = document.querySelector('.modal-overlay');
        overlay.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        overlay.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
        overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
    },
  ],
  [
    'the Cancel control',
    async (page) => {
      await page.locator('.modal__body [data-action="modal-close"]').first().click();
    },
  ],
  ['Escape', async (page) => page.keyboard.press('Escape')],
];

for (const [label, opener] of OPENERS) {
  for (const [how, dismiss] of DISMISSALS) {
    test(`${label}: typing survives ${how}`, async ({ page }) => {
      test.setTimeout(60000);
      await boot(page);
      const form = await opener(page);
      const field = page
        .locator(
          `${form} input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="number"])`
        )
        .first();
      await field.fill('Typed and not saved');
      await dismiss(page);
      // The guard asks; the text is still in the form behind the prompt, and
      // "Keep editing" brings it straight back.
      await expect(page.locator('.editor-discard')).toBeVisible({ timeout: 5000 });
      await page.locator('.editor-discard button').first().click();
      await expect(page.locator(form)).toBeVisible();
      await expect(field).toHaveValue('Typed and not saved');
    });
  }
}

test('a save that FAILS leaves the text guarded', async ({ page }) => {
  test.setTimeout(60000);
  await boot(page);
  const form = await openCustomItem(page);
  // A category id that does not exist makes the service refuse the save; the
  // handler keeps the form open and shows the error.
  await page.locator(`${form} input:not([type="hidden"])`).first().fill('Will not save');
  await page.evaluate(() => {
    const f = document.querySelector('form[data-form="item"]');
    f.dataset.categoryId = 'no-such-category';
    f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await expect(page.locator(form)).toBeVisible();
  // And the guard is still armed after that failure.
  await page.keyboard.press('Escape');
  await expect(page.locator('.editor-discard')).toBeVisible({ timeout: 5000 });
});

test('the modals that close silently still close', async ({ page }) => {
  test.setTimeout(60000);
  await boot(page);
  // The single-field prompt is on the opt-out list: a name in one box.
  await page.evaluate(async () => {
    const { openModal } = await import('/js/ui/modal.js');
    const { buildTextPrompt } = await import('/js/ui/menus.js');
    openModal(
      buildTextPrompt({
        title: 'Rename',
        confirmAction: 'noop-confirm',
        lang: 'en',
      })
    );
  });
  await expect(page.locator('form.prompt-dialog')).toBeVisible({ timeout: 10000 });
  await page.locator('form.prompt-dialog input[name="value"]').fill('half a name');
  await page.keyboard.press('Escape');
  await expect(page.locator('.modal-overlay')).toHaveCount(0, { timeout: 5000 });
  await expect(page.locator('.editor-discard')).toHaveCount(0);
});

test('a modal with no text field still closes on the backdrop', async ({ page }) => {
  await boot(page);
  await page.evaluate(async () => {
    const { openModal } = await import('/js/ui/modal.js');
    openModal(
      '<h2 id="t">A menu</h2><button type="button" data-action="modal-close">Close</button>'
    );
  });
  await expect(page.locator('.modal-overlay')).toBeVisible({ timeout: 10000 });
  await page.evaluate(() => {
    const overlay = document.querySelector('.modal-overlay');
    overlay.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    overlay.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await expect(page.locator('.modal-overlay')).toHaveCount(0, { timeout: 5000 });
});
