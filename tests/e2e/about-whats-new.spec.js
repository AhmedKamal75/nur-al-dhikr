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
    // (v5.17.228) Assert the RULE against whatever the real data says, not a
    // count frozen today: one notice if and only if some row in the window has
    // no Arabic line, and it sits directly above the first such row. Pinning
    // "always zero in ar" would break the first time a release legitimately
    // ships without Arabic, and pinning "always one" would hide Arabic going
    // missing. This survives both.
    const rows = await page.evaluate(() =>
      fetch('./data/whats-new.json')
        .then((r) => r.json())
        .then((d) => (d.releases || []).slice(0, 5))
    );
    expect(rows).toHaveLength(5);
    const firstNoArabic = rows.findIndex((r) => !r.ar);
    if (lang === 'ar' && firstNoArabic !== -1) {
      await expect(note).toHaveCount(1);
      const sitsAbove = await box.evaluate((root, version) => {
        const noteRow = root.querySelector('.about-whatsnew__note-row');
        const next = noteRow && noteRow.nextElementSibling;
        return !!next && next.textContent.includes(version);
      }, rows[firstNoArabic].version);
      expect(sitsAbove, 'the notice sits above the first entry without Arabic').toBe(true);
      await expect(box.locator('.about-whatsnew__item').first()).toContainText(/[\u0600-\u06FF]/);
    } else {
      // Every row in the window carries Arabic (or this is English): no notice.
      await expect(note).toHaveCount(0);
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test('the English-only notice lands above the first entry without Arabic', async ({
  page,
  context,
}) => {
  // Fixture, not today's data: which real entries happen to lack Arabic is not
  // something this placement assertion should depend on.
  await setLang(context, 'ar');
  const fixture = {
    source: 'docs/RELEASES.md',
    releases: [
      { version: '9.9.5', title: 'Fifth', date: null, en: 'Fifth note.', ar: 'خامس' },
      { version: '9.9.4', title: 'Fourth', date: null, en: 'Fourth note.', ar: 'رابع' },
      { version: '9.9.3', title: 'Third', date: null, en: 'Third note.', ar: null },
      { version: '9.9.2', title: 'Second', date: null, en: 'Second note.', ar: null },
      { version: '9.9.1', title: 'First', date: null, en: 'First note.', ar: 'أول' },
    ],
  };
  await page.route('**/data/whats-new.json*', (r) => r.fulfill({ json: fixture }));
  await page.goto('./#/about');
  const box = page.locator('#about-whats-new');
  await expect(box).toBeVisible({ timeout: 20000 });
  await box.locator('summary').click();
  await expect(box.locator('.about-whatsnew__item')).toHaveCount(5, { timeout: 10000 });
  // Exactly one notice, above 9.9.3 - the first row without Arabic - and not
  // above 9.9.2, which also has none.
  await expect(box.locator('.about-whatsnew__note')).toHaveCount(1);
  const placement = await box.evaluate((root) => {
    const noteRow = root.querySelector('.about-whatsnew__note-row');
    const items = [...root.querySelectorAll('.about-whatsnew__item')];
    const index = noteRow ? items.indexOf(noteRow.nextElementSibling) : -1;
    return {
      index,
      text: noteRow ? noteRow.nextElementSibling.textContent : '',
      arabicBefore: items
        .slice(0, Math.max(index, 0))
        .every((el) => /[\u0600-\u06FF]/.test(el.textContent)),
    };
  });
  expect(placement.index).toBe(2);
  expect(placement.text).toContain('9.9.3');
  expect(placement.arabicBefore).toBe(true);
});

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
