package com.nuraldhikr.app

import android.Manifest
import android.content.pm.PackageManager
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.printToString
import androidx.core.content.ContextCompat
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * THE ASK HAS TO BE PRESSABLE, AND THE STILLS COULD NOT SAY SO.
 *
 * The 0cfca2b stills show the ask's label in the muted grey this theme uses for
 * disabled actions, while the exact-alarm ask beside it is gold. A still cannot tell
 * an enabled control wearing the wrong colour from a dead control, and those are two
 * different faults: the first is styling, the second would put a button in front of
 * a reader that does nothing while the screen says the alerts are scheduled.
 *
 * So this test asks the semantics, which knows the difference, and it prints the
 * node's own tree when it fails rather than only going red.
 *
 * The emulator may already carry the permission (the alert proof grants it in some
 * runs). When it does, the correct behaviour is that no ask renders at all, and this
 * test asserts that instead of passing quietly.
 */
@RunWith(AndroidJUnit4::class)
class NotificationAskTest {

    @get:Rule
    val rule = createAndroidComposeRule<MainActivity>()

    @Test
    fun theNotificationAskIsEnabledAndOpensTheSystemDialog() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.POST_NOTIFICATIONS,
        ) == PackageManager.PERMISSION_GRANTED

        val ask = rule.onNodeWithTag("notification-ask")

        if (granted) {
            // Granted: the component must render nothing. Asserting the absence is the
            // check; passing silently would hide a second ask on a surface that
            // should have gone quiet.
            ask.assertDoesNotExist()
            return
        }

        ask.performScrollTo()
        ask.assertIsDisplayed()

        val tree = ask.printToString()
        val enabled = try {
            ask.assertIsEnabled()
            true
        } catch (e: AssertionError) {
            false
        }
        assertTrue(
            "the ask is on screen but rendered disabled, so pressing it does nothing:\n$tree",
            enabled,
        )

        ask.performClick()

        // THE HALF THAT SAYS THE REQUEST LEAVES THE APP. The system dialog is its own
        // window, owned by the permission controller, and it is the only visible
        // evidence that the launcher was reached rather than swallowed.
        val ui = InstrumentationRegistry.getInstrumentation().uiAutomation
        var seen = "no window"
        var opened = false
        try {
            rule.waitUntil(timeoutMillis = 8_000) {
                val root = ui.rootInActiveWindow
                seen = (root?.packageName ?: "none").toString()
                opened = seen.contains("permissioncontroller")
                opened
            }
        } catch (e: Throwable) {
            opened = false
        }
        assertTrue(
            "pressed the ask and no permission dialog appeared; the active window was \"$seen\"",
            opened,
        )
    }
}
