package com.nuraldhikr.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.LayoutDirection
import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.ui.HomeScreen
import com.nuraldhikr.app.ui.theme.NurTheme
import java.time.ZoneId

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            NurTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background,
                ) {
                    AppRoot()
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
fun AppRoot() {
    val isArabic = LocalConfiguration.current.locales[0].language == "ar"
    CompositionLocalProvider(
        LocalLayoutDirection provides if (isArabic) LayoutDirection.Rtl else LayoutDirection.Ltr
    ) {
        HomeScreen(
            latitude = SAVED_LATITUDE,
            longitude = SAVED_LONGITUDE,
            zone = ZoneId.systemDefault(),
            locationLabel = stringResource(R.string.city_alexandria),
            locationIsDevice = false,
            // The neutral convention until the reader chooses one: the country
            // table with a source per row is being researched, and this app does
            // not guess a country's practice. The screen shows the method and
            // says it is unverified.
            methodId = "MWL",
            asr = PrayerEngine.AsrSchool.Standard,
        )
    }
}

// A saved coordinate, not a device reading: location permission handling is a
// separate step, and the screen says so rather than pretending.
private const val SAVED_LATITUDE = 31.2001
private const val SAVED_LONGITUDE = 29.9187
