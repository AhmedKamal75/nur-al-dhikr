package com.nuraldhikr.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.nuraldhikr.app.prayer.CountryMethods
import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.reading.ReadingWebView
import com.nuraldhikr.app.ui.HomeScreen
import com.nuraldhikr.app.ui.SettingsScreen
import com.nuraldhikr.app.ui.theme.NurTheme
import java.time.ZoneId

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val context = androidx.compose.ui.platform.LocalContext.current
            val (mode, setMode) = com.nuraldhikr.app.ui.theme.rememberThemeMode(context)
            NurTheme(mode = mode) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background,
                ) {
                    AppRoot(themeMode = mode, onThemeModeChange = setMode)
                }
            }
        }
    }
}

/**
 * Arabic is the app's first language, so RTL is the default direction. The
 * phone's own locale decides: an Arabic phone gets RTL, an English phone LTR.
 */
@Composable
fun AppRoot(
    themeMode: com.nuraldhikr.app.ui.theme.ThemeMode = com.nuraldhikr.app.ui.theme.ThemeMode.System,
    onThemeModeChange: (com.nuraldhikr.app.ui.theme.ThemeMode) -> Unit = {},
) {
    val isArabic = LocalConfiguration.current.locales[0].language == "ar"
    var showReading by remember { mutableStateOf(false) }
    var showSettings by remember { mutableStateOf(false) }
    var showAdhkar by remember { mutableStateOf(false) }
    CompositionLocalProvider(
        LocalLayoutDirection provides if (isArabic) LayoutDirection.Rtl else LayoutDirection.Ltr
    ) {
        val context = androidx.compose.ui.platform.LocalContext.current
        val egypt = remember { CountryMethods.load(context).firstOrNull { it.iso2 == "EG" } }
        if (showAdhkar) {
            com.nuraldhikr.app.adhkar.AdhkarScreen(onBack = { showAdhkar = false })
        } else if (showReading) {
            ReadingScreen(onBack = { showReading = false })
        } else if (showSettings) {
            SettingsScreen(
                themeMode = themeMode,
                onThemeModeChange = onThemeModeChange,
                onBack = { showSettings = false },
            )
        } else {
            HomeScreen(
                latitude = SAVED_LATITUDE,
                longitude = SAVED_LONGITUDE,
                zone = ZoneId.systemDefault(),
                locationLabel = stringResource(R.string.city_alexandria),
                locationIsDevice = false,
                // The neutral convention until the reader chooses one: the
                // country table with a source per row is being researched, and
                // this app does not guess a country's practice. The screen shows
                // the method and says it is unverified.
                methodId = CountryMethods.suggestedMethodId(egypt) ?: "MWL",
                asr = PrayerEngine.AsrSchool.Standard,
                onOpenReading = { showReading = true },
                country = egypt,
                onOpenSettings = { showSettings = true },
                onOpenAdhkar = { showAdhkar = true },
            )
        }
    }
}

/**
 * The reading surface as a screen: the WebView plus a way back. Nothing else -
 * the reading is the web app's own bundle, not a reimplementation.
 */
@Composable
private fun ReadingScreen(onBack: () -> Unit) {
    Column(modifier = Modifier.fillMaxSize()) {
        TextButton(onClick = onBack, modifier = Modifier.padding(8.dp)) {
            Text(stringResource(R.string.back_home))
        }
        ReadingWebView(modifier = Modifier.fillMaxSize())
    }
}

// A saved coordinate, not a device reading: location permission handling is a
// separate step, and the screen says so rather than pretending.
private const val SAVED_LATITUDE = 31.2001
private const val SAVED_LONGITUDE = 29.9187
