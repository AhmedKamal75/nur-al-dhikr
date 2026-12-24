import { test, expect } from './fixtures.js';

/**
 * (v5.17.246, B146) A provider that lands after the reader has moved the
 * selection must not move it back, and a row that genuinely disappears must
 * not leave the highlight on a row the reader never chose.
 *
 * The palette warms three async providers when it opens, and each one calls
 * updatePalette() with no argument when it resolves. That re-render used to put
 * the selection back on row 0, so a reader who arrowed down and pressed Enter
 * while a provider was still in flight picked the FIRST row instead of the row
 * they had chosen.
 *
 * The first spec reproduces the mechanism, not a timing window: every data
 * response is held at the network and released by the test, so the landing is
 * an event the test causes rather than a race it hopes for. The marker
 * attribute makes the re-render itself observable, so the assertion cannot pass
 * by the landing simply never happening.
 */

async function seed(page, language = 'en') {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript((lang) => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: {
          language: lang,
          themeMode: 'dark',
          reduceMotion: true,
          customReciters: Array.from({ length: 125 }, (_, i) => ({
            id: `p${i}`,
            nameEn: `PaletteTest ${i}`,
            nameAr: `اختبار خاص ${i}`,
            server: `https://example.com/${i}`,
          })),
        },
        duaJournal: Array.from({ length: 8 }, (_, i) => ({
          id: `j${i}`,
          text: lang === 'ar' ? `الرحمن ${i}` : `PaletteTest اختبار خاص ${i}`,
          date: '2026-11-24',
        })),
      })
    );
  }, language);
}

async function openWithQuery(page, query) {
  await page.goto('#/home');
  await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 20000 });
  await page.locator('[data-action="open-palette"]').click();
  const input = page.locator('#palette-input');
  await expect(input).toBeVisible();
  await input.fill(query);
  return input;
}

test('a provider landing keeps the reader’s row, and Enter acts on it (en) @state', async ({
  page,
}) => {
  await seed(page);

  // Hold every data response from the moment the palette opens; the test
  // releases them. Nothing here is timed.
  let arm = false;
  let release;
  const landing = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/data/**', async (route) => {
    if (!arm) return route.continue();
    await landing;
    return route.continue();
  });

  await page.goto('#/home');
  await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState('networkidle').catch(() => {});

  arm = true;
  await page.locator('[data-action="open-palette"]').click();
  const input = page.locator('#palette-input');
  await expect(input).toBeVisible();
  await input.fill('PaletteTest');
  const expand = page.locator('[data-palette-group="reciter"]');
  await expect(expand).toContainText('125');

  // The reader arrows down onto the reciter group's "See all" row.
  await input.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
  await expect(expand).toHaveClass(/palette__item--active/);
  const chosenIdx = await expand.getAttribute('data-idx');

  // Mark the live row so the re-render is observable: the landing replaces the
  // results' innerHTML and the marker goes with it.
  await page.evaluate(() =>
    document
      .querySelector('#palette-results .palette__item--active')
      ?.setAttribute('data-pre-landing', '1')
  );

  release();
  await expect(page.locator('#palette-results [data-pre-landing]')).toHaveCount(0, {
    timeout: 30000,
  });

  // The providers have landed and re-rendered. The reader's row is still theirs.
  await expect(page.locator('#palette-results .palette__item--active')).toHaveAttribute(
    'data-palette-group',
    'reciter'
  );
  await expect(expand).toHaveClass(/palette__item--active/);
  await expect(expand).toHaveAttribute('data-idx', chosenIdx);

  // And one press of Enter acts on that row: the reciter group expands.
  await page.keyboard.press('Enter');
  await expect(expand).toHaveCount(0);
  await expect(page.locator('#palette-results [data-action="audio-pick-moshaf"]')).toHaveCount(125);
});

test('a row that disappears takes the selection with it, and Enter does nothing @state', async ({
  page,
}) => {
  await seed(page);
  const input = await openWithQuery(page, 'PaletteTest');
  const expand = page.locator('[data-palette-group="reciter"]');
  await expect(expand).toContainText('125');

  await input.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
  await expect(expand).toHaveClass(/palette__item--active/);
  const url = page.url();

  // The list genuinely changes under the reader: switching the reading
  // language re-renders every row with new text, so the row the reader had
  // chosen is no longer in the list, even though the list is still there.
  await page.evaluate(async () => {
    const { store, actions } = await import('/js/core/state.js');
    const { updatePalette } = await import('/js/app/palette.js');
    store.dispatch(actions.updateSettings({ language: 'ar' }));
    updatePalette();
  });

  // The list is still populated - this is not an empty-list case.
  await expect(page.locator('#palette-results .palette__item')).toHaveCount(5);
  // Nothing is highlighted: the reader's row is gone, so the selection is gone
  // with it rather than moved onto a row they never chose.
  await expect(page.locator('#palette-results .palette__item--active')).toHaveCount(0);

  // Enter therefore does nothing: the palette stays open and nothing is picked.
  await page.keyboard.press('Enter');
  await expect(input).toBeVisible();
  await expect(page.locator('#palette-results .palette__item--active')).toHaveCount(0);
  expect(page.url()).toBe(url);

  // The reader can still pick a row, and the next arrow starts from the top.
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#palette-results .palette__item--active')).toHaveCount(1);
});

test('a landing that inserts a row above keeps the selection on the row, not the position (ar) @state', async ({
  page,
}) => {
  await seed(page, 'ar');

  let arm = false;
  let release;
  const landing = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/data/**', async (route) => {
    if (!arm) return route.continue();
    await landing;
    return route.continue();
  });

  await page.goto('#/home');
  await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState('networkidle').catch(() => {});

  arm = true;
  await page.locator('[data-action="open-palette"]').click();
  const input = page.locator('#palette-input');
  await expect(input).toBeVisible();
  await input.fill('الرحمن');
  // Seven rows before the Qur'an index lands: the adhkar and asma hits, then
  // the library group's "See all". The reader arrows onto the sixth of them.
  // (C106) The sixth row is an adhkar row now, not the asma one: the library
  // fold matches the basmala's «الرحمن» - the row folds to «بسم الله الرحمن
  // الرحيم» where the old fold turned the superscript alef into a full one and
  // read «الرحمان», a word the reader did not type. The count of seven holds.
  await expect(page.locator('#palette-results .palette__item')).toHaveCount(7);

  await input.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown');
  const read = () =>
    page.evaluate(() => {
      const el = document.querySelector('#palette-results .palette__item--active');
      return {
        idx: el?.dataset.idx ?? null,
        text: (el?.textContent || '').trim(),
        action: el?.dataset.action ?? null,
        itemId: el?.dataset.itemid ?? null,
      };
    });
  const before = await read();
  expect(before.idx).toBe('5');
  expect(before.itemId).toBe('adh-eve-003c');

  await page.evaluate(() =>
    document
      .querySelector('#palette-results .palette__item--active')
      ?.setAttribute('data-pre-landing', '1')
  );

  release();
  await expect(page.locator('#palette-results [data-pre-landing]')).toHaveCount(0, {
    timeout: 30000,
  });

  // The landing inserted "55 · الرحمن" at the top, so every row below it moved
  // down one. The selection follows the ROW: same text, same action, and an
  // index that changed. Restoring by index would leave the highlight on the row
  // that now occupies position 5, which is a different row entirely.
  await expect(page.locator('#palette-results .palette__item').first()).toHaveAttribute(
    'data-action',
    'navigate'
  );
  const after = await read();
  // The identity is the row's own id: both this row and the one that would sit
  // at its old position carry data-action="open-focus", so the action alone
  // cannot tell them apart and the text could change with a translation.
  expect(after.itemId).toBe('adh-eve-003c');
  expect(after.text).toBe(before.text);
  expect(after.idx).not.toBe(before.idx);
  expect(after.idx).toBe('6');

  // And Enter acts on that row, not on whatever moved into its old position.
  await page.keyboard.press('Enter');
  await expect(page.locator('#palette-input')).toHaveCount(0);
});

test('a landing after "See all" keeps the expanded row the reader is looking at (ar)', async ({
  page,
}) => {
  await seed(page, 'ar');

  let arm = false;
  let release;
  const landing = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/data/**', async (route) => {
    if (!arm) return route.continue();
    await landing;
    return route.continue();
  });

  await page.goto('#/home');
  await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState('networkidle').catch(() => {});

  arm = true;
  await page.locator('[data-action="open-palette"]').click();
  const input = page.locator('#palette-input');
  await expect(input).toBeVisible();
  await input.fill('الرحمن');
  await expect(page.locator('#palette-results .palette__item')).toHaveCount(7);

  // The reader taps the library group's "See all", which opens 15 more rows and
  // leaves them looking at the row where the expansion happened.
  await page.locator('[data-palette-group="library"]').click();
  // (C106) 35 rather than 21: the fold now reaches the nineteen adhkar rows
  // that carry the basmala, whose «الرحمن» the old fold rewrote to «الرحمان».
  await expect(page.locator('#palette-results .palette__item')).toHaveCount(35);

  const read = () =>
    page.evaluate(() => {
      const el = document.querySelector('#palette-results .palette__item--active');
      return {
        idx: el?.dataset.idx ?? null,
        itemId: el?.dataset.itemid ?? null,
        focused: el === document.activeElement,
      };
    });
  const before = await read();
  expect(before.idx).toBe('6');
  expect(before.itemId).toBeTruthy();
  expect(before.focused).toBe(true);

  await page.evaluate(() =>
    document
      .querySelector('#palette-results .palette__item--active')
      ?.setAttribute('data-pre-landing', '1')
  );

  release();
  await expect(page.locator('#palette-results [data-pre-landing]')).toHaveCount(0, {
    timeout: 30000,
  });

  // The landing inserted "55 · الرحمن" above the reader, so the row they are
  // looking at moved down one. It is still the active row, still the same row.
  await expect(page.locator('#palette-results .palette__item').first()).toHaveAttribute(
    'data-action',
    'navigate'
  );
  // Only the navigate row landed above the reader; the reciter rows that came
  // with it are below the library group, so the index moves by exactly one.
  // (C106) 41 rather than 27, the same fourteen adhkar rows the fold now
  // reaches: the landing still inserts exactly one row above the reader.
  await expect(page.locator('#palette-results .palette__item')).toHaveCount(41);
  const after = await read();
  expect(after.itemId).toBe(before.itemId);
  expect(after.idx).toBe('7');

  // Enter goes through the focused-row branch, which is the other path that
  // moves the highlight, so this one flow covers both.
  await page.keyboard.press('Enter');
  await expect(page.locator('#palette-input')).toHaveCount(0);
});
