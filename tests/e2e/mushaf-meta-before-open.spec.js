/**
 * mushaf-meta-before-open.spec.js — the book draws the Qur'an even when a recitation started first.
 *
 * (2026-12-31, Main) Three handlers fetched the mushaf index themselves and dispatched it without the
 * line grid, and ensureMushafMeta returned early as soon as the index was in the store - so a reader
 * who started a recitation before opening the book got a page that drew skeleton bars over the Qur'an
 * for the rest of the session, with no way out but a reload. This walks that reader's path with
 * trusted clicks: recite from the surah page on a cold start, then open the mushaf, then demand that
 * the page carries ayahs.
 *
 * The assertion is the verses, not the plumbing: a page that draws its printed rows and a page that
 * draws nothing both have a grid field, and only one of them is the Qur'an.
 */
import { test, expect } from './fixtures.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('a recitation started before the book is opened still gets a page with verses', async ({
  page,
}) => {
  await page.goto('/#/quran/2');
  await page.waitForTimeout(2500);

  const cold = await page.evaluate(async () => {
    const { store } = await import('/js/core/state/store.js');
    const s = store.getState();
    return { mushafMeta: !!s.mushaf?.meta, mushafLines: !!s.mushaf?.lines };
  });
  expect(cold.mushafMeta, 'the book was already loaded; this run proves nothing').toBe(false);

  const play = page.locator('[data-action="surah-play"]').first();
  expect(await play.count(), 'no recitation control on the surah page').toBeGreaterThan(0);
  await play.click();
  await page.waitForTimeout(2500);

  const afterPlay = await page.evaluate(async () => {
    const { store } = await import('/js/core/state/store.js');
    const s = store.getState();
    return {
      mushafMeta: !!s.mushaf?.meta,
      mushafLines: !!s.mushaf?.lines,
      reciteActive: s.surahPlayback?.active === true,
    };
  });
  // eslint-disable-next-line no-console
  console.log('AFTER_PLAY ' + JSON.stringify(afterPlay));
  expect(afterPlay.reciteActive, 'the trusted click started no session').toBe(true);

  await page.goto('/#/mushaf?p=2');
  await page.waitForTimeout(3000);

  const opened = await page.evaluate(async () => {
    const { store } = await import('/js/core/state/store.js');
    const s = store.getState();
    const text = document.querySelector('.mushaf-page__text');
    return {
      mushafLines: !!s.mushaf?.lines,
      pageDoc: !!s.mushaf?.pages?.['2'],
      ayahSpans: document.querySelectorAll('.mushaf-page__text .mushaf-ayah').length,
      skeletonBars: document.querySelectorAll('.mushaf-page__text .sk-block').length,
      textLen: text ? text.textContent.trim().length : 0,
    };
  });
  // eslint-disable-next-line no-console
  console.log('OPENED ' + JSON.stringify(opened));

  expect(opened.pageDoc, 'the page document never arrived').toBe(true);
  expect(opened.mushafLines, 'the line grid is still missing after opening the book').toBe(true);
  expect(opened.ayahSpans, "the page drew no ayah: skeleton bars over the Qur'an").toBeGreaterThan(
    0
  );
  expect(opened.skeletonBars, 'the page is still a skeleton').toBe(0);
});
