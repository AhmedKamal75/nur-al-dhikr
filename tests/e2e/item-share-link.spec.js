import { test, expect } from '@playwright/test';

/**
 * item-share-link.spec.js - (C54) an azkar item shared out carries a link back
 * to it.
 *
 * Drives the real surface: the Focus view for one azkar item, the card's "more"
 * sheet, and its Share row. The share sheet, canShare and the clipboard are
 * stubbed so a headless run can read exactly what would leave.
 *
 * Three things are protected:
 *  1. the image-share payload carries the item's own focus address, as the
 *     caption that travels with the card;
 *  2. the saved-image path puts the same link on the clipboard and says so;
 *  3. the link it hands out actually opens that item.
 */

const ITEM = { category: 'morning', id: 'adh-mor-001' };
const HASH = `#/focus/${ITEM.category}/${ITEM.id}`;

async function openShare(page, mode) {
  await page.addInitScript((m) => {
    window.__shared = [];
    window.__writes = [];
    window.__toasts = [];
    // Every toast that ever appeared, by text: opening a sheet clears the live
    // toast, so a DOM-only read would miss the one the handler raised.
    new MutationObserver((records) => {
      for (const r of records)
        for (const n of r.addedNodes)
          if (n.nodeType === 1 && n.classList.contains('toast'))
            window.__toasts.push(n.textContent);
    }).observe(document, { childList: true, subtree: true });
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
    if (m === 'files') {
      // The card path: this platform can share files.
      Object.defineProperty(Navigator.prototype, 'canShare', {
        configurable: true,
        value: () => true,
      });
      Object.defineProperty(Navigator.prototype, 'share', {
        configurable: true,
        get() {
          return async (data) => {
            window.__shared.push({
              title: data && data.title,
              text: data && data.text,
              url: data && data.url,
              files: data && data.files ? Array.from(data.files).map((f) => f.name) : [],
            });
          };
        },
      });
    } else {
      // No file sharing and no share sheet: the card is saved instead.
      Object.defineProperty(Navigator.prototype, 'canShare', {
        configurable: true,
        value: () => false,
      });
    }
  }, mode);
  await page.goto(HASH);
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  const menu = page.locator('[data-action="open-card-menu"]').first();
  await expect(menu, 'the focus view renders the item card').toBeVisible({ timeout: 20000 });
  await menu.click();
  const row = page.locator('[data-action="share-item"]').first();
  await expect(row, 'the card sheet carries Share').toBeVisible({ timeout: 10000 });
  await row.click();
}

test.describe('an azkar share carries a link back to the item', () => {
  test('the image share carries the item address as its caption, and the link opens the item', async ({
    page,
  }) => {
    await openShare(page, 'files');
    await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(1);
    const [shared] = await page.evaluate(() => window.__shared);
    expect(shared.files, 'the card image is what leaves').toHaveLength(1);
    expect(shared.files[0]).toMatch(/\.png$/);
    const lines = String(shared.text).split('\n');
    const link = lines[lines.length - 1];
    expect(link, 'the last line is the link').toMatch(
      /^https?:\/\/.+#\/focus\/morning\/adh-mor-001$/
    );
    expect(
      lines.slice(0, -1).join('\n').length,
      'the caption still carries the item words, not just the link'
    ).toBeGreaterThan(20);
    expect(
      shared.url,
      'no url member beside the files: the caption carries it once'
    ).toBeUndefined();
    expect(await page.evaluate(() => window.__writes), 'nothing extra on the clipboard').toEqual(
      []
    );

    // The link is not just well-formed: it opens the item it names.
    await page.goto(link);
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
    await expect(
      page.locator(`[data-action="open-card-menu"][data-item-id="${ITEM.id}"]`).first()
    ).toBeVisible({ timeout: 20000 });
    expect(new URL(page.url()).hash).toBe(HASH);
  });

  test('the saved-image path puts the link on the clipboard and says so', async ({ page }) => {
    const downloads = [];
    page.on('download', (d) => downloads.push(d.suggestedFilename()));
    await openShare(page, 'save');
    await expect.poll(() => page.evaluate(() => window.__writes.length)).toBe(1);
    const [copied] = await page.evaluate(() => window.__writes);
    expect(copied, 'the link, on its own').toMatch(/^https?:\/\/.+#\/focus\/morning\/adh-mor-001$/);
    const toasts = await page.evaluate(() => window.__toasts);
    expect(toasts.join(' | '), 'the toast claims the link was copied').toContain(
      'Image saved to your downloads, and the link to this item copied.'
    );
    expect(downloads.length, 'the card image was saved').toBeGreaterThan(0);
  });
});
