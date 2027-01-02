import { test, expect } from '@playwright/test';

/**
 * (2026-12-28, 5.17.376) DID THE PAGE DRAW WHAT THE ENGINE SOLVED?
 *
 * Two faults in one evening came from rules that beat the fit instead of
 * following it:
 *   - `body:not(.is-mushaf-manual) .view--mushaf-fullscreen .mushaf-line
 *     { line-height: 2.4 }` outranked the rule that reads --mushaf-row-pitch, so
 *     the pitch the engine wrote never reached a row: page 538's wrap carried
 *     47.31px and its rows computed 39.06px, exactly 2.4 times the row's font.
 *   - A row was a shrinkable flex item, so on a page with tall glyphs the
 *     container squashed fifteen 47.31px rows into 28.97px each and the block
 *     covered 484 of 742 pixels while the pitch said it had filled the sheet.
 *
 * Both are the same question asked from the other side of the vertical-fill
 * numbers: the engine solves a pitch, and the page has to be drawn at it. These
 * assertions compare the DRAWING with the SOLVE, so any future rule that decides
 * a row's height behind the engine's back fails here instead of on a still.
 */
test('every row is drawn at the pitch the engine solved @geometry', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/#/mushaf?page=538');
  await page.waitForFunction(
    () => {
      const wrap = document.querySelector('.mushaf-page-wrap');
      return (
        !!wrap &&
        ['committed', 'floor'].includes(wrap.dataset.mushafFit) &&
        document.querySelectorAll('.mushaf-line').length > 0
      );
    },
    null,
    { timeout: 30_000 }
  );
  // The pitch lands on a later pass than the commit marker: page 604 read 484px
  // of block at 300ms and 691px at 3s.
  await page.waitForTimeout(2500);

  const state = await page.evaluate(() => {
    const wrap = document.querySelector('.mushaf-page-wrap');
    // (2026-12-28, 2c9c5b77) THE PITCH LIVES ON THE PAGE, NOT THE WRAP. Each page
    // now solves its own pitch, so the engine writes --mushaf-row-pitch on
    // .mushaf-page (js/app/autoFit.js:1033/1096/1108). Reading the wrap yields an
    // empty string and a NaN pitch, which is how this spec went red.
    const pageEl = wrap.querySelector('.mushaf-page');
    const pitch = parseFloat(pageEl.style.getPropertyValue('--mushaf-row-pitch'));
    // Scoped to the page on purpose: a second, unpainted copy of the page tree
    // sits in the DOM (the fit engine's measuring clone) and every node in it is
    // 0x0. Counting those rows would measure nodes no reader ever sees.
    const rows = [...pageEl.querySelectorAll('.mushaf-line')];
    return {
      pitch,
      rows: rows.map((r, i) => {
        const cs = getComputedStyle(r);
        return {
          i,
          band: r.classList.contains('mushaf-line--banner'),
          lineHeight: +parseFloat(cs.lineHeight).toFixed(2),
          height: +r.getBoundingClientRect().height.toFixed(2),
          // A page carries TWO row sets: the print's glyph layer, which is drawn,
          // and the text layer underneath it, which is not (0x0) and exists for the
          // marked-ayah route and for copy. Only the drawn set can be squashed by a
          // rule, so the squash assertion below is about those rows alone.
          painted: r.getBoundingClientRect().height > 0,
        };
      }),
    };
  });

  expect(state.pitch, 'the engine wrote a pitch in pixels').toBeGreaterThan(0);

  // 1. THE COMPUTED LINE-HEIGHT IS THE ENGINE'S PITCH. Sub-pixel tolerance, and
  //    the surah banner is exempt: it is one printed line with a block-size of its
  //    own (8.05cqw), which is a deliberate exception written in the stylesheet,
  //    not a rule that outranks the fit.
  const wrongPitch = state.rows.filter(
    (r) => !r.band && Math.abs(r.lineHeight - state.pitch) > 0.5
  );
  expect(
    wrongPitch,
    `rows drawn at a line-height the engine did not write (pitch ${state.pitch}px): ` +
      JSON.stringify(wrongPitch.slice(0, 5))
  ).toEqual([]);

  // 2. A ROW IS NEVER SHORTER THAN ITS LINE BOX. A squashed flex row keeps its
  //    line-height and loses its height - 28.97 against 47.31 is how the block
  //    came to cover 65% of the sheet while the pitch said it had filled it. A
  //    row may be TALLER than its line box, and on this page every one is by about
  //    2px, because the glyphs and their marks need the room; that is the font,
  //    not a rule beating the fit.
  expect(
    state.rows.filter((r) => r.painted).length,
    'rows were actually drawn on the page'
  ).toBeGreaterThan(0);
  const squashed = state.rows.filter(
    (r) => r.painted && !r.band && r.height < r.lineHeight - 0.5
  );
  expect(
    squashed,
    `rows squashed below their line box: ${JSON.stringify(squashed.slice(0, 5))}`
  ).toEqual([]);
});
