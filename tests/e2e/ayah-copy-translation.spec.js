import { test, expect } from './fixtures.js';

/**
 * ayah-copy-translation.spec.js - (C56) "the copy produces what the screen shows".
 *
 * Two Copy buttons disagreed with their own screens in opposite directions: the
 * reader's ayah card copied the translation with the toggle off, and the mushaf
 * ayah detail copied only the Arabic with the translation on screen. Four cases
 * are driven here, on the real surfaces with the clipboard stubbed:
 *
 *  1. card, translation shown  -> Arabic, translation, reference
 *  2. card, translation hidden -> Arabic, reference, no translation
 *  3. detail, translation shown -> Arabic, translation, reference
 *  4. detail, translation hidden -> Arabic, reference, no translation
 *
 * "Hidden" is asserted as an exact two-part payload, not merely "does not
 * contain", so a third segment cannot slip back in unnoticed.
 */

const REF_CARD = /\u2014 Surah .+ \(\d+:\d+\)$/;
const REF_DETAIL = /\u2014 \d+:\d+$/;
const ARABIC = /[\u0600-\u06FF]/;
const norm = (s) =>
  String(s || '')
    .replace(/[\u200b-\u200f\u061c]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const writes = (page) => page.evaluate(() => window.__writes);

async function boot(page) {
  await page.addInitScript(() => {
    window.__writes = [];
    Object.defineProperty(Navigator.prototype, 'clipboard', {
      configurable: true,
      get() {
        return {
          writeText: async (text) => {
            window.__writes.push(String(text));
          },
        };
      },
    });
  });
  await page.goto('#/settings');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
}

/** Flip the real settings switch, then assert it is where the test needs it. */
async function setTranslation(page, on) {
  await page.evaluate(() => {
    location.hash = '#/settings';
  });
  const input = page.locator('input[data-action="toggle-setting"][data-key="showTranslation"]');
  await expect(input).toHaveCount(1, { timeout: 20000 });
  if ((await input.isChecked()) !== on) {
    // The switch lives inside a collapsed section; the row's own checkbox is
    // still the control the app listens to, so drive it rather than the store.
    await input.evaluate((el) => el.click());
  }
  if (on) await expect(input).toBeChecked();
  else await expect(input).not.toBeChecked();
}

async function openReader(page, surah = 2) {
  await page.evaluate((n) => {
    location.hash = `#/quran/${n}`;
  }, surah);
  const card = page.locator('.ayah-card').first();
  await expect(card).toBeVisible({ timeout: 20000 });
  await expect(card.locator('[data-action="copy-ayah"]')).toHaveCount(1);
  return card;
}

/** The mushaf ayah detail: page -> tap an ayah -> word study -> study detail. */
async function openDetail(page) {
  await page.evaluate(() => {
    location.hash = '#/mushaf?page=2';
  });
  const ayah = page.locator('[data-action="mushaf-ayah-tap"]').first();
  await expect(ayah).toBeVisible({ timeout: 20000 });
  await ayah.click();
  // (2026-12-31, the reviewer measured the DOM) THE DETAIL IS THE MODAL NOW - see the note in
  // ayah-copy-link.spec.js. The tafsir-open click this spec drove is the inline tray path, which
  // is a different surface; the ayah tap already opens the detail.
  const detail = page.locator('.mushaf-ayah-detail').first();
  await expect(detail).toBeVisible({ timeout: 20000 });
  return detail;
}

const translationParagraph = (detail) =>
  detail.locator('.mushaf-ayah-detail__translation:not(.mushaf-ayah-detail__translation--compare)');

test.describe('Copy produces what the screen shows', () => {
  test('the ayah card copies the translation while the card is showing it', async ({ page }) => {
    await boot(page);
    // (5.17.347) The translation is off on a fresh install now, so "shown" has
    // to be asked for. The case's intent is unchanged: what the copy carries is
    // what the card is showing - only the way it gets shown moved.
    await setTranslation(page, true);
    const card = await openReader(page);
    const shown = card.locator('.ayah-card__translation').first();
    await expect(shown, 'the card renders the translation by default').toBeVisible({
      timeout: 20000,
    });
    const translation = norm(await shown.textContent());

    await card.locator('[data-action="copy-ayah"]').click();
    await expect(page.locator('.toast', { hasText: 'Copied to clipboard' })).toBeVisible({
      timeout: 10000,
    });

    const [copied] = await writes(page);
    const parts = copied.split('\n\n');
    expect(parts.length, 'Arabic, translation, reference').toBe(3);
    expect(norm(parts[0])).toMatch(ARABIC);
    expect(norm(parts[1]), 'the translation the card is showing').toBe(translation);
    expect(norm(parts[2])).toMatch(REF_CARD);
  });

  test('the ayah card omits the translation when the card is not showing it', async ({ page }) => {
    await boot(page);
    await setTranslation(page, false);
    const card = await openReader(page);
    await expect(
      card.locator('.ayah-card__translation'),
      'no translation is on screen'
    ).toHaveCount(0);

    await card.locator('[data-action="copy-ayah"]').click();
    await expect(page.locator('.toast', { hasText: 'Copied to clipboard' })).toBeVisible({
      timeout: 10000,
    });

    const [copied] = await writes(page);
    const parts = copied.split('\n\n');
    expect(parts.length, 'Arabic and reference only').toBe(2);
    expect(norm(parts[0])).toMatch(ARABIC);
    expect(norm(parts[1])).toMatch(REF_CARD);
  });

  test('the ayah detail copies the translation while the detail is showing it', async ({
    page,
  }) => {
    await boot(page);
    // (5.17.347) As above: the detail follows the same setting, which now
    // starts off, so the case asks for the translation before it opens.
    await setTranslation(page, true);
    const detail = await openDetail(page);
    const shown = translationParagraph(detail).first();
    await expect(shown, 'the detail renders the translation by default').toBeVisible({
      timeout: 20000,
    });
    const translation = norm(await shown.textContent());
    const copy = detail.locator('[data-action="mushaf-copy-ayah"]');
    const arabic = await copy.evaluate((el) => el.dataset.text);

    await copy.click();
    await expect(page.locator('.toast', { hasText: 'Copied to clipboard' })).toBeVisible({
      timeout: 10000,
    });

    const [copied] = await writes(page);
    const parts = copied.split('\n\n');
    expect(parts.length, 'Arabic, translation, reference').toBe(3);
    expect(norm(parts[0]), 'the verse text the button carries').toBe(norm(arabic));
    expect(norm(parts[1]), 'the translation the detail is showing').toBe(translation);
    expect(norm(parts[2])).toMatch(REF_DETAIL);
  });

  test('the ayah detail omits the translation when the detail is not showing it', async ({
    page,
  }) => {
    await boot(page);
    await setTranslation(page, false);
    const detail = await openDetail(page);
    await expect(translationParagraph(detail), 'no translation is on screen').toHaveCount(0);
    const copy = detail.locator('[data-action="mushaf-copy-ayah"]');
    const arabic = await copy.evaluate((el) => el.dataset.text);

    await copy.click();
    await expect(page.locator('.toast', { hasText: 'Copied to clipboard' })).toBeVisible({
      timeout: 10000,
    });

    const [copied] = await writes(page);
    const parts = copied.split('\n\n');
    expect(parts.length, 'Arabic and reference only').toBe(2);
    expect(norm(parts[0]), 'the verse text the button carries').toBe(norm(arabic));
    expect(norm(parts[1])).toMatch(REF_DETAIL);
  });
});
