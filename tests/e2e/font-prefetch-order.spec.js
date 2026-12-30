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

test('the face for the page a turn goes to is fetched before that gesture', async ({ page }) => {
  // (2026-12-31, the reviewer's condition) A COLD OPEN PLANS NOTHING - there may be no turn
  // coming - so the property is about the SECOND turn: after one turn the direction is known and
  // the plan covers the pages ahead of it.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      get: () => ({ saveData: false, effectiveType: '4g' }),
    });
  });
  await openMushaf(page, 540);
  const beforeFirst = await read(page);
  expect(
    beforeFirst.filter((e) => e.name === 'route.prefetch').every((e) => e.pages === 'none'),
    'a cold open plans no pages'
  ).toBe(true);

  await swipe(page, 80, 220); // 540 -> 541, the first turn
  await page.waitForTimeout(1200);
  await swipe(page, 80, 220); // 541 -> 542, the second turn

  const entries = await read(page);
  const gestures = entries.filter((e) => e.name === 'route.gesture' && e.page != null);
  expect(gestures.length, 'two turns were recorded').toBeGreaterThanOrEqual(2);
  const second = gestures[gestures.length - 1];

  // The page that isolates the prefetch: one beyond the neighbours the swipe prepares.
  const ahead = second.page + 1;
  const fetches = entries.filter((e) => e.name === 'method.glyphFont.fetch' && e.page === ahead);
  expect(
    fetches.length,
    `page ${ahead}, one beyond the prepared neighbours, was fetched in this session`
  ).toBeGreaterThan(0);
  const firstFetch = Math.min(...fetches.map((f) => f.at));
  expect(
    firstFetch,
    `page ${ahead}: its face fetch (at ${firstFetch}ms) must begin before the gesture (at ${second.at}ms)`
  ).toBeLessThan(second.at);
});

test('with saveData on, no face beyond the current page is requested', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      get: () => ({ saveData: true, effectiveType: '4g' }),
    });
  });
  const page = await context.newPage();
  // (2026-12-31, verdict NO on cf1064da) THE LABEL IS NOT THE NETWORK. The previous version
  // asserted that the plan SAID pages=none, and a mutant that removed the early return while
  // still writing the label fetched 540-545 from the CDN and passed it. So this counts the
  // requests the browser actually made.
  const requested = [];
  page.on('request', (req) => {
    const match = /\/p(\d+)\.woff2/.exec(req.url());
    if (match) requested.push({ page: Number(match[1]), t: Date.now() });
  });
  await openMushaf(page, 540);
  // Everything the app fetches for itself - the page he is on and the neighbours it prepares -
  // is allowed and is not this test's business. What saveData forbids is the prefetch adding
  // pages AHEAD before he has turned, so the boundary is the gesture.
  const gestureAt = Date.now();
  await swipe(page, 80, 220);
  await page.waitForTimeout(1500);

  expect(requested.length, 'the page he is reading did fetch its own face').toBeGreaterThan(0);
  const aheadBeforeTurn = requested.filter((r) => r.page > 541 && r.t < gestureAt);
  expect(
    aheadBeforeTurn.map((r) => r.page),
    `saveData requested faces ahead of the reader before the turn: ${aheadBeforeTurn
      .map((r) => r.page)
      .join(',')}`
  ).toEqual([]);
  await context.close();
});

test('a backward turn plans backward, not forward', async ({ page }) => {
  // (2026-12-31, verdict NO on cf1064da) The direction was hardcoded forward at the call that
  // runs most, so a reader travelling backwards paid for four pages he was moving away from:
  // measured after a backward turn, a back plan for 536-533 was followed 325ms later by a
  // forward plan for 538-541 and the fetches followed the forward one.
  await openMushaf(page, 540);
  await swipe(page, 240, 80); // right to left is forward; this one is left to right, i.e. back
  await page.waitForTimeout(1200);
  const entries = await read(page);
  const gesture = entries.find((e) => e.name === 'route.gesture' && e.page != null);
  expect(gesture, 'the backward turn recorded a gesture').toBeTruthy();
  // The plan that matters is the LAST one after the turn: that is the one the fetches follow.
  // A back plan followed by a forward plan is the fault the reviewer measured - a reader
  // travelling backwards paying for four pages he is moving away from.
  const after = entries.filter((e) => e.name === 'route.prefetch' && e.at > gesture.at);
  expect(after.length, 'the turn planned a prefetch').toBeGreaterThan(0);
  const last = after[after.length - 1];
  const pages = String(last.pages || '')
    .split(',')
    .filter(Boolean)
    .map(Number);
  expect(pages.length, 'the last plan names pages').toBeGreaterThan(0);
  expect(
    pages.every((p) => p < last.page),
    `after a backward turn the last plan must look backwards: page ${last.page} planned ${pages.join(',')}`
  ).toBe(true);
});

test('a browser that will not describe the connection still fetches two pages ahead', async ({
  browser,
}) => {
  // (2026-12-31, Main) UNKNOWN MUST NOT MEAN NOTHING, and TWO is the smallest number that reaches
  // a page nothing else fetches. Measured at the network, after a turn so the direction is known.
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      get: () => undefined,
    });
  });
  const page = await context.newPage();
  const faces = [];
  page.on('request', (req) => {
    const match = /\/p(\d+)\.woff2/.exec(req.url());
    if (match) faces.push(Number(match[1]));
  });
  await openMushaf(page, 540);
  await swipe(page, 80, 220);
  await page.waitForTimeout(1500);
  const plans = await page.evaluate(() =>
    window.__nurPerf
      .snapshot()
      .entries.filter((e) => e.name === 'route.prefetch')
      .map((e) => ({ pages: String(e.pages), why: String(e.why), dir: String(e.dir) }))
  );
  const planned = plans.filter((plan) => plan.pages !== 'none');
  expect(planned.length, 'the turn planned pages ahead').toBeGreaterThan(0);
  const first = planned[planned.length - 1];
  expect(first.why).toBe('unknown');
  expect(first.dir).toBe('forward');
  expect(first.pages).toBe('542,543');
  expect(faces, 'the page beyond the prepared neighbour was requested').toContain(543);
  expect(
    faces.filter((n) => n > 543),
    'and never four'
  ).toEqual([]);
  await context.close();
});
