/**
 * e2e/about-whats-new.spec.js — C40 (v5.17.224). About carries a passive
 * "What's new" disclosure: the last five releases from the bundled
 * data/whats-new.json, closed until opened, Arabic showing the Arabic line
 * or one plain English-only note. A failed load says so and breaks nothing.
 */
import { test, expect } from '@playwright/test';

const KEY = 'nurAlDhikr:v2:state';

async function setLang(context, lang) {
  await context.addInitScript(
    ([key, l]) => {
      try {
        const raw = localStorage.getItem(key);
        const state = raw ? JSON.parse(raw) : {};
        state.settings = { ...(state.settings || {}), language: l };
        localStorage.setItem(key, JSON.stringify(state));
      } catch {
        /* default language */
      }
    },
    [KEY, lang]
  );
}

function watch(page) {
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

for (const lang of ['en', 'ar']) {
  test(`What's new lists five releases in ${lang} at 390px`, async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setLang(context, lang);
    const errors = watch(page);
    await page.goto('./#/about');
    const box = page.locator('#about-whats-new');
    await expect(box).toBeVisible({ timeout: 20000 });
    expect(await box.evaluate((d) => d.open), 'closed until the reader opens it').toBe(false);
    await box.locator('summary').click();
    await expect(box.locator('.about-whatsnew__item')).toHaveCount(5, { timeout: 10000 });
    const note = box.locator('.about-whatsnew__note');
    if (lang === 'ar') {
      await expect(note).toHaveCount(1);
      await expect(box.locator('.about-whatsnew__item').first()).toContainText(/[\u0600-\u06FF]/);
    } else {
      await expect(note).toHaveCount(0);
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test('a failed load shows the plain unavailable line and no errors', async ({ page, context }) => {
  await setLang(context, 'en');
  await page.route('**/data/whats-new.json*', (r) => r.abort());
  await page.goto('./#/about');
  const box = page.locator('#about-whats-new');
  await expect(box).toBeVisible({ timeout: 20000 });
  await box.locator('summary').click();
  await expect(box).toContainText(/could not be loaded/i, { timeout: 10000 });
  await expect(box.locator('.about-whatsnew__item')).toHaveCount(0);
});
