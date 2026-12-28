import { test, expect } from '@playwright/test';

/**
 * (2026-12-28) THE FACE HAS TO BE REGISTERED, AND THE TEXT HAS TO BE UNDIMMED.
 *
 * Two questions nothing in the suite asked. The Hafs @font-face was written
 * inside a selector, so the parser discarded it: `document.fonts` held no face
 * by that name, the page drew in the previous face, and the same accident left
 * `.mushaf-page__text { opacity: 0.55 }` as a rule of its own, so every page of
 * the mushaf was drawn at 55% - the loading skeleton's dimming on the real text.
 *
 * Every other mushaf test passed while that was true: the coverage test reads
 * the TTF's cmap, the geometry specs measure boxes, the cache test reads sw.js.
 * None of them asked the browser what it registered or what the page carries.
 * This spec asks only that, so the next time a face is added and not registered,
 * or a dimming rule escapes its selector, it is a red test and not a grey page.
 */
test('the mushaf page draws in the Hafs face, at full opacity @geometry', async ({ page }) => {
  const asked = [];
  page.on('request', (r) => {
    if (/kfgqpc-hafs/i.test(r.url())) asked.push(r.url());
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/mushaf?page=1');
  await page.waitForFunction(
    () => {
      const book = document.querySelector('.mushaf-book');
      return (
        !!book &&
        book.dataset.mushafPage === '1' &&
        document.querySelectorAll('.mushaf-page__text .mushaf-ayah').length > 0
      );
    },
    null,
    { timeout: 30_000 }
  );
  await page.evaluate(() => document.fonts.ready);

  const state = await page.evaluate(() => {
    const text = document.querySelector('.mushaf-page__text');
    const cs = getComputedStyle(text);
    return {
      faces: [...document.fonts].map((f) => f.family.replace(/["']/g, '')),
      family: cs.fontFamily,
      opacity: cs.opacity,
      wrapFont: text.closest('[data-mushaf-font]')?.dataset.mushafFont ?? null,
    };
  });

  expect(state.wrapFont, 'the page is not in the face this spec is about').toBe('hafs');
  expect(
    state.faces,
    "document.fonts holds no face named 'KFGQPC Hafs' - the @font-face was discarded, so the page " +
      'draws in a fallback face while every other test still passes'
  ).toContain('KFGQPC Hafs');
  expect(state.family, 'the text does not resolve to the face the page ships in').toContain(
    'KFGQPC Hafs'
  );
  expect(
    state.opacity,
    "the mushaf text is drawn at less than full opacity - the loading skeleton's dimming reached " +
      'the real page'
  ).toBe('1');
  expect(
    asked.length,
    'the face was registered but its file was never requested on the mushaf route'
  ).toBeGreaterThan(0);
});
