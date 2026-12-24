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
    methodId: String = "Egyptian",
    asr: PrayerEngine.AsrSchool = PrayerEngine.AsrSchool.Standard,
    onOpenReading: () -> Unit = {},
    country: CountryMethods.Row? = null,
    themeMode: ThemeMode = ThemeMode.System,
    onThemeModeChange: (ThemeMode) -> Unit = {},
) {
    var now by remember { mutableStateOf(Instant.now()) }
    LaunchedEffect(Unit) {
        while (true) {
            now = Instant.now()
            delay(1000)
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
        if (!locationIsDevice) {
            Text(
                text = stringResource(R.string.home_location_not_device),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.tertiary,
            )
        }

        NextPrayerCard(next = next, zone = zone)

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

        MethodLine(methodId = methodId, country = country)

        androidx.compose.material3.TextButton(
            onClick = onOpenReading,
            modifier = Modifier.testTag("open-reading"),
        ) {
            Text(stringResource(R.string.open_reading))
        }

        // The mode lives here until there is a settings screen to hold it.
        Text(
            text = stringResource(R.string.theme_mode_title),
            style = MaterialTheme.typography.labelLarge,
        )
        androidx.compose.foundation.layout.Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            // Three chips with Arabic labels are wider than a narrow phone: without
            // this the row forces the column past the viewport and the screen's own
            // content is laid out off-screen. The Robolectric test caught exactly
            // that when the mode row was added.
            modifier = Modifier
                .horizontalScroll(rememberScrollState())
                .testTag("theme-mode-row"),
        ) {
            ThemeMode.entries.forEach { option ->
                androidx.compose.material3.FilterChip(
                    selected = option == themeMode,
                    onClick = { onThemeModeChange(option) },
                    label = { Text(option.arabicLabel) },
                    modifier = Modifier.testTag("theme-${option.id}"),
                )
            }
        }
    }
}

@Composable
private fun NextPrayerCard(next: NextPrayer, zone: ZoneId) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("next-prayer-card"),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primary),
    ) {
        Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                text = stringResource(R.string.home_next_prayer),
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.75f),
            )
            Text(
                text = next.prayer.arabicName,
                style = MaterialTheme.typography.headlineLarge,
                fontWeight = FontWeight.SemiBold,
                color = MaterialTheme.colorScheme.onPrimary,
                modifier = Modifier.testTag("next-prayer-name"),
            )
            Text(
                text = countdownText(next.remaining),
                style = MaterialTheme.typography.displaySmall,
                color = MaterialTheme.colorScheme.onPrimary,
                modifier = Modifier.testTag("countdown"),
            )
            Text(
                text = stringResource(
                    R.string.home_at_time,
                    next.at.atZone(zone).format(DateTimeFormatter.ofLocalizedTime(FormatStyle.SHORT)),
                ),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.8f),
            )
        }
    }
}

@Composable
private fun PrayerRow(prayer: Prayer, schedule: DaySchedule, isNext: Boolean) {
    val time = schedule.localTimeOf(prayer)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = prayer.arabicName,
            style = MaterialTheme.typography.bodyLarge,
            fontWeight = if (isNext) FontWeight.SemiBold else FontWeight.Normal,
            modifier = Modifier.weight(1f),
        )
        Spacer(Modifier.width(8.dp))
        Text(
            text = time.format(DateTimeFormatter.ofPattern("HH:mm")),
            style = MaterialTheme.typography.bodyLarge,
            fontWeight = if (isNext) FontWeight.SemiBold else FontWeight.Normal,
            modifier = Modifier.testTag("time-${prayer.id}"),
        )
    }
}

@Composable
private fun MethodLine(methodId: String, country: CountryMethods.Row? = null) {
    val method = PrayerEngine.methods.firstOrNull { it.id == methodId } ?: PrayerEngine.methods.first()
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(
            text = stringResource(R.string.home_method, method.displayName),
            style = MaterialTheme.typography.bodyMedium,
        )
        if (country != null) {
            Text(
                text = "${country.countryNative} · ${country.authorityNative.ifBlank { country.authorityEn }}",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.testTag("country-authority"),
            )
            Text(
                text = country.confidence.arabicLabel,
                style = MaterialTheme.typography.labelSmall,
                color = when (country.confidence) {
                    CountryMethods.Confidence.SourcedParameters,
                    CountryMethods.Confidence.ValidatedByReproduction -> MaterialTheme.colorScheme.primary
                    CountryMethods.Confidence.SourcedTimes -> MaterialTheme.colorScheme.tertiary
                    CountryMethods.Confidence.Convention,
                    CountryMethods.Confidence.Unknown -> MaterialTheme.colorScheme.error
                },
                modifier = Modifier.testTag("country-confidence"),
            )
            country.citationUrl?.let { url ->
                Text(
                    text = url,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.tertiary,
                    modifier = Modifier.testTag("country-citation"),
                )
            }
        }
        // The provenance the review asked for: no method in the app claims an
        // official status it cannot show a document for.
        Text(
            text = if (method.verified) {
                stringResource(R.string.home_method_verified, method.sourceDocument)
            } else {
                stringResource(R.string.home_method_unverified, method.sourceDocument)
            },
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.tertiary,
            modifier = Modifier.testTag("method-provenance"),
        )
    }
}

internal fun countdownText(remaining: Duration): String {
    val total = remaining.seconds.coerceAtLeast(0)
    val hours = total / 3600
    val minutes = (total % 3600) / 60
    val seconds = total % 60
    return "%02d:%02d:%02d".format(hours, minutes, seconds)
}
