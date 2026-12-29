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
export function glyphRowHTML(row) {
  if (row.t !== 'ayah') {
    // A surah name and a basmala are the page's furniture, drawn by the reader's
    // own band; the glyph renderer leaves the slot and its height.
    return `<div class="mushaf-line mushaf-line--${row.t === 'surah' ? 'banner' : 'basmala'}" data-line="${row.n}"></div>`;
  }
  const cells = row.glyphs
    .map((g, i) => {
      const attrs = g.medallion
        ? ` data-medallion="${g.surah}:${g.ayah}"`
        : ` data-surah="${g.surah}" data-ayah="${g.ayah}" data-from="${g.fromUnit}" data-to="${g.toUnit}"`;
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
export function glyphPageHTML(rows) {
  return `<div class="mushaf-lines mushaf-lines--glyph">${rows.map(glyphRowHTML).join('')}</div>`;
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

/** The @font-face a page needs, as a style element's text. */
export function glyphFontFaceCSS(page) {
  const family = fontFamilyFor(page);
  return `@font-face{font-family:"${family}";src:url("${fontUrl(page)}") format("woff2");font-display:block;}`;
}

function fontUrl(page) {
  return `https://static.qurancdn.com/fonts/quran/hafs/v2/woff2/p${Number(page)}.woff2`;
}

export { MEASURE_PX, GLYPH_SIZE_PX, LINE_PITCH_PX };
