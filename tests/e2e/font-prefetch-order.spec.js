import { test, expect } from '@playwright/test';

/**
 * (2026-12-30, Main) THE ASSERTION IS ORDER, NOT LATENCY.
 *
 * The claim is not "the page is faster". It is that the face for the page he is about to
 * reach is asked for BEFORE the gesture that turns to it, so the fetch is not paid inside the
 * turn. A wall-clock threshold would go red on a busy machine and teach nothing; the app
 * writes its own line before the work starts, so the record's order is the property.
 *
 * Mutants this must catch, each run by hand:
 *   - the prefetch moved to the moment the draw needs it: the line lands AFTER the draw;
 *   - the prefetch removed: there is no prefetch line at all;
 *   - saveData set and it fetches anyway: tests/font-prefetch.test.js holds that one.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
test.setTimeout(120000);

async function openMushaf(page, pageNo) {
  await page.goto('#/settings');
  await page.waitForSelector('#settings-sec-developer', { timeout: 25000 });
  await page.evaluate(() => window.__nurPerf.setVerbose(true));
  await page.goto(`#/mushaf?page=${pageNo}`);
  await page.waitForSelector('.mushaf-page__strip', { timeout: 25000 });
  await page.waitForTimeout(2000);
}

async function swipe(page, fromX, toX) {
  const client = await page.context().newCDPSession(page);
  const y = 420;
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: fromX, y }],
  });
  const step = (toX - fromX) / 4;
  for (let i = 1; i <= 4; i += 1) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: fromX + step * i, y }],
    });
    await page.waitForTimeout(40);
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(2500);
}

const read = (page) =>
  page.evaluate(() =>
    window.__nurPerf.snapshot().entries.map((e) => ({
      name: String(e.name),
      at: Number(e.at),
      page: e.page === undefined ? null : Number(e.page),
      pages: e.pages === undefined ? null : String(e.pages),
      why: e.why === undefined ? null : String(e.why),
    }))
  );

test('the face for the page a turn goes to is asked for before that gesture', async ({ page }) => {
  await openMushaf(page, 540);
  await swipe(page, 80, 220);

  const entries = await read(page);
  // The turn's own destination, from the gesture line - not a page number assumed here.
  const gesture = entries.find((e) => e.name === 'route.gesture' && e.page != null);
  expect(gesture, 'the turn recorded a gesture').toBeTruthy();
  const dest = gesture.page;

  const planned = entries
    .filter((e) => e.name === 'route.prefetch')
    .flatMap((line) =>
      String(line.pages || '')
        .split(',')
        .filter(Boolean)
        .map((p) => ({ page: Number(p), at: line.at, why: line.why }))
    );
  expect(planned.length, 'the app planned a prefetch').toBeGreaterThan(0);

  // THE PROPERTY: the page he is turning to was planned BEFORE the gesture that turns to it.
  // A prefetch that fires after the turn warms the NEXT page and leaves this one paying the
  // face inside the gesture - which is exactly the fault, so the assertion is on the
  // destination and not on "some page was planned before something".
  const forDest = planned.filter((p) => p.page === dest);
  expect(forDest.length, `a prefetch names the destination page ${dest}`).toBeGreaterThan(0);
  // The EARLIEST plan naming the destination must beat the gesture. Later plans can name it
  // again honestly - 541 is a neighbour of 539 - so the property is "it was asked for before
  // the turn", not "every mention of it was".
  const first = Math.min(...forDest.map((p) => p.at));
  expect(
    first,
    `page ${dest}: the earliest prefetch naming it (at ${first}ms) must begin before the gesture (at ${gesture.at}ms)`
  ).toBeLessThan(gesture.at);
});

test('with saveData on, nothing ahead is fetched and the plan says why', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  // The connection API is what the plan reads; give it the reader's data saver.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      get: () => ({ saveData: true, effectiveType: '4g' }),
    });
  });
  const page = await context.newPage();
  await openMushaf(page, 540);
  await swipe(page, 80, 220);
  const entries = await read(page);
  const prefetch = entries.filter((e) => e.name === 'route.prefetch');
  expect(prefetch.length, 'the decision is still recorded').toBeGreaterThan(0);
  for (const line of prefetch) {
    expect(line.pages, 'saveData fetches nothing ahead').toBe('none');
    expect(line.why).toBe('save-data');
  }
  await context.close();
});
