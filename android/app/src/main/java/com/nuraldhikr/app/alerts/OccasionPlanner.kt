package com.nuraldhikr.app.alerts

import com.nuraldhikr.app.prayer.DaySchedule
import com.nuraldhikr.app.prayer.Prayer
import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.prayer.PrayerSchedule
import com.nuraldhikr.app.prayer.PrayerSettings
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/**
 * Islamic occasions, armed through the same alert layer as the prayers.
 *
 * Two rules decide every date here, and neither is a preference:
 *
 *  - THE NIGHT PRECEDES THE DAY. An Islamic day begins at maghrib, so the alert for
 *    a day is armed at the maghrib of the evening before, using the previous day's
 *    own maghrib time - not at midnight, and not at a fixed hour.
 *  - THE LAST TEN COME FROM THE MONTH'S LENGTH. Ramadan's last ten nights are the
 *    ten nights before its last day, and the month's length is measured by walking
 *    the calendar rather than assumed to be thirty.
 *
 * EVERY OCCASION HERE IS CONTESTED, and says so. The Hijri date is tabular; a local
 * sighting can move the first of a month a day either side. An occasion the reader
 * treats as certain when it is not is worse than an occasion they know to check, so
 * each spec carries `contested` and the surface shows it.
 */
object OccasionPlanner {

    const val HORIZON_DAYS = 400

    data class Occasion(
        val id: String,
        val titleKey: String,
        val bodyKey: String,
        /** The Islamic day being marked; the alert fires the evening before. */
        val day: LocalDate,
        val contested: Boolean = true,
    )

    /** The occasions falling between [from] and [from] + [days]. */
    fun occasionsBetween(from: LocalDate, days: Int = HORIZON_DAYS): List<Occasion> {
        val out = mutableListOf<Occasion>()
        for (offset in 0 until days) {
            val date = from.plusDays(offset.toLong())
            val hijri = PrayerEngine.hijriOf(date)
            when {
                hijri.month == 9 && hijri.day == 1 ->
                    out.add(Occasion("ramadan-begin-${hijri.year}", "occasion_ramadan_title", "occasion_ramadan_body", date))
                hijri.month == 10 && hijri.day == 1 ->
                    out.add(Occasion("eid-fitr-${hijri.year}", "occasion_eid_fitr_title", "occasion_eid_body", date))
                hijri.month == 12 && hijri.day == 9 ->
                    out.add(Occasion("arafah-${hijri.year}", "occasion_arafah_title", "occasion_arafah_body", date))
                hijri.month == 12 && hijri.day == 10 ->
                    out.add(Occasion("eid-adha-${hijri.year}", "occasion_eid_adha_title", "occasion_eid_body", date))
                hijri.month == 1 && hijri.day == 10 ->
                    out.add(Occasion("ashura-${hijri.year}", "occasion_ashura_title", "occasion_ashura_body", date))
            }
            // THE LAST TEN NIGHTS. The month's own length decides where they start.
            if (hijri.month == 9) {
                val length = PrayerEngine.hijriMonthLength(date)
                val firstOfLastTen = length - 9
                if (hijri.day >= firstOfLastTen) {
                    out.add(
                        Occasion(
                            "ramadan-last-ten-${hijri.year}-${hijri.day}",
                            "occasion_last_ten_title",
                            "occasion_last_ten_body",
                            date,
                        ),
                    )
                }
            }
        }
        return out.distinctBy { it.id }
    }

    /**
     * The alert specs for the occasions in the window, armed at the maghrib of the
     * evening before each one. No settings, no times: an occasion without a place to
     * compute maghrib from is not armed, exactly as a prayer is not.
     */
    fun plan(
        settings: PrayerSettings,
        from: Instant,
        zone: ZoneId = settings.zoneId,
        days: Int = HORIZON_DAYS,
    ): PrayerAlertPlanner.PlanResult {
        val latitude = settings.latitude
        val longitude = settings.longitude
        if (latitude == null || longitude == null) {
            return PrayerAlertPlanner.PlanResult(specs = emptyList(), needsLocation = true)
        }
        val today = LocalDate.ofInstant(from, zone)
        val specs = occasionsBetween(today, days).mapNotNull { occasion ->
            val eveningBefore = occasion.day.minusDays(1)
            val schedule: DaySchedule = PrayerSchedule.build(
                date = eveningBefore,
                zone = zone,
                latitude = latitude,
                longitude = longitude,
                methodId = settings.methodId,
                asr = settings.asr,
            )
            val at = schedule.instantOf(Prayer.Maghrib).toEpochMilli()
            if (at <= from.toEpochMilli()) return@mapNotNull null
            AlertSpec(
                id = "occasion-${occasion.id}",
                kind = AlertKind.OCCASION,
                triggerAtMillis = at,
                titleKey = occasion.titleKey,
                bodyKey = occasion.bodyKey,
                contested = occasion.contested,
            )
        }
        return PrayerAlertPlanner.PlanResult(specs = specs, needsLocation = false)
    }
}
