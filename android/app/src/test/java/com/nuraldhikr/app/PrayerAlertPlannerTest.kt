package com.nuraldhikr.app

import androidx.test.ext.junit.runners.AndroidJUnit4
import com.nuraldhikr.app.alerts.PrayerAlertPlanner
import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.prayer.PrayerSchedule
import com.nuraldhikr.app.prayer.PrayerSettings
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * The planner, against the app's own prayer engine rather than a fixture: if the
 * alert and the home screen ever disagree, this test is where it shows.
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34])
class PrayerAlertPlannerTest {

    private val zone = ZoneId.of("Africa/Cairo")
    private val alexandria = PrayerSettings(
        latitude = 31.2001,
        longitude = 29.9187,
        zone = zone.id,
        methodId = "Egyptian",
        asr = PrayerEngine.AsrSchool.Standard,
    )
    private val noon = LocalDate.of(2026, 3, 7).atTime(12, 0).atZone(zone).toInstant()

    @Test
    fun `no location plans nothing and says so`() {
        val result = PrayerAlertPlanner.plan(alexandria.copy(latitude = null, longitude = null), noon, zone)
        assertTrue(result.needsLocation)
        assertTrue("arming a guess is worse than arming nothing", result.specs.isEmpty())
    }

    @Test
    fun `seven days of the five prayers, sunrise excluded`() {
        val result = PrayerAlertPlanner.plan(alexandria, noon, zone)
        // Seven days of five prayers, less whatever has already passed today: the
        // planner arms the future, not the whole calendar.
        val today = LocalDate.ofInstant(noon, zone)
        val day = PrayerSchedule.build(today, zone, alexandria.latitude!!, alexandria.longitude!!, alexandria.methodId, alexandria.asr)
        val passedToday = listOf(
            com.nuraldhikr.app.prayer.Prayer.Fajr,
            com.nuraldhikr.app.prayer.Prayer.Dhuhr,
            com.nuraldhikr.app.prayer.Prayer.Asr,
            com.nuraldhikr.app.prayer.Prayer.Maghrib,
            com.nuraldhikr.app.prayer.Prayer.Isha,
        ).count { day.instantOf(it).toEpochMilli() <= noon.toEpochMilli() }
        assertEquals(7 * 5 - passedToday, result.specs.size)
        assertTrue(result.specs.none { it.id.endsWith("-sunrise") })
        assertTrue("every alert is in the future", result.specs.all { it.triggerAtMillis > noon.toEpochMilli() })
    }

    @Test
    fun `the alert time is the time the prayer screen shows`() {
        val result = PrayerAlertPlanner.plan(alexandria, noon, zone)
        val today = LocalDate.ofInstant(noon, zone)
        val day = PrayerSchedule.build(today, zone, alexandria.latitude!!, alexandria.longitude!!, alexandria.methodId, alexandria.asr)
        val maghrib = result.specs.first { it.id == "prayer-$today-maghrib" }
        assertEquals(day.instantOf(com.nuraldhikr.app.prayer.Prayer.Maghrib).toEpochMilli(), maghrib.triggerAtMillis)
    }

    @Test
    fun `a re-arm produces the same ids rather than a second set`() {
        val first = PrayerAlertPlanner.plan(alexandria, noon, zone).specs.map { it.id }
        val second = PrayerAlertPlanner.plan(alexandria, noon.plusSeconds(60), zone).specs.map { it.id }
        assertEquals(first, second)
        assertEquals(first.size, first.toSet().size)
    }

    @Test
    fun `the hour is on the alert in the app's own digits`() {
        val result = PrayerAlertPlanner.plan(alexandria, noon, zone)
        val spec = result.specs.first()
        assertTrue("no prayer name: ${spec.bodyArg}", spec.bodyArg.contains("الفجر") || spec.bodyArg.contains("الظهر") ||
            spec.bodyArg.contains("العصر") || spec.bodyArg.contains("المغرب") || spec.bodyArg.contains("العشاء"))
        assertTrue("no hour: ${spec.bodyArg}", spec.bodyArg.any { it in '\u0660'..'\u0669' })
    }
}
