package com.nuraldhikr.app.mushaf

/**
 * One named rectangle for the whole page's text, and every measurement that
 * must agree about it.
 *
 * The defect this exists to close: the grid used to PLAN against the outer page
 * width while DRAWING inside an inner column padded 18dp on every side, and to
 * divide the OUTER page height by the row count for the line pitch. So a line
 * the planner said fit could still overrun the narrower real column (invisible
 * to the fit, which compared the page to itself), and the last line could fall
 * below the padded box. Geometry here is measured against the TEXT COLUMN, and
 * the outer page is left to own only the frame and the aspect ratio.
 *
 * Everything is pure so the invariants can be unit-tested without a renderer:
 * rows x linePitch must equal the column height exactly (no vertical overrun),
 * and the type is sized from the COLUMN width, not the page width.
 */
data class GridGeometry(
    /** The page box: the print's proportions, drawn to hold the frame. */
    val pageWidthPx: Float,
    val pageHeightPx: Float,
    /** The padded text column inside the page: what the type actually lives in. */
    val textColumnWidthPx: Float,
    val textColumnHeightPx: Float,
    /** The pitch of one ruled line: column height divided by the row count. */
    val lineHeightPx: Float,
    /** The type size the print's own column proportion implies, in px. */
    val typeFromColumnPx: Float,
) {
    /** rows * lineHeight must be the column height - the vertical no-overrun. */
    fun rowsFitColumn(rows: Int): Boolean {
        val lineCount = rows.coerceAtLeast(1)
        return kotlin.math.abs(lineCount * lineHeightPx - textColumnHeightPx) <= 0.5f
    }

    /** The column is strictly inside the page; the planner must not use the page. */
    fun columnInsidePage(insetPx: Float): Boolean =
        textColumnWidthPx <= pageWidthPx - 2 * insetPx + 0.5f &&
            textColumnHeightPx <= pageHeightPx - 2 * insetPx + 0.5f
}

object Grid {
    /** The print's page: about 17 wide by 24 tall. */
    const val PAGE_ASPECT: Float = 24f / 17f

    /** The print's em as a fraction of its text column (page 534, 1405H print). */
    const val PRINT_TYPE_COLUMN_RATIO: Float = 0.0394f

    /** Screen edge -> page, and page -> text column. Both 18dp in the design. */
    const val OUTER_MARGIN_DP: Float = 18f
    const val COLUMN_INSET_DP: Float = 18f

    /**
     * @param surfaceWidthPx the width the page is laid out in (px).
     * @param rows how many ruled lines the page has.
     * @param density px per dp.
     */
    fun geometry(
        surfaceWidthPx: Float,
        rows: Int,
        density: Float,
        outerMarginDp: Float = OUTER_MARGIN_DP,
        columnInsetDp: Float = COLUMN_INSET_DP,
        readerFontScale: Float = 1f,
        typeColumnRatio: Float = PRINT_TYPE_COLUMN_RATIO,
    ): GridGeometry {
        val outerMarginPx = outerMarginDp * density
        val columnInsetPx = columnInsetDp * density
        val pageWidth = (surfaceWidthPx - outerMarginPx * 2).coerceAtLeast(1f)
        val pageHeight = pageWidth * PAGE_ASPECT
        // THE TEXT COLUMN, NOT THE PAGE. Every width below - type size, widest
        // line, line planning, overflow - is this rectangle. The page width stays
        // for the frame and the aspect ratio and nothing else.
        val textColumnWidth = (pageWidth - columnInsetPx * 2).coerceAtLeast(1f)
        val textColumnHeight = (pageHeight - columnInsetPx * 2).coerceAtLeast(1f)
        val lineCount = rows.coerceAtLeast(1)
        // The pitch comes from the COLUMN height so the rows exactly fill it and
        // the last line cannot fall below the padded box.
        val lineHeight = textColumnHeight / lineCount
        val typeFromColumn = textColumnWidth * typeColumnRatio * readerFontScale
        return GridGeometry(
            pageWidthPx = pageWidth,
            pageHeightPx = pageHeight,
            textColumnWidthPx = textColumnWidth,
            textColumnHeightPx = textColumnHeight,
            lineHeightPx = lineHeight,
            typeFromColumnPx = typeFromColumn,
        )
    }
}
