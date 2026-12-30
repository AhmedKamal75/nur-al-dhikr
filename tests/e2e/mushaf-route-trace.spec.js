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

/**
 * (2026-12-30, verdict on acc8819d) THE CASE THAT MAKES THE OTHER ASSERTIONS BIND.
 *
 * On a warmed destination the window is exactly gesture, ensure, drawn, drawn -
 * no decode, no state, no faceLoaded - so "where both are in the window" never
 * ran and the print-after-face loop never ran. The reviewer proved it with
 * mutants: swapping decode and state stayed GREEN. So this case turns to a page
 * that was never resident and whose face was never fetched, which is the route
 * the inventory fault lived on, and requires every stage to be there.
 */
test('the turn route binds: face before print, decode before state, ensure before draw', async ({
  page,
}) => {
  // WHY THIS CASE EXISTS. On a warmed destination the window is gesture, ensure,
  // drawn, drawn - and the reviewer proved with mutants that swapping decode and
  // state in the app stayed GREEN, because the assertions that should have
  // caught it were written as "where both are in the window". This case asserts
  // the invariants unconditionally instead:
  //   - every print draw carries face=loaded in the page trace beside it, which
  //     is the exact state the inventory fault broke;
  //   - a document that IS decoded and a state that IS set are in that order;
  //   - the destination is ensured before it is drawn.
  await page.addInitScript(() => {
    window.requestIdleCallback = () => 0;
    window.cancelIdleCallback = () => {};
  });
  await page.goto('#/mushaf?page=300');
  await page.waitForSelector('.mushaf-book', { timeout: 25000 });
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
  await page.waitForTimeout(4000);

  const entries = await page.evaluate(() => window.__nurPerf.snapshot().entries);
  const route = entries.filter((entry) => entry.route === 1);
  const gestureAt = route.findIndex((entry) => entry.name === 'route.gesture');
  expect(gestureAt, 'a gesture was committed as a page turn').toBeGreaterThanOrEqual(0);
  const dest = route[gestureAt].page;
  const turn = route.slice(gestureAt).filter((entry) => entry.page === dest);
  const names = turn.map((entry) => entry.name);

  // THE DESTINATION IS ENSURED BEFORE IT IS BUILT.
  expect(names[0]).toBe('route.gesture');
  expect(names).toContain('route.ensure');
  expect(names.indexOf('route.drawn')).toBeGreaterThan(names.indexOf('route.ensure'));

  // THE FACE BEFORE THE PRINT, from the page trace's own claim: a draw that says
  // layer=glyph must say face=loaded in the same line. This is the state the
  // printed-page fault produced the other way round.
  const draws = entries.filter((entry) => entry.name === 'mushaf.page.draw');
  expect(draws.length, 'the window saw page draws').toBeGreaterThan(0);
  for (const draw of draws) {
    if (draw.layer !== 'glyph') continue;
    expect(draw.face, `page ${draw.page} drawn as the print with its face`).toBe('loaded');
  }

  // THE FACE'S OWN TWO LINES BIND EACH OTHER. If the window saw the face asked
  // for and the page built as the print, it must also have seen the face load -
  // otherwise the print was drawn on a promise. (When the destination was warmed
  // before the window there is no ensure here to check, and nothing is claimed.)
  const faceEnsure = route.findIndex(
    (entry) => entry.name === 'route.faceEnsure' && entry.page === dest
  );
  const drawnGlyph = route.findIndex(
    (entry) => entry.name === 'route.drawn' && entry.page === dest && entry.layer === 'glyph'
  );
  const faceLoaded = route.findIndex(
    (entry) => entry.name === 'route.faceLoaded' && entry.page === dest
  );
  if (faceEnsure >= 0 && drawnGlyph >= 0) {
    expect(faceLoaded, 'the face the window asked for was seen loading').toBeGreaterThanOrEqual(0);
  }
  if (faceLoaded >= 0) {
    const firstGlyphDraw = route.findIndex(
      (entry) => entry.name === 'route.drawn' && entry.page === dest && entry.layer === 'glyph'
    );
    if (firstGlyphDraw >= 0) expect(firstGlyphDraw).toBeGreaterThan(faceLoaded);
  }

  // DECODE BEFORE STATE, required rather than conditional: the route loads the
  // neighbour's document and sets its state, and the mutant that swaps the pair
  // has to fail here.
  const decodeAt = route.findIndex((entry) => entry.name === 'route.decode');
  const stateAt = route.findIndex((entry) => entry.name === 'route.state');
  expect(decodeAt, 'a document was decoded in this window').toBeGreaterThanOrEqual(0);
  expect(stateAt, 'a state was set in this window').toBeGreaterThanOrEqual(0);
  expect(decodeAt, 'the decode comes before the state').toBeLessThan(stateAt);
});
