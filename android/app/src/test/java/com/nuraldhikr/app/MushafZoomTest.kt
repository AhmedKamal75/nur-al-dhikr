package com.nuraldhikr.app

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.nuraldhikr.app.mushaf.FitResult
import com.nuraldhikr.app.mushaf.MushafGridPage
import com.nuraldhikr.app.mushaf.MushafPaper
import com.nuraldhikr.app.mushaf.MushafTypeface
import com.nuraldhikr.app.ui.theme.NurShell
import com.nuraldhikr.app.ui.theme.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * THE PAGE ZOOMS AS ONE THING, AND THAT IS A MEASUREMENT RATHER THAN AN EXPECTATION.
 *
 * The web's zoom fault at 5.17.434 is that at 2x the sheet doubles while the type
 * collapses - two numbers driven separately, so the print's proportion is lost on the
 * way. The native reader has no separate type scale to diverge: the zoom is one
 * graphicsLayer on the page box, and the paper, the frame and the words are inside it.
 * So the expectation is that 434 has no native counterpart.
 *
 * Expectation is not an answer, so this pinches and measures. The invariant it checks is
 * the one that would break if the type and the page ever came apart: the type stays a
 * fixed fraction of the page width (the print's 0.0394), and the fit does not recompute
 * when the reader zooms - the zoom moves, the type and the page do not.
 */
@RunWith(AndroidJUnit4::class)
class MushafZoomTest {

    @get:Rule
    val rule = createAndroidComposeRule<androidx.activity.ComponentActivity>()

    @Test
    @Config(sdk = [34], qualifiers = "ar-rEG-w393dp-h852dp-xxhdpi")
    fun `pinching to two times moves the zoom and not the type or the page`() {
        var fit: FitResult? = null
        var zoom = 1f
        rule.setContent {
            NurShell(mode = ThemeMode.Dark) {
                Box(modifier = Modifier.fillMaxSize()) {
                    MushafGridPage(
                        pageNumber = 534,
                        paper = MushafPaper.Ivory,
                        typeface = MushafTypeface.UthmanicHafs,
                        onFitResult = { fit = it },
                        onZoomChange = { zoom = it },
                        onTap = {},
                    )
                }
            }
        }
        rule.waitForIdle()
        val before = fit ?: error("no fit reported before the pinch")
        val ratioBefore = before.fontSizePx / before.pageWidthPx

        // A two-finger pinch outward, the reader's own gesture.
        rule.onNodeWithTag("mushaf-page").performTouchInput {
            val c = center
            down(0, Offset(c.x - 20f, c.y))
            down(1, Offset(c.x + 20f, c.y))
            moveTo(0, Offset(c.x - 200f, c.y))
            moveTo(1, Offset(c.x + 200f, c.y))
            up(0)
            up(1)
        }
        rule.waitForIdle()

        val after = fit ?: error("no fit reported after the pinch")
        val ratioAfter = after.fontSizePx / after.pageWidthPx

        println(
            "zoom reported ${zoom}, type ${before.fontSizePx}px -> ${after.fontSizePx}px, " +
                "page ${before.pageWidthPx}px -> ${after.pageWidthPx}px, " +
                "type:page ${ratioBefore} -> ${ratioAfter}",
        )

        // THE GESTURE ACTUALLY HAPPENED. Without this the rest of the test would pass
        // on a page that never zoomed, which is the silent-pass shape this repo keeps
        // finding: a check that cannot tell its target from a page that did nothing.
        assertTrue("the pinch did not move the zoom, which was ${zoom}", zoom > 1.5f)

        // AND THE THING THAT WOULD BE THE WEB'S FAULT: the type and the page are the
        // same numbers they were, so the page scaled as one thing.
        assertEquals(
            "the type changed with the zoom: ${before.fontSizePx} -> ${after.fontSizePx}",
            before.fontSizePx.toDouble(),
            after.fontSizePx.toDouble(),
            0.01,
        )
        assertEquals(
            "the page width changed with the zoom: ${before.pageWidthPx} -> ${after.pageWidthPx}",
            before.pageWidthPx.toDouble(),
            after.pageWidthPx.toDouble(),
            0.01,
        )
        assertEquals(
            "the type stopped being the print's fraction of the column",
            ratioBefore.toDouble(),
            ratioAfter.toDouble(),
            1e-6,
        )
    }
}
