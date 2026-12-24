package com.nuraldhikr.app

import com.nuraldhikr.app.mushaf.MushafFit
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The fit's arithmetic, ported from the web app's `computeFitScale`. These are
 * the three answers that decide whether a page overflows: the maximum when
 * everything fits, the minimum when nothing does, and the largest scale that
 * fits when the answer is in between.
 */
class MushafFitTest {

    /** Height grows with the scale, as real text layout does. */
    private fun linear(base: Int): (Float) -> Int = { scale -> (base * scale).toInt() }

    @Test
    fun everythingFittingAtTheMaximumGivesTheMaximum() {
        assertEquals(MushafFit.FIT_MAX, MushafFit.computeFitScale(boxHeightPx = 5_000, heightAt = { 100 }), 0.001f)
    }

    @Test
    fun nothingFittingAtTheMinimumGivesTheMinimum() {
        assertEquals(MushafFit.FIT_MIN, MushafFit.computeFitScale(boxHeightPx = 10, heightAt = linear(1_000)), 0.001f)
    }

    @Test
    fun theLargestScaleThatFitsIsChosen() {
        // 1,000px at scale 1: a 900px box fits at 0.9 and not above it.
        val scale = MushafFit.computeFitScale(boxHeightPx = 900, heightAt = linear(1_000))
        assertTrue("chosen scale $scale overflows the box", 1_000 * scale <= 900f)
        assertTrue("chosen scale $scale is more than one step under the answer", scale > 0.9f - 0.011f)
    }

    @Test
    fun anEmptyBoxDoesNotDivideByZero() {
        assertEquals(MushafFit.FIT_MIN, MushafFit.computeFitScale(boxHeightPx = 0, heightAt = { 100 }), 0.001f)
    }
}
