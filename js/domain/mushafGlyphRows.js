/**
 * domain/mushafGlyphRows.js — the print's page, as rows of glyphs.
 *
 * The page is drawn with the Complex's per-page QCF v2 fonts: one font per
 * page, one glyph per word (and one per ayah medallion), with the geometry of
 * the print inside the font itself. So nothing here computes a line width. The
 * line's ink is whatever the font draws, and the renderer's only job is the
 * gaps between words.
 *
 * WHAT THIS MODULE OWNS, and why it is not in the view:
 *   - the rows of a page, from data/mushaf/glyphs.json (built by
 *     scripts/build-mushaf-glyphs.mjs, aligned to our own units by text);
 *   - the gap arithmetic that makes a line meet the measure;
 *   - the font URL for a page.
 *
 * THE FONT IS NEVER AN ASSET. The Complex's published terms cover the page
 * fonts; they are fetched from the public CDN when a page is first opened and
 * cached by the service worker, and no copy of them lives in this repository.
 *
 * THE ONE SIZE. 20.6px at the print's 344px measure, for every page. It is the
 * largest size at which the book's widest line still fits, and it is the
 * print's own size on our column: the median line then needs about 7% of gap,
 * which is the print's median kashida. A per-page table was measured and
 * rejected - the per-page spread was the word counts, not the fonts.
 */

/** The measure a line is set to, in CSS pixels. The print's column. */
export const MEASURE_PX = 344;

/** The one apparent size for the whole book. */
export const GLYPH_SIZE_PX = 20.6;

/** The print's line pitch. */
export const LINE_PITCH_PX = 49.1;

/** Where a page's font comes from. UNPADDED: p1.woff2, not p001.woff2. */
export function fontUrlFor(page) {
  const n = Number(page);
  if (!Number.isInteger(n) || n < 1 || n > 604) {
    throw new RangeError(`mushaf page out of range: ${page}`);
  }
  return `https://static.qurancdn.com/fonts/quran/hafs/v2/woff2/p${n}.woff2`;
}

/** The @font-face family name a page's font is declared under. */
export function fontFamilyFor(page) {
  return `qcf-v2-p${Number(page)}`;
}

/**
 * One page's rows, each glyph carrying the unit it draws:
 * `{ glyph, surah, ayah, fromUnit, toUnit }`. A medallion has fromUnit 0.
 * Special rows (a surah name, a basmala) have no glyphs: `{ n, t: 'surah', s }`
 * and `{ n, t: 'basmala' }`, and the view draws them.
 */
export function rowsForPage(glyphsData, page) {
  const doc = glyphsData?.pages?.[String(page)];
  if (!doc || !Array.isArray(doc.rows)) {
    throw new RangeError(`no glyph rows for page ${page}`);
  }
  return doc.rows.map((row) => {
    if (row.t !== 'ayah') {
      const out = { n: row.n, t: row.t };
      if (row.s !== undefined) out.s = row.s;
      return out;
    }
    return {
      n: row.n,
      t: 'ayah',
      centred: row.c === 1,
      glyphs: row.g.map(([glyph, surah, ayah, fromUnit, toUnit]) => ({
        glyph,
        surah,
        ayah,
        fromUnit,
        toUnit,
        medallion: fromUnit === 0,
      })),
    };
  });
}

/**
 * The gap to put between words on a line so its ink meets the measure.
 *
 * The ink is what the font drew, measured by the caller. The residual is shared
 * across the gaps; a line whose ink is already past the measure closes on
 * negative gaps, which is how the print's tightest lines are set and is
 * invisible at a fraction of a pixel. The bound is reported, not clamped: a
 * line that needs more than a pixel per gap is a line someone should look at,
 * and `overBound` says so rather than hiding it.
 *
 * @param {number} ink      measured width of the line's glyphs, in px
 * @param {number} gaps     how many gaps the line has (glyphs - 1)
 * @param {number} [measure]
 */
export function gapForLine(ink, gaps, measure = MEASURE_PX, boundPx = 1) {
  if (!(gaps > 0)) return { gap: 0, overBound: false, ink };
  const gap = (measure - ink) / gaps;
  return { gap, overBound: Math.abs(gap) > boundPx, ink };
}

/**
 * The gap a page may use before a line is worth looking at, in pixels.
 *
 * The fit engine's one-pixel bound belongs to the fit engine: it sets the type
 * itself, so a gap beyond a pixel there means the size was wrong. This renderer
 * cannot move the type - it is the print's - and at the print's own 20.6px the
 * book needs 1.5 to 4px of gap on page 339, which is 0.10 to 0.19em, ordinary
 * word spacing. So the bound here is a word space that has grown unreasonable
 * (0.30em), not a pixel.
 */
export function gapBoundPx(sizePx = GLYPH_SIZE_PX) {
  return sizePx * 0.3;
}

/** Whether a row is one the view must set centred rather than justified. */
export function isCentred(row) {
  return row.t === 'ayah' && row.centred === true;
}
