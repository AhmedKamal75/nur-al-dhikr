/**
 * e2e/hadith-link-reveal.spec.js (v5.17.201, C29) — a shared hadith link
 * (#/hadith/<book>?n=N) lands on its card: centred in the viewport and
 * focused so a screen reader announces it.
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

async function probe(page, n) {
  return page.evaluate((num) => {
    const card = document.getElementById(`hadith-${num}`);
    if (!card) return null;
    const r = card.getBoundingClientRect();
    return {
      top: r.top,
      bottom: r.bottom,
      vh: window.innerHeight,
      focused: document.activeElement === card,
      target: card.hasAttribute('data-hadith-target'),
      scrollY: window.scrollY,
    };
  }, n);
}

test('a shared link to a deep hadith scrolls to it and focuses the card (390px)', async ({
  page,
}) => {
  await seed(page);
  await page.goto('#/hadith/bukhari?n=7000');
  await expect(page.locator('[data-hadith-target]')).toBeVisible({ timeout: 30000 });
  await expect.poll(async () => (await probe(page, 7000))?.focused, { timeout: 10000 }).toBe(true);
  const p = await probe(page, 7000);
  expect(p.target).toBe(true);
  // a long hadith is taller than the screen, so "centred" can put its top edge
  // above the fold: what matters is that the card is on screen
  expect(p.top, 'card starts above the bottom edge').toBeLessThan(p.vh);
  expect(p.bottom, 'card ends below the top edge').toBeGreaterThan(0);
  expect(p.scrollY, 'the page actually scrolled').toBeGreaterThan(100);
});

test('no target: the book opens at the top with nothing focused or scrolled', async ({ page }) => {
  await seed(page);
  await page.goto('#/hadith/nawawi');
  await expect(page.locator('.hadith-card').first()).toBeVisible({ timeout: 30000 });
  await page.waitForTimeout(600);
  const p = await page.evaluate(() => ({
    y: window.scrollY,
    onCard: !!document.activeElement?.closest?.('.hadith-card'),
  }));
  expect(p.y).toBe(0);
  expect(p.onCard).toBe(false);
});

test('a later render does not re-reveal the card', async ({ page }) => {
  await seed(page);
  await page.goto('#/hadith/nawawi?n=30');
  await expect(page.locator('[data-hadith-target]')).toBeVisible({ timeout: 30000 });
  await expect.poll(async () => (await probe(page, 30))?.focused, { timeout: 10000 }).toBe(true);
  // count scrollIntoView calls from here on, then force unrelated re-renders
  const calls = await page.evaluate(async () => {
    window.__reveals = 0;
    const orig = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (...a) {
      window.__reveals += 1;
      return orig.apply(this, a);
    };
    const { store } = await import('/js/core/state.js');
    const { actions } = await import('/js/core/state/actions.js');
    for (let i = 0; i < 4; i++) {
      store.dispatch(actions.setHadithView({ recoveryQuery: `x${i}` }));
      await new Promise((r) => setTimeout(r, 120));
    }
    await new Promise((r) => setTimeout(r, 400));
    return window.__reveals;
  });
  expect(calls, 'unrelated re-renders must not scroll to the card again').toBe(0);
});
