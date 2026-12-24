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

    /** Where the stills are written inside the app, before the shell copies them out. */
    private val localDir: File by lazy {
        File(InstrumentationRegistry.getInstrumentation().targetContext.cacheDir, "screenshots")
            .apply { mkdirs() }
    }

    /** A context whose resources answer in [language], so stringResource follows. */
    private fun localizedContext(language: String): Pair<Context, Configuration> {
        val base = InstrumentationRegistry.getInstrumentation().targetContext
        val config = Configuration(base.resources.configuration)
        config.setLocale(Locale(language))
        config.setLayoutDirection(Locale(language))
        return base.createConfigurationContext(config) to config
    }

    /** Runs a shell command to completion and returns its stdout. */
    private fun shell(command: String): String {
        val pfd = InstrumentationRegistry.getInstrumentation().uiAutomation.executeShellCommand(command)
        return android.os.ParcelFileDescriptor.AutoCloseInputStream(pfd)
            .use { it.readBytes().toString(Charsets.UTF_8) }
    }

    /**
     * The still has to survive the test run and reach the runner.
     *
     * Three walls, all hit already, each one measured rather than guessed:
     *
     * 1. `connectedDebugAndroidTest` uninstalls the APK when it finishes, so
     *    anything in the app's own directories is gone before `adb pull` runs,
     *    and `run-as` then answers "unknown package".
     * 2. /data/local/tmp belongs to the shell user, so the app cannot create a
     *    file there itself.
     * 3. `executeShellCommand` hands back the *read* end of the command's
     *    stdout. Writing a bitmap into it fails with EBADF (bad file
     *    descriptor), which is what the previous attempt did.
     *
     * `executeShellCommandRw` is the one that works: it gives a writable pipe
     * to the command's stdin, so the shell's own `cat` creates the file in its
     * own directory. The bytes then outlive the uninstall and `adb pull` reads
     * them.
     *
     * The size is checked here, in the test, so a broken capture is a red run
     * rather than a green one with an empty artifact. That check has already
     * earned its place: it is what turned this run red instead of shipping an
     * empty screenshots directory.
     */
    private fun save(name: String, bitmap: Bitmap) {
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        val target = "/data/local/tmp/screenshots/$name"
        shell("mkdir -p /data/local/tmp/screenshots")
        val (stdin, stdout) = automation.executeShellCommandRw("cat > $target")
        java.io.FileOutputStream(stdin.fileDescriptor).use {
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)
        }
        // Reading the command's stdout to EOF is what waits for `cat` to exit.
        android.os.ParcelFileDescriptor.AutoCloseInputStream(stdout).use { it.readBytes() }
        val bytes = shell("stat -c %s $target").trim().toIntOrNull() ?: 0
        check(bytes > 1024) { "capture $name never reached $target (size=$bytes)" }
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
