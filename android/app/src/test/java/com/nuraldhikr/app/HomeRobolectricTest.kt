package com.nuraldhikr.app

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.printToString
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * The same question the emulator asks, asked on the JVM: does the home screen
 * compose, lay out and draw? Robolectric answers it in seconds and without a
 * device, so when the emulator disagrees with it the difference is the device,
 * not the UI.
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34], qualifiers = "ar-rEG-xxhdpi")
class HomeRobolectricTest {

    @get:Rule
    val rule = createAndroidComposeRule<MainActivity>()

    @Test
    fun homeScreenComposesAndDraws() {
        println(rule.onRoot().printToString(maxDepth = 30))
        rule.onNodeWithTag("app-title").assertExists()
        rule.onNodeWithTag("app-title").performScrollTo().assertIsDisplayed()
        rule.onNodeWithTag("countdown").assertIsDisplayed()
    }
}
