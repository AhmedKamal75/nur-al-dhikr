import { test, expect } from '@playwright/test';

/**
 * (2026-12-28, 5.17.376) NOTHING IS DRAWN OVER THE FULLSCREEN MUSHAF PAGE.
 *
 * The page is the whole point of the fullscreen reader, and chrome that floats
 * above it is not chrome the reader asked for: the floating language button sat
 * on the juz medallion - at 360x800 it took x 308-352, y 8-52 of a medallion at
 * x 286-360, y 5-30, so 44 of its 74 pixels were covered and the label read
 * "J 1" instead of "Juz 15".
 *
 * This asks the question the reader would: is there anything on top of the
 * medallion that is not part of the page? It walks every element in the
 * document, skips the page's own subtree, and fails on any intersection with
 * the medallion's box. A fixed list of suspects would have missed the next
 * floating thing; this cannot.
 */
test('nothing outside the page covers the juz medallion @geometry', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/#/mushaf?page=1');
  await page.waitForFunction(
    () => {
      const book = document.querySelector('.mushaf-book');
      return (
        !!book && book.dataset.mushafPage === '1' && document.querySelector('.mushaf-page__text')
      );
    },
    null,
    { timeout: 30_000 }
  );
  // The chrome fades on its own; give it the twelve seconds a reader has before
  // they would see it, and then ask again - a coach mark that hides is fine, a
  // control that stays is not.
  await page.waitForTimeout(12_000);

  const state = await page.evaluate(() => {
    // (2027-01-01, Main) THE MEDALLION IS NOT IN THE MARKUP ANY MORE. 5e0297c8 (28 December)
    // replaced the page head - the juz rosette, the surah cartouche and the foot numeral -
    // with one strip at the top, and the juz lives in that strip's own cell now. The class
    // this line used to query survives only in quran.css, so the guard found nothing, said
    // so, and the clearance rule went unverified. It asks about the cell that exists, and
    // requires it to carry the juz number: a selector that matches an empty placeholder
    // would be the same blind guard again.
    const juzCell = document.querySelector('.mushaf-page__strip-juz');
    if (!juzCell || !juzCell.textContent.trim()) return { found: false };
    const pageEl = juzCell.closest('.mushaf-page');
    const m = juzCell.getBoundingClientRect();
    const inPage = (el) => !!pageEl && pageEl.contains(el);
    const covered = [];
    for (const el of document.querySelectorAll('body *')) {
      if (inPage(el)) continue;
      // An ANCESTOR is not a cover: the wrap, the book and the view all contain
      // the medallion legitimately, and counting them would make the assertion
      // fail on the page's own structure.
      if (el.contains(juzCell)) continue;
      const cs = getComputedStyle(el);
      // A thing that does not PAINT is not drawn over the page. The page-turn tap
      // zones are full-page hit targets with no background, border or text; they
      // are the reader's own interaction layer, and the medallion is not
      // interactive, so nothing is lost to them. Anything with ink - a button, a
      // toast, a badge, a dev affordance - still fails.
      if (
        cs.backgroundColor === 'rgba(0, 0, 0, 0)' &&
        cs.backgroundImage === 'none' &&
        cs.borderTopWidth === '0px' &&
        cs.borderBottomWidth === '0px' &&
        !el.textContent.trim()
      )
        continue;
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
      if (cs.pointerEvents === 'none') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const overlapW = Math.min(r.right, m.right) - Math.max(r.left, m.left);
      const overlapH = Math.min(r.bottom, m.bottom) - Math.max(r.top, m.top);
      if (overlapW > 0 && overlapH > 0) {
        covered.push({
          cls: el.className?.toString().slice(0, 60) || el.tagName,
          action: el.dataset?.action || null,
          overlap: Math.round(overlapW) + 'x' + Math.round(overlapH),
        });
      }
    }
    return {
      found: true,
      fullscreen: document.body.classList.contains('is-mushaf-fullscreen'),
      juzCell: {
        x: Math.round(m.x),
        y: Math.round(m.y),
        w: Math.round(m.width),
        h: Math.round(m.height),
      },
      covered,
    };
  });

  expect(state.found, 'the page carries a juz medallion').toBe(true);
  expect(state.fullscreen, 'the mushaf opens fullscreen on a phone').toBe(true);
  expect(
    state.covered,
    `these elements are drawn over the juz medallion: ${JSON.stringify(state.covered)}`
  ).toEqual([]);
});
