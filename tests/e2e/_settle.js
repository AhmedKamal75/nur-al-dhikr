/**
 * tests/e2e/_settle.js — (v5.17.304) wait until a container has stopped
 * moving before anything measures it.
 *
 * Three legs in one night disagreed with themselves about byte-identical
 * trees: a gift list read before it re-rendered, a popup read before it
 * navigated, and a mushaf column measured before the Arabic webfont swapped in
 * and moved every glyph's advance width (70px of column top, 73 deltas across
 * 29 words). None of the three was a defect in the app; each was a measurement
 * taken while a layout was still arriving.
 *
 * A spec that asserts a position, a rect, or a count that only becomes true
 * after a layout calls this first: fonts ready, two animation frames, then the
 * container's own height unchanged across those frames.
 */
export async function waitForSettledLayout(page, selector, tries = 20) {
  await page.evaluate(() => (document.fonts?.ready ? document.fonts.ready : Promise.resolve()));
  const frames = () =>
    page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const heightOf = () =>
    page.evaluate((s) => {
      const el = document.querySelector(s);
      if (!el) return -1;
      return Math.round(el.getBoundingClientRect().height * 100) / 100;
    }, selector);

  await frames();
  let prev = await heightOf();
  for (let i = 0; i < tries; i += 1) {
    await frames();
    const now = await heightOf();
    if (now > 0 && now === prev) return now;
    prev = now;
  }
  return prev;
}
