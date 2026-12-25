package com.nuraldhikr.app.mushaf

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The text column, and everything measured against it (#308).
 *
 * The grid planned against the outer page width while drawing inside a padded
 * column, so a line the planner said fit could overrun the narrower real column,
 * and the line boxes summed to the full page height while the inner column was
 * shorter by its vertical margins. These are pure-geometry assertions - no
 * renderer - so they hold on the JVM and catch the mismatch at its source.
 */
class MushafGridGeometryTest {
    private val density = 3f // px per dp

    private fun column() = Grid.geometry(
        surfaceWidthPx = 1080f,
        rows = 15,
        density = density,
    )

    @Test
    fun `fifteen rows exactly fill the text column`() {
        val g = Grid.geometry(surfaceWidthPx = 1080f, rows = 15, density = density)
        assertTrue(g.rowsFitColumn(15))
        assertEquals(0f, 15 * g.lineHeightPx - g.textColumnHeightPx, 0.5f)
    }

    @Test
    fun `eight rows exactly fill the text column`() {
        val g = Grid.geometry(surfaceWidthPx = 1080f, rows = 8, density = density)
        assertTrue(g.rowsFitColumn(8))
        assertEquals(0f, 8 * g.lineHeightPx - g.textColumnHeightPx, 0.5f)
    }

    @Test
    fun `the type is sized from the column width, not the page width`() {
        val ratio = Grid.PRINT_TYPE_COLUMN_RATIO
        val g = Grid.geometry(
            surfaceWidthPx = 1080f,
            rows = 15,
            density = density,
            readerFontScale = 1f,
            typeColumnRatio = ratio,
        )
        assertEquals(g.textColumnWidthPx * ratio, g.typeFromColumnPx, 0.01f)
    }

    @Test
    fun `the column is strictly inside the page`() {
        val g = column()
        val insetPx = Grid.COLUMN_INSET_DP * density
        // The heart of #308: the planner's width must be the column, not the page.
        assertTrue(g.textColumnWidthPx < g.pageWidthPx)
        assertTrue(g.textColumnHeightPx < g.pageHeightPx)
        assertTrue(g.columnInsidePage(insetPx))
    }

    @Test
    fun `the line pitch comes from the column height, not the page height`() {
        val g = column()
        assertEquals(g.textColumnHeightPx / 15f, g.lineHeightPx, 0.001f)
        // Page height / rows would be taller and overflow the padded column.
        assertTrue(g.lineHeightPx < g.pageHeightPx / 15f)
    }

    @Test
    fun `the reader scale multiplies the derived type`() {
        val scaled = Grid.geometry(
            surfaceWidthPx = 1080f,
            rows = 15,
            density = density,
            readerFontScale = 2f,
        )
        val base = column()
        assertEquals(base.typeFromColumnPx * 2f, scaled.typeFromColumnPx, 0.01f)
    }
}
