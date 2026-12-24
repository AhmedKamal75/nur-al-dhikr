package com.nuraldhikr.app.prayer

import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZoneOffset

/** One day's computed times for one place, with the zone it was computed in. */
data class DaySchedule(
    val date: LocalDate,
    val zone: ZoneId,
    val offsetHours: Double,
    val times: PrayerEngine.Times,
) {
    /** The instant a day-relative decimal hour falls on, for this day and zone. */
    fun instantOf(hours: Double): Instant {
        val midnight = date.atStartOfDay().toInstant(ZoneOffset.ofTotalSeconds((offsetHours * 3600).toInt()))
        return midnight.plusSeconds((hours * 3600).toLong())
    }

    fun instantOf(prayer: Prayer): Instant = instantOf(hoursOf(prayer))

    fun hoursOf(prayer: Prayer): Double = when (prayer) {
        Prayer.Fajr -> times.fajr
        Prayer.Sunrise -> times.sunrise
        Prayer.Dhuhr -> times.dhuhr
        Prayer.Asr -> times.asr
        Prayer.Maghrib -> times.maghrib
        Prayer.Isha -> times.isha
    }

    fun localTimeOf(prayer: Prayer): LocalTime {
        val instant = instantOf(prayer)
        return instant.atZone(zone).toLocalTime()
    }
}

enum class Prayer(val id: String, val arabicName: String, val englishName: String) {
    Fajr("fajr", "الفجر", "Fajr"),
    Sunrise("sunrise", "الشروق", "Sunrise"),
    Dhuhr("dhuhr", "الظهر", "Dhuhr"),
    Asr("asr", "العصر", "Asr"),
    Maghrib("maghrib", "المغرب", "Maghrib"),
    Isha("isha", "العشاء", "Isha"),
}

/** The prayer being waited for, and how long is left. */
data class NextPrayer(
    val prayer: Prayer,
    val at: Instant,
    val remaining: Duration,
)

/**
 * Picks the next prayer from a clock reading.
 *
 * Sunrise is in the list because it is the boundary of Fajr's window and the
 * web app's timetable shows it, but it is not a prayer a reader waits for: the
 * countdown skips it and lands on Dhuhr instead.
 */
object PrayerSchedule {

    fun next(now: Instant, today: DaySchedule, tomorrow: DaySchedule): NextPrayer {
        val order = listOf(Prayer.Fajr, Prayer.Sunrise, Prayer.Dhuhr, Prayer.Asr, Prayer.Maghrib, Prayer.Isha)
        for (prayer in order) {
            val at = today.instantOf(prayer)
            if (at.isAfter(now)) {
                return NextPrayer(countable(prayer), at, Duration.between(now, at))
            }
        }
        val fajrTomorrow = tomorrow.instantOf(Prayer.Fajr)
        return NextPrayer(Prayer.Fajr, fajrTomorrow, Duration.between(now, fajrTomorrow))
    }

    private fun countable(prayer: Prayer): Prayer = prayer

    fun build(
        date: LocalDate,
        zone: ZoneId,
        latitude: Double,
        longitude: Double,
        methodId: String,
        asr: PrayerEngine.AsrSchool,
    ): DaySchedule {
        val offset = zone.rules.getOffset(date.atTime(12, 0)).totalSeconds / 3600.0
        return DaySchedule(
            date = date,
            zone = zone,
            offsetHours = offset,
            times = PrayerEngine.calculateTimes(date, latitude, longitude, offset, methodId, asr),
        )
    }
}
