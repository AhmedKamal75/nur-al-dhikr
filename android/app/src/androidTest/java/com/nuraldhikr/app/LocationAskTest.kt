package com.nuraldhikr.app

import android.Manifest
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import androidx.activity.compose.LocalActivityResultRegistryOwner
import androidx.activity.result.contract.ActivityResultContract
import androidx.activity.result.ActivityResultRegistry
import androidx.activity.result.ActivityResultRegistryOwner
import androidx.compose.foundation.clickable
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.core.app.ActivityOptionsCompat
import androidx.core.content.ContextCompat
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.nuraldhikr.app.ui.SettingsScreen
import com.nuraldhikr.app.ui.rememberLocationAsk
import com.nuraldhikr.app.ui.theme.NurShell
import com.nuraldhikr.app.ui.theme.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * THE LOCATION REQUEST HAS TO LEAVE THE APP, AND A GRANT HAS TO COME BACK.
 *
 * The fault this is written against is his own video: the app's own sheet sat over the
 * prompt and the request could never complete, so a reader was told to close a bubble the
 * app had put there (todo-01MAVHW1S91X03P46G2538P7XK). On Android the system dialog sits
 * above our activity, so the same fault arrives differently - a request raised while our
 * own surface is dismissing, or chained after another result in the same callback, can be
 * dropped. `rememberLocationAsk` answers that by closing the caller's surface and waiting
 * two frames, and until now the evidence was a guard test that counts launchers and a still
 * of a button. Neither can tell "the ask works" from "the ask exists".
 *
 * Two halves, and they fail differently:
 *  - THE REQUEST LEAVES. Pressing the real button on the real settings screen has to put the
 *    permission controller's own window on top. That is the only visible evidence that the
 *    launcher was reached rather than swallowed, and it is the half that would have caught
 *    his fault.
 *  - THE ANSWER COMES BACK. A granted result has to reach the caller's callback. The system
 *    dialog cannot be answered from a test without clicking its buttons in a locale-dependent
 *    way, so this half runs the ask against a registry that grants on launch: it proves the
 *    wiring from launch to callback, which is the part the app owns.
 */
@RunWith(AndroidJUnit4::class)
class LocationAskTest {

    @get:Rule
    val rule = createComposeRule()

    @Test
    fun theButtonInSettingsOpensTheSystemDialog() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val already = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED
        // The dialog cannot appear for a permission that is already held, and on a device
        // where it is granted this test would assert a fault that is not there.
        assumeTrue("location is already granted on this device; nothing to ask", !already)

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

        val button = rule.onNodeWithTag("alerts-use-location")
        runCatching { button.performScrollTo() }
        button.assertIsEnabled()
        button.performClick()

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
            "pressed \"Use my location\" on the settings screen and no permission dialog " +
                "appeared; the active window was \"$seen\". That is the fault from his " +
                "video arriving on Android: the request was swallowed before it left the app.",
            opened,
        )
    }

    @Test
    fun aGrantedAnswerReachesTheCaller() {
        var grantedSeen: Boolean? = null

        // THE REGISTRY HAS TWO dispatchResult OVERLOADS and this uses the right one:
        // `dispatchResult(requestCode: Int, result: O)` delivers the PARSED result, which
        // for RequestPermission is the Boolean itself. The three-argument overload takes an
        // Intent and runs the contract's parseResult on it - that is the one the first
        // attempts reached, and on the emulator it delivered `false` from a granted result
        // code, which is why this test failed for a day on its own harness rather than on
        // the app.
        val owner = object : ActivityResultRegistryOwner {
            override val activityResultRegistry = object : ActivityResultRegistry() {
                override fun <I, O> onLaunch(
                    requestCode: Int,
                    contract: ActivityResultContract<I, O>,
                    input: I,
                    options: ActivityOptionsCompat?,
                ) {
                    @Suppress("UNCHECKED_CAST")
                    val granted = true as O
                    // Posted, so the answer arrives after launch returns, the way the real
                    // registry delivers it.
                    Handler(Looper.getMainLooper()).post {
                        dispatchResult(requestCode, granted)
                    }
                }
            }
        }

        rule.setContent {
            CompositionLocalProvider(LocalActivityResultRegistryOwner provides owner) {
                val ask = rememberLocationAsk(onResult = { grantedSeen = it })
                Text(
                    text = "ask",
                    modifier = Modifier.clickable { ask.ask() }.testTag("raise"),
                )
            }
        }
        rule.waitForIdle()
        rule.onNodeWithTag("raise").performClick()

        var seen: Boolean? = null
        try {
            rule.waitUntil(timeoutMillis = 5_000) {
                seen = grantedSeen
                grantedSeen != null
            }
        } catch (e: Throwable) {
            // falls through to the assertion, which names what it saw
        }
        assertEquals(
            "the ask was raised and the granted answer never reached the caller " +
                "(onResult saw $seen); the request completes in the system and is dropped " +
                "on the way back into the app",
            true,
            seen,
        )
    }
}
