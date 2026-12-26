package com.nuraldhikr.app

import com.nuraldhikr.app.prayer.Prayer
import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.prayer.PrayerSchedule
import java.time.LocalDate
import java.time.ZoneId
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Measures the window each prayer alert lives in, with the same engine the home
 * screen renders.
 *
 * The late limit in AlertScheduler is a flat 60 minutes. These measurements are
 * the evidence for what that flat number gets wrong: a window shorter than the
 * limit (Fajr at a high latitude near the solstice) delivers an alert after the
 * prayer's time has closed, and a window far longer than the limit (every other
 * prayer) drops an alert that was still useful. See docs/ALERTS.md.
 */
class PrayerWindowProbeTest {

    private val places = listOf(
        Place("Alexandria", 31.20, 29.92, "Africa/Cairo"),
        Place("Cairo", 30.04, 31.24, "Africa/Cairo"),
        Place("Istanbul", 41.01, 28.98, "Europe/Istanbul"),
        Place("London", 51.51, -0.13, "Europe/London"),
        Place("Oslo", 59.91, 10.75, "Europe/Oslo"),
    )

    private data class Place(val name: String, val lat: Double, val lon: Double, val zone: String)

    private fun windowMinutes(place: Place, date: LocalDate, from: Prayer, to: Prayer): Long {
        val day = PrayerSchedule.build(
            date, ZoneId.of(place.zone), place.lat, place.lon, "MWL", PrayerEngine.AsrSchool.Standard,
        )
        return (day.instantOf(to).toEpochMilli() - day.instantOf(from).toEpochMilli()) / 60_000L
    }

    @Test
    fun fajrWindowAcrossTheYear() {
        val year = (0..364).map { LocalDate.of(2026, 1, 1).plusDays(it.toLong()) }
        val shortest = mutableMapOf<String, Pair<Long, LocalDate>>()
        for (place in places) {
            var best = Long.MAX_VALUE to LocalDate.of(2026, 1, 1)
            for (date in year) {
                val minutes = windowMinutes(place, date, Prayer.Fajr, Prayer.Sunrise)
                if (minutes in 1 until best.first) best = minutes to date
            }
            shortest[place.name] = best
            println("PROBE ${place.name} shortest Fajr->sunrise ${best.first}m on ${best.second}")
        }

        // Alexandria, where the reader lives: the flat limit never reaches past
        // sunrise, so this defect does not touch him at home.
        val alexandria = shortest.getValue("Alexandria").first
        assertTrue("Fajr window at Alexandria is $alexandria min", alexandria > 60)

        // A high latitude near the solstice: the window is shorter than the limit,
        // so a Fajr alert 60 minutes late lands after sunrise.
        val oslo = shortest.getValue("Oslo").first
        assertTrue("Fajr window at Oslo is $oslo min, expected under the 60 minute limit", oslo < 60)
    }

    @Test
    fun otherWindowsAreFarLongerThanTheLimit() {
        val solstice = LocalDate.of(2026, 6, 21)
        val equinox = LocalDate.of(2026, 3, 20)
        for (place in places) {
            for (date in listOf(solstice, equinox)) {
                println(
                    "PROBE ${place.name} $date dhuhr->asr=${windowMinutes(place, date, Prayer.Dhuhr, Prayer.Asr)}m " +
                        "maghrib->isha=${windowMinutes(place, date, Prayer.Maghrib, Prayer.Isha)}m",
                )
            }
        }
        val alexandria = windowMinutes(places.first(), equinox, Prayer.Dhuhr, Prayer.Asr)
        assertTrue("Dhuhr window at Alexandria is $alexandria min", alexandria > 120)
    }
}
