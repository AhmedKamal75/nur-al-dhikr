package com.nuraldhikr.app.prayer

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

class PrayerScheduleTest {

    private val cairo = ZoneId.of("Africa/Cairo")

    private fun schedule(date: LocalDate) = PrayerSchedule.build(
        date = date,
        zone = cairo,
        latitude = 31.2001,
        longitude = 29.9187,
        methodId = "Egyptian",
        asr = PrayerEngine.AsrSchool.Standard,
    )

    @Test
    fun nextPrayerIsTheFirstOneStillAhead() {
        val today = schedule(LocalDate.of(2026, 12, 24))
        val tomorrow = schedule(LocalDate.of(2026, 12, 25))

        // A clock reading between Dhuhr and Asr must land on Asr.
        val between = today.instantOf(Prayer.Dhuhr).plusSeconds(600)
        val next = PrayerSchedule.next(between, today, tomorrow)
        assertEquals(Prayer.Asr, next.prayer)
        assertTrue(next.remaining.toMinutes() > 0)
        assertEquals(today.instantOf(Prayer.Asr), next.at)
    }

    @Test
    fun afterIshaTheNextPrayerIsTomorrowsFajr() {
        val today = schedule(LocalDate.of(2026, 12, 24))
        val tomorrow = schedule(LocalDate.of(2026, 12, 25))

        val afterIsha = today.instantOf(Prayer.Isha).plusSeconds(60)
        val next = PrayerSchedule.next(afterIsha, today, tomorrow)
        assertEquals(Prayer.Fajr, next.prayer)
        assertEquals(tomorrow.instantOf(Prayer.Fajr), next.at)
        assertTrue("the wait must be hours, not negative", next.remaining.toHours() in 1..20)
    }

    @Test
    fun theCountdownMatchesTheSchedule() {
        val today = schedule(LocalDate.of(2026, 12, 24))
        val tomorrow = schedule(LocalDate.of(2026, 12, 25))
        val now = Instant.parse("2026-12-24T10:00:00Z") // 12:00 in Cairo
        val next = PrayerSchedule.next(now, today, tomorrow)
        val expected = java.time.Duration.between(now, today.instantOf(Prayer.Dhuhr))
        assertTrue(
            "countdown must be the time to the scheduled instant",
            kotlin.math.abs(next.remaining.seconds - expected.seconds) <= 60,
        )
    }

    @Test
    fun aStaleScheduleFromYesterdayRollsForwardInsteadOfCountingDownToAPastPrayer() {
        // The reader backgrounds the app before midnight and returns at 01:00 the
        // next day. The schedules handed in are yesterday's and today's, which is
        // what a cached composition would still hold.
        val yesterday = schedule(LocalDate.of(2026, 12, 24))
        val today = schedule(LocalDate.of(2026, 12, 25))
        val now = java.time.ZonedDateTime.of(2026, 12, 25, 1, 0, 0, 0, cairo).toInstant()

        val next = PrayerSchedule.next(now, yesterday, today)
        assertEquals(Prayer.Fajr, next.prayer)
        assertEquals(today.instantOf(Prayer.Fajr), next.at)
        assertTrue("must not be counting to a past prayer", next.remaining.toMinutes() > 0)
    }

    @Test
    fun anHourInTheBackgroundMovesTheCountdownToTheNextPrayer() {
        val today = schedule(LocalDate.of(2026, 12, 24))
        val tomorrow = schedule(LocalDate.of(2026, 12, 25))
        val beforeAsr = today.instantOf(Prayer.Asr).minusSeconds(1800)
        val anHourLater = beforeAsr.plusSeconds(3600)

        assertEquals(Prayer.Asr, PrayerSchedule.next(beforeAsr, today, tomorrow).prayer)
        assertEquals(
            "after Asr passes the countdown must be on Maghrib, not a negative clock on Asr",
            Prayer.Maghrib,
            PrayerSchedule.next(anHourLater, today, tomorrow).prayer,
        )
    }
}
