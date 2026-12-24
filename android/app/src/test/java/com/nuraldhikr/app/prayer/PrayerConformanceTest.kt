package com.nuraldhikr.app.prayer

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.ZoneId

/**
 * The conformance gate between the two prayer engines.
 *
 * `prayer-conformance.json` is generated from the web app's own engine
 * (`js/domain/prayer.js`) over a grid of 10 cities, 12 dates, 7 methods and
 * both asr schools, with the UTC offset resolved per date from the IANA zone.
 * Every case is re-run here through the Kotlin engine; a difference of more
 * than a millionth of an hour fails the build.
 *
 * This is the test the review asked for, and it is only worth anything if it
 * can fail: the companion test [deliberateMutationIsCaught] proves that a
 * single changed rule turns it red.
 */
class PrayerConformanceTest {

    private fun loadCases(): List<JSONObject> {
        // One copy of the fixture, generated into android/fixtures/ by
        // tools/generate-prayer-fixtures.mjs. The classpath fallback exists only
        // so a differently-rooted test runner still finds it.
        val text = listOf("../fixtures/prayer-conformance.json", "fixtures/prayer-conformance.json")
            .map { java.io.File(it) }
            .firstOrNull { it.exists() }
            ?.readText()
            ?: javaClass.classLoader!!.getResourceAsStream("prayer-conformance.json")
                ?.bufferedReader()?.readText()
            ?: error("prayer-conformance.json not found next to the module or on the classpath")
        val root = JSONObject(text)
        val array = root.getJSONArray("cases")
        return (0 until array.length()).map { array.getJSONObject(it) }
    }

    private fun run(cases: List<JSONObject>): List<String> {
        val failures = mutableListOf<String>()
        for (case in cases) {
            val date = LocalDate.parse(case.getString("date"))
            val times = PrayerEngine.calculateTimes(
                date = date,
                latitude = case.getDouble("lat"),
                longitude = case.getDouble("lon"),
                timezoneOffsetHours = case.getDouble("offsetHours"),
                methodId = case.getString("method"),
                asr = PrayerEngine.AsrSchool.valueOf(case.getString("asr")),
            )
            val expected = mapOf(
                "fajr" to case.getDouble("fajr"),
                "sunrise" to case.getDouble("sunrise"),
                "dhuhr" to case.getDouble("dhuhr"),
                "asr" to case.getDouble("asr_time"),
                "maghrib" to case.getDouble("maghrib"),
                "isha" to case.getDouble("isha"),
            )
            val actual = mapOf(
                "fajr" to times.fajr,
                "sunrise" to times.sunrise,
                "dhuhr" to times.dhuhr,
                "asr" to times.asr,
                "maghrib" to times.maghrib,
                "isha" to times.isha,
            )
            for ((name, want) in expected) {
                val got = actual.getValue(name)
                if (kotlin.math.abs(got - want) > 1e-6) {
                    failures += "${case.getString("city")} ${case.getString("date")} " +
                        "${case.getString("method")}/${case.getString("asr")} " +
                        "$name expected $want got $got"
                }
            }
        }
        return failures
    }

    @Test
    fun everyFixtureCaseMatchesTheWebEngine() {
        val cases = loadCases()
        assertTrue("fixture set is empty", cases.size > 1000)
        val failures = run(cases)
        assertTrue(
            "engine disagrees with the web engine in ${failures.size} places, first few:\n" +
                failures.take(10).joinToString("\n"),
            failures.isEmpty(),
        )
    }

    /**
     * The offset contract: the app must ask the zone for the offset on the
     * prayer's own date. Cairo 2026 moves on 24 April and 29 October, so the
     * same wall-clock instant is +2 on one day and +3 the next.
     */
    @Test
    fun cairoDstIsResolvedPerDate() {
        val cairo = ZoneId.of("Africa/Cairo")
        val dayBefore = LocalDate.of(2026, 4, 23)
        val dayOf = LocalDate.of(2026, 4, 24)
        val before = PrayerEngine.calculate(dayBefore, 31.2001, 29.9187, cairo, "Egyptian")
        val after = PrayerEngine.calculate(dayOf, 31.2001, 29.9187, cairo, "Egyptian")

        val beforeOffset = cairo.rules.getOffset(dayBefore.atTime(12, 0)).totalSeconds
        val afterOffset = cairo.rules.getOffset(dayOf.atTime(12, 0)).totalSeconds
        assertEquals("the two dates must sit on different sides of the transition", 7200, beforeOffset)
        assertEquals(10800, afterOffset)

        // The wall clock does move by an hour at the transition - that is what a
        // transition is. The claim to test is about the INSTANT of prayer: the
        // sun reaches the Fajr angle roughly a minute later each day, so the UTC
        // instant must move by a minute or two, not by sixty. A cached offset
        // would move it by exactly one hour.
        // Build the instant from the same offset the engine resolved, so this
        // measures the engine's output and not java.time's midnight-edge rules.
        fun fajrInstant(date: LocalDate, hours: Double): java.time.Instant {
            val offset = cairo.rules.getOffset(date.atTime(12, 0))
            return date.atStartOfDay().toInstant(offset).plusSeconds((hours * 3600).toLong())
        }
        val beforeInstant = fajrInstant(dayBefore, before.fajr)
        val afterInstant = fajrInstant(dayOf, after.fajr)
        val driftMinutes = java.time.Duration.between(beforeInstant, afterInstant).toMinutes() - 1440
        assertTrue(
            "Fajr's UTC time of day moved $driftMinutes minutes across the DST transition; " +
                "the sun moves it a minute or two, a cached offset moves it sixty",
            driftMinutes in -4..4,
        )
    }

    /**
     * Proves the fixture set can fail. The engine is re-run with one rule
     * broken - the Egyptian authority's Fajr angle replaced by ISNA's - and the
     * comparison must report differences rather than pass.
     */
    @Test
    fun deliberateMutationIsCaught() {
        val cases = loadCases().filter { it.getString("method") == "Egyptian" }.take(20)
        val mutated = cases.map { case ->
            val broken = PrayerEngine.calculateTimes(
                date = LocalDate.parse(case.getString("date")),
                latitude = case.getDouble("lat"),
                longitude = case.getDouble("lon"),
                timezoneOffsetHours = case.getDouble("offsetHours"),
                // 15° instead of the Egyptian authority's 19.5°: a wrong convention.
                methodId = "ISNA",
                asr = PrayerEngine.AsrSchool.valueOf(case.getString("asr")),
            )
            case.getString("city") to kotlin.math.abs(broken.fajr - case.getDouble("fajr"))
        }
        assertTrue(
            "a deliberately wrong Fajr angle produced no difference: the fixtures cannot fail",
            mutated.any { it.second > 1e-3 },
        )
    }
}
