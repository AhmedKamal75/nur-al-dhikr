package com.nuraldhikr.app

import androidx.activity.ComponentActivity
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.nuraldhikr.app.mushaf.MushafReaderScreen
import com.nuraldhikr.app.mushaf.MushafPosition
import com.nuraldhikr.app.ui.theme.NurShell
import com.nuraldhikr.app.ui.theme.ThemeMode
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * NOTHING IS DRAWN OVER THE PAGE ONCE THE READER STOPS TOUCHING THE SCREEN.
 *
 * The bar may cover the page while it is summoned - the reader summoned it and is
 * looking at it - but never at rest, because the first line of the page is Qur'an and
 * there is no gesture left to dismiss what is covering it.
 *
 * The fault this pins down: the notice ("you are at the last page") was drawn OUTSIDE
 * the AnimatedVisibility that owns the bar, so it outlived the bar and stayed on screen
 * indefinitely. In portrait it landed in the empty band above the page and looked
 * harmless. In landscape there is no band - measured at 844x390 the page is 2.9x the
 * surface height - so it sat over the first line of the page at rest, permanently.
 *
 * Landscape is the viewport used here on purpose: it is the one where the fault showed,
 * and a test run in the orientation where the bug is invisible is not a test of it.
 */
@RunWith(AndroidJUnit4::class)
class MushafChromeRestTest {

    @get:Rule
    val rule = createAndroidComposeRule<ComponentActivity>()

    @Test
    @Config(sdk = [34], qualifiers = "ar-rEG-w844dp-h390dp-xxhdpi")
    fun `the notice leaves with the bar in landscape, so nothing covers the page at rest`() {
        rule.setContent {
            NurShell(mode = ThemeMode.Dark) {
                MushafReaderScreen(pageNumber = MushafPosition.LAST_PAGE)
            }
        }
        rule.waitForIdle()

        // AT REST: no bar, and no notice. The chrome starts hidden by policy.
        rule.onNodeWithTag("mushaf-chrome").assertDoesNotExist()
        rule.onNodeWithTag("mushaf-zoom-notice").assertDoesNotExist()

        // The reader summons the bar with a tap on the page, which is the only way in.
        rule.onNodeWithTag("mushaf-page").performClick()
        rule.mainClock.advanceTimeBy(500)
        rule.waitForIdle()
        rule.onNodeWithTag("mushaf-chrome").assertIsDisplayed()

        // Turning past the last page raises the notice: the bar holds it, so it is
        // visible while the bar is.
        rule.onNodeWithText(rule.activity.getString(R.string.mushaf_next)).performClick()
        rule.mainClock.advanceTimeBy(500)
        rule.waitForIdle()
        rule.onNodeWithTag("mushaf-zoom-notice").assertIsDisplayed()

        // AND THEN THE READER STOPS TOUCHING THE SCREEN. The bar leaves on its own
        // clock, and the notice leaves with it - which is the whole point: there is no
        // state where a message outlives the chrome that raised it.
        rule.mainClock.advanceTimeBy(6_000)
        rule.waitForIdle()
        rule.onNodeWithTag("mushaf-chrome").assertDoesNotExist()
        rule.onNodeWithTag("mushaf-zoom-notice").assertDoesNotExist()
    }
}
