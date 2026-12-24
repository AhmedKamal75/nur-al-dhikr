package com.nuraldhikr.app

import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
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
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.Locale

/**
 * The delivery mechanism, not a test.
 *
 * A change reaches the person the app is for as pictures, without him installing
 * anything. Four stills - light and dark, Arabic and English - plus a short
 * sequence of frames showing the countdown actually ticking, because a still
 * cannot show that the app is alive.
 *
 * Capture happens inside the instrumentation, where there is no race with the
 * activity teardown: the composition is ours, the root is ours, and the bitmap
 * is taken from it directly.
 */
@RunWith(AndroidJUnit4::class)
class ScreenshotTest {

    @get:Rule
    val rule = createComposeRule()

    /**
     * The app's internal files directory, not the external one: `adb pull` cannot
     * read /sdcard/Android/data on API 34 (scoped storage), but `run-as` can read
     * `files/...` as the app's own uid because the build is debuggable.
     */
    private val outDir: File by lazy {
        File(
            InstrumentationRegistry.getInstrumentation().targetContext.filesDir,
            "screenshots",
        ).apply { mkdirs() }
    }

    /** A context whose resources answer in [language], so stringResource follows. */
    private fun localizedContext(language: String): Pair<Context, Configuration> {
        val base = InstrumentationRegistry.getInstrumentation().targetContext
        val config = Configuration(base.resources.configuration)
        config.setLocale(Locale(language))
        config.setLayoutDirection(Locale(language))
        return base.createConfigurationContext(config) to config
    }

    /**
     * Written to /data/local/tmp, which belongs to the shell user, not to the app.
     *
     * Everything else lost: the app's own files vanish when the test run
     * uninstalls the APK, and `run-as` then answers "unknown package". The shell
     * directory survives the uninstall and `adb pull` can read it.
     */
    private fun save(name: String, bitmap: Bitmap) {
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        automation.executeShellCommand("mkdir -p /data/local/tmp/screenshots").close()
        val descriptor = automation.executeShellCommand("cat > /data/local/tmp/screenshots/$name")
        java.io.FileOutputStream(descriptor.fileDescriptor).use { out ->
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
        }
        descriptor.close()
    }

    private fun capture(mode: ThemeMode, language: String, name: String) {
        val (context, config) = localizedContext(language)
        val country = CountryMethods.load(context).firstOrNull { it.iso2 == "EG" }
        rule.setContent {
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
                    )
                }
            }
        }
        rule.waitForIdle()
        save(name, rule.onRoot().captureToImage().asAndroidBitmap())
    }

    @Test
    fun fourStillsOfTheHomeScreen() {
        captureAllVariants()
    }

    /** One composition, four captures: setContent may only be called once per test. */
    private fun captureAllVariants() {
        var mode by mutableStateOf(ThemeMode.Dark)
        var language by mutableStateOf("ar")
        rule.setContent {
            val (context, config) = remember(language) { localizedContext(language) }
            val country = remember(context) { CountryMethods.load(context).firstOrNull { it.iso2 == "EG" } }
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
    }

    /**
     * Three frames of the same screen a second apart, with the clock advanced by
     * hand so the countdown genuinely changes between them. A reader looking at
     * these three sees the app running, which is the one thing a still cannot say.
     */
    @Test
    fun countdownTicksAcrossFrames() {
        rule.mainClock.autoAdvance = false
        val (context, config) = localizedContext("ar")
        val country = CountryMethods.load(context).firstOrNull { it.iso2 == "EG" }
        rule.setContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurTheme(mode = ThemeMode.Dark) {
                    HomeScreen(
                        latitude = 31.2001,
                        longitude = 29.9187,
                        zone = java.time.ZoneId.of("Africa/Cairo"),
                        locationLabel = "الإسكندرية",
                        locationIsDevice = false,
                        methodId = CountryMethods.suggestedMethodId(country) ?: "MWL",
                        asr = PrayerEngine.AsrSchool.Standard,
                        country = country,
                    )
                }
            }
        }
        repeat(3) { index ->
            rule.mainClock.advanceTimeBy(1_100)
            rule.waitForIdle()
            save("countdown-frame-${index + 1}.png", rule.onRoot().captureToImage().asAndroidBitmap())
        }
    }
}
