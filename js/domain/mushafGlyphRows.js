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

/**
 * The print, at the measure it was measured on: 344px column, 20.6px type,
 * 49.1px pitch. These three are one set - the size and the pitch are fractions
 * of the measure - so a page that is wider than 344 gets all three scaled
 * together rather than a wider column of the same type.
 */
export const MEASURE_PX = 344;
export const GLYPH_SIZE_PX = 20.6;
export const LINE_PITCH_PX = 49.1;

/** The column as a fraction of the sheet: his reference app's 94 percent. */
export const COLUMN_FRACTION = 0.94;

/**
 * The measure, type size and pitch for a sheet of this width.
 *
 * The page fills the screen - that is what he asked for and what the reference
 * app does - so the column is 94% of the sheet and the type and pitch scale
 * with it. At 390 wide that is a 366.6px column, 21.96px type and a 52.4px
 * pitch, which keeps the column-to-pitch proportion the still was measured at
 * (6.97) instead of widening the column under the same type and making the page
 * airier than his.
 */
export function metricsFor(sheetWidthPx) {
  const measure = sheetWidthPx * COLUMN_FRACTION;
  const scale = measure / MEASURE_PX;
  return {
    measure,
    size: GLYPH_SIZE_PX * scale,
    pitch: LINE_PITCH_PX * scale,
    scale,
  };
}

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

/**
 * (5.17.385) THE PAGES WHOSE FACE HAS ACTUALLY ARRIVED, so a render can draw
 * them revealed instead of hidden-and-waiting.
 *
 * The reveal lives in the DOM (`data-revealed`, `hidden`), so every re-render of
 * the mushaf view loses it: a store dispatch rebuilds the view, the glyph host is
 * a new node, and the page falls back to the text renderer until the reveal pass
 * runs again - measured at 11.2s and 15.7s on a warm open, about 200ms each,
 * while the reader was on the page. A face that has arrived cannot un-arrive, so
 * the render is allowed to know. It lives here, in domain, because both the app
 * (which fetches the face) and the view (which draws it) may import domain and
 * neither may import the other.
 */
const glyphFontsReady = new Set();
export function markGlyphFontReady(page) {
  const key = Number(page);
  if (Number.isFinite(key) && key > 0) glyphFontsReady.add(key);
}
export function glyphFontReady(page) {
  const key = Number(page);
  return Number.isFinite(key) && glyphFontsReady.has(key);
}

/**
 * (2026-12-30) IS THE FACE IN THE DOCUMENT, not just in memory?
 *
 * This is the difference between the two faults Ahmed photographed. Bytes in
 * hand is not a face the browser can draw: until the face is loaded, every glyph
 * span paints in the fallback - which is the font's own inventory, "مع مخ مج لي
 * لخ" - and the page looks broken while claiming to be the print. The render is
 * only allowed to draw the glyph layer when this is true, so the page the reader
 * sees is either the print or the text, never the inventory.
 *
 * Guarded for the Node suites, which render the view with no document at all.
 */
export function glyphFaceInDocument(page) {
  return glyphFaceLoaded(typeof document !== 'undefined' ? document.fonts : null, page);
}

/**
 * The same question asked of a FontFaceSet, so a test can hand it a set.
 *
 * (2026-12-30, verdict on f1ea79ef) THE OBVIOUS PROBE IS A LIE, AGAIN. The first
 * shape of this asked `document.fonts.check('1em "qcf-v2-pN"')`, and on the
 * build the reviewer measured check() returned TRUE for qcf-v2-p539 AND for a
 * family name that does not exist. So the gate never fired, the page drew the
 * print with no face in the document, and the reader got the font's inventory -
 * the very fault the gate was written to stop, with the trace printing
 * face=loaded while the screen showed the inventory.
 *
 * js/domain/surahNamesFace.js had already learned this for the surah names and
 * written the probe that works: iterate the set, require the face, require its
 * status. Same shape here, and for the same reason.
 */
export function glyphFaceLoaded(faces, page) {
  const key = Number(page);
  if (!Number.isFinite(key) || key < 1) return false;
  const family = `qcf-v2-p${key}`;
  try {
    for (const face of faces || []) {
      if (String(face?.family || '').replace(/["']/g, '') === family && face?.status === 'loaded') {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * (2026-12-30) The page's glyph rows, or null when the reader must draw its text
 * instead. Null is the honest answer for three cases: the glyph stream has not
 * arrived, the page is not in it, or it came back malformed. The text renderer
 * covers all three, so a reader never meets a blank page because of this. It
 * lives here rather than in the view because reading the stream is a domain
 * question, and because the view's size is capped by its own structure test.
 */
export function glyphRowsFor(state, pageNumber) {
  const glyphs = state?.mushaf?.glyphs;
  if (!glyphs || !pageNumber) return null;
  try {
    return rowsForPage(glyphs, pageNumber);
  } catch {
    return null;
  }
}
