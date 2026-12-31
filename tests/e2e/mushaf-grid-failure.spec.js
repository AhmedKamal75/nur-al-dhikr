/**
 * mushaf-grid-failure.spec.js — a grid that fails says so, and its retry draws the page.
 *
 * (2026-12-31, Main) The first load fetched the line grid with a catch that returned null and flagged
 * nothing, and every ensure path that could have healed it was guarded on the index being ABSENT - so
 * a grid that failed once left the index present, the grid absent, nothing recorded, and a page of
 * skeleton bars over the Qur'an for the rest of the session. Measured before the fix: meta true,
 * lines false, no flag, no retry control, 0 ayah spans, text "Loading…".
 *
 * This aborts the grid's request on the first load, demands the retry control, then presses it with
 * the route restored and demands the page. The happy-path spec next door passed while this fault was
 * live, which is exactly why this one exists.
 */
import { test, expect } from './fixtures.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('a failed line grid shows the retry control, and pressing it draws the page', async ({
  page,
}) => {
  let aborted = 0;
  await page.route('**/data/mushaf/lines.json*', (route) => {
    aborted += 1;
    return route.abort();
  });

  await page.goto('/#/mushaf?p=2');
  await page.waitForTimeout(3000);

  const failed = await page.evaluate(async () => {
    const { store } = await import('/js/core/state/store.js');
    const s = store.getState();
    return {
      mushafMeta: !!s.mushaf?.meta,
      mushafLines: !!s.mushaf?.lines,
      flagged: s.loadErrors?.['mushaf-lines'] === true,
      retryOnScreen: !!document.querySelector('[data-action="retry-load"]'),
      ayahSpans: document.querySelectorAll('.mushaf-page__text .mushaf-ayah').length,
    };
  });
  // eslint-disable-next-line no-console
  console.log('FAILED ' + JSON.stringify({ aborted, ...failed }));
  expect(aborted, 'the grid was never requested; this run proves nothing').toBeGreaterThan(0);
  expect(failed.flagged, 'the failed grid was not recorded, so nothing can offer a retry').toBe(
    true
  );
  expect(failed.retryOnScreen, 'no retry control on a page whose grid failed').toBe(true);

  // the reader presses retry, with the network healthy again
  await page.unroute('**/data/mushaf/lines.json*');
  await page.locator('[data-action="retry-load"]').first().click();
  await page.waitForTimeout(3000);

  const recovered = await page.evaluate(async () => {
    const { store } = await import('/js/core/state/store.js');
    const s = store.getState();
    return {
      mushafLines: !!s.mushaf?.lines,
      flagged: s.loadErrors?.['mushaf-lines'] === true,
      ayahSpans: document.querySelectorAll('.mushaf-page__text .mushaf-ayah').length,
      skeletonBars: document.querySelectorAll('.mushaf-page__text .sk-block').length,
    };
  });
  // eslint-disable-next-line no-console
  console.log('RECOVERED ' + JSON.stringify(recovered));
  expect(recovered.mushafLines, 'the retry did not fetch the grid').toBe(true);
  expect(recovered.flagged, 'the failure flag survived a successful retry').toBe(false);
  expect(
    recovered.ayahSpans,
    'the page still drew no ayah after a successful retry'
  ).toBeGreaterThan(0);
});
