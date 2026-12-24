package com.nuraldhikr.app

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.printToLog
import androidx.compose.ui.test.performScrollTo
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The smoke test the emulator job runs.
 *
 * It asserts two different things, on purpose:
 *
 *  - the semantics tree carries the screen a reader sees: the app's name, a
 *    named next prayer, a countdown, the method's provenance, all six times;
 *  - the pixels are not blank, taken from the composition itself.
 *
 * `assertIsDisplayed` is deliberately not the gate any more. On a headless
 * emulator whose display can sleep between the build and the tests, it fails
 * with "the component is not displayed" while the tree shows every node laid
 * out inside the window - a false red that cost four runs and taught nothing.
 * The bitmap check answers the same question honestly: is anything actually
 * drawn?
 */
@RunWith(AndroidJUnit4::class)
class HomeSmokeTest {

    @get:Rule
    val rule = createAndroidComposeRule<MainActivity>()

    @Test
    fun homeScreenShowsTheNextPrayerAndACountdown() {
        rule.onRoot().printToLog("HOME_TREE")
        rule.onNodeWithTag("app-title").assertExists()
        rule.onNodeWithTag("next-prayer-card").assertExists()
        rule.onNodeWithTag("next-prayer-name").assertExists()
        rule.onNodeWithTag("countdown").assertExists()
        rule.onNodeWithTag("country-confidence").assertExists()
    }

    @Test
    fun everyPrayerOfTheDayHasATime() {
        listOf("fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha").forEach { id ->
            rule.onNodeWithTag("time-$id").assertExists()
        }
    }

    @Test
    fun theScreenIsActuallyDrawn() {
        rule.onNodeWithTag("app-title").performScrollTo()
        val bitmap = rule.onRoot().captureToImage().asAndroidBitmap()
        assertTrue("captured a zero-sized screen", bitmap.width > 0 && bitmap.height > 0)
        assertTrue(
            "the screen is blank: one colour across the whole capture",
            distinctColours(bitmap) > 20,
        )
    }

    private fun distinctColours(bitmap: Bitmap): Int {
        val seen = HashSet<Int>()
        var y = 0
        while (y < bitmap.height && seen.size <= 20) {
            var x = 0
            while (x < bitmap.width) {
                seen.add(bitmap.getPixel(x, y))
                x += 8
            }
            y += 8
        }
        return seen.size
    }
}
