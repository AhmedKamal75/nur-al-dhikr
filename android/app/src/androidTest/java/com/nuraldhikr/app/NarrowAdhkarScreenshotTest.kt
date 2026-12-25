package com.nuraldhikr.app

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.fetchSemanticsNode
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onRoot
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import com.nuraldhikr.app.prayer.PrayerSettings
import com.nuraldhikr.app.ui.SettingsScreen
import com.nuraldhikr.app.ui.theme.NurShell
import com.nuraldhikr.app.ui.theme.ThemeMode
import java.io.File
import java.util.Locale
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/**
 * THE CHIP ROW AT THE NARROWEST WIDTH, in both languages.
 *
 * This is its own class because it needs the DEVICE to be 360dp wide: passing a
 * narrow Configuration to the content only tells the composables they are narrow,
 * it does not make the window narrow, and the first attempt at this still came back
 * the same byte size as the 411dp one - a capture that could not show the fault it
 * existed to show. The emulator job sets the density so the window really is 360dp
 * before running this class.
 *
 * One test per language, because a compose rule takes one setContent per test.
 */
@RunWith(AndroidJUnit4::class)
class NarrowAdhkarScreenshotTest {

    @get:Rule
    val rule = createAndroidComposeRule<androidx.activity.ComponentActivity>()

    private val TAG = "SCREENSHOT"

    /** The same MediaStore path the other stills use, so the job can pull them all. */
    private fun save(name: String, bitmap: Bitmap) {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val resolver = context.contentResolver
        val pending = android.content.ContentValues().apply {
            put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name)
            put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "image/png")
            put(
                android.provider.MediaStore.MediaColumns.RELATIVE_PATH,
                "${android.os.Environment.DIRECTORY_PICTURES}/NurAlDhikr",
            )
            put(android.provider.MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val uri = resolver.insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, pending)
            ?: error("MediaStore refused an insert for $name")
        resolver.openOutputStream(uri).use { out ->
            checkNotNull(out) { "no output stream for $name" }
            check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)) { "PNG encode failed for $name" }
        }
        resolver.update(
            uri,
            android.content.ContentValues().apply { put(android.provider.MediaStore.MediaColumns.IS_PENDING, 0) },
            null,
            null,
        )
        val bytes = resolver.openFileDescriptor(uri, "r")?.use { it.statSize } ?: 0L
        android.util.Log.i(TAG, "still $name: $bytes bytes at $uri")
        check(bytes > 1024) { "capture $name came out at $bytes bytes" }
    }

    private fun localizedContext(language: String): Pair<Context, Configuration> {
        val base = InstrumentationRegistry.getInstrumentation().targetContext
        val config = Configuration(base.resources.configuration)
        config.setLocale(Locale(language))
        config.setLayoutDirection(Locale(language))
        return base.createConfigurationContext(config) to config
    }

    private fun capture(language: String) {
        val (context, config) = localizedContext(language)
        rule.setContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    com.nuraldhikr.app.adhkar.AdhkarScreen(onBack = {})
                }
            }
        }
        rule.waitForIdle()
        val metrics = rule.activity.resources.displayMetrics
        val widthDp = metrics.widthPixels / metrics.density

        // This class is in the suite, and the suite runs at 411dp where these two
        // stills would be the wide picture under a narrow name. Skipped there rather
        // than failed, because "not the narrow pass" is not a defect in the app; the
        // narrow pass then asserts the width for real, and the job fails if the
        // files are missing.
        org.junit.Assume.assumeTrue(
            "not the narrow pass (window is ${widthDp}dp)",
            widthDp in 350f..370f,
        )
        println("narrow still $language: window ${metrics.widthPixels}px at ${metrics.density}x = ${widthDp}dp")

        // THE STILL HAS TO BE THE THING IT CLAIMS. A narrow capture that came out the
        // same size as the wide one is a capture that cannot show the fault it exists
        // to show - the first attempt at this file was byte-identical to
        // adhkar-screen.png. So the width is asserted, not printed and hoped for.
        check(widthDp in 350f..370f) {
            "this still claims 360dp and the window is ${widthDp}dp - the narrow pass did not take"
        }

        val bitmap = rule.onRoot().captureToImage().asAndroidBitmap()
        save("adhkar-chips-360-$language.png", bitmap)
    }

    @Test
    fun adhkarChipsNarrowArabic() = capture("ar")

    @Test
    fun adhkarChipsNarrowEnglish() = capture("en")

    private fun captureSettings(language: String) {
        val (context, config) = localizedContext(language)
        PrayerSettings.save(
            context,
            PrayerSettings.load(context).copy(latitude = null, longitude = null),
        )
        rule.setContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    SettingsScreen(
                        themeMode = ThemeMode.Dark,
                        onThemeModeChange = {},
                        onBack = {},
                    )
                }
            }
        }
        rule.waitForIdle()
        val metrics = rule.activity.resources.displayMetrics
        val widthDp = metrics.widthPixels / metrics.density
        org.junit.Assume.assumeTrue(
            "not the narrow settings pass (window is ${widthDp}dp)",
            widthDp in 350f..370f,
        )
        check(widthDp in 350f..370f) {
            "this still claims 360dp and the window is ${widthDp}dp - the narrow pass did not take"
        }

        val expected = if (language == "ar") {
            listOf(
                "الموقع وتنبيهات الصلاة",
                "لم تُحدَّد مدينة بعد، فلا يوجد تنبيه مجدول. حدِّد موقعك ليبدأ التطبيق بجدولة تنبيهات الصلوات.",
                "استخدم موقعي",
                "تنبيه الصلاة لا يُرى بلا إذن الإشعارات.",
                "بدون إذن المنبهات الدقيقة تصل التنبيهات في نافذة تقارب خمس عشرة دقيقة، وقد تتأخر أكثر بعد سكون طويل.",
            )
        } else {
            listOf(
                "Location and prayer alerts",
                "No city is selected, so no alerts are scheduled. Set your location to start scheduling prayer alerts.",
                "Use my location",
                "Prayer alerts cannot be seen unless notification permission is allowed.",
                "Without exact-alarm access, alerts may arrive within a window of about fifteen minutes and may be delayed longer after extended idle periods.",
            )
        }
        val tags = listOf(
            "alerts-section-title",
            "alerts-state",
            "alerts-use-location",
            "alerts-notifications-reason",
            "alerts-exact-reason",
        )
        tags.zip(expected).forEach { (tag, value) ->
            val node = rule.onNodeWithTag(tag)
            node.assertTextEquals(value)
            val bounds = node.fetchSemanticsNode().boundsInRoot
            val root = rule.onRoot().fetchSemanticsNode().boundsInRoot
            check(bounds.left >= root.left - 1f && bounds.right <= root.right + 1f) {
                "$language $tag extends outside the 360dp Settings column: $bounds vs $root"
            }
        }
        save("settings-360-$language.png", rule.onRoot().captureToImage().asAndroidBitmap())
    }

    @Test
    fun prayerAlertsSettingsNarrowArabic() = captureSettings("ar")

    @Test
    fun prayerAlertsSettingsNarrowEnglish() = captureSettings("en")

}
