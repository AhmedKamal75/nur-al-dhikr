package com.nuraldhikr.app.ui.theme

import android.content.Context
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color

/**
 * One design in two modes, plus the reader's choice of which.
 *
 * Gold is the app's colour, chosen by the person the app is for. The two modes
 * share it and differ only in the ground: gold on near-black at night, gold and
 * dark ink on cream in daylight. The widget and the notification read the stored
 * mode too.
 *
 * The widget and the notification do not read this file: they are RemoteViews
 * and XML, so the same palette is duplicated in `res/values/colors.xml` and the
 * provider reads the stored mode too. If one changes, change both.
 */
enum class ThemeMode(val id: String, val arabicLabel: String, val englishLabel: String) {
    System("system", "حسب النظام", "Follow the system"),
    Light("light", "فاتح", "Light"),
    Dark("dark", "داكن", "Dark");

    companion object {
        fun from(id: String?): ThemeMode = entries.firstOrNull { it.id == id } ?: System
    }
}

/** The reader's stored choice. Read by the app and by the widget provider. */
class ThemePreference(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("nur-theme", Context.MODE_PRIVATE)

    var mode: ThemeMode
        get() = ThemeMode.from(prefs.getString(KEY, ThemeMode.System.id))
        set(value) = prefs.edit().putString(KEY, value.id).apply()

    companion object {
        const val KEY = "theme_mode"
    }
}

// Ahmed chose gold. It is the app's colour, not an accent on someone else's
// identity, so both modes are gold - only the ground changes.
//
// Light mode keeps gold for structure (headings, the prayer name, the card) and
// dark for body text, because gold on cream at body size measures about 4:1,
// which is not readable for small labels. The gold used for small text is the
// darker #7A5C22 (about 5.9:1 on cream); #9A7B3F stays as the accent where the
// type is large.
private val Gold = Color(0xFF9A7B3F)
private val GoldReadable = Color(0xFF7A5C22)
private val GoldBright = Color(0xFFD8B25A)
private val Cream = Color(0xFFFFFBF5)
private val Ink = Color(0xFF1F1B14)
private val NearBlack = Color(0xFF12140F)
private val NightSurface = Color(0xFF1A1D17)
private val NightText = Color(0xFFF5EFE2)

private val Light = lightColorScheme(
    primary = GoldReadable,
    onPrimary = Cream,
    primaryContainer = Color(0xFFF3EADF),
    onPrimaryContainer = Ink,
    secondary = Gold,
    tertiary = Gold,
    background = Cream,
    onBackground = Ink,
    surface = Cream,
    onSurface = Ink,
)

private val Dark = darkColorScheme(
    primary = GoldBright,
    onPrimary = NearBlack,
    primaryContainer = NightSurface,
    onPrimaryContainer = NightText,
    secondary = Gold,
    tertiary = Gold,
    background = NearBlack,
    onBackground = NightText,
    surface = NightSurface,
    onSurface = NightText,
)

/**
 * WHICH MODE THE APP DRAWS IN, as a function rather than a sentence.
 *
 * True Black wins over the reader's own choice, because the web forces dark for that
 * palette (`js/core/theme.js`, the `effectiveMode` line) and a pure-black palette in
 * daylight is a contradiction rather than a preference. Everything else follows the
 * reader, then the system.
 */
fun resolveDark(mode: ThemeMode, palette: Palette, systemDark: Boolean): Boolean =
    if (palette.forcesDark) true else when (mode) {
        ThemeMode.System -> systemDark
        ThemeMode.Light -> false
        ThemeMode.Dark -> true
    }

@Composable
fun NurTheme(
    mode: ThemeMode = ThemeMode.System,
    palette: Palette = Palette.Default,
    content: @Composable () -> Unit,
) {
    val systemDark = isSystemInDarkTheme()
    // TRUE BLACK WINS OVER THE READER'S MODE, and that is the web's rule, not a choice
    // made here: js/core/theme.js's `effectiveMode` forces dark for the amoled palette. A reader who
    // picked Light and then picked True Black gets a dark app, because a pure-black
    // palette in daylight is a contradiction rather than a preference.
    val dark = resolveDark(mode = mode, palette = palette, systemDark = systemDark)
    MaterialTheme(
        colorScheme = schemeFor(palette, dark),
        typography = Typography(),
        content = content,
    )
}

/**
 * The app's frame: the theme, the page the reader sees, and the reading
 * direction. MainActivity and the screenshot test both go through this, so a
 * still cannot show a page the app would never draw.
 *
 * The direction is decided from the configuration the composition sees. The
 * first stills came out with Arabic text laid out left to right because the
 * test composed HomeScreen directly and never met this wrapper - the app was
 * fine, the picture was not.
 */
@Composable
fun NurShell(
    mode: ThemeMode = ThemeMode.System,
    palette: Palette = Palette.Default,
    content: @Composable () -> Unit,
) {
    val isArabic = LocalConfiguration.current.locales[0].language == "ar"
    NurTheme(mode = mode, palette = palette) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = MaterialTheme.colorScheme.background,
        ) {
            CompositionLocalProvider(
                LocalLayoutDirection provides if (isArabic) LayoutDirection.Rtl else LayoutDirection.Ltr,
                content = content,
            )
        }
    }
}

/** The reader's colour, held in memory for the composition and persisted on change. */
@Composable
fun rememberPalette(context: Context): Pair<Palette, (Palette) -> Unit> {
    val preference = remember { PalettePreference(context) }
    var palette by remember { mutableStateOf(preference.palette) }
    return palette to { chosen: Palette ->
        preference.palette = chosen
        palette = chosen
    }
}

/** Holds the reader's choice in memory for the composition, persisted on change. */
@Composable
fun rememberThemeMode(context: Context): Pair<ThemeMode, (ThemeMode) -> Unit> {
    val preference = remember { ThemePreference(context) }
    var mode by remember { mutableStateOf(preference.mode) }
    return mode to { chosen: ThemeMode ->
        preference.mode = chosen
        mode = chosen
    }
}
