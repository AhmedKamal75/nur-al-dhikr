package com.nuraldhikr.app

import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The smoke test the emulator job runs. It answers one question a compiler
 * cannot: does the app actually start on a device and draw its home screen?
 */
@RunWith(AndroidJUnit4::class)
class HomeSmokeTest {

    @get:Rule
    val rule = createAndroidComposeRule<MainActivity>()

    @Test
    fun homeScreenRenders() {
        rule.onNodeWithTag("app-title").assertIsDisplayed()
        rule.onNodeWithTag("skeleton-title").assertIsDisplayed()
    }
}
