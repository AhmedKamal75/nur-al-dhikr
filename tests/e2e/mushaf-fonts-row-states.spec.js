import { test, expect } from './fixtures.js';
test.use({ serviceWorkers: 'allow' });
test.setTimeout(90000);

// (2026-12-30, verdict on 1fa9ebc3 point 4) The not-downloaded state is a
// sentence, not a count, and it has to hold at the narrow widths a phone
// actually uses. 320 is the narrowest viewport the app supports.
for (const width of [320, 390]) {
  test(`@geometry the faces row at ${width}px says not downloaded, with no digits and no overflow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('#/offline');
    const row = page.locator('.offline-row', { has: page.locator('[data-group="mushafFonts"]') });
    await expect(row).toHaveCount(1, { timeout: 20000 });
    const status = row.locator('.offline-row__status');
    await expect(status).toHaveText(/Not downloaded|غير محمّل/, { timeout: 20000 });
    const text = (await status.innerText()).trim();
    expect(text, 'the not-downloaded state carries no digits').not.toMatch(/[0-9٠-٩]/);
    expect(text, 'and has no count shape').not.toMatch(/من أصل|of \d/);
    // Measure the document, not a padded element: a view's own scrollWidth
    // exceeds its clientWidth by its padding on a healthy layout.
    const overflow = await page.evaluate(() => {
      const client = document.documentElement.clientWidth;
      const beyond = [...document.querySelectorAll('.view--offline *')].filter(
        (el) => el.getBoundingClientRect().right > client + 1
      ).length;
      return { sideways: document.body.scrollWidth - client, beyond };
    });
    expect(overflow.sideways, `nothing scrolls sideways at ${width}px`).toBeLessThanOrEqual(1);
    expect(overflow.beyond, `no element reaches past the edge at ${width}px`).toBe(0);
    // The rows live inside the storage accordion, which is collapsed by default.
    await page.locator('.view--offline details, .view--offline summary').first().click();
    await page.waitForTimeout(400);
    await row.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `/downloads/faces-row-${width}.png` });
  });
}
