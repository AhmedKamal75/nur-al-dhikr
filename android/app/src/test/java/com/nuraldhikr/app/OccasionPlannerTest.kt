package com.nuraldhikr.app

import androidx.test.ext.junit.runners.AndroidJUnit4
import com.nuraldhikr.app.alerts.OccasionPlanner
import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.prayer.PrayerSchedule
import com.nuraldhikr.app.prayer.PrayerSettings
import java.time.LocalDate
import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * The two rules, checked against the calendar rather than against the code's intent:
 * the night precedes the day, and the last ten come from the month's own length.
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34])
class OccasionPlannerTest {

    private val zone = ZoneId.of("Africa/Cairo")
    private val settings = PrayerSettings(31.2001, 29.9187, zone.id, "Egyptian", PrayerEngine.AsrSchool.Standard)

    @Test
    fun `the last ten nights come from the month's length`() {
        // 1447 AH, by the app's own calendar: find Ramadan's first day, then check
        // that the ten nights start at (length - 9) and not at a hard-coded 21.
        val ramadanStart = generateSequence(LocalDate.of(2026, 1, 1)) { it.plusDays(1) }
            .take(800)
            .first { PrayerEngine.hijriOf(it).let { h -> h.month == 9 && h.day == 1 } }
        val length = PrayerEngine.hijriMonthLength(ramadanStart)
        val lastTen = OccasionPlanner.occasionsBetween(ramadanStart, length)
            .filter { it.id.startsWith("ramadan-last-ten") }
        assertEquals(10, lastTen.size)
        assertEquals(ramadanStart.plusDays((length - 10).toLong()), lastTen.first().day)
        assertEquals(ramadanStart.plusDays((length - 1).toLong()), lastTen.last().day)
    }

    @Test
    fun `the night precedes the day`() {
        val from = LocalDate.of(2026, 1, 1).atStartOfDay(zone).toInstant()
        val specs = OccasionPlanner.plan(settings, from, zone, days = 800).specs
        val arafah = specs.first { it.id.contains("arafah") }
        // The day the occasion marks is the day after the evening it is announced on.
        val hijri = PrayerEngine.hijriOf(
            LocalDate.ofInstant(java.time.Instant.ofEpochMilli(arafah.triggerAtMillis), zone),
        )
        // Announced at maghrib on the 8th, i.e. the day that has just ended is the 8th.
        assertEquals(8, hijri.day)
        assertEquals(12, hijri.month)
    }

    @Test
    fun `every occasion is marked contested`() {
        val from = LocalDate.of(2026, 1, 1).atStartOfDay(zone).toInstant()
        val specs = OccasionPlanner.plan(settings, from, zone, days = 800).specs
        assertTrue("no occasions in the window", specs.isNotEmpty())
        assertTrue("an occasion presented as settled", specs.all { it.contested })
        assertTrue(specs.all { it.kind == com.nuraldhikr.app.alerts.AlertKind.OCCASION })
    }

    @Test
    fun `the list starts today, not at the year's first occasion`() {
        // THE FAILURE THIS CATCHES: a screen that opens on days already past. The
        // planner is asked from a date and must not hand back anything before it.
        val ramadan1447 = LocalDate.of(2026, 2, 18)
        val before = OccasionPlanner.occasionsBetween(ramadan1447.minusDays(1), days = 30)
        assertTrue(
            "the day before Ramadan does not list it",
            before.any { it.id.startsWith("ramadan-begin") && it.day == ramadan1447 },
        )

        val after = OccasionPlanner.occasionsBetween(ramadan1447.plusDays(1), days = 30)
        assertTrue(
            "the day after Ramadan still lists it: " + after.map { it.id },
            after.none { it.id.startsWith("ramadan-begin") },
        )
        assertTrue("nothing before the asked date", after.all { it.day >= ramadan1447.plusDays(1) })
    }

    @Test
    fun `the list tonight contains no occasion already gone`() {
        val tonight = LocalDate.of(2026, 12, 25)
        val occasions = OccasionPlanner.occasionsBetween(tonight, days = 400)
        assertTrue("no occasions in the next 400 days", occasions.isNotEmpty())
        assertTrue(
            "occasions before today: " + occasions.filter { it.day < tonight }.map { it.id },
            occasions.none { it.day < tonight },
        )
    }

    @Test
    fun `no place means no occasions`() {
        val plan = OccasionPlanner.plan(settings.copy(latitude = null, longitude = null), java.time.Instant.now(), zone)
        assertTrue(plan.needsLocation)
        assertTrue(plan.specs.isEmpty())
    }
}
