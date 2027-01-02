package com.nuraldhikr.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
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
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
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
import com.nuraldhikr.app.ui.theme.NurShell
import java.time.ZoneId

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // THE APP-OPEN RESCHEDULE. A reader who denies notifications, later grants
        // them, and never restarts the phone has no other path back to a scheduled
        // alert; the boot and time-change receivers cannot help them. Channels are
        // created here too, at the first arming rather than at install, because a
        // channel made at install with default importance cannot be raised later by
        // the app - only by the reader.
        com.nuraldhikr.app.alerts.AlertNotifier.ensureChannels(this)
        // The producer, not just the rescheduler: the prayer alerts are planned
        // from the app's own times and the reader's own settings. With no location
        // set it arms nothing - a time computed for a city the reader never chose
        // is worse than no alert, because it is wrong and looks authoritative.
        com.nuraldhikr.app.alerts.PrayerAlerts.refresh(this)
        setContent {
            val context = androidx.compose.ui.platform.LocalContext.current
            val (mode, setMode) = com.nuraldhikr.app.ui.theme.rememberThemeMode(context)
            val (palette, setPalette) = com.nuraldhikr.app.ui.theme.rememberPalette(context)
            NurShell(mode = mode, palette = palette) {
                AppRoot(
                    themeMode = mode,
                    onThemeModeChange = setMode,
                    palette = palette,
                    onPaletteChange = setPalette,
                )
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
    palette: com.nuraldhikr.app.ui.theme.Palette = com.nuraldhikr.app.ui.theme.Palette.Default,
    onPaletteChange: (com.nuraldhikr.app.ui.theme.Palette) -> Unit = {},
) {
    val isArabic = LocalConfiguration.current.locales[0].language == "ar"
    var showReading by remember { mutableStateOf(false) }
    var showSettings by remember { mutableStateOf(false) }
    var showAdhkar by remember { mutableStateOf(false) }
    var showOccasions by remember { mutableStateOf(false) }
    CompositionLocalProvider(
        LocalLayoutDirection provides if (isArabic) LayoutDirection.Rtl else LayoutDirection.Ltr
    ) {
        val context = androidx.compose.ui.platform.LocalContext.current
        val egypt = remember { CountryMethods.load(context).firstOrNull { it.iso2 == "EG" } }
        if (showOccasions) {
            com.nuraldhikr.app.ui.OccasionsScreen(onBack = { showOccasions = false })
        } else if (showAdhkar) {
            com.nuraldhikr.app.adhkar.AdhkarScreen(onBack = { showAdhkar = false })
        } else if (showReading) {
            ReadingScreen(onBack = { showReading = false })
        } else if (showSettings) {
            SettingsScreen(
                themeMode = themeMode,
                onThemeModeChange = onThemeModeChange,
                palette = palette,
                onPaletteChange = onPaletteChange,
                onBack = { showSettings = false },
                onOpenOccasions = { showOccasions = true },
            )
        } else {
            // THE SCREEN AND THE ALERTS READ THE SAME SETTINGS.
            //
            // They used to disagree by construction: the screen showed Alexandria
            // from two constants while the alert layer armed nothing, because it
            // reads PrayerSettings. A reader would see a timetable and get no
            // notification and never learn why. Now the place comes from the
            // settings; until the reader sets one, the screen shows the fallback
            // city AND says that nothing is scheduled.
            val place = remember { com.nuraldhikr.app.prayer.PrayerSettings.load(context) }
            HomeScreen(
                latitude = place.latitude ?: SAVED_LATITUDE,
                longitude = place.longitude ?: SAVED_LONGITUDE,
                zone = place.zoneId,
                locationLabel = place.placeName ?: stringResource(R.string.city_alexandria),
                locationIsDevice = place.isSet,
                alertsUnarmed = !place.isSet,
                // The neutral convention until the reader chooses one: the
                // country table with a source per row is being researched, and
                // this app does not guess a country's practice. The screen shows
                // the method and says it is unverified.
                methodId = if (place.isSet) place.methodId else (CountryMethods.suggestedMethodId(egypt) ?: "MWL"),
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
 * The reading surface: the native mushaf, and the web app behind a switch.
 *
 * THE SWITCH IS DELIBERATE AND THE DEFAULT IS THE WEB. The native page is a
 * better page and a much smaller reader: it turns, remembers where you were,
 * jumps to a surah and marks a page, and it does none of what a reader uses the
 * web app for - tafsir, translations, word study, recitation. So the web stays
 * the default until the native side covers what people actually use, and the
 * switch lets it be opened and judged in the app rather than only in a still.
 *
 * When the native side covers enough, the default flips and the switch stays as
 * the way back to the study tools.
 */
@Composable
private fun ReadingScreen(onBack: () -> Unit) {
    // OFF IN RELEASE. The flag exists so this surface can be opened and judged,
    // not so a reader stumbles into it. Turning it ON needs, on a real device:
    // turning, last position, surah jump and page bookmarks green, and the panel
    // handoff landing on the same page and verse. It comes OFF only when the
    // native screen covers what a reader actually uses on this route - tafsir,
    // translations, word study, recitation - and that list is the one in
    // android/docs/MUSHAF-PLAN.md, not a list someone remembers later.
    val flagAvailable = BuildConfig.DEBUG
    var native by rememberSaveable { mutableStateOf(false) }
    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TextButton(onClick = onBack) {
                Text(stringResource(R.string.back_home))
            }
            if (flagAvailable) TextButton(onClick = { native = false }) {
                Text(
                    text = stringResource(R.string.reading_web),
                    color = if (!native) MaterialTheme.colorScheme.onSurface
                    else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
                )
            }
            if (flagAvailable) TextButton(onClick = { native = true }) {
                Text(
                    text = stringResource(R.string.reading_native),
                    color = if (native) MaterialTheme.colorScheme.onSurface
                    else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
                )
            }
        }
        // NO PANEL HANDOFF. It was built on a premise that turned out to be
        // false: that the reading route in this app is the web app with the
        // native reader beside it. It is not - `assets/reading` is a placeholder
        // that proves ES modules and local fetch work inside a WebView, and the
        // web app is not bundled. Handing a reader to a route that does not
        // exist is worse than not offering the panel, so the handoff is gone and
        // the flag stays compiled out until there is a real reason for a WebView
        // in this app.
        val readingContext = androidx.compose.ui.platform.LocalContext.current
        if (native) {
            com.nuraldhikr.app.mushaf.MushafReaderScreen(
                pageNumber = com.nuraldhikr.app.mushaf.MushafPosition(readingContext).lastPage(),
                modifier = Modifier.fillMaxSize(),
            )
        } else {
            ReadingWebView(modifier = Modifier.fillMaxSize())
        }
    }
}

// A saved coordinate, not a device reading: location permission handling is a
// separate step, and the screen says so rather than pretending.
private const val SAVED_LATITUDE = 31.2001
private const val SAVED_LONGITUDE = 29.9187
