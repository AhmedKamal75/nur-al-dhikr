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
    /**
     * The line's words as the corpus has them. This is the text layer: it is what
     * a reader copies, what a screen reader reads and what search indexes, so it
     * never carries a stretch. Kashida is a rendering decision and nothing else.
     */
    val items: List<String>,
    /** The worst join's stretch, in em, on this line. */
    val perJoinEm: Float,
    /** Joins on this line that carry a stretch. The print's restraint is the
     *  property worth measuring: a handful per line, not most words. */
    val joinsUsed: Int = 0,
    /** Words left untouched, which should be the large majority. */
    val wordsUntouched: Int = 0,
    val wordsTotal: Int = 0,
    /**
     * The same words with the tatweels the stretch needed, which is what the page
     * draws. It differs from [items] only by inserted U+0640 - see KashidaTest,
     * which fails if a stretch ever changes a character instead of adding one.
     *
     * Last in the list on purpose: it is the one field whose position must not
     * disturb the positional calls that came before it.
     */
    val drawn: List<String> = items,
)

object LinePlanner {
    /** The longest stretch one join should carry, in em. */
    // The longest stretch one join may carry, in em.
    //
    // What a line can gain is joins x cap x type size, and a page has only so
    // many legal joins: on page 534 the app finds about six per line at phone
    // size. Measured on page 534 at the app's own ratio of type to column
    // (type 18.7px in a 985px column, doubled for the measurement): cap 2.5em
    // filled 7 of 13 lines with a worst join of 2.37em, cap 3.0em filled 8, and
    // cap 3.5em filled 13 of 13 with a worst join of 2.56em - no longer than
    // the 2.69em the page already drew at 2.5em while still ending short. Above
    // that the extra headroom only lets a single join run away, so 3.5em is
    // where the page fills without any one join being the thing you notice.
    //
    // That sweep was run against a model of this code, and the app then filled
    // 5 of 13 lines rather than 13 - the model had no ceiling and this code did.
    // Measured in the app, 3.5em fills 5 of 13 on page 534 with a worst join of
    // 3.36em and six lines still short by the cap, so the remaining constraint
    // is capacity: legal joins per line times the cap. 5.0em is the next step of
    // the sweep, taken in the app rather than in a model.
    // THE BUDGET IS COUNTED IN TATWEELS, NOT IN EM. The em number was a fact
    // about one face: 3.5em is 19 tatweels in KFGQPC Uthmanic HAFS at 40px and
    // a different count in any other face, so carrying it across a font change
    // would silently change the design. Eighteen is where the stills put the
    // line: page 451 at eighteen reads as a page, page 534 at twenty-four reads
    // as ropes pulled through words. A line that would need more than the
    // budget takes a ragged end instead - the same decision as flow mode,
    // applied per line rather than per page.
    const val MAX_JOIN_TATWEELS = 18

    /**
     * THE CEILING, AS A FRACTION OF THE COLUMN, MEASURED ON THE PRINT.
     *
     * Longest unbroken ink run on page 534 of Ahmed's print, as a fraction of
     * the text column: 0.109. The photo's column is 533px wide on all fourteen
     * text lines - it does not drift with height, so the fraction is not
     * distorted by perspective - and the print's own longest run ranges from
     * 0.038 to 0.109 across the page, which is why the cap is a ceiling and the
     * spread is even (see [Kashida.stretchEven]).
     *
     * Expressed this way the measurement chain is photo to column fraction to
     * code, with no conversion through a font. A tatweel count is how a human
     * reads it, not what it is stored as.
     */
    const val MAX_RUN_COLUMN_FRACTION = 0.109f

    /**
     * THE CAP IS NOT THAT NUMBER, AND THE DIFFERENCE IS A LETTER BASELINE.
     *
     * 0.109 is the length of an INK RUN, and an ink run is letters plus
     * tatweels. A tatweel cap set to 0.109 of the column therefore draws an ink
     * run of about twice that, because the letters in the run are still there:
     * measured in the app, an ink run at a 0.109 tatweel allowance came out at
     * 0.228 of the column - the same value the eighteen-tatweel page had.
     *
     * So the print's number has to have the page's own letter baseline taken out
     * of it first. The baseline is the longest ink run on a line with no stretch
     * at all: measured in the app's own stills at 0.060 of the column (18
     * tatweels gave 0.228, 15 gave 0.200, so 0.0093 per tatweel and 0.060 for
     * the letters). 0.109 - 0.060 = 0.049, which at 0.0093 per tatweel is about
     * five tatweels - the number the ladder first suggested and then lost.
     *
     * The baseline is a property of the app's type size, not of the print, so it
     * is the one number here that is measured in the app. It is written down
     * rather than computed because computing it means rendering the page twice.
     */
    const val MAX_TATWEEL_COLUMN_FRACTION = 0.049f

    /**
     * THE PRINT'S TWO RUN NUMBERS, in em, both measured on page 534 of Ahmed's
     * print: the longest run on a line is 0.109 of the column and the TYPICAL
     * run is 0.067, which in the print's own em (about 21px, from a 16px
     * ascender) is 2.7 and 1.7. The print's ordinary line sits at about sixty
     * per cent of its own ceiling, because it chose a stretch and let the
     * residual stand.
     */
    const val PRINT_RUN_MAX_EM = 2.7f
    const val PRINT_RUN_MEAN_EM = 1.7f

    /**
     * A drawn run is longer than the cap at one join, because two adjacent join
     * points inside one word each take the cap and their tatweels merge into one
     * unbroken run. Measured: a per-join cap of eight tatweels drew a worst run
     * of 2.69em (8 x 0.185em = 1.48em of tatweel, so the run is about 1.9 times
     * the cap). The em numbers above are run measurements, so they are divided
     * by this before they become a per-join cap.
     */
    const val DRAWN_RUN_PER_JOIN = 1.9f

    /** The longest unbroken run of tatweel in a word. */
    private fun longestRun(word: String): Int {
        var longest = 0
        var run = 0
        for (ch in word) {
            if (ch == '\u0640') {
                run++
                if (run > longest) longest = run
            } else {
                run = 0
            }
        }
        return longest
    }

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
        // The stretch ceiling, in em. A parameter so the ladder of stills that
        // sets the ceiling can render one page at several ceilings in one run,
        // instead of one build per value.
        capEm: Float? = null,
        // The budget as a count of tatweels, which is the unit the face is
        // measured in. A caller that passes an em value is converting on the
        // way in; this is the form the design is written in.
        capTatweels: Int? = null,
        // The ceiling as a fraction of the column, which is how the print was
        // measured. A caller that passes it is sweeping the ladder of stills.
        runFraction: Float? = null,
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

        // THE TARGET AND THE CEILING ARE TWO NUMBERS, and the print shows why.
        // Measured on page 534: the print's longest run on a line is 0.109 of the
        // column but its TYPICAL run is 0.067 - an ordinary line sits at about
        // sixty per cent of its own ceiling, because the print chose a stretch
        // and let the residual stand rather than filling to the limit. The app's
        // first five lines on 534 were its heaviest while the print's first six
        // were its lightest, which is what filling to a ceiling looks like.
        //
        // So the line spends toward the TARGET first. Only a line that cannot
        // reach the edge at the target may go up to the CEILING, and a line that
        // cannot reach it there either goes short - which is the print's own
        // behaviour on a line with few joins.
        // A cap of zero is FLOW MODE: no stretch at all. It is not a small
        // budget, it is the absence of one, so it returns before any tatweel is
        // considered rather than being coerced up to a single one.
        if (capTatweels != null && capTatweels <= 0) return LinePlan(LineFit.SHORT_BY_CAP, items, 0f)
        val override = capTatweels
            ?: capEm?.let { (it * fontSizePx / tatweel).toInt() }
            ?: runFraction?.let { (pageWidthPx * it / tatweel).toInt() }
        val targetPerJoin = (override
            ?: (PRINT_RUN_MEAN_EM * fontSizePx / tatweel / DRAWN_RUN_PER_JOIN).toInt()
        ).coerceIn(1, Kashida.MAX_PER_POINT)
        // The ceiling stays the measured column fraction, which is what filled
        // these pages before the target existed. Deriving it from the em number
        // through DRAWN_RUN_PER_JOIN came out one tatweel short of it, and a
        // single tatweel of capacity was the difference between ten filled lines
        // and none - which is worth knowing: these pages sit right on the edge of
        // the capacity their joins offer.
        val ceilingPerJoin = (override
            ?: (pageWidthPx * MAX_TATWEEL_COLUMN_FRACTION / tatweel).toInt()
        ).coerceIn(targetPerJoin, Kashida.MAX_PER_POINT)

        fun fill(capPerJoin: Int): Pair<List<String>, Float> {
            val capacity = points * capPerJoin
            var want = (deficit / tatweel).toInt().coerceAtLeast(1)
            var drawn = Kashida.stretchEven(items, want, capPerJoin)
            var got = width(drawn)
            // FILL BY MEASUREMENT, NOT BY ARITHMETIC. deficit / tatweel assumes a
            // tatweel adds its standalone advance; inside a shaped line it adds
            // less than that, so the arithmetic asked for fewer tatweels than the
            // line needed and the line stopped short with its joins already at the
            // cap. Each pass measures what the tatweels actually bought and asks
            // for the remainder. The estimate only has to be close enough to start.
            var passes = 0
            while (got < pageWidthPx * 0.985f && want < capacity && passes < 8) {
                val bought = got - natural
                val perTatweel = if (bought > 0.5f) bought / want else tatweel
                val needed = ((pageWidthPx - got) / perTatweel).toInt().coerceAtLeast(1)
                val next = (want + needed).coerceAtMost(capacity)
                if (next == want) break
                want = next
                drawn = Kashida.stretchEven(items, want, capPerJoin)
                got = width(drawn)
                passes++
            }
            return drawn to got
        }

        var (stretched, achieved) = fill(targetPerJoin)
        if (achieved < pageWidthPx * 0.985f && ceilingPerJoin > targetPerJoin) {
            val (atCeiling, gotAtCeiling) = fill(ceilingPerJoin)
            if (gotAtCeiling > achieved) {
                stretched = atCeiling
                achieved = gotAtCeiling
            }
        }
        var wanted = stretched.sumOf { word -> word.count { it == '\u0640' } }
        // Shaping is not linear in the number of tatweels: a stretch the
        // arithmetic says fits can still draw a few pixels past the column,
        // because inserting a tatweel reshapes the joins around it. A line that
        // crosses the margin is the one failure this page cannot have, so the
        // stretch is trimmed until the drawn line is inside the column. A line
        // left short by that trimming is reported short, which is honest; a line
        // drawn over the edge is not.
        while (achieved > pageWidthPx && wanted > 1) {
            wanted--
            stretched = Kashida.stretchEven(items, wanted, ceilingPerJoin)
            achieved = width(stretched)
        }
        if (achieved > pageWidthPx) return LinePlan(LineFit.SHORT_BY_CAP, items, 0f)
        // The worst join is measured on the string that is actually drawn: the
        // longest run of tatweels in any one word. Estimating it from the total
        // divided by the number of joins overstates it, because the distribution
        // gives the stretch to the joins that can take it.
        // Only the tatweels WE added count. The Uthmanic spelling of some words
        // already contains a tatweel, and counting runs of tatweel in the drawn
        // word reported a 3.70em join
        // against a 3.5em cap that nothing had crossed.
        var longest = 0
        for ((index, word) in stretched.withIndex()) {
            val added = longestRun(word) - longestRun(items[index])
            if (added > longest) longest = added
        }
        val perJoin = longest * (tatweel / fontSizePx.coerceAtLeast(0.01f))
        val full = achieved >= pageWidthPx * 0.97f
        val joinsUsed = stretched.count { it.contains('ـ') }
        val untouched = stretched.count { !it.contains('ـ') }
        return LinePlan(
            fit = if (full) LineFit.FULL else LineFit.SHORT_BY_CAP,
            items = items,
            drawn = stretched,
            perJoinEm = perJoin,
            joinsUsed = joinsUsed,
            wordsUntouched = untouched,
            wordsTotal = items.size,
        )
    }
}
