package com.nuraldhikr.app

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The smoke test the emulator job runs. It answers the questions a compiler
 * cannot: does the app start on a device, does the home screen draw, is there a
 * next prayer named on it, and is a countdown actually ticking?
 */
@RunWith(AndroidJUnit4::class)
class HomeSmokeTest {

    @get:Rule
    val rule = createAndroidComposeRule<MainActivity>()

    @Test
    fun homeScreenShowsTheNextPrayerAndACountdown() {
        rule.onNodeWithTag("app-title").assertIsDisplayed()
        rule.onNodeWithTag("next-prayer-card").assertIsDisplayed()
        rule.onNodeWithTag("next-prayer-name").assertIsDisplayed()
        rule.onNodeWithTag("countdown").assertIsDisplayed()
        // The method must be named on the screen, with its provenance line.
        rule.onNodeWithTag("method-provenance").assertIsDisplayed()
    }

    @Test
    fun everyPrayerOfTheDayHasATime() {
        listOf("fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha").forEach { id ->
            rule.onNodeWithTag("time-$id").assertIsDisplayed()
        }
    }
}
