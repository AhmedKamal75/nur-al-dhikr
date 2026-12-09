import { test, expect } from '@playwright/test';

/**
 * ayah-share-link.spec.js — a shared verse carries a way back to it (C48).
 *
 * The ayah share used to hand the recipient the card, the translation and
 * nothing else: the hadith share next door appends a deep link, and the Quran,
 * the one the reader most wants to send someone, did not. This proves the link
 * leaves the device on every path that shares a verse: as a url member on the
 * text path, and as the caption's own last line where the card image is what
 * leaves, because an image cannot hold a link (C55). It also proves that
 * nothing is shared when there is no verse to link to.
 *
 * The three surfaces that share a verse - the reader row, the word study popup
 * and the ayah study view - all render the same `data-action="ayah-share"` with
 * the same dataset, so they reach the same handler and the same payload builder.
 * The reader row is the one driven here; the other two cannot diverge without
 * changing the action.
 *
 * This spec protects two things, not one. The first is that the link is in the
 * payload on every path that leaves the device. The second is that the handler
 * still passes the surah document's ayah count to the builder: that count fails
 * closed, so a caller that forgot it would send no link at all and the first
 * assertion would fail here rather than in a reader's hands.
 */

const VERSE_HASH = '#/quran/2?ay=5';

/** Stubs the share surfaces so a headless run can read what would be sent. */
async function openReader(page) {
  await page.addInitScript(() => {
    window.__shares = [];
    window.__shareMode = 'files';
    window.__failCanvas = false;
    window.__toasts = [];
    // Every toast that ever appeared, by text: opening a sheet clears the live
    // toast, so a DOM-only read would miss the one the handler raised.
    new MutationObserver((records) => {
      for (const r of records)
        for (const n of r.addedNodes)
          if (n.nodeType === 1 && n.classList.contains('toast'))
            window.__toasts.push(n.textContent);
    }).observe(document, { childList: true, subtree: true });
    const realToBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (cb, ...rest) {
      if (window.__failCanvas) return cb(null);
      return realToBlob.call(this, cb, ...rest);
    };
    Object.defineProperty(Navigator.prototype, 'canShare', {
      configurable: true,
      value: () => window.__shareMode === 'files',
    });
    Object.defineProperty(Navigator.prototype, 'share', {
      configurable: true,
      get() {
        if (window.__shareMode === 'clipboard') return undefined;
        return async (data) => {
          window.__shares.push({
            kind: data && data.files && data.files.length ? 'files' : 'text',
            files: data && data.files ? data.files.length : 0,
            title: data ? data.title : '',
            text: data ? data.text : '',
            url: data ? data.url : '',
            hasUrl: !!(data && Object.hasOwn(data, 'url')),
          });
        };
      },
    });
    Object.defineProperty(Navigator.prototype, 'clipboard', {
      configurable: true,
      get() {
        return {
          writeText: async (text) => {
            window.__shares.push({ kind: 'clipboard', text: String(text) });
          },
        };
      },
    });
  });
  // The reader renders a window of ayah cards, not the whole surah, so the
  // verse driven here is one that is on screen without scrolling for it.
  await page.goto('./#/quran/2/5');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  await expect(page.locator('.ayah-card__arabic').first()).toBeAttached({ timeout: 20000 });
}

const arm = (page, shareMode, failCanvas) =>
  page.evaluate(
    ([mode, fail]) => {
      window.__shareMode = mode;
      window.__failCanvas = fail;
      window.__shares = [];
    },
    [shareMode, failCanvas]
  );

const shares = (page) => page.evaluate(() => window.__shares);

async function tapShare(page, ayah = '5') {
  const button = page
    .locator(`[data-action="ayah-share"][data-surah="2"][data-ayah="${ayah}"]`)
    .first();
  await button.scrollIntoViewIfNeeded();
  await button.click();
  await expect
    .poll(() => page.evaluate(() => window.__shares.length), { timeout: 20000 })
    .toBeGreaterThan(0);
}

test.describe('a shared verse carries a link back to it', () => {
  test('the card share carries the link, alongside the image and the text', async ({ page }) => {
    await openReader(page);
    await arm(page, 'files', false);
    await tapShare(page);
    const [sent] = await shares(page);
    expect(sent.kind, 'the image path, not a fallback').toBe('files');
    expect(sent.files, 'the card is still attached').toBe(1);
    expect(sent.text.length, 'the translation still travels with it').toBeGreaterThan(0);
    expect(sent.title, 'and the verse is named').toContain('2:5');
    // (C55) An image cannot hold a link, so where the image is what leaves, the
    // link is the caption's own last line: the text the target has to carry
    // beside the file. There is no url member on this path at all, which is the
    // point - one link in one place, and the same shape the item share uses.
    const caption = sent.text.split('\n');
    expect(caption.at(-1), 'the caption ends with the verse address, alone').toMatch(
      new RegExp(`${VERSE_HASH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)
    );
    expect(caption.length, 'and the verse is still named above it').toBeGreaterThan(1);
    expect(sent.hasUrl, 'no url member rides beside the files').toBe(false);
  });

  test('the text-only share carries the link when the card cannot be built', async ({ page }) => {
    await openReader(page);
    await arm(page, 'text', true);
    await tapShare(page);
    const [sent] = await shares(page);
    expect(sent.kind, 'no file, so the text share').toBe('text');
    expect(sent.url, 'and it still carries the address').toContain(VERSE_HASH);
  });

  test('the clipboard fallback ends with the link on its own line', async ({ page }) => {
    await openReader(page);
    await arm(page, 'clipboard', true);
    await tapShare(page);
    const [sent] = await shares(page);
    expect(sent.kind).toBe('clipboard');
    const lines = sent.text.split('\n');
    expect(lines.at(-1), 'the link is the last line, alone').toMatch(
      new RegExp(`${VERSE_HASH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)
    );
    expect(sent.text, 'and the verse is still named above it').toContain('2:5');
  });

  test('the saved-image path copies the link and says so', async ({ page }) => {
    // canShare says no and the canvas still works, so this is the branch that
    // saves the PNG: no share sheet, and the clipboard is what carries the link.
    const downloads = [];
    page.on('download', (d) => downloads.push(d.suggestedFilename()));
    await openReader(page);
    await arm(page, 'text', false);
    const button = page
      .locator('[data-action="ayah-share"][data-surah="2"][data-ayah="5"]')
      .first();
    await button.scrollIntoViewIfNeeded();
    await button.click();
    // Wait on the save, not on the clipboard: the clipboard is the claim under
    // test, so waiting for it would turn a missing write into a timeout in a
    // helper instead of a failure on the assertion that names it.
    await expect
      .poll(() => page.evaluate(() => window.__toasts.length), { timeout: 20000 })
      .toBeGreaterThan(0);
    const toasts = await page.evaluate(() => window.__toasts);
    expect(toasts.join(' | '), 'the toast claims the link was copied').toContain(
      'Image saved to your downloads, and the link copied.'
    );
    const written = await page.evaluate(() =>
      window.__shares.filter((s) => s.kind === 'clipboard').map((s) => s.text)
    );
    expect(written.length, 'the link went to the clipboard once').toBe(1);
    expect(written[0], 'the link, on its own').toContain(VERSE_HASH);
    expect(downloads.length, 'the card image was saved').toBeGreaterThan(0);
  });

  test('a request that resolves to no verse shares nothing and emits no link', async ({ page }) => {
    await openReader(page);
    await arm(page, 'files', false);
    // A verse the surah does not contain: the handler must refuse rather than
    // send a card with an address built from a missing number.
    await page.evaluate(() => {
      const forged = document.createElement('button');
      forged.setAttribute('data-action', 'ayah-share');
      forged.setAttribute('data-surah', '2');
      forged.setAttribute('data-ayah', '999');
      forged.id = 'forged-share';
      document.body.appendChild(forged);
    });
    await page.locator('#forged-share').dispatchEvent('click');
    await page.waitForTimeout(1500);
    expect(await shares(page), 'nothing shared, so nothing to link to').toEqual([]);
  });

  test('the url the share produces opens that verse', async ({ page }) => {
    // The round trip is the only thing that proves the link lands. A route
    // change could break every share while every payload assertion above
    // stayed green, because those prove the address is sent, not that it
    // resolves. Note that a wrong address is milder than it looks: the old
    // permissive form #/quran/1?ay=255 lands at the top of the right surah
    // rather than nowhere, which is exactly why this test navigates.
    await openReader(page);
    await arm(page, 'files', false);
    await tapShare(page);
    const [sent] = await shares(page);
    const link = sent.text.split('\n').at(-1);
    expect(link, 'the caption carries the address').toContain(VERSE_HASH);

    await page.goto(link);
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
    await expect(page.locator('.ayah-card--focus'), 'exactly one verse is focused').toHaveCount(1, {
      timeout: 20000,
    });
    await expect(page.locator('#ayah-5')).toHaveClass(/ayah-card--focus/);
  });
});
