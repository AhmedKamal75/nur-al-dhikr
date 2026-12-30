import { test, expect } from '@playwright/test';

/**
 * (2026-12-30) THE ROUTE, NOT THE STOPWATCH.
 *
 * Ahmed's own reason for wanting the print lines: "you run the real test and you
 * read it and you know what happened, and what should have happened and didn't,
 * and what was happening and shouldn't have". So this test does not measure how
 * long a page turn took - it reads the route a turn actually took and asserts
 * that the stages are there, in order, once each, and that the print is drawn
 * only after the face it needs is in the document.
 *
 * The lines come from the app's own stream (core/methodTrace.js through
 * core/perf.js), read with `perfExport`'s snapshot - the same instrument the
 * reader sees in the panel and sends. A harness with its own logger would be a
 * second instrument, and the whole point is that what he sends is what is read.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
test.setTimeout(90000);

test('a page turn records its route, in order, once per stage', async ({ page }) => {
  await page.goto('#/mushaf?page=4');
  await page.waitForSelector('.mushaf-book', { timeout: 25000 });
  // Both neighbours resident first, so the turn below is the turn and not a
  // cold fetch that would make the route's order depend on the network.
  await page.evaluate(async () => {
    const { ensureMushafNavigationPages } = await import('/js/app/lazyData.js');
    for (const page of [3, 4, 5, 6, 7]) await ensureMushafNavigationPages(page);
  });
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    window.__nurPerf.setVerbose(true);
    window.__nurPerf.reset();
  });

  const client = await page.context().newCDPSession(page);
  const y = 420;
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: 80, y }],
  });
  for (const x of [100, 140, 180, 220]) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await page.waitForTimeout(40);
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(2500);

  const route = await page.evaluate(() =>
    window.__nurPerf
      .snapshot()
      .entries.filter((entry) => entry.route === 1)
      .map((entry) => ({
        name: entry.name,
        page: entry.page,
        layer: entry.layer ?? null,
        redundant: entry.redundant ?? null,
        ok: entry.ok ?? null,
      }))
  );

  // The turn's own destination, from the gesture line itself.
  const gestureAt = route.findIndex((entry) => entry.name === 'route.gesture');
  expect(gestureAt, 'a gesture was committed as a page turn').toBeGreaterThanOrEqual(0);
  const dest = route[gestureAt].page;
  expect(dest).toBe(5);
  const turn = route.slice(gestureAt).filter((entry) => entry.page === dest);
  const names = turn.map((entry) => entry.name);

  // THE ROUTE, IN ORDER. The gesture opens it, the page is ensured, and the page
  // is built. Nothing before the gesture counts as this turn's route.
  expect(names[0]).toBe('route.gesture');
  expect(names).toContain('route.ensure');
  expect(names).toContain('route.drawn');
  expect(names.filter((name) => name === 'route.gesture').length).toBe(1);
  expect(names.filter((name) => name === 'route.ensure').length).toBe(1);
  // AND IN THAT ORDER: the page is ensured before it is built, and where this
  // window saw the document decoded and the state set, the decode comes first.
  // A turn on a warm page legitimately has neither, so the pair is asserted only
  // when both are in the window rather than being required of every turn.
  expect(names.indexOf('route.drawn')).toBeGreaterThan(names.indexOf('route.ensure'));
  const decodeAt = names.indexOf('route.decode');
  const stateAt = names.indexOf('route.state');
  if (decodeAt >= 0 && stateAt >= 0) expect(decodeAt).toBeLessThan(stateAt);

  // THE PRINT COMES AFTER THE FACE. The fault that drew the font's own inventory
  // was a print drawn before its face was in the document. Where this window saw
  // the face arrive, the print must come after it; where it did not, the face was
  // already in the document before the trace started, and there is no ordering
  // to assert - which is a fact about the window, not a pass.
  const faceLoaded = route.findIndex(
    (entry) => entry.name === 'route.faceLoaded' && entry.page === dest
  );
  const glyphDraws = route
    .map((entry, index) => ({ entry, index }))
    .filter(
      (item) =>
        item.entry.name === 'route.drawn' &&
        item.entry.page === dest &&
        item.entry.layer === 'glyph'
    )
    .map((item) => item.index);
  expect(glyphDraws.length, 'the destination page was built').toBeGreaterThan(0);
  if (faceLoaded >= 0) {
    for (const index of glyphDraws) {
      expect(index, 'the print is drawn after the face is loaded').toBeGreaterThan(faceLoaded);
    }
  }

  // WHAT RAN THAT SHOULD NOT HAVE. A page built twice in the same layer in one
  // turn is work the reader cannot see. MEASURED on this tree: two redundant
  // builds per turn, so the ceiling below is the measured number and it is a
  // ratchet - it may only come down, and the next head brings it to zero. It is
  // written as a ceiling rather than as an absence because the absence is not
  // true yet, and a test that says it is would be the instrument lying.
  const redundant = turn.filter((entry) => entry.redundant === 1);
  expect(redundant.length, 'redundant builds of the page in one turn').toBeLessThanOrEqual(2);
});
