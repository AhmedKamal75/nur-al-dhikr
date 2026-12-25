package com.nuraldhikr.app

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * THE CONTESTED MARKER HAS TO REACH THE SCREEN.
 *
 * The planner marks every occasion contested and a unit test proves the field is
 * set - but a field nothing renders is not a field, which this project has already
 * paid for twice. This reads the surface's own source and requires it to render the
 * marker, the note, and the per-item tag, so a later refactor that drops the marker
 * fails here rather than in a reader's plan.
 */
class OccasionsSurfaceTest {

    private val screen = File("src/main/java/com/nuraldhikr/app/ui/OccasionsScreen.kt").readText()

    @Test
    fun `the surface renders the contested state, not just the data`() {
        assertTrue("the surface does not read the contested flag", screen.contains("occasion.contested"))
        assertTrue(
            "the surface does not render a marker for a contested date",
            screen.contains("R.string.occasion_contested_marker"),
        )
        assertTrue(
            "the surface does not carry the note that the dates are estimates",
            screen.contains("R.string.occasions_contested_note"),
        )
    }
}
