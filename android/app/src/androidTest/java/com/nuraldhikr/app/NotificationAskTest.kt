package com.nuraldhikr.app

import android.Manifest
import android.content.pm.PackageManager
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.printToString
import androidx.core.content.ContextCompat
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.nuraldhikr.app.ui.SettingsScreen
import com.nuraldhikr.app.ui.theme.NurShell
import com.nuraldhikr.app.ui.theme.ThemeMode
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * THE ASK HAS TO BE PRESSABLE, AND THE STILLS COULD NOT SAY SO.
 *
 * The 0cfca2b stills show the ask's label in the muted grey this theme uses for a
 * disabled action, while the exact-alarm ask beside it is gold. A picture cannot tell
 * an enabled control wearing the wrong colour from a dead one, and those are two
 * different faults: the first is styling, the second would put a button in front of a
 * reader that does nothing while the screen says the alerts are scheduled.
 *
 * So this test asks the semantics, which knows the difference, and prints the node's
 * own tree when it fails rather than only going red.
 *
 * It renders the same settings screen the still was taken of, in the same shell and
 * the same dark mode, so the thing asserted is the thing photographed. The host is
 * the rule's own ComponentActivity rather than MainActivity, because MainActivity sets
 * its own content and the rule cannot set it twice. The first
 * version of this test looked for the ask on the home screen; it is not there, and
 * that is not a fault - HomeScreen mounts it only when alerts are armed, and on a
 * fresh emulator they are not. The settings section mounts it unconditionally while
 * the permission is refused, which is why the still shows it.
 */
@RunWith(AndroidJUnit4::class)
class NotificationAskTest {

    @get:Rule
    val rule = createComposeRule()

    @Test
    fun theAskInSettingsIsEnabledAndOpensTheSystemDialog() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.POST_NOTIFICATIONS,
        ) == PackageManager.PERMISSION_GRANTED

        rule.setContent {
            NurShell(mode = ThemeMode.Dark) {
                SettingsScreen(
                    themeMode = ThemeMode.System,
                    onThemeModeChange = {},
                    onBack = {},
                )
            }
        }
        rule.waitForIdle()

        val found = rule.onAllNodesWithTag("notification-ask").fetchSemanticsNodes().size
        if (granted) {
            // Granted: the component must render nothing. Asserting the absence is the
            // check; passing quietly would hide a second ask on a quiet surface.
            assertTrue(
                "the permission is granted and the ask still rendered ($found nodes)",
                found == 0,
            )
            return
        }
        assertTrue(
            "the permission is refused and the ask did not render on settings at all " +
                "($found nodes with tag notification-ask)",
            found == 1,
        )

        val ask = rule.onNodeWithTag("notification-ask")
        // Not every settings row sits in a scroll container; if it cannot scroll, the
        // assertions below are the ones that speak.
        runCatching { ask.performScrollTo() }

        val tree = ask.printToString()
        var enabled = true
        try {
            ask.assertIsEnabled()
        } catch (e: AssertionError) {
            enabled = false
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
