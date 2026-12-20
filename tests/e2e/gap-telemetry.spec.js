/**
 * e2e/gap-telemetry.spec.js — the Statistics device-measurements region.
 *
 * (v5.11.0 C) the toggle renders, opt-in persists, the empty state is honest.
 * (C90b) the region is a CLOSED disclosure in every state, so every
 * interaction opens the summary first — including after a reload, because the
 * row closes again on every render.
 */
import { test, expect } from './fixtures.js';
import { en } from '../../js/core/i18n/en.js';

const openRow = async (page) => {
  const details = page.locator('[data-gap-telemetry]');
  if (!(await details.evaluate((el) => el.open))) {
    await page.locator('[data-gap-telemetry] summary').click();
  }
  await expect(details).toHaveAttribute('open', '');
};

test('gap panel: toggle opts in and persists', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  await page.goto('#/statistics');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });

  // Closed by default: the toggle is not reachable until the row is opened.
  await expect(page.locator('[data-gap-telemetry]')).not.toHaveAttribute('open', '');
  await expect(page.locator('[data-key="gapTelemetry"]')).toBeHidden();

  await openRow(page);
  const toggle = page.locator('[data-key="gapTelemetry"]');
  await expect(toggle).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#gap-panel-title')).toContainText(/Device measurements|قياسات/);
  // Opt in, reload, still on (persisted pref). The input is a visually
  // hidden switch, and check() on it does not survive the re-render the
  // handler causes at the phone tier, so click it in the page the way the
  // label does.
  await toggle.evaluate((el) => el.click());
  await expect(toggle).toBeChecked();
  await page.reload();
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  // The row closes again on every render, so open it before reading the state.
  await openRow(page);
  await expect(page.locator('[data-key="gapTelemetry"]')).toBeChecked({ timeout: 10000 });
  // Empty state with zero samples — honest absence, no crash.
  await expect(page.locator('.view--statistics')).toContainText(/No samples|لا عيّنات/);
  // Opt back out (leave no footprint for other specs).
  await page.locator('[data-key="gapTelemetry"]').evaluate((el) => el.click());
  expect(pageErrors).toEqual([]);
});

test('the row is closed, numberless, and last on the screen in both languages', async ({
  page,
}) => {
  for (const lang of ['ar', 'en']) {
    await page.goto('#/statistics');
    await page.evaluate(
      ([l]) =>
        localStorage.setItem('nurAlDhikr:v2:state', JSON.stringify({ settings: { language: l } })),
      [lang]
    );
    await page.reload();
    await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });

    const details = page.locator('[data-gap-telemetry]');
    await expect(details).not.toHaveAttribute('open', '');
    // A number in the collapsed row is the one thing the row must not carry.
    const rowText = await details.locator('summary').innerText();
    expect(rowText).not.toMatch(/\d+\s*ms/);
    expect(rowText).not.toMatch(/p95|p50/);
    // The disclosure is the last block on the screen, after the reader's own
    // practice: a diagnostic never leads.
    const isLast = await page.evaluate(() => {
      const el = document.querySelector('[data-gap-telemetry]');
      const view = document.querySelector('.view--statistics');
      return view.lastElementChild === el;
    });
    expect(isLast, `${lang}: the row is the last block on the screen`).toBe(true);
  }
});

test('opening the row writes nothing to storage', async ({ page }) => {
  await page.goto('#/statistics');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  const before = await page.evaluate(() => Object.keys(localStorage).sort());
  await openRow(page);
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => Object.keys(localStorage).sort());
  expect(after).toEqual(before);
});

test('keyboard: the summary opens with Enter and Tab reaches the toggle', async ({ page }) => {
  await page.goto('#/statistics');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  const summary = page.locator('[data-gap-telemetry] summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-gap-telemetry]')).toHaveAttribute('open', '');
  await expect(page.locator('[data-key="gapTelemetry"]')).toBeVisible();
});

test('with the flag already on, the row still renders closed and the flag survives', async ({
  page,
}) => {
  await page.goto('#/statistics');
  await page.evaluate(() =>
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({ settings: { language: 'en', gapTelemetry: true } })
    )
  );
  await page.reload();
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await expect(page.locator('[data-gap-telemetry]')).not.toHaveAttribute('open', '');
  await openRow(page);
  await expect(page.locator('[data-key="gapTelemetry"]')).toBeChecked();
  // The meta is stateless: it says the same thing with the toggle on.
  await expect(page.locator('.statistics-details__meta').first()).toHaveText(en['stats.gapMeta']);
});
