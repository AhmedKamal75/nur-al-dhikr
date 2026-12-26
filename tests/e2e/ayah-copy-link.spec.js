import { test, expect } from './fixtures.js';

/**
 * ayah-copy-link.spec.js - "Copy link" in the ayah detail action row (C51).
 *
 * Drives the real surface: Mushaf page, tap an ayah, Word Study, then the
 * Study Mode (ayah detail) modal that carries the action row. The clipboard and
 * the share sheet are stubbed so a headless run can read what would leave.
 *
 * Four things are protected:
 *  1. the copied text is the verse's own route (#/quran/<surah>?ay=<ayah>), read
 *     off the button's own dataset rather than hard-coded;
 *  2. a resolved write raises the "Link copied" toast;
 *  3. a rejected write raises NO success toast and shows the link in a
 *     read-only field instead;
 *  4. the Share and plain Copy buttons still do what they did.
 */

async function openDetail(page, clipboardMode) {
  await page.addInitScript((mode) => {
    window.__writes = [];
    window.__shared = [];
    // Every toast that ever appeared, by text. Opening a dialog clears the live
    // toast, so a "no success toast" check on the DOM alone would pass for a
    // handler that did toast.
    window.__toasts = [];
    new MutationObserver((records) => {
      for (const r of records)
        for (const n of r.addedNodes)
          if (n.nodeType === 1 && n.classList.contains('toast'))
            window.__toasts.push(n.textContent);
    }).observe(document, { childList: true, subtree: true });
    window.__clipboardMode = mode;
    Object.defineProperty(Navigator.prototype, 'clipboard', {
      configurable: true,
      get() {
        return {
          writeText: async (text) => {
            if (window.__clipboardMode === 'reject') throw new Error('NotAllowedError');
            window.__writes.push(String(text));
          },
        };
      },
    });
    Object.defineProperty(Navigator.prototype, 'canShare', {
      configurable: true,
      value: () => true,
    });
    Object.defineProperty(Navigator.prototype, 'share', {
      configurable: true,
      get() {
        return async (data) => {
          window.__shared.push({
            url: data && data.url,
            title: data && data.title,
            text: data && data.text,
            hasUrl: !!(data && Object.hasOwn(data, 'url')),
          });
        };
      },
    });
  }, clipboardMode);
  await page.goto('#/mushaf?page=2');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  const ayah = page.locator('[data-action="mushaf-ayah-tap"]').first();
  await expect(ayah).toBeVisible({ timeout: 20000 });
  await ayah.click();
  const wordStudy = page.locator('.modal').first();
  await expect(wordStudy).toBeVisible({ timeout: 20000 });
  await wordStudy.locator('[data-action="tafsir-open"]').first().click();
  const detail = page.locator('.mushaf-ayah-detail').first();
  await expect(detail).toBeVisible({ timeout: 20000 });
  return detail;
}

/** Flip the real settings switch. (5.17.347) The translation starts off, so a
 * case that reads the detail's translation has to ask for it first. */
async function setTranslation(page) {
  await page.goto('#/settings');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  const input = page.locator('input[data-action="toggle-setting"][data-key="showTranslation"]');
  await expect(input).toHaveCount(1, { timeout: 20000 });
  if (!(await input.isChecked())) await input.evaluate((el) => el.click());
  await expect(input).toBeChecked();
}

const writes = (page) => page.evaluate(() => window.__writes);

test.describe('Copy link in the ayah detail row', () => {
  test('copies the verse route and says so only after the write resolved', async ({ page }) => {
    const detail = await openDetail(page, 'ok');
    const button = detail.locator('[data-action="ayah-copy-link"]');
    await expect(button, 'the row carries Copy link').toHaveCount(1);
    const { surah, ayah } = await button.evaluate((el) => ({
      surah: el.dataset.surah,
      ayah: el.dataset.ayah,
    }));
    await button.click();
    await expect(page.locator('.toast', { hasText: 'Link copied' })).toBeVisible({
      timeout: 10000,
    });
    const [copied] = await writes(page);
    const url = new URL(copied);
    expect(url.hash, 'the shipped verse route').toBe(`#/quran/${surah}?ay=${ayah}`);
    expect(copied, 'only the link, not the verse text').toBe(url.toString());
    await expect(page.locator('[data-ayah-link-field]'), 'no dialog on success').toHaveCount(0);
  });

  test('a rejected write shows the link in a read-only field and claims no copy', async ({
    page,
  }) => {
    const detail = await openDetail(page, 'reject');
    const button = detail.locator('[data-action="ayah-copy-link"]');
    const { surah, ayah } = await button.evaluate((el) => ({
      surah: el.dataset.surah,
      ayah: el.dataset.ayah,
    }));
    await button.click();
    const field = page.locator('[data-ayah-link-field]');
    await expect(field).toBeVisible({ timeout: 10000 });
    await expect(field).toHaveAttribute('readonly', '');
    const shown = await field.inputValue();
    expect(new URL(shown).hash).toBe(`#/quran/${surah}?ay=${ayah}`);
    // Let any toast the handler might wrongly raise land before reading the log.
    await page.waitForTimeout(500);
    expect(
      await page.evaluate(() => window.__toasts),
      'no success toast was ever raised'
    ).not.toContainEqual(expect.stringMatching(/Link copied|Copied to clipboard/));
    await expect(page.locator('#modal-title-ayah-link')).toContainText('Copy this link');
    expect(await writes(page), 'nothing reached the clipboard').toEqual([]);
  });

  test('the Share button and the plain Copy button are unchanged', async ({ page }) => {
    // (5.17.347) The translation is off on a fresh install, and this case reads
    // the translation the detail is showing, so it turns it on first.
    await setTranslation(page);
    const detail = await openDetail(page, 'ok');
    const copy = detail.locator('[data-action="mushaf-copy-ayah"]');
    const { surah, ayah, text } = await copy.evaluate((el) => ({
      surah: el.dataset.surah,
      ayah: el.dataset.ayah,
      text: el.dataset.text,
    }));
    // (v5.17.257, C56) plain Copy now carries the translation this detail is
    // showing, between the verse and the reference. Its own four cases live in
    // ayah-copy-translation.spec.js; this one only proves the payload here did
    // not go back to Arabic-only.
    const translation = (
      await detail
        .locator('.mushaf-ayah-detail__translation:not(.mushaf-ayah-detail__translation--compare)')
        .first()
        .textContent()
    ).trim();
    await copy.click();
    await expect(page.locator('.toast', { hasText: 'Copied to clipboard' })).toBeVisible({
      timeout: 10000,
    });
    expect(await writes(page), 'plain Copy writes verse text, translation, reference').toEqual([
      `${text}\n\n${translation}\n\n\u2014 ${surah}:${ayah}`,
    ]);
    await detail.locator('[data-action="ayah-share"]').click();
    await expect.poll(() => page.evaluate(() => window.__shared.length)).toBeGreaterThan(0);
    const [shared] = await page.evaluate(() => window.__shared);
    // (C55) The card path carries the address as the caption's own last line,
    // because an image cannot hold a link, and there is no url member beside
    // the files. This test's job is that the Share button still reaches the
    // card path with a way back, so it reads the caption.
    const caption = String(shared.text || '').split('\n');
    expect(
      caption.at(-1),
      'Share still goes out through the card path and carries the verse link (C55)'
    ).toContain(`#/quran/${surah}?ay=${ayah}`);
    expect(shared.hasUrl, 'and no url member rides beside the files').toBe(false);
    expect(await writes(page), 'Share wrote nothing extra to the clipboard').toHaveLength(1);
  });
});
