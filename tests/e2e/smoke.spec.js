/**
 * e2e/smoke.spec.js — boot once, walk the core routes, burst the tasbih,
 * reload: every route renders, the count survives, and the whole pass
 * produces zero console errors and zero uncaught exceptions.
 */
import { test, expect } from './fixtures.js';
import { CITY_PRESETS, CITY_REGIONS } from '../../js/domain/locations.js';

const ROUTES = [
  'home',
  'tasbih',
  'prayer',
  'quran',
  'mushaf',
  'hadith',
  'audio',
  'calendar',
  'settings',
  'offline',
];

test('smoke: core routes render with zero console errors', async ({ page }) => {
  // Ten real route transitions share this budget, including cold corpus loads.
  test.slow();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  await page.goto('#/home');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });

  for (const route of ROUTES) {
    // Exercise same-document router navigation. page.goto(hash) can abort
    // WebKit fetches still belonging to the preceding route.
    await page.evaluate((route) => {
      location.hash = `#/${route}`;
    }, route);
    await expect
      .poll(
        () =>
          page.evaluate(
            async () => (await import('/js/core/state.js')).store.getState().activeView
          ),
        { timeout: 20000 }
      )
      .toBe(route);
    // The renderer swaps views into #main; a blank main is the failure.
    await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  }

  expect(pageErrors, `uncaught exceptions: ${pageErrors.join('\n')}`).toEqual([]);
  expect(consoleErrors, `console errors: ${consoleErrors.join('\n')}`).toEqual([]);
});

test('smoke: tasbih burst counts and survives reload', async ({ page }) => {
  page.on('pageerror', (err) => {
    throw new Error(`uncaught exception: ${err}`);
  });
  await page.goto('#/tasbih');
  const dial = page.locator('[data-action="tasbih-tap"]').first();
  await expect(dial).toBeVisible({ timeout: 20000 });
  const count = page.locator('.tasbih-dial__count').first();
  const before = Number(await count.textContent());
  for (let i = 0; i < 5; i += 1) await dial.click();
  await expect(count).toHaveText(String(before + 5));
  await page.reload();
  await expect(page.locator('.tasbih-dial__count').first()).toHaveText(String(before + 5), {
    timeout: 20000,
  });
});

test('smoke: prayer empty state offers grouped city directory', async ({ page }) => {
  await page.goto('#/prayer');
  await expect(page.locator('.city-group').first()).toBeAttached({ timeout: 20000 });
  await expect(page.locator('.city-group')).toHaveCount(CITY_REGIONS.length);
  await expect(page.locator('[data-action="prayer-use-city"]')).toHaveCount(CITY_PRESETS.length);
  await page.locator('.city-group summary').first().click();
  await expect(
    page.locator('.city-group').first().locator('[data-action="prayer-use-city"]').first()
  ).toBeVisible();
});

test('smoke: picking a city states the active method on the hero and the home strip', async ({
  page,
}) => {
  // Merged-plan item 4: one plain-text line (method · Asr · offsets ·
  // source) wherever computed times appear — the prayer hero and the home
  // ribbon — with the unverified qualifier. The empty states carry none.
  await page.goto('#/prayer');
  await expect(page.locator('.city-group').first()).toBeAttached({ timeout: 20000 });
  await expect(page.locator('.next-prayer-card__method')).toHaveCount(0);
  await page.locator('.city-group summary').first().click();
  await page
    .locator('.city-group')
    .first()
    .locator('[data-action="prayer-use-city"]')
    .first()
    .click();
  // (v5.17.369) THE HERO CARRIES NO METHOD LINE AT ALL. It carried the compact
  // method line with its provenance qualifier until this release; the card's
  // subject is a countdown, and a bare method name under it read as a caption
  // attached to nothing. The method and its source are on the home ribbon and
  // in Calculation settings. This asserts the absence rather than the old text,
  // so a method line creeping back onto the hero fails here.
  await expect(page.locator('.next-prayer-card__method')).toHaveCount(0);
  await expect(page.locator('.next-prayer-card__countdown')).toBeVisible({ timeout: 20000 });
  await page.goto('#/home');
  const strip = page.locator('.home-prayer-ribbon__method');
  await expect(strip).toBeVisible({ timeout: 20000 });
  // (v5.17.373) The strip names the method and stops. v5.17.369 took the
  // provenance qualifier off this line deliberately - tests/prayer-method-line
  // pins its absence in both languages, with the reason: the qualifier beside
  // the reader's own prayer times read as a verdict on his times rather than as
  // a note about the calculation, and the full summary with the qualifier is in
  // Calculation settings. This assertion still expected the old text and was
  // the only place the two disagreed; it now asserts what shipped. Whether the
  // home screen should say anywhere that the source is unverified was asked of
  // Main, who decided on 2026-12-27 that it should not: home names the method
  // and stops, and the qualifier is on Calculation settings. The reasoning is
  // recorded in tests/prayer-method-line.test.js.
  await expect(strip).not.toContainText('Source unverified');
  await expect(strip).toContainText('Muslim World League');
});

test('smoke: category session entry opens Focus with collapsed disclosure and progress', async ({
  page,
}) => {
  // Merged-plan item 5: a category offers a play-through session that
  // starts at the first pending item; Focus shows the queue position, the
  // done-today progress, and the supplements collapsed behind one details.
  await page.goto('#/category/morning');
  const entry = page.locator('[data-action="session-start"]').first();
  await expect(entry).toBeVisible({ timeout: 20000 });
  await entry.click();
  await expect(page.locator('.focus__position')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.focus__session')).toContainText('done today');
  const details = page.locator('.focus__disclosure');
  await expect(details).toBeAttached();
  expect(await details.getAttribute('open')).toBeNull();
});
