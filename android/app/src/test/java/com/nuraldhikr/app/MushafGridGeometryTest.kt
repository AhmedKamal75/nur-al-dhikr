package com.nuraldhikr.app

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.nuraldhikr.app.mushaf.FitResult
import com.nuraldhikr.app.mushaf.MushafGridPage
import com.nuraldhikr.app.mushaf.MushafLines
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * The text column, and nothing else, is what the lines answer to.
 *
 * The grid once measured against the outer page while drawing inside an inner
 * column padded by 18dp on every side: the planner filled a width the Text
 * never received, the fit reported the intended page height as if it were the
 * rendered content, and the line boxes - summed to the full page height -
 * pushed the final line into the bottom margin. The fix makes one explicitly
 * named column the basis of the type size, the planning, the drawing and the
 * fit (issue #308).
 *
 * This test holds two real pages - the eight-line page 2 and the fifteen-line
 * page 534 - to what the print implies: the column inset by the margin on all
 * four sides, the first line opening at the column's top, the final line
 * closing at its bottom, no line box outside the column, and a fit report
 * that agrees with what actually rendered. A third surface, shorter than the
 * page, proves the final line is reachable and still inside the margin at
 * maximum scroll.
 *
 * The page BOX carries mushaf-page-box; the root surface's mushaf-page tag
 * belongs to the capture tests that tap and pinch the reader's surface.
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34], qualifiers = "w440dp-h760dp-xxhdpi")
class MushafGridGeometryTest {

    @get:Rule
    val rule = createComposeRule()

    private val context = InstrumentationRegistry.getInstrumentation().targetContext

    /** Tolerance for the px round trips of dp sizing: under one dp at xxhdpi. */
    private fun tolerance() = with(rule.density) { 1.dp.toPx() }

    private fun marginPx() = with(rule.density) { 18.dp.toPx() }

    /** A surface [widthDp] by [heightDp]; the fit lands in [fit]. */
    private fun composeGrid(pageNumber: Int, widthDp: Int, heightDp: Int): FitResult? {
        var fit: FitResult? = null
        rule.setContent {
            Box(Modifier.width(widthDp.dp).height(heightDp.dp)) {
                MushafGridPage(
                    pageNumber = pageNumber,
                    onFitResult = { fit = it },
                )
            }
        }
        rule.waitForIdle()
        return fit
    }

    private fun assertColumnHoldsTheLines(pageNumber: Int, widthDp: Int, heightDp: Int) {
        val grid = MushafLines.load(context, pageNumber)
        val rows = grid.lines.size
        val fit = composeGrid(pageNumber, widthDp, heightDp)
        rule.waitForIdle()
        assertNotNull("the fit never reported for page $pageNumber", fit)

        val tol = tolerance()
        val margin = marginPx()
        val page = rule.onNodeWithTag("mushaf-page-box").fetchSemanticsNode().boundsInRoot
        val column = rule.onNodeWithTag("mushaf-column").fetchSemanticsNode().boundsInRoot

        // The column is the page inset by the margin on all four sides.
        assertEquals("left inset", margin, column.left - page.left, tol)
        assertEquals("top inset", margin, column.top - page.top, tol)
        assertEquals("right inset", margin, page.right - column.right, tol)
        assertEquals("bottom inset", margin, page.bottom - column.bottom, tol)

        // Every line box sits inside the column, the first opens at its top,
        // the final closes at its bottom.
        var firstBounds: androidx.compose.ui.geometry.Rect? = null
        var lastBounds: androidx.compose.ui.geometry.Rect? = null
        for (line in grid.lines) {
            val bounds = rule.onNodeWithTag("mushaf-line-${line.number}")
                .fetchSemanticsNode().boundsInRoot
            assertTrue(
                "page $pageNumber line ${line.number} crosses the column horizontally: " +
                    "[${bounds.left}, ${bounds.right}] against [${column.left}, ${column.right}]",
                bounds.left >= column.left - tol && bounds.right <= column.right + tol,
            )
            assertTrue(
                "page $pageNumber line ${line.number} crosses the column vertically: " +
                    "[${bounds.top}, ${bounds.bottom}] against [${column.top}, ${column.bottom}]",
                bounds.top >= column.top - tol && bounds.bottom <= column.bottom + tol,
            )
            if (firstBounds == null) firstBounds = bounds
            lastBounds = bounds
        }
        assertEquals(
            "page $pageNumber: the first line does not start at the column's top",
            column.top,
            firstBounds!!.top,
            tol,
        )
        assertEquals(
            "page $pageNumber: the final line does not close at the column's bottom",
            column.bottom,
            lastBounds!!.bottom,
            tol,
        )

        // The fit agrees with what rendered, not with what was intended.
        val reported = fit!!
        assertTrue("page $pageNumber fit is not honest", reported.fits)
        assertEquals("page $pageNumber reports line overflow", 0, reported.lineOverflowPx)
        assertEquals("page width", page.width.toInt(), reported.pageWidthPx)
        assertEquals("page height", page.height.toInt(), reported.pageHeightPx)
        assertEquals("content height is the column, measured", column.height.toInt(), reported.contentHeightPx)
        assertEquals(
            "scroll range is the measured page's own excess",
            (page.height - rule.onRoot().fetchSemanticsNode().boundsInRoot.height)
                .coerceAtLeast(0f).toInt(),
            reported.scrollRangePx,
        )
        assertEquals(
            "the line pitch fills the column exactly",
            column.height,
            reported.lineHeightPx * rows,
            tol * rows.coerceAtMost(4),
        )
    }

    @Test
    fun `the fifteen line page keeps every line inside the column`() {
        assertColumnHoldsTheLines(pageNumber = 534, widthDp = 440, heightDp = 760)
    }

    @Test
    fun `the eight line page keeps every line inside the column`() {
        assertColumnHoldsTheLines(pageNumber = 2, widthDp = 440, heightDp = 760)
    }

    @Test
    fun `the final line is reachable and inside the margin at maximum scroll`() {
        val pageNumber = 2
        val grid = MushafLines.load(context, pageNumber)
        val lastLineNumber = grid.lines.last().number
        val surfaceWidthDp = 440
        val surfaceHeightDp = 300
        val fit = composeGrid(pageNumber, surfaceWidthDp, surfaceHeightDp)
        rule.waitForIdle()
        assertNotNull(fit)
        val reported = fit!!

        val tol = tolerance()
        val margin = marginPx()
        val root = rule.onRoot().fetchSemanticsNode().boundsInRoot
        // The page is taller than this surface: it scrolls by its own excess.
        // The page's own bounds are read from the fit, which measured the page
        // box where it rendered - a node inside a scroll container reports
        // viewport-clipped bounds here, so the layout size is not its bounds.
        val expectedPageHeightPx = with(rule.density) {
            ((surfaceWidthDp - 36f) * 24f / 17f).dp.toPx()
        }
        assertEquals(
            "the measured page is not the print's proportions",
            expectedPageHeightPx,
            reported.pageHeightPx.toFloat(),
            tol * 2,
        )
        assertTrue(
            "the test surface must be shorter than the page for this scenario " +
                "(page=${reported.pageHeightPx}px, surface=${root.height}px)",
            reported.pageHeightPx > root.height,
        )
        assertEquals(
            "the reported scroll range is not the measured page's excess",
            (reported.pageHeightPx - reported.boxHeightPx).coerceAtLeast(0),
            reported.scrollRangePx,
        )

        // Drag to the end of the page.
        var reached = false
        repeat(6) {
            rule.onRoot().performTouchInput { swipeUp() }
            rule.waitForIdle()
            val bounds = rule.onNodeWithTag("mushaf-line-$lastLineNumber")
                .fetchSemanticsNode().boundsInRoot
            if (bounds.bottom <= root.bottom - margin + tol) reached = true
        }
        assertTrue("the page never reached its end after six swipes", reached)
        val last = rule.onNodeWithTag("mushaf-line-$lastLineNumber")
        last.assertIsDisplayed()
        val bounds = last.fetchSemanticsNode().boundsInRoot
        assertTrue(
            "at maximum scroll the final line's bottom (${bounds.bottom}) is not inside " +
                "the bottom margin of the viewport (${root.bottom - margin})",
            bounds.bottom <= root.bottom - margin + tol,
        )
    }
}
