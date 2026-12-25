package com.nuraldhikr.app.alerts

import com.nuraldhikr.app.prayer.DaySchedule
import com.nuraldhikr.app.prayer.Prayer
import com.nuraldhikr.app.prayer.PrayerSchedule
import com.nuraldhikr.app.prayer.PrayerSettings
import com.nuraldhikr.app.mushaf.toArabicDigits
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/**
 * Turns the app's own prayer times into alerts.
 *
 * THE TIMES COME FROM PrayerSchedule, the same call the home screen renders. A
 * planner that computed them a second way would give the reader two answers to
 * one question, and the alert would be the one they did not check.
 *
 * With no location there is nothing to plan: [plan] returns nothing and says so
 * through [PlanResult.needsLocation] rather than arming a guess.
 *
 * The horizon is seven days. Long enough to survive a week without opening the app,
 * short enough that a move or a method change cannot leave a stale week behind.
 */
object PrayerAlertPlanner {

    const val HORIZON_DAYS = 7
    private val HOUR_FORMAT = DateTimeFormatter.ofPattern("HH:mm")

    data class PlanResult(
        val specs: List<AlertSpec>,
        val needsLocation: Boolean,
    )

    fun plan(
        settings: PrayerSettings,
        from: Instant,
        zone: ZoneId = settings.zoneId,
    ): PlanResult {
        val latitude = settings.latitude
        val longitude = settings.longitude
        if (latitude == null || longitude == null) {
            return PlanResult(specs = emptyList(), needsLocation = true)
        }

        val today = LocalDate.ofInstant(from, zone)
        val specs = mutableListOf<AlertSpec>()
        for (offset in 0 until HORIZON_DAYS) {
            val date = today.plusDays(offset.toLong())
            val day = PrayerSchedule.build(
                date = date,
                zone = zone,
                latitude = latitude,
                longitude = longitude,
                methodId = settings.methodId,
                asr = settings.asr,
            )
            for (prayer in PRAYERS) {
                val at = day.instantOf(prayer).toEpochMilli()
                // THE OPTIONAL BEFORE-REMINDER. Zero by default: the alert is for the
                // time, and the app does not decide how early a reader wants to be
                // told. When the reader sets it, it is a second alert with its own id,
                // so a snooze or a change of mind cannot silently move the real one.
                val before = settings.beforeMinutes
                if (before > 0) {
                    val early = at - before * 60_000L
                    if (early > from.toEpochMilli()) {
                        specs.add(spec(prayer, date, early, day, before = true))
                    }
                }
                if (at <= from.toEpochMilli()) continue
                specs.add(spec(prayer, date, at, day))
            }
        }
        return PlanResult(specs = specs, needsLocation = false)
    }

    /**
     * The id is the date and the prayer, so a re-arm replaces rather than
     * duplicates: AlertStore.add replaces on the same id.
     */
    private fun spec(
        prayer: Prayer,
        date: LocalDate,
        atMillis: Long,
        day: DaySchedule,
        before: Boolean = false,
    ): AlertSpec =
        AlertSpec(
            id = if (before) "prayer-before-${date}-${prayer.id}" else "prayer-${date}-${prayer.id}",
            kind = AlertKind.PRAYER,
            triggerAtMillis = atMillis,
            titleKey = "alert_prayer_title",
            bodyKey = "alert_prayer_body",
            // The hour in front of the reader, in the app's own digits.
            bodyArg = "${prayer.arabicName} ${toArabicDigits(day.localTimeOf(prayer).format(HOUR_FORMAT))}",
        )

    /** Sunrise is in the timetable but it is not a prayer a reader is called to. */
    private val PRAYERS = listOf(
        Prayer.Fajr,
        Prayer.Dhuhr,
        Prayer.Asr,
        Prayer.Maghrib,
        Prayer.Isha,
    )
}
