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
    // (5.17.347) The translation starts off on a fresh install and this case
    // reads the translation the detail is showing, so the seed asks for it the
    // way the app persists it. fixtures.js merges this over the suite's
    // shipped settings, so the prefetch flag survives.
    try {
      const KEY = 'nurAlDhikr:v2:state';
      const s = JSON.parse(localStorage.getItem(KEY) || '{}');
      s.settings = { ...(s.settings || {}), showTranslation: true };
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* a malformed seed is the spec's problem, not this stub's */
    }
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
  // (2026-12-31, the reviewer measured the DOM) THE DETAIL IS THE MODAL NOW. One ayah tap opens a
  // modal that already contains the ayah detail, its own copy/share actions and the tafsir tabs;
  // [data-action="tafsir-open"] appears ZERO times in that document, because it belongs to the
  // inline tray path. The intermediate click this spec used to drive no longer exists, so the
  // detail is taken straight after the tap. Every assertion below this line is unchanged.
  const detail = page.locator('.mushaf-ayah-detail').first();
  await expect(detail).toBeVisible({ timeout: 20000 });
  return detail;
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
    const toast = page.locator('.toast', { hasText: 'Link copied' });
    await expect(toast).toBeVisible({ timeout: 10000 });
    // (2026-12-31, Main) PRESENT IS NOT SEEN. This toast sat in the DOM with the right words
    // and was display:none - opacity 0, a 0 by 0 box - because fullscreen switched the toast
    // host off, and the reader who copied the link was told nothing. toBeVisible would have
    // caught that, and it did; the box is asserted as well so the next version of the same
    // fault cannot pass on a locator that only asks whether the element exists.
    const box = await toast.boundingBox();
    expect(box && box.width > 0 && box.height > 0, 'the toast a reader sees has pixels').toBe(true);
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
