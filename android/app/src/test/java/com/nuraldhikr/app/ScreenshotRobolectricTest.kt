package com.nuraldhikr.app

import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.nuraldhikr.app.prayer.CountryMethods
import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.ui.HomeScreen
import com.nuraldhikr.app.ui.theme.NurTheme
import com.nuraldhikr.app.ui.theme.ThemeMode
import org.junit.Rule
import org.junit.Ignore
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.util.Locale

/**
 * The pictures, produced on the JVM.
 *
 * The emulator route produced a green test run and no files three times over -
 * adb cannot read the app's external files on API 34, and the workarounds kept
 * losing to the harness rather than to the app. This route has no device, no
 * adb and no window: the composition is built, drawn with Robolectric's native
 * graphics, and captured to a PNG that CI uploads.
 *
 * Caveat, and it is real: host font rendering is not a device's, so these are
 * review material rather than pixel truth. The device smoke test stays the
 * proof that the app runs; this is the proof of what it looks like.
 */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xxhdpi")
class ScreenshotRobolectricTest {

    @get:Rule
    val rule = createComposeRule()

    private val outDir: File by lazy {
        File("build/screenshots").apply { mkdirs() }
    }

    private fun localizedContext(language: String): Pair<Context, Configuration> {
        val base = InstrumentationRegistry.getInstrumentation().targetContext
        val config = Configuration(base.resources.configuration)
        config.setLocale(Locale(language))
        config.setLayoutDirection(Locale(language))
        return base.createConfigurationContext(config) to config
    }

    private fun save(name: String, bitmap: Bitmap) {
        File(outDir, name).outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    // Quarantined, not abandoned: under Robolectric's native graphics the
    // composition times out before the first capture (ComposeTimeoutException at
    // setContent), so this route does not produce pictures yet. The device route
    // produces them but adb cannot read them off API 34. Both are open, and this
    // is not left running green as if it worked.
    @Ignore("JVM capture times out under Robolectric native graphics; device capture cannot be pulled off the emulator yet")
    @Test
    fun fourStillsAndACountdownSequence() {
        // The home screen ticks once a second for ever, so it never becomes idle.
        // The clock is driven by hand for every frame, which is also what lets the
        // countdown frames show different numbers.
        var mode by mutableStateOf(ThemeMode.Dark)
        var language by mutableStateOf("ar")
        var frameNow by mutableStateOf(java.time.Instant.now())
        rule.setContent {
            val (context, config) = remember(language) { localizedContext(language) }
            val country = remember(context) {
                CountryMethods.load(context).firstOrNull { it.iso2 == "EG" }
            }
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurTheme(mode = mode) {
                    HomeScreen(
                        latitude = 31.2001,
                        longitude = 29.9187,
                        zone = java.time.ZoneId.of("Africa/Cairo"),
                        locationLabel = if (language == "ar") "الإسكندرية" else "Alexandria",
                        locationIsDevice = false,
                        methodId = CountryMethods.suggestedMethodId(country) ?: "MWL",
                        asr = PrayerEngine.AsrSchool.Standard,
                        country = country,
                        liveTicker = false,
                        clock = { frameNow },
                    )
                }
            }
        }

        for ((m, l) in listOf(
            ThemeMode.Dark to "ar",
            ThemeMode.Dark to "en",
            ThemeMode.Light to "ar",
            ThemeMode.Light to "en",
        )) {
            mode = m
            language = l
            rule.waitForIdle()
            save("home-${m.id}-$l.png", rule.onRoot().captureToImage().asAndroidBitmap())
        }

        // The countdown, three frames a second apart, with the clock advanced by
        // hand so the number really moves: a still cannot show that it is alive.
        mode = ThemeMode.Dark
        language = "ar"
        repeat(3) { index ->
            frameNow = frameNow.plusSeconds(1)
            rule.waitForIdle()
            save("countdown-${index + 1}.png", rule.onRoot().captureToImage().asAndroidBitmap())
        }
    }
}
