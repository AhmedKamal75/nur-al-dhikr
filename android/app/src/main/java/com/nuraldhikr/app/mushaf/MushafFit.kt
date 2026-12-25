package com.nuraldhikr.app.mushaf

/**
 * The fit, ported from the web app rather than invented.
 *
 * `js/app/autoFit.js` bisects for the largest scale in [0.6, 2.2] whose
 * measured page height fits the box, eight iterations so the interval ends
 * under 0.01, and it answers honestly at both ends: if everything fits at the
 * maximum the maximum is the answer, and if nothing fits at the minimum the
 * minimum is, because a page that overflows is worse than a page that is small.
 *
 * `heightAt` must be monotonic non-decreasing, which real text layout is: a
 * larger scale never makes the page shorter.
 *
 * The web app holds a committed scale across a page turn so the page does not
 * jump size while the next fit is measured - it has an asynchronous frame to
 * bridge. Here the fit is computed inside the composition, so there is no such
 * frame. The held scale survives where it means something: in MANUAL mode the
 * scale is the reader's own value and it is not recomputed per page at all.
 */
/** What the fit chose, and what the page actually measured once drawn. */
data class FitResult(
    val scale: Float,
    val boxHeightPx: Int,
    /**
     * The height of the text column the lines actually draw in, measured where
     * it rendered - not the frame's intended page height. The fit speaks about
     * the lines, and the lines live in this column.
     */
    val contentHeightPx: Int,
    /**
     * How far the rendered page can scroll: the measured page box minus the
     * surface, never below zero. In AUTO this must be zero: a fitted page fits.
     */
    val scrollRangePx: Int = 0,
    /**
     * How far the widest line overruns its own width, at the size the grid drew
     * it. This is the check that can fail on a grid: the line box is fixed by the
     * print, so the only thing left to be wrong is a line whose words do not fit
     * the width at the size the line box implies. Zero means every line of the
     * page sits inside its line.
     */
    val lineOverflowPx: Int = 0,
    /** The size the type engine actually drew at, in sp. The scale is a ratio;
     *  this is the number a reader would recognise. */
    val fontSizeSp: Float = 0f,
    /** The same size in pixels: a ratio of the line box to the type is a ratio
     *  of like units, and sp is not one. */
    val fontSizePx: Float = 0f,
    /** The page's own box, which is the print's proportions rather than the screen's. */
    val pageWidthPx: Int = 0,
    val pageHeightPx: Int = 0,
    /** The line box, which is the page's height divided by its lines. */
    val lineHeightPx: Float = 0f,
    /** How much of the widest line's width is gap rather than words. */
    val worstLineGapPx: Float = 0f,
    /** Lines that reach both edges of the page. */
    val linesFull: Int = 0,
    /** Lines the print itself leaves short: the last of a page or of a surah. */
    val linesShortByPrint: Int = 0,
    /** Lines left short because their joins could not carry the stretch. */
    val linesShortByCap: Int = 0,
    /** The worst per-join stretch on the page, in em. Under about 0.4em is
     *  invisible; over about 0.8em the page cannot be justified in this face
     *  without looking strained, and that is a finding rather than a style. */
    val worstJoinEm: Float = 0f,
    /** How many lines the page has plans for. */
    val linesTotal: Int = 0,
    /** Joins on the page that carry a stretch: restraint is the property, not
     *  fullness, because a line can be full and combed at the same time. */
    val joinsUsed: Int = 0,
    /** Words the page leaves untouched. If this is not the large majority, the
     *  page is stretched all over however full its lines are. */
    val wordsUntouched: Int = 0,
    val wordsTotal: Int = 0,
) {
    /**
     * Nothing crosses the column, and the page scrolls by exactly the height
     * the measured page exceeds the surface by.
     *
     * A page taller than the screen is the design now: the page fills the width
     * and keeps the print's proportions, so on a phone it is taller than the
     * surface and scrolls. What would be a miss is a scroll range that is not
     * the measured page's own excess - content clipped without a way to reach
     * it - or a line over the column. Both sides are measured, not intended:
     * the intended page height once agreed with itself while the drawn lines
     * stood in the margin.
     */
    val fits: Boolean
        get() =
            lineOverflowPx <= 0 &&
                scrollRangePx == (pageHeightPx - boxHeightPx).coerceAtLeast(0)
}

object MushafFit {
    const val FIT_MIN = 0.6f
    const val FIT_MAX = 2.2f
    private const val ITERATIONS = 8
    private const val PRECISION = 0.01f

    fun computeFitScale(
        boxHeightPx: Int,
        heightAt: (Float) -> Int,
        min: Float = FIT_MIN,
        max: Float = FIT_MAX,
    ): Float {
        val box = boxHeightPx.coerceAtLeast(0)
        if (box == 0) return min
        if (heightAt(max) <= box) return max
        if (heightAt(min) > box) return min
        var lo = min
        var hi = max
        var i = 0
        while (i < ITERATIONS && hi - lo > PRECISION) {
            val mid = (lo + hi) / 2f
            if (heightAt(mid) <= box) lo = mid else hi = mid
            i++
        }
        return lo
    }
}
