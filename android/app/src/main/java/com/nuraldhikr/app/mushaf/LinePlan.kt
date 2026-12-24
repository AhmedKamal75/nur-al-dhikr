package com.nuraldhikr.app.mushaf

import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Constraints

/**
 * What to do with one line of the page, decided by measurement.
 *
 * The print fills every line to both edges, and the only lines it leaves short
 * are its own: the last line of a page, and the last line of a surah. Everything
 * else is filled by elongating the joins between letters. So a line is one of
 * three things:
 *
 * - FULL: its words already reach the page's width, or reach it with a stretch
 *   small enough to be invisible.
 * - SHORT BY THE PRINT: the print leaves it short, and so do we - centred.
 * - SHORT BY THE CAP: it could not be filled without dragging a join further
 *   than the ceiling allows. That is the failure case, and it is counted rather
 *   than hidden by centring.
 *
 * The worst per-join stretch is reported in em: under about 0.4em nobody can
 * point at it, over about 0.8em the page cannot be justified in this face at
 * these line breaks, and that is a fact about the face rather than a style.
 */
enum class LineFit { FULL, SHORT_BY_PRINT, SHORT_BY_CAP }

data class LinePlan(
    val fit: LineFit,
    /** The words to draw, with tatweels where a stretch was applied. */
    val items: List<String>,
    /** The worst join's stretch, in em, on this line. */
    val perJoinEm: Float,
    /** Joins on this line that carry a stretch. The print's restraint is the
     *  property worth measuring: a handful per line, not most words. */
    val joinsUsed: Int = 0,
    /** Words left untouched, which should be the large majority. */
    val wordsUntouched: Int = 0,
    val wordsTotal: Int = 0,
)

object LinePlanner {
    /** The longest stretch one join should carry, in em. */
    // The longest stretch one join may carry, in em. 1.2 left most of a page's
    // lines short of the column with this face and this text, which is the
    // comb's opposite failure: a page that never reaches its edges. The stills
    // the face was judged on used 2.5em and filled 8 of 13 lines on page 534
    // with a worst join of 2.43em, so the app now uses the cap it was judged at.
    private const val MAX_JOIN_EM = 2.5f

    /**
     * @param printShort true when the print itself leaves this line short - the
     *   last line of the page, or the last line of a surah.
     */
    fun plan(
        items: List<String>,
        printShort: Boolean,
        pageWidthPx: Float,
        fontSizePx: Float,
        style: TextStyle,
        measurer: TextMeasurer,
    ): LinePlan {
        if (items.isEmpty()) return LinePlan(LineFit.SHORT_BY_PRINT, items, 0f)
        fun width(words: List<String>) = measurer.measure(
            text = words.joinToString(" "),
            style = style,
            constraints = Constraints(maxWidth = Int.MAX_VALUE),
        ).size.width.toFloat()

        val natural = width(items)
        val deficit = pageWidthPx - natural
        val tatweel = measurer.measure(
            text = "\u0640",
            style = style,
            constraints = Constraints(maxWidth = Int.MAX_VALUE),
        ).size.width.toFloat().coerceAtLeast(0.01f)

        // Already full, or short by less than a couple of tatweels' worth.
        if (deficit <= tatweel * 2f) return LinePlan(LineFit.FULL, items, 0f)
        if (printShort) return LinePlan(LineFit.SHORT_BY_PRINT, items, 0f)

        val points = Kashida.linePoints(items)
        if (points == 0) return LinePlan(LineFit.SHORT_BY_CAP, items, 0f)

        var wanted = (deficit / tatweel).toInt().coerceAtLeast(1)
        // At most this many tatweels at one join: long enough to read as a
        // deliberate stretch, short enough that nobody points at it.
        val maxPerJoin = (MAX_JOIN_EM * fontSizePx / tatweel).toInt().coerceIn(1, Kashida.MAX_PER_POINT)
        var stretched = Kashida.stretchFew(items, wanted, maxPerJoin)
        var achieved = width(stretched)
        // Shaping is not linear in the number of tatweels: a stretch the
        // arithmetic says fits can still draw a few pixels past the column,
        // because inserting a tatweel reshapes the joins around it. A line that
        // crosses the margin is the one failure this page cannot have, so the
        // stretch is trimmed until the drawn line is inside the column. A line
        // left short by that trimming is reported short, which is honest; a line
        // drawn over the edge is not.
        while (achieved > pageWidthPx && wanted > 1) {
            wanted--
            stretched = Kashida.stretchFew(items, wanted, maxPerJoin)
            achieved = width(stretched)
        }
        if (achieved > pageWidthPx) return LinePlan(LineFit.SHORT_BY_CAP, items, 0f)
        // The worst join is measured on the string that is actually drawn: the
        // longest run of tatweels in any one word. Estimating it from the total
        // divided by the number of joins overstates it, because the distribution
        // gives the stretch to the joins that can take it.
        var longest = 0
        for (word in stretched) {
            var run = 0
            for (ch in word) {
                if (ch == '\u0640') {
                    run++
                    if (run > longest) longest = run
                } else {
                    run = 0
                }
            }
        }
        val perJoin = longest * (tatweel / fontSizePx.coerceAtLeast(0.01f))
        val full = achieved >= pageWidthPx * 0.97f
        val joinsUsed = stretched.count { it.contains('ـ') }
        val untouched = stretched.count { !it.contains('ـ') }
        return LinePlan(
            fit = if (full) LineFit.FULL else LineFit.SHORT_BY_CAP,
            items = stretched,
            perJoinEm = perJoin,
            joinsUsed = joinsUsed,
            wordsUntouched = untouched,
            wordsTotal = items.size,
        )
    }
}
