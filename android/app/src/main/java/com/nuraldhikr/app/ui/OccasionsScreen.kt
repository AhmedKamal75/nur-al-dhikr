package com.nuraldhikr.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.nuraldhikr.app.R
import com.nuraldhikr.app.alerts.OccasionPlanner
import com.nuraldhikr.app.prayer.PrayerEngine
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

/**
 * The coming occasions, with the contested ones looking contested.
 *
 * THAT IS THE CONDITION ON THE FEATURE, not a footnote. Every date here comes from
 * the tabular Hijri calendar, and a local sighting can move the first of a month a
 * day either side. A list that prints those dates flat tells the reader they are
 * settled, and the reader plans a fast or a holiday on a date that may be wrong.
 *
 * So a contested occasion carries a visible marker and a sentence in the reader's
 * language, next to the date rather than in a note at the bottom: "التاريخ تقديري
 * بحسب الرؤية المحلية". The date is still shown - the reader needs something to plan
 * around - but it is shown as an estimate.
 */
@Composable
fun OccasionsScreen(
    today: LocalDate = LocalDate.now(),
    onBack: () -> Unit,
) {
    val isArabic = LocalConfiguration.current.locales[0].language == "ar"
    // ONE ROW PER OCCASION, NOT ONE PER ALERT. The last ten nights are ten alerts and
    // one occasion: ten identical cards is a wall, and the reader plans against the
    // night the ten begin.
    val occasions = remember(today) {
        val all = OccasionPlanner.occasionsBetween(today, days = 400)
        val firstLastTen = all.firstOrNull { it.id.startsWith("ramadan-last-ten") }?.id
        all.filter { occasion ->
            !occasion.id.startsWith("ramadan-last-ten") || occasion.id == firstLastTen
        }
    }
    val monthsAr = androidx.compose.ui.res.stringArrayResource(R.array.hijri_months)
    val monthsEn = androidx.compose.ui.res.stringArrayResource(R.array.hijri_months_en)
    val dateFormat = remember(isArabic) {
        DateTimeFormatter.ofPattern(if (isArabic) "d MMMM yyyy" else "d MMMM yyyy", if (isArabic) Locale("ar") else Locale.ENGLISH)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            text = stringResource(R.string.occasions_title),
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.testTag("occasions-title"),
        )
        Text(
            text = stringResource(R.string.occasions_contested_note),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.testTag("occasions-contested-note"),
        )
        // THE SAME ASK, ON THE SURFACE THAT CARES ABOUT THE OTHER REMINDER KIND. An
        // occasions reader who never opens Settings had no way to learn that nothing
        // would arrive, and no way to change it.
        NotificationStateAndAsk()

        occasions.take(12).forEach { occasion ->
            val hijri = PrayerEngine.hijriOf(occasion.day)
            Card(modifier = Modifier.fillMaxWidth().testTag("occasion-${occasion.id}")) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = stringResource(
                            when {
                                occasion.id.startsWith("ramadan-last-ten") -> R.string.occasion_last_ten_title
                                occasion.id.startsWith("ramadan-begin") -> R.string.occasion_ramadan_title
                                occasion.id.startsWith("eid-fitr") -> R.string.occasion_eid_fitr_title
                                occasion.id.startsWith("eid-adha") -> R.string.occasion_eid_adha_title
                                occasion.id.startsWith("arafah") -> R.string.occasion_arafah_title
                                else -> R.string.occasion_ashura_title
                            },
                        ),
                        style = MaterialTheme.typography.titleMedium,
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = occasion.day.format(dateFormat),
                            style = MaterialTheme.typography.bodyMedium,
                        )
                        // The property access needs braces: "$hijri.day" interpolates
                        // the object and then prints ".day" as text, which is how the
                        // first still came out showing HijriDate(year=1447, ...).day.
                        Text(
                            text = hijriLabel(hijri, isArabic, monthsAr, monthsEn),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.testTag("occasion-hijri-${occasion.id}"),
                        )
                    }
                    if (occasion.contested) {
                        // Visible, next to the date, in the reader's language.
                        Text(
                            text = stringResource(R.string.occasion_contested_marker),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.tertiary,
                            modifier = Modifier.testTag("occasion-contested-${occasion.id}"),
                        )
                    }
                }
            }
        }
        TextButton(onClick = onBack, modifier = Modifier.testTag("occasions-back")) {
            Text(stringResource(R.string.back_home))
        }
    }
}

/**
 * «١ رمضان ١٤٤٧» in Arabic, "1 Ramadan 1447" in English.
 *
 * A separate function because the first still showed `HijriDate(year=1447, month=9,
 * day=1).day` in the list: `"$hijri.day"` interpolates the object and then prints
 * ".day" as text, and the picture is the only reason anyone noticed. A pure function
 * can be asserted against, so the next edit cannot quietly bring it back.
 */
internal fun hijriLabel(
    hijri: PrayerEngine.HijriDate,
    isArabic: Boolean,
    monthsAr: Array<String>,
    monthsEn: Array<String>,
): String {
    val index = (hijri.month - 1).coerceIn(0, 11)
    return if (isArabic) {
        "${com.nuraldhikr.app.mushaf.toArabicDigits(hijri.day)} ${monthsAr[index]} " +
            com.nuraldhikr.app.mushaf.toArabicDigits(hijri.year)
    } else {
        "${hijri.day} ${monthsEn[index]} ${hijri.year}"
    }
}
