/**
 * mushaf-draw-count.spec.js — one page turn draws the page once, and the line says what asked for it.
 *
 * (2026-12-31, Ahmed's finding) "the page is built three times per turn, two of them identical in the
 * same layer". Measured on the app's own trace: one tap of next drew the same page FOUR times, for four
 * different store actions (MUSHAF_BOOKMARK_SET, NAVIGATE, MUSHAF_PAGE_LOADED, QURAN_WORDS_LOADED), and
 * a deep link drew it once. The fix is a render key derived from the state the page draws from
 * (renderMushaf.renderKey), so an action that changes none of it no longer rebuilds the page.
 *
 * THE ASSERTION IS THE PROPERTY, NOT A NUMBER OF ACTIONS: the destination page is drawn at most twice
 * for one tap - once for the turn, plus at most one more if a face or the page document actually
 * arrives afterwards - and every draw names its trigger. A page that stops redrawing when something it
 * draws really did change would fail here, because the draw would be missing rather than extra.
 */
import { test } from './fixtures.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const enable = (page) =>
  page.evaluate(async () => {
    const perf = await import('/js/core/perf.js');
    perf.perfSetVerbose(true);
    perf.perfReset();
  });

const draws = (page) =>
  page.evaluate(async () => {
    const perf = await import('/js/core/perf.js');
    return (perf.perfSnapshot().entries || [])
      .filter((entry) => String(entry.name || '') === 'mushaf.page.draw')
      .map((entry) => ({ page: entry.page, trigger: entry.trigger, layer: entry.layer }));
  });

test('one tap draws the destination page at most twice, and every draw names its trigger', async ({
  page,
}) => {
  await page.goto('/#/mushaf?p=42');
  await page.waitForSelector('.mushaf-page-wrap');
  await page.waitForTimeout(1500);

  await enable(page);
  await page.evaluate(() => document.querySelector('[data-action="mushaf-next"]')?.click());
  await page.waitForTimeout(1500);

  const lines = await draws(page);
  const destination = lines.filter((line) => line.page === lines[0]?.page);
  const turns = destination.filter((line) => !String(line.trigger || '').startsWith('swipe'));
  // eslint-disable-next-line no-console
  console.log('DRAW-COUNT ' + JSON.stringify(lines));
  if (!lines.length) throw new Error('the tap drew no page at all');
  if (turns.length > 2) {
    throw new Error(
      `one tap drew the destination page ${turns.length} times: ${JSON.stringify(turns)}`
    );
  }
  for (const line of lines) {
    if (!line.trigger || line.trigger === 'untriggered') {
      throw new Error(`a draw carries no trigger: ${JSON.stringify(line)}`);
    }
  }
});

/**
 * (2026-12-31, the reviewer's NO on a2f361ee) A SKIP THAT CAN SWALLOW A WHOLE VIEW. Keyed on state alone
 * and never cleared, the skip survived leaving the mushaf: goto #/mushaf, goto #/, goto #/mushaf again
 * and the store said mushaf while the DOM still held Home. The record is the last DRAW now, so any other
 * view's draw invalidates it - and this test leaves the view and comes back, which is the only shape
 * that catches it.
 */
test('leaving the mushaf and coming back to the same page draws the mushaf again', async ({
  page,
}) => {
  await page.goto('/#/mushaf?p=42');
  await page.waitForSelector('.mushaf-page-wrap');
  await page.goto('/#/');
  await page.waitForTimeout(400);
  await page.goto('/#/mushaf?p=42');
  await page.waitForTimeout(1200);
  const seen = await page.evaluate(() => ({
    activeView: document.querySelector('main')?.firstElementChild?.className || '',
    wraps: document.querySelectorAll('.mushaf-page-wrap').length,
  }));
  if (!/mushaf/.test(seen.activeView) || seen.wraps === 0) {
    throw new Error(`the mushaf was skipped on return: ${JSON.stringify(seen)}`);
  }
});
