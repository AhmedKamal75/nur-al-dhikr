/**
 * views/mushafGlyphPage.js — the page drawn from the print's own glyphs.
 *
 * Every other renderer in this app draws our text and then fits it to the page.
 * This one does not fit anything: the page's font is the print's, one glyph per
 * word, so a line's ink is whatever the font draws and the only work left is the
 * gaps between words. domain/mushafGlyphRows.js owns the rows and the gap
 * arithmetic; this file owns the DOM and the measurement.
 *
 * WHY THE MEASUREMENT IS IN THE BROWSER. The glyph advances are inside the font
 * file, which is fetched at first view and cached - so the widths are known only
 * after the font has loaded and the row has been laid out. The pass below is
 * therefore one read, one write, and it reports what it did: the largest gap it
 * had to use on the page, and every line whose ink needed more than a pixel a
 * gap (those are the lines a reader would see as loose or crowded).
 */
import {
  MEASURE_PX,
  GLYPH_SIZE_PX,
  LINE_PITCH_PX,
  fontFamilyFor,
  gapBoundPx,
  gapForLine,
} from '../domain/mushafGlyphRows.js';

/**
 * One row of the page as spans. A glyph carries the unit it draws so a tap
 * resolves to an ayah exactly as it does on a text row: `data-surah`,
 * `data-ayah`, `data-from`, `data-to`. A medallion carries `data-medallion`.
 */
export function glyphRowHTML(row, { inner = '', surah = null } = {}) {
  if (row.t !== 'ayah') {
    // (2026-12-29) THE PRINT'S TWO FURNITURE ROWS, DRAWN WITH WHAT THE READER HAS.
    //
    // The per-page font carries the page's verse words and its medallions and
    // nothing else: the first glyph in every page font is the page's first verse
    // word, and no surah or basmala row has glyph data anywhere in the corpus
    // (data/mushaf/glyphs.json). So the glyph renderer cannot draw the print's
    // surah band or its basmala from the print's own hand, and leaving the two
    // slots empty and their height - which is what this did - put 92.6px of
    // cream under the strip on page 542 at 360x800, with the surah's name and
    // the basmala drawn nowhere at all.
    //
    // COMPROMISE, and it is one: the band and the basmala come from the text
    // renderer, in our type. The page is then right about the print's line
    // count, its verse words and its basmala; with the slots empty it was wrong
    // about all three. This is PERMANENT, not a stopgap: a specimen of all 141
    // glyphs of the page-542 font (29 December) is the page's verse words and
    // its medallions and nothing else - the font's first glyph is the page's
    // first verse word, where a basmala row would sit if the font carried one -
    // so the print's own hand cannot draw these two rows from this source. If
    // the print draws them from some other face, finding it is its own piece of
    // work and nothing here waits on it. Empty is still the fallback: a row with
    // no content and its height, never a row that collapses and shifts fifteen
    // lines of Qur'an up the page.
    const kind = row.t === 'surah' ? 'banner' : 'basmala';
    const surahAttr = row.t === 'basmala' && surah != null ? ` data-surah="${surah}"` : '';
    return `<div class="mushaf-line mushaf-line--${kind}" data-line="${row.n}"${surahAttr}>${inner}</div>`;
  }
  const cells = row.glyphs
    .map((g, i) => {
      // (v5.17.383) The print page replaces the text page, and the text page was
      // the only layer carrying the tap actions: revealing the glyph page hid
      // `mushaf-ayah-tap` and `word-tap` with it, so on the page a reader
      // actually sees, tapping a verse did nothing at all (5.17.379 to
      // 5.17.382). The glyph knows its surah, ayah and unit range, so it
      // carries the same action the text layer does and the one delegated
      // handler resolves it - no overlay, no second layer to fall out of step.
      // The fullscreen chrome reveal still wins the first tap, because that
      // rule lives in the handler (consumeChromeRevealTap).
      // (2026-12-30) A WORD TAP ON THE PRINTED PAGE OPENS THE WORD.
      //
      // Every glyph span carried `mushaf-ayah-tap`, so the only thing a tap on
      // the printed page could do was open the ayah sheet - Ahmed tapped a word
      // and got the whole verse, and there was no binding that could have given
      // him anything else. The grid names WORDS (js/domain/mushafLineRanges.js),
      // units are 1-based and inclusive, and the text surface's word study keys
      // on the same 1-based index, so a single-unit glyph resolves to its word
      // exactly. A glyph that spans more than one unit has no single word to
      // open, so it keeps the ayah sheet: a fallback, not the goal.
      const single = Number(g.fromUnit) > 0 && Number(g.fromUnit) === Number(g.toUnit);
      const attrs = g.medallion
        ? ` data-action="mushaf-ayah-tap" data-medallion="${g.surah}:${g.ayah}" data-surah="${g.surah}" data-ayah="${g.ayah}"`
        : single
          ? ` data-action="word-tap" data-surah="${g.surah}" data-ayah="${g.ayah}" data-i="${g.fromUnit}"`
          : ` data-action="mushaf-ayah-tap" data-surah="${g.surah}" data-ayah="${g.ayah}" data-from="${g.fromUnit}" data-to="${g.toUnit}"`;
      const gap = i < row.glyphs.length - 1 ? '<span class="mushaf-glyph-gap"></span>' : '';
      return `<span class="mushaf-glyph"${attrs}>${g.glyph}</span>${gap}`;
    })
    .join('');
  return `<div class="mushaf-line mushaf-glyph-line${row.centred ? ' mushaf-line--centered' : ''}" data-line="${row.n}">${cells}</div>`;
}

/**
 * The print's frame: a double rule with a corner marked at each corner. Drawn
 * here rather than in the harness so every renderer gets it, and drawn from
 * `var(--mushaf-gold)` - set per paper on the page wrap - with the cream
 * paper's gold as the fallback, because a frame that vanishes when a token
 * fails to resolve is worse than no frame at all.
 */
export function glyphFrameHTML() {
  return [
    '<div class="mushaf-glyph-frame"></div>',
    '<div class="mushaf-glyph-frame mushaf-glyph-frame--inner"></div>',
    '<div class="mushaf-glyph-corner mushaf-glyph-corner--tl"></div>',
    '<div class="mushaf-glyph-corner mushaf-glyph-corner--tr"></div>',
    '<div class="mushaf-glyph-corner mushaf-glyph-corner--bl"></div>',
    '<div class="mushaf-glyph-corner mushaf-glyph-corner--br"></div>',
  ].join('');
}

/** The whole page's rows, in a container the CSS sets to the print's measure. */
export function glyphPageHTML(rows, furniture = {}) {
  // `furniture` is keyed by row number: the reader builds the surah band and the
  // basmala for the rows the page font cannot draw. The basmala row carries the
  // surah it belongs to, which the grid does not repeat on the row itself.
  let lastSurah = null;
  const html = rows
    .map((row) => {
      if (row.t === 'surah') lastSurah = row.s ?? null;
      return glyphRowHTML(row, { inner: furniture[row.n] ?? '', surah: lastSurah });
    })
    .join('');
  return `<div class="mushaf-lines mushaf-lines--glyph">${html}</div>`;
}

/**
 * Measure the rows and set the gaps. Returns a report rather than logging:
 * `{ maxGap, closed, overBound: [{ line, gap, ink }] }`, which the spot walk
 * prints page by page so a line that does not fit is named instead of hidden.
 */
export function fitGlyphLines(root, measure = MEASURE_PX, boundPx = gapBoundPx()) {
  const report = { maxGap: 0, closed: [], overBound: [], centred: [] };
  if (!root) return report;
  for (const line of root.querySelectorAll('.mushaf-glyph-line')) {
    // (Main, 09:34) A centred line is not a justified line: the page data says
    // so (the row carries centred, and the markup carries the class), so it is
    // skipped by that property and not by a gap-size guess - a heuristic would
    // also exempt a genuinely broken justified line, which is the case the walk
    // exists to catch. A page of centred lines reads as not applicable.
    if (line.classList.contains('mushaf-line--centered')) {
      report.centred.push(Number(line.dataset.line));
      continue;
    }
    const glyphs = [...line.querySelectorAll('.mushaf-glyph')];
    const gaps = [...line.querySelectorAll('.mushaf-glyph-gap')];
    if (!glyphs.length) continue;
    const ink = glyphs.reduce((sum, el) => sum + el.getBoundingClientRect().width, 0);
    const { gap, overBound } = gapForLine(ink, gaps.length, measure, boundPx);
    for (const el of gaps) el.style.width = `${gap.toFixed(3)}px`;
    if (gap > report.maxGap) report.maxGap = gap;
    if (gap < 0) report.closed.push(Number(line.dataset.line));
    if (overBound)
      report.overBound.push({
        line: Number(line.dataset.line),
        gap: +gap.toFixed(2),
        ink: +ink.toFixed(1),
      });
  }
  return report;
}

/**
 * (2026-12-30) THE @font-face IS GONE, AND ITS ABSENCE WAS THE BUG.
 *
 * This function built a @font-face rule for the page's face and NOTHING CALLED
 * IT - it was exported, unreferenced, and no style element ever carried the
 * rule. So the print page's family was never declared, the browser had no face
 * to load, and every glyph span painted its PUA codepoints in the fallback: the
 * inventory. The face is now constructed from the fetched bytes and added to
 * document.fonts (js/app/lazyData.js, ensureGlyphFontFace), which is one source
 * for one face - a CSS rule here would be a second one, and two declarations of
 * the same family is how this stayed invisible for so long.
 */

export { MEASURE_PX, GLYPH_SIZE_PX, LINE_PITCH_PX };

/**
 * (2026-12-30) THE HOST, WITH THE REVEAL ITS RENDER ALREADY KNOWS.
 *
 * The reveal lives in DOM attributes, so a re-render used to put the text page
 * back under a reader who was reading the print page: the renderer reconciles
 * attributes against this HTML, which carried `hidden` and no `data-revealed`,
 * so it re-applied `hidden` and deleted the marks the reveal pass had written.
 * Measured on the page: flips at 17.9s, 23.4s and 29.0s on a warm open, and one
 * of the triggers was MUSHAF_PAGE_VISITED - the reader's own page turn.
 *
 * A face that has arrived cannot un-arrive, so the render is allowed to know:
 * a ready page is emitted revealed, with the text layer emitted hidden, and
 * reconciliation then has nothing to undo. It lives here rather than in the
 * reader because the reader's size is capped by its own structure test.
 */
export function glyphHostHTML(pageNumber, glyphRows, furniture, ready, textHTML) {
  if (!ready) {
    return `<div class="mushaf-glyph-host" data-glyph-page="${Number(pageNumber)}" hidden>${glyphFrameHTML()}${glyphPageHTML(glyphRows, furniture)}</div>${textHTML}`;
  }
  // IF THE RENDER CLAIMS THE STATE, IT PRODUCES THE WHOLE STATE IT CAN.
  //
  // The family is a pure function of the page, so the render writes it. Leaving
  // it to the reveal pass is what drew a page of numbered circles on a warm
  // load: the face was already in `document.fonts`, the render declared the page
  // revealed on the first paint, the pass had nothing to do for a revealed host,
  // and the elements never carried `qcf-v2-p${page}` at all. The measurements
  // (size, measure, pitch, the gap fit) are still the pass's work - they need a
  // sheet to measure - and it applies them once to a revealed host without ever
  // un-drawing it.
  const family = fontFamilyFor(pageNumber);
  const glyphs = glyphPageHTML(glyphRows, furniture).replace(
    '<div class="mushaf-lines mushaf-lines--glyph">',
    `<div class="mushaf-lines mushaf-lines--glyph" style="--mushaf-glyph-family: &quot;${family}&quot;">`
  );
  const text = textHTML.replace('<div class="mushaf-lines">', '<div class="mushaf-lines" hidden>');
  return `<div class="mushaf-glyph-host" data-glyph-page="${Number(pageNumber)}" data-revealed="1" data-ready="1">${glyphFrameHTML()}${glyphs}</div>${text}`;
}
