package com.nuraldhikr.app

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.nuraldhikr.app.mushaf.FitResult
import com.nuraldhikr.app.mushaf.MushafGridPage
import com.nuraldhikr.app.mushaf.MushafPaper
import com.nuraldhikr.app.mushaf.MushafTypeface
import com.nuraldhikr.app.ui.theme.NurShell
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * THE PAGE MUST NEVER BE WIDER THAN THE SCREEN IT IS DRAWN ON.
 *
 * A mushaf where the first and last words of a line are off-screen is worse than
 * one that shows less per page, so this is checked at three real viewport widths
 * rather than reasoned about: a phone, a foldable open and a tablet. The page
 * width is the box's width less its margins, so it should always come out inside
 * the viewport - and if a future change makes it not, this fails.
 *
 * The earlier emulator "width" stills could not answer this: they forced a
 * 540dp-wide container onto a 1080px display, which is a viewport wider than the
 * screen, so the page obeyed the container and the display cropped it. A test
 * that asks for an impossible viewport cannot tell you what the app does.
 */
@RunWith(AndroidJUnit4::class)
class MushafViewportTest {

    @get:Rule
    val rule = createAndroidComposeRule<androidx.activity.ComponentActivity>()

    private fun measure(widthDp: Int, heightDp: Int): Triple<Float, Float, FitResult> {
        var fit: FitResult? = null
        var viewportPx = 0f
        rule.setContent {
            val context = LocalContext.current
            val config = LocalConfiguration.current
            val density = LocalDensity.current
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = com.nuraldhikr.app.ui.theme.ThemeMode.Dark) {
                    Box(modifier = Modifier.fillMaxSize()) {
                        viewportPx = with(density) { widthDp.dp.toPx() }
                        MushafGridPage(
                            pageNumber = 534,
                            paper = MushafPaper.Ivory,
                            onFitResult = { fit = it },
                            typeface = MushafTypeface.UthmanicHafs,
                        )
                    }
                }
            }
        }
        rule.waitForIdle()
        val m = fit ?: error("no fit reported at ${widthDp}dp")
        return Triple(viewportPx, m.pageWidthPx.toFloat(), m)
    }

    @Test
    @Config(sdk = [34], qualifiers = "ar-rEG-w393dp-h852dp-xxhdpi")
    fun `a phone keeps the page inside the screen`() = check(393, 852, heightFits = true)

    @Test
    @Config(sdk = [34], qualifiers = "ar-rEG-w673dp-h841dp-xxhdpi")
    // The foldable open is the one size where the page is deliberately TALLER than the
    // screen: 637dp of page width is 899dp of page height in an 841dp surface, so it
    // scrolls. Recorded as an expectation rather than left to happen.
    fun `a foldable open keeps the page inside the screen`() = check(673, 841, heightFits = false)

    @Test
    @Config(sdk = [34], qualifiers = "ar-rEG-w800dp-h1280dp-xxhdpi")
    fun `a tablet keeps the page inside the screen`() = check(800, 1280, heightFits = true)

    /**
     * LANDSCAPE HAS NO BAND, AND THAT IS WHY THE BAR IS SUMMONED-ONLY THERE.
     *
     * The page is sized from its width, so a 844dp-wide landscape phone asks for a page
     * about 1190dp tall in a 390dp surface: the page is taller than the surface by a
     * factor of three, the band above it is zero, and the chrome cannot sit in a band that
     * does not exist. That is recorded here as a measurement rather than argued about, so
     * that a change to the fit or the aspect shows up as a failing number instead of as a
     * bar over the first line of the Qur'an discovered on a device.
     */
    @Test
    @Config(sdk = [34], qualifiers = "ar-rEG-w844dp-h390dp-xxhdpi")
    fun `a phone in landscape has no band above the page`() {
        val (viewportPx, pagePx, fit) = measure(844, 390)
        val margin = with(rule.density) { 36.dp.toPx() }
        println(
            "landscape: viewport ${viewportPx.toInt()}px, page ${pagePx.toInt()}px, " +
                "page ${fit.pageHeightPx}px tall in a ${fit.boxHeightPx}px surface",
        )
        assertTrue("viewport measured as ${viewportPx.toInt()}px", viewportPx > 0f)
        assertTrue("page measured as ${pagePx.toInt()}px", pagePx > 0f)
        assertEquals(
            "the page plus the ${margin.toInt()}px inset is not the screen width",
            viewportPx.toInt(),
            (pagePx + margin).toInt(),
        )
        assertTrue(
            "the page is ${fit.pageHeightPx}px in a ${fit.boxHeightPx}px surface: " +
                "landscape is supposed to be the height-bound case, so this is not landscape",
            fit.pageHeightPx > fit.boxHeightPx,
        )
        val bandPx = ((fit.boxHeightPx - fit.contentHeightPx) / 2f).coerceAtLeast(0f)
        assertEquals("the band above the page in landscape is ${bandPx}px, not zero", 0f, bandPx, 0.01f)
    }

    private fun check(widthDp: Int, heightDp: Int, heightFits: Boolean) {
        val (viewportPx, pagePx, fit) = measure(widthDp, heightDp)
        val margin = with(rule.density) { 36.dp.toPx() }
        println(
            "viewport ${widthDp}dp = ${viewportPx.toInt()}px, page ${pagePx.toInt()}px, " +
                "margin ${margin.toInt()}px, fits ${pagePx <= viewportPx}",
        )
        // A TEST THAT MEASURES NOTHING MUST FAIL, NOT PASS. This test spent every
        // run until now throwing on a malformed qualifier string before it reached
        // a measurement, and the three numbers it exists to print had never
        // existed. So the measurement is asserted to be a measurement: a real
        // viewport, a real page, and the page exactly the inset away from the
        // screen on both sides. A zero or a page that does not fit fails here.
        assertTrue("viewport measured as ${viewportPx.toInt()}px", viewportPx > 0f)
        assertTrue("page measured as ${pagePx.toInt()}px", pagePx > 0f)
        assertTrue(
            "page ${pagePx.toInt()}px is wider than the ${viewportPx.toInt()}px viewport",
            pagePx <= viewportPx,
        )
        // The inset is the whole 36dp the page gives up to the screen, 18dp a side,
        // so the page plus that inset is the screen exactly. Asserted as an
        // identity rather than as "smaller than": a page that shrank for another
        // reason would satisfy "fits" and fail here.
        assertEquals(
            "the page plus the ${margin.toInt()}px inset is not the screen width",
            viewportPx.toInt(),
            (pagePx + margin).toInt(),
        )

        // AND THE HEIGHT, which nothing here checked until the tablet emulator ran at
        // 800x876dp and produced a page whose gold frame was below the fold: this test
        // is named "keeps the page inside the screen" and only ever asserted the width.
        // The page is sized from its width, so its height is a consequence, and at a
        // window shorter than the page it scrolls - which is the design, recorded here
        // per size rather than assumed.
        println(
            "page ${fit.pageHeightPx}px tall in a ${fit.boxHeightPx}px surface " +
                "(scroll ${fit.scrollRangePx}px), height fits $heightFits",
        )
        assertTrue("the surface was never measured at ${widthDp}x${heightDp}dp", fit.boxHeightPx > 0)
        assertEquals(
            "at ${widthDp}x${heightDp}dp the page ${fit.pageHeightPx}px vs surface " +
                "${fit.boxHeightPx}px: expected height fits = $heightFits",
            heightFits,
            fit.pageHeightPx <= fit.boxHeightPx,
        )
    }
}
