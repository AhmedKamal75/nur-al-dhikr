package com.nuraldhikr.app

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onRoot
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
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

    private val outDir: File by lazy { File("build/screenshots").apply { mkdirs() } }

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
        val width = rule.activity.resources.displayMetrics.widthPixels
        println("narrow still $language: window ${width}px wide")
        val bitmap = rule.onRoot().captureToImage().asAndroidBitmap()
        File(outDir, "adhkar-chips-360-$language.png").outputStream().use {
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)
        }
    }

    @Test
    fun adhkarChipsNarrowArabic() = capture("ar")

    @Test
    fun adhkarChipsNarrowEnglish() = capture("en")
}
