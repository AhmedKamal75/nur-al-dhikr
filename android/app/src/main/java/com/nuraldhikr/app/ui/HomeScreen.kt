package com.nuraldhikr.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.nuraldhikr.app.alerts.PrayerAlerts
import com.nuraldhikr.app.R
import com.nuraldhikr.app.prayer.CountryMethods
import com.nuraldhikr.app.ui.theme.ThemeMode
import com.nuraldhikr.app.prayer.DaySchedule
import com.nuraldhikr.app.prayer.NextPrayer
import com.nuraldhikr.app.prayer.Prayer
import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.prayer.PrayerSchedule
import kotlinx.coroutines.delay
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.time.format.FormatStyle

/**
 * Where the app starts: the next prayer, a live countdown, the day's times, and
 * the calculation method named in plain sight.
 *
 * Everything on this screen comes from [PrayerEngine] - computed on the device
 * from the reader's coordinates, the method's angles, and the zone rules for
 * this date. Nothing is fetched and nothing is invented.
 */
@Composable
fun HomeScreen(
    latitude: Double,
    longitude: Double,
    zone: ZoneId,
    locationLabel: String,
    locationIsDevice: Boolean,
    /** True while no place is set, so the reader learns why nothing will alert. */
    alertsUnarmed: Boolean = false,
    methodId: String = "Egyptian",
    asr: PrayerEngine.AsrSchool = PrayerEngine.AsrSchool.Standard,
    onOpenReading: () -> Unit = {},
    country: CountryMethods.Row? = null,
    onOpenSettings: () -> Unit = {},
    onOpenAdhkar: () -> Unit = {},
    /** False in tests: the screen then reads [clock] once instead of ticking. */
    liveTicker: Boolean = true,
    clock: () -> Instant = { Instant.now() },
) {
    val isArabic = androidx.compose.ui.platform.LocalConfiguration.current.locales[0].language == "ar"
    // Recomposes this surface after the permission result, so the line disappears the
    // moment the reader allows it rather than on the next visit.
    val context = androidx.compose.ui.platform.LocalContext.current
    var permissionRefresh by remember { mutableStateOf(0) }
    var now by remember { mutableStateOf(clock()) }
    if (liveTicker) {
        LaunchedEffect(Unit) {
            while (true) {
                now = clock()
                delay(1000)
            }
        }
    }

    val today = remember(now.toEpochMilli() / 60_000, latitude, longitude, methodId, asr) {
        val date = LocalDate.now(zone)
        PrayerSchedule.build(date, zone, latitude, longitude, methodId, asr) to
            PrayerSchedule.build(date.plusDays(1), zone, latitude, longitude, methodId, asr)
    }
    val (todaySchedule, tomorrowSchedule) = today
    val next = remember(now, todaySchedule) {
        PrayerSchedule.next(now, todaySchedule, tomorrowSchedule)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .testTag("home-scroll")
            .padding(horizontal = 20.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text(
            text = stringResource(R.string.app_name),
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.testTag("app-title"),
        )
        Text(
            text = locationLabel,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.tertiary,
            modifier = Modifier.testTag("location-label"),
        )
        // THE ASK WHERE THE READER ALREADY IS, and only when it would change something:
        // a place is set, so alerts are armed, and the phone will not show them. This is
        // the prayer surface - the place the alert is about - where the reader is
        // looking at the times it will fire for. A reader who never opens Settings used
        // to be armed and never asked, which made the alerts theoretical for most people.
        if (!alertsUnarmed) {
            NotificationStateAndAsk(
                stateText = stringResource(R.string.home_notifications_missing),
                onResult = {
                    PrayerAlerts.refresh(context)
                    permissionRefresh++
                },
                modifier = Modifier.testTag("home-notification-ask"),
            )
        }
        if (!locationIsDevice && !alertsUnarmed) {
            Text(
                text = stringResource(R.string.home_location_not_device),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.tertiary,
            )
        }

        NextPrayerCard(next = next, zone = zone, isArabic = isArabic)

        Text(
            text = stringResource(R.string.home_today_times),
            style = MaterialTheme.typography.titleMedium,
        )
        Card(
            modifier = Modifier.fillMaxWidth(),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
        ) {
            Column(modifier = Modifier.padding(vertical = 6.dp)) {
                val rows = listOf(
                    Prayer.Fajr, Prayer.Sunrise, Prayer.Dhuhr, Prayer.Asr, Prayer.Maghrib, Prayer.Isha,
                )
                rows.forEachIndexed { index, prayer ->
                    PrayerRow(
                        prayer = prayer,
                        schedule = todaySchedule,
                        isNext = prayer == next.prayer,
                        isArabic = isArabic,
                    )
                    if (index != rows.lastIndex) {
                        HorizontalDivider(
                            modifier = Modifier.padding(horizontal = 14.dp),
                            color = MaterialTheme.colorScheme.primary.copy(alpha = 0.12f),
                        )
                    }
                }
            }
        }

        MethodLine(methodId = methodId, country = country, isArabic = isArabic)

        androidx.compose.material3.TextButton(
            onClick = onOpenReading,
            modifier = Modifier.testTag("open-reading"),
        ) {
            Text(stringResource(R.string.open_reading))
        }

        androidx.compose.material3.TextButton(
            onClick = onOpenAdhkar,
            modifier = Modifier.testTag("open-adhkar"),
        ) {
            Text(stringResource(R.string.open_adhkar))
        }
        androidx.compose.material3.TextButton(
            onClick = onOpenSettings,
            modifier = Modifier.testTag("open-settings"),
        ) {
            Text(stringResource(R.string.settings_title))
        }
    }
}

@Composable
private fun NextPrayerCard(next: NextPrayer, zone: ZoneId, isArabic: Boolean) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("next-prayer-card"),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primary),
    ) {
        // Tighter than it was: this is the biggest element on the screen and it
        // was spending most of its area on padding, which in Arabic showed as a
        // wide band of empty gold beside right-aligned content.
        Column(
            modifier = Modifier.padding(horizontal = 20.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(
                text = stringResource(R.string.home_next_prayer),
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.75f),
            )
            Text(
                text = if (isArabic) next.prayer.arabicName else next.prayer.englishName,
                style = MaterialTheme.typography.headlineLarge,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onPrimary,
                modifier = Modifier.testTag("next-prayer-name"),
            )
            Text(
                text = countdownText(next.remaining, isArabic),
                style = MaterialTheme.typography.headlineLarge,
                color = MaterialTheme.colorScheme.onPrimary,
                modifier = Modifier.testTag("countdown"),
            )
            Text(
                // The screen's own locale, not the phone's: the Arabic screen
                // was printing "6:27 PM" beside an Arabic word for "at".
                text = stringResource(
                    R.string.home_at_time,
                    localizeDigits(
                        next.at.atZone(zone).format(
                            DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT)
                                .withLocale(screenLocale(isArabic)),
                        ),
                        isArabic,
                    ),
                ),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.8f),
            )
        }
    }
}

@Composable
private fun PrayerRow(
    prayer: Prayer,
    schedule: DaySchedule,
    isNext: Boolean,
    isArabic: Boolean,
) {
    val time = schedule.localTimeOf(prayer)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = if (isArabic) prayer.arabicName else prayer.englishName,
            style = MaterialTheme.typography.bodyLarge,
            fontWeight = if (isNext) FontWeight.SemiBold else FontWeight.Normal,
            modifier = Modifier.weight(1f),
        )
        Spacer(Modifier.width(8.dp))
        Text(
            text = localizeDigits(
                time.format(DateTimeFormatter.ofPattern("HH:mm", screenLocale(isArabic))),
                isArabic,
            ),
            style = MaterialTheme.typography.bodyLarge,
            fontWeight = if (isNext) FontWeight.SemiBold else FontWeight.Normal,
            modifier = Modifier.testTag("time-${prayer.id}"),
        )
    }
}

@Composable
private fun MethodLine(methodId: String, country: CountryMethods.Row?, isArabic: Boolean) {
    val method = PrayerEngine.methods.firstOrNull { it.id == methodId } ?: PrayerEngine.methods.first()
    // THE METHOD'S NAME IN THE READER'S LANGUAGE, from the app's own words - the
    // Arabic screen was printing "Egyptian General Authority of Survey" under an
    // Arabic heading, which is the same fault as an English book name inside an
    // Arabic citation. The country row's native authority is that word when it has
    // one; the method chips use prayer.methodRegion.* for the same reason.
    val methodName = if (isArabic) {
        val regionLabel = when (method.id) {
            "MWL" -> R.string.method_region_MWL
            "ISNA" -> R.string.method_region_ISNA
            "Egyptian" -> R.string.method_region_Egyptian
            "Karachi" -> R.string.method_region_Karachi
            "UmmAlQura" -> R.string.method_region_UmmAlQura
            "Tehran" -> R.string.method_region_Tehran
            else -> null
        }
        regionLabel?.let { stringResource(it) } ?: method.displayName
    } else {
        method.displayName
    }
    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Text(
            text = stringResource(R.string.home_method, methodName),
            style = MaterialTheme.typography.bodyMedium,
        )
        if (country != null) {
            // Each fact on its own line: a single string joined with a separator
            // renders the separator on the wrong side in a bidi paragraph.
            Text(
                text = if (isArabic) country.countryNative else country.countryEn,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.testTag("country-authority"),
            )
            Text(
                // The Arabic name is the body's own where that exists and a
                // transliteration where it does not; name_status says which, and the
                // asset's name_native is the fallback.
                text = if (isArabic) {
                    country.authorityAr ?: country.authorityNative.ifBlank { country.authorityEn }
                } else {
                    country.authorityEn
                },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onBackground,
            )
            Text(
                text = if (isArabic) country.confidence.arabicLabel else country.confidence.englishLabel,
                style = MaterialTheme.typography.labelMedium,
                color = if (country.confidence.earned) {
                    MaterialTheme.colorScheme.primary
                } else {
                    MaterialTheme.colorScheme.tertiary
                },
                modifier = Modifier.testTag("country-confidence"),
            )
            // THE PROVENANCE SPEAKS THE READER'S LANGUAGE. It was English on the
            // Arabic screen, which reads as unfinished exactly where the app is
            // asking to be trusted. The Arabic falls back to the English rather than
            // to nothing, so a country whose Arabic has not landed yet still shows
            // the facts.
            (if (isArabic) country.evidenceAr ?: country.evidence else country.evidence)?.let { evidence ->
                Text(
                    text = evidence,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onBackground,
                    modifier = Modifier.testTag("country-evidence"),
                )
            }
            (if (isArabic) country.evidenceLimitAr ?: country.evidenceLimit else country.evidenceLimit)?.let { limit ->
                Text(
                    text = limit,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.tertiary,
                )
            }
            (if (isArabic) country.notesAr ?: country.notes else country.notes)?.let { notes ->
                Text(
                    text = notes,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.tertiary,
                )
            }
            // A DISPUTED COUNTRY SAYS SO. The asset carried a contested note for nine
            // rows and nothing rendered it, so a reader could be shown a time the
            // asset itself calls disputed and never told.
            (if (isArabic) country.contestedNoteAr ?: country.contestedNote else country.contestedNote)
                ?.let { note ->
                    Text(
                        text = note,
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.error,
                        modifier = Modifier.testTag("country-contested"),
                    )
                }
            country.citationUrl?.let { url ->
                Text(
                    text = url,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.tertiary,
                    modifier = Modifier.testTag("country-citation"),
                )
            }
        } else {
            Text(
                text = if (method.verified) {
                    stringResource(R.string.home_method_verified, method.sourceDocument)
                } else {
                    stringResource(R.string.home_method_parameters, method.sourceDocument)
                },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.tertiary,
                modifier = Modifier.testTag("method-provenance"),
            )
        }
    }
}

/**
 * One numbering decision for the whole screen: Arabic-Indic digits on the
 * Arabic screen, Latin on the English one. Latin digits in an Arabic app are a
 * legitimate choice, but they have to be the choice rather than an accident of
 * whichever locale the phone happened to carry - so it is decided here, once.
 *
 * Every number on the screen goes through `localizeDigits` explicitly. Asking
 * the formatter for an ar-EG locale was not enough: on Android it came back
 * with Latin digits, so the first fixed still had an Arabic-Indic countdown
 * directly above a Latin "6:27" and Latin times down the list.
 */
private val ArabicLocale: Locale = Locale.forLanguageTag("ar-EG")

internal fun screenLocale(isArabic: Boolean): Locale =
    if (isArabic) ArabicLocale else Locale.ENGLISH

internal fun localizeDigits(text: String, isArabic: Boolean): String {
    if (!isArabic) return text
    val zero = '\u0660'.code
    return text.map { if (it in '0'..'9') (zero + (it - '0')).toChar() else it }.joinToString("")
}

internal fun countdownText(remaining: Duration, isArabic: Boolean = false): String {
    val total = remaining.seconds.coerceAtLeast(0)
    val hours = total / 3600
    val minutes = (total % 3600) / 60
    val seconds = total % 60
    return localizeDigits("%02d:%02d:%02d".format(hours, minutes, seconds), isArabic)
}
