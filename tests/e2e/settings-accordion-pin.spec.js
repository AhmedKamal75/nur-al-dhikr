import { test, expect } from '@playwright/test';

/**
 * settings-accordion-pin.spec.js - (B158) an accordion a person opens stays open.
 *
 * The app keeps a Settings section open by pinning its slug into
 * `settings.settingsSection`, and until v5.17.256 it wrote that pin from the
 * `toggle` event. A `toggle` event is delivered in a later task, and
 * `patchElement` treats `open` as state-owned for `data-open-controlled`
 * details, so a render that lands in between patches the panel shut; the
 * listener then read a closed panel, wrote no pin, and nothing reopened it.
 *
 * The reproduction drives the gesture and one unrelated settings write in the
 * same task, in that order: tap the summary, then flip a switch. Measured on
 * v5.17.256 (the old code): the panel is shut and unpinned after 10 of 10 runs.
 * The write is asserted to have landed, so a run that never wrote cannot pass.
 *
 * The keyboard and close cases are guards: they hold on the old code too,
 * because no render lands in their window, and they exist so a future change
 * cannot fix the tap by breaking Enter or by making a section impossible to
 * close.
 */

const KEY = 'nurAlDhikr:v2:state';
const PANEL = '#settings-sec-appearance';
const SLUG = 'appearance';
const SWITCH = 'input[data-action="toggle-setting"][data-key="showTranslation"]';

const persistedSection = (page) =>
  page.evaluate(
    ([key]) => {
      try {
        return JSON.parse(window.localStorage.getItem(key))?.settings?.settingsSection ?? null;
      } catch {
        return 'unreadable';
      }
    },
    [KEY]
  );

async function openSettings(page) {
  await page.goto('#/settings');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  await expect(page.locator(PANEL)).toHaveCount(1, { timeout: 20000 });
}

test.describe('a settings accordion survives a render in the gesture window', () => {
  test('the tap opens it, an unrelated write renders in the same task, and it is still open with its pin written', async ({
    page,
  }) => {
    await openSettings(page);
    const panel = page.locator(PANEL);
    await expect(panel, 'a section starts closed').not.toHaveJSProperty('open', true);

    // The person's tap, then one unrelated settings write in the same task:
    // the write's render lands before the queued `toggle` event can arrive.
    const run = await page.evaluate((sel) => {
      const p = document.querySelector('#settings-sec-appearance');
      const write = document.querySelector(sel);
      const before = write?.checked;
      p.querySelector('summary').click();
      const openedByTap = p.open;
      if (write) write.click();
      return { openedByTap, wrote: !!write && write.checked !== before };
    }, SWITCH);
    expect(run.openedByTap, 'the tap itself opened the panel').toBe(true);
    expect(run.wrote, 'the unrelated write landed').toBe(true);

    await expect(panel, 'the panel a person opened is still open').toHaveJSProperty('open', true);
    // The pin lives in memory from the gesture; the copy in localStorage goes
    // through the store's own persist path, so poll the stored value.
    await expect.poll(() => persistedSection(page), { message: 'the pin is written' }).toBe(SLUG);
    // The surface the failing gate was reading: the type-scale slider lives in
    // this section and is only reachable while it is open.
    await expect(page.locator('input[data-bind="fontScale"]')).toBeVisible();
  });

  test('the keyboard opens and closes it the same way: focus, Enter, Enter', async ({ page }) => {
    await openSettings(page);
    const panel = page.locator(PANEL);
    const summary = panel.locator('summary');

    await summary.focus();
    await expect(summary).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(panel, 'Enter opens the section').toHaveJSProperty('open', true);
    await expect.poll(() => persistedSection(page), { message: 'Enter writes the pin' }).toBe(SLUG);

    await page.keyboard.press('Enter');
    await expect(panel, 'Enter closes it again').not.toHaveJSProperty('open', true);
    await expect
      .poll(() => persistedSection(page), { message: 'the closing Enter clears the pin' })
      .toBe(null);
  });

  test('closing it through the same window leaves it closed with the pin cleared', async ({
    page,
  }) => {
    await openSettings(page);
    const panel = page.locator(PANEL);

    // Open it with no write in the window, so this case is about the close.
    await panel.locator('summary').click();
    await expect(panel).toHaveJSProperty('open', true);
    await expect.poll(() => persistedSection(page)).toBe(SLUG);

    const run = await page.evaluate((sel) => {
      const p = document.querySelector('#settings-sec-appearance');
      const write = document.querySelector(sel);
      const before = write?.checked;
      p.querySelector('summary').click();
      const closedByTap = !p.open;
      if (write) write.click();
      return { closedByTap, wrote: !!write && write.checked !== before };
    }, SWITCH);
    expect(run.closedByTap, 'the tap itself closed the panel').toBe(true);
    expect(run.wrote, 'the unrelated write landed').toBe(true);

    await expect(panel, 'the section the gesture closed is still closed').not.toHaveJSProperty(
      'open',
      true
    );
    await expect.poll(() => persistedSection(page), { message: 'the pin is cleared' }).toBe(null);
  });

  test('a plain close, with no write in the window, still clears the pin', async ({ page }) => {
    await openSettings(page);
    const panel = page.locator(PANEL);

    await panel.locator('summary').click();
    await expect(panel).toHaveJSProperty('open', true);
    await expect
      .poll(() => persistedSection(page), { message: 'the pin is written with the gesture' })
      .toBe(SLUG);

    await panel.locator('summary').click();
    await expect(panel).not.toHaveJSProperty('open', true);
    await expect
      .poll(() => persistedSection(page), { message: 'a deliberate close clears the pin' })
      .toBe(null);
  });
});
