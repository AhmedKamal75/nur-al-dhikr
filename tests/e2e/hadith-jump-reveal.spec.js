/**
 * e2e/hadith-jump-reveal.spec.js (v5.17.202, C29c) — the reader's own
 * "go to hadith number" input is a deep link into the book already on
 * screen. Before this, it only changed the hash: the pager stayed on the
 * current page, nothing was highlighted and the card on a later page was
 * never rendered (y stayed 0). Now the jump stamps the page and the target
 * the way link arrival does, so the card renders highlighted on its own
 * page and the shared reveal lands on it.
 */
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

const seed = (page) =>
  page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', reduceMotion: true, offlineEssentialsAuto: false },
      })
    );
  });

const pager = (page) => page.locator('.pager, [class*="pager"]').first();

async function jump(page, n) {
  await page.locator('.hadith-jump__input').fill(String(n));
  await page.locator('form[data-form="hadith-jump"] button[type="submit"]').click();
}

async function probe(page, n) {
  return page.evaluate((num) => {
    const card = document.getElementById(`hadith-${num}`);
    if (!card) return null;
    const r = card.getBoundingClientRect();
    return {
      top: Math.round(r.top),
      bottom: Math.round(r.bottom),
      height: Math.round(r.height),
      vh: window.innerHeight,
      focused: document.activeElement === card,
      target: card.hasAttribute('data-hadith-target'),
      targets: document.querySelectorAll('[data-hadith-target]').length,
      scrollY: Math.round(window.scrollY),
    };
  }, n);
}

test('an in-book jump to a number on a later page turns the page, highlights and reveals it', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await seed(page);
  await page.goto('#/hadith/nawawi');
  await expect(page.locator('.hadith-list')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#hadith-1')).toBeVisible({ timeout: 10000 });
  await expect(pager(page)).toContainText('page 1/3');

  // 30 of 42 is on page 2 — not rendered at all on page 1.
  await jump(page, 30);

  await expect(pager(page)).toContainText('page 2/3', { timeout: 10000 });
  const card = page.locator('#hadith-30');
  await expect(card).toBeVisible({ timeout: 10000 });
  await expect(card).toHaveAttribute('data-hadith-target', '');

  const p = await probe(page, 30);
  expect(p, 'the jumped-to card exists').not.toBeNull();
  expect(p.scrollY, 'the reader actually moved').toBeGreaterThan(0);
  expect(p.targets, 'exactly one card is the target').toBe(1);
  // In view: the reveal landed it (centre when it fits, nearest when taller).
  expect(p.top).toBeLessThan(p.vh);
  expect(p.bottom).toBeGreaterThan(0);
  await expect(card).toBeFocused();
  expect(errors).toEqual([]);
});

test('an in-book jump to a number already on this page highlights and reveals it', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await seed(page);
  await page.goto('#/hadith/nawawi');
  await expect(page.locator('.hadith-list')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#hadith-1')).toBeVisible({ timeout: 10000 });

  await jump(page, 5);

  await expect(pager(page)).toContainText('page 1/3');
  const card = page.locator('#hadith-5');
  await expect(card).toHaveAttribute('data-hadith-target', '');
  const p = await probe(page, 5);
  expect(p.targets).toBe(1);
  expect(p.top).toBeLessThan(p.vh);
  expect(p.bottom).toBeGreaterThan(0);
  await expect(card).toBeFocused();
  expect(errors).toEqual([]);
});

test('a jump past the end of the book says so and leaves the reader where it was', async ({
  page,
}) => {
  await seed(page);
  await page.goto('#/hadith/nawawi');
  await expect(page.locator('.hadith-list')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#hadith-1')).toBeVisible({ timeout: 10000 });

  await jump(page, 999);

  await expect(page.getByText(/This book has 42 hadiths/)).toBeVisible({ timeout: 10000 });
  await expect(pager(page)).toContainText('page 1/3');
  await expect(page.locator('[data-hadith-target]')).toHaveCount(0);
});
