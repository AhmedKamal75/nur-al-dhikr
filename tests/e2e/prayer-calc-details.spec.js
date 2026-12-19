import { test, expect } from './fixtures.js';

/**
 * prayer-calc-details.spec.js - (B159) a REGRESSION GUARD, not a bug fix.
 *
 * The calculation sheet's "method details" disclosure carried
 * `data-open-controlled`, which declares its open state to be state-owned while
 * nothing in the state ever varies it: the template said `open` every time. By
 * code-read that promised a render would reopen it after a manual close.
 *
 * Measured on e42a44b1, before anything changed: it does not. The sheet is
 * built once by `openModal(calcPanelHTML(...))` and the store's render loop
 * never patches #modal-root, so the attribute was inert on that node. These
 * cases were green on main, which is why they are kept as a guard rather than
 * claimed as a fix: the attribute is gone so the markup stops claiming an
 * ownership nothing exercises, and if a later change starts patching the modal
 * this spec says so before a person does.
 */

async function openCalcSheet(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('#/prayer');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  await page.locator('[data-action="view-menu"][data-menu="prayer"]').first().click();
  await page.locator('[data-action="prayer-open-calc"]').first().click();
  const details = page.locator('.prayer-calc-panel details.prayer-calc-panel__details').first();
  await expect(details).toHaveCount(1, { timeout: 20000 });
  return details;
}

test.describe('the calculation sheet keeps the disclosure the person left it in', () => {
  test('a manual close survives a settings write in the same sheet @state', async ({ page }) => {
    const details = await openCalcSheet(page);
    await expect(details, 'the sheet opens with the details shown').toHaveJSProperty('open', true);

    await details.locator('summary').click();
    await expect(details, 'the tap closed it').not.toHaveJSProperty('open', true);

    await page.locator('#prayer-method-sheet').selectOption({ index: 1 });
    await expect(page.locator('#prayer-method-sheet'), 'the write landed').not.toHaveValue('');

    await expect(
      details,
      'the disclosure the person closed is still closed after the write'
    ).not.toHaveJSProperty('open', true);
  });

  test('a manual close survives a chrome re-render @state', async ({ page }) => {
    const details = await openCalcSheet(page);
    await details.locator('summary').click();
    await expect(details).not.toHaveJSProperty('open', true);

    // A render while the sheet is open: the asr select dispatches through the
    // same pipeline every other control uses. (The topbar is behind the modal
    // overlay, so the theme toggle is not reachable from here.)
    await page.locator('#prayer-asr-sheet').selectOption({ index: 1 });

    await expect(
      details,
      'the disclosure the person closed is still closed after the chrome re-rendered'
    ).not.toHaveJSProperty('open', true);
  });
});
