package com.nuraldhikr.app.prayer

import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.tan

/**
 * Prayer times, computed on the device, offline.
 *
 * This is a faithful port of the web app's engine (`js/domain/prayer.js`), and
 * the web engine is the source of truth: `PrayerConformanceTest` runs every
 * case in `src/test/resources/prayer-conformance.json`, which is generated from
 * that engine and checked in. If the two ever disagree, the test fails.
 *
 * One deliberate difference, and it is the reason the review flagged this file:
 * the web engine takes a fixed `timezoneOffsetHours` from its caller. On a phone
 * that number can be cached across a DST transition and be wrong by an hour for
 * months. [calculate] therefore resolves the offset from the zone's own rules for
 * the specific prayer date, every time. [calculateTimes] keeps the offset
 * parameter so the conformance test can compare like with like.
 *
 * Times are decimal hours since midnight of the computation date, day-relative
 * and unwrapped into [-24, 48), exactly as the web engine returns them.
 */
object PrayerEngine {

    private const val D2R = Math.PI / 180.0
    private const val R2D = 180.0 / Math.PI

    enum class AsrSchool(val factor: Double) { Standard(1.0), Hanafi(2.0) }

    /**
     * Calculation conventions. Angles and intervals are the web engine's own
     * table; `source` names the convention institution and `verified` says
     * whether an official publication of it has been confirmed. Nothing here is
     * verified, matching the web app's provenance: these are conventions, and
     * the reader must be able to see and change the choice.
     */
    data class Method(
        val id: String,
        val displayName: String,
        val fajrAngle: Double?,
        val ishaAngle: Double?,
        val ishaMinutesAfterMaghrib: Double? = null,
        val ishaMinutesAfterMaghribRamadan: Double? = null,
        val maghribAngle: Double? = null,
        val maghribMinutes: Double? = null,
        val dhuhrMinutes: Double? = null,
        val moonsighting: Boolean = false,
        val sourceBody: String,
        val sourceDocument: String,
        val verified: Boolean = false,
    )

    val methods: List<Method> = listOf(
        Method(
            id = "MWL",
            displayName = "Muslim World League",
            fajrAngle = 18.0,
            ishaAngle = 17.0,
            sourceBody = "Muslim World League",
            sourceDocument = "Fajr 18°, Isha 17° convention",
        ),
        Method(
            id = "ISNA",
            displayName = "Islamic Society of North America",
            fajrAngle = 15.0,
            ishaAngle = 15.0,
            sourceBody = "Islamic Society of North America",
            sourceDocument = "Fajr 15°, Isha 15° convention",
        ),
        Method(
            id = "Egyptian",
            displayName = "Egyptian General Authority of Survey",
            fajrAngle = 19.5,
            ishaAngle = 17.5,
            sourceBody = "Egyptian General Authority of Survey",
            sourceDocument = "Fajr 19.5°, Isha 17.5° convention",
        ),
        Method(
            id = "Karachi",
            displayName = "University of Islamic Sciences, Karachi",
            fajrAngle = 18.0,
            ishaAngle = 18.0,
            sourceBody = "University of Islamic Sciences, Karachi",
            sourceDocument = "Fajr 18°, Isha 18° convention",
        ),
        Method(
            id = "UmmAlQura",
            displayName = "Umm al-Qura, Makkah",
            fajrAngle = 18.5,
            ishaAngle = null,
            ishaMinutesAfterMaghrib = 90.0,
            ishaMinutesAfterMaghribRamadan = 120.0,
            sourceBody = "Umm al-Qura Calendar, Makkah",
            sourceDocument = "Fajr 18.5°; Isha 90 minutes after Maghrib (120 in Ramadan)",
        ),
        Method(
            id = "Tehran",
            displayName = "Institute of Geophysics, University of Tehran",
            fajrAngle = 17.7,
            ishaAngle = 14.0,
            maghribAngle = 4.5,
            sourceBody = "Institute of Geophysics, University of Tehran",
            sourceDocument = "Fajr 17.7°, Isha 14°, Maghrib 4.5° convention",
        ),
        Method(
            id = "MoonsightingCommittee",
            displayName = "Moonsighting Committee",
            fajrAngle = 18.0,
            ishaAngle = 18.0,
            dhuhrMinutes = 5.0,
            maghribMinutes = 3.0,
            moonsighting = true,
            sourceBody = "Moonsighting Committee, Khalid Shaukat",
            sourceDocument =
                "Fajr 18° and Isha 18° compared against a latitude- and season-dependent value: " +
                    "later Fajr, earlier Isha; one seventh of the night between 55° and 60°; " +
                    "Maghrib +3, Dhuhr +5. Rule: moonsighting.com/how-we.html",
            verified = true,
        ),
        Method(
            id = "Canada",
            displayName = "Canada (13°/13°)",
            fajrAngle = 13.0,
            ishaAngle = 13.0,
            sourceBody = "Canadian convention",
            sourceDocument = "Fajr 13°, Isha 13° as researched in the country table",
        ),
        Method(
            id = "France",
            displayName = "France (12°/12°)",
            fajrAngle = 12.0,
            ishaAngle = 12.0,
            sourceBody = "French convention",
            sourceDocument = "Fajr 12°, Isha 12° as researched in the country table",
        ),
        Method(
            id = "Indonesia",
            displayName = "Indonesia (20°/18°)",
            fajrAngle = 20.0,
            ishaAngle = 18.0,
            sourceBody = "Indonesian convention",
            sourceDocument = "Fajr 20°, Isha 18° as researched in the country table",
        ),
    )

    data class Times(
        val fajr: Double,
        val sunrise: Double,
        val dhuhr: Double,
        val asr: Double,
        val maghrib: Double,
        val isha: Double,
        /** True where the sun never reaches that time's defining angle today. */
        val unreachable: Map<String, Boolean>,
    )

    /**
     * The public entry point for the app: resolves the UTC offset for THIS date
     * from the zone rules, so a DST transition cannot leave a stale offset
     * behind. Cairo moves twice a year; this is the line that makes the app
     * follow it.
     */
    fun calculate(
        date: LocalDate,
        latitude: Double,
        longitude: Double,
        zone: ZoneId,
        methodId: String = "MWL",
        asr: AsrSchool = AsrSchool.Standard,
    ): Times {
        val offsetHours = zone.rules.getOffset(date.atTime(12, 0)).totalSeconds / 3600.0
        return calculateTimes(date, latitude, longitude, offsetHours, methodId, asr)
    }

    fun calculateTimes(
        date: LocalDate,
        latitude: Double,
        longitude: Double,
        timezoneOffsetHours: Double,
        methodId: String,
        asr: AsrSchool,
    ): Times {
        val jd = julianDay(date.year, date.monthValue, date.dayOfMonth) - longitude / (15 * 24)
        val equation = sunPosition(jd).second
        val transit = 12 + timezoneOffsetHours - longitude / 15 - equation

        val cfg = methods.firstOrNull { it.id == methodId } ?: methods.first()

        val fajrR = sunAngleTime(cfg.fajrAngle ?: 18.0, jd, latitude, -1, transit)
        val sunriseR = sunAngleTime(0.833, jd, latitude, -1, transit)
        val dhuhr = transit + (cfg.dhuhrMinutes?.div(60.0) ?: (1.0 / 120.0))
        val asrT = asrTime(asr.factor, jd, latitude, transit)
        val maghribBase = sunAngleTime(cfg.maghribAngle ?: 0.833, jd, latitude, 1, transit)
        val maghribR = if (cfg.maghribMinutes != null) {
            AngleTime(maghribBase.time + cfg.maghribMinutes / 60.0, maghribBase.unreachable)
        } else {
            maghribBase
        }

        val ishaMinutes = if (cfg.ishaMinutesAfterMaghribRamadan != null && isRamadanDate(date)) {
            cfg.ishaMinutesAfterMaghribRamadan
        } else {
            cfg.ishaMinutesAfterMaghrib
        }
        val ishaR = if (cfg.ishaAngle == null && ishaMinutes != null) {
            AngleTime(maghribR.time + ishaMinutes / 60.0, maghribR.unreachable)
        } else {
            sunAngleTime(cfg.ishaAngle ?: 17.0, jd, latitude, 1, transit)
        }

        val nightLength = max(0.0, 24 - (maghribBase.time - sunriseR.time))
        val seventh = nightLength / 7

        var fajr = if (fajrR.unreachable) sunriseR.time - seventh else fajrR.time
        var isha = if (ishaR.unreachable) maghribR.time + seventh else ishaR.time

        if (cfg.moonsighting) {
            val seasonalFajr = seasonalMinutes(latitude, date, "fajr") / 60.0
            val seasonalIsha = seasonalMinutes(latitude, date, "general") / 60.0
            val absLat = abs(latitude)
            val fajrAngle = if (fajrR.unreachable) Double.NEGATIVE_INFINITY else fajrR.time
            val ishaAngle = if (ishaR.unreachable) Double.POSITIVE_INFINITY else ishaR.time
            if (absLat < 55) {
                fajr = max(fajrAngle, sunriseR.time - seasonalFajr)
                isha = min(ishaAngle, maghribBase.time + seasonalIsha)
            } else {
                fajr = max(sunriseR.time - seasonalFajr, sunriseR.time - seventh)
                isha = min(maghribBase.time + seasonalIsha, maghribBase.time + seventh)
            }
        }

        return Times(
            fajr = fajr,
            sunrise = sunriseR.time,
            dhuhr = dhuhr,
            asr = asrT.time,
            maghrib = maghribR.time,
            isha = isha,
            unreachable = mapOf(
                "fajr" to fajrR.unreachable,
                "sunrise" to sunriseR.unreachable,
                "asr" to asrT.unreachable,
                "maghrib" to maghribR.unreachable,
                "isha" to ishaR.unreachable,
            ),
        )
    }

    // ---- astronomy -------------------------------------------------------

    private data class AngleTime(val time: Double, val unreachable: Boolean)

    private fun sinD(d: Double) = kotlin.math.sin(d * D2R)
    private fun cosD(d: Double) = kotlin.math.cos(d * D2R)
    private fun tanD(d: Double) = kotlin.math.tan(d * D2R)
    private fun arcsin(x: Double) = asin(x) * R2D
    private fun arccos(x: Double) = acos(x) * R2D
    private fun arctan2(y: Double, x: Double) = atan2(y, x) * R2D
    private fun arccot(x: Double) = arctan2(1.0, x)

    private fun fixHour(h: Double): Double {
        val x = h % 24
        return if (x < 0) x + 24 else x
    }

    private fun fixHour360(v: Double): Double {
        val x = v % 360
        return if (x < 0) x + 360 else x
    }

    /** Julian Day Number at Greenwich noon for a Gregorian date. */
    private fun julianDay(yearIn: Int, monthIn: Int, day: Int): Double {
        var year = yearIn
        var month = monthIn
        if (month <= 2) {
            year -= 1
            month += 12
        }
        val a = floor(year / 100.0)
        val b = 2 - a + floor(a / 4)
        return floor(365.25 * (year + 4716)) + floor(30.6001 * (month + 1)) + day + b - 1524.5
    }

    /** Sun's declination (degrees) and equation of time (hours). */
    private fun sunPosition(jd: Double): Pair<Double, Double> {
        val d = jd - 2451545.0
        val g = fixHour360(357.529 + 0.98560028 * d)
        val q = fixHour360(280.459 + 0.98564736 * d)
        val l = fixHour360(q + 1.915 * sinD(g) + 0.02 * sinD(2 * g))
        val e = 23.439 - 0.00000036 * d
        val ra = fixHour(arctan2(cosD(e) * sinD(l), cosD(l)) / 15)
        val eqt = q / 15 - ra
        val decl = arcsin(sinD(e) * sinD(l))
        return decl to eqt
    }

    private fun sunAngleTime(
        angle: Double,
        jd: Double,
        lat: Double,
        dir: Int,
        transit: Double,
    ): AngleTime {
        val declination = sunPosition(jd).first
        val num = -sinD(angle) - sinD(declination) * sinD(lat)
        val den = cosD(declination) * cosD(lat)
        val rawRatio = num / den
        val unreachable = rawRatio < -1 || rawRatio > 1 || rawRatio.isNaN() || rawRatio.isInfinite()
        val ratio = max(-1.0, min(1.0, rawRatio))
        val t = (1.0 / 15) * arccos(ratio)
        return AngleTime(transit + dir * t, unreachable)
    }

    private fun asrTime(factor: Double, jd: Double, lat: Double, transit: Double): AngleTime {
        val declination = sunPosition(jd).first
        val angle = -arccot(factor + tanD(abs(lat - declination)))
        return sunAngleTime(angle, jd, lat, 1, transit)
    }

    /**
     * The Moonsighting Committee's seasonal term, in minutes. The coefficients
     * are the web engine's (themselves adhan-js's), and the web app's fixture
     * against the authority's published timetable is what guards them.
     */
    internal fun seasonalMinutes(latitude: Double, date: LocalDate, quantity: String): Int {
        val l = abs(latitude) / 55
        val anchors = when (quantity) {
            "fajr" -> doubleArrayOf(75 + 28.65 * l, 75 + 19.44 * l, 75 + 32.74 * l, 75 + 48.1 * l)
            "abyad" -> doubleArrayOf(75 + 25.6 * l, 75 + 7.16 * l, 75 + 36.84 * l, 75 + 81.84 * l)
            "ahmer" -> doubleArrayOf(62 + 17.4 * l, 62 - 7.16 * l, 62 + 5.12 * l, 62 + 19.44 * l)
            else -> doubleArrayOf(75 + 25.6 * l, 75 + 2.05 * l, 75 - 9.21 * l, 75 + 6.14 * l)
        }
        val (a, b, c, d) = anchors.toList()
        val year = date.year
        val leap = (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
        val daysInYear = if (leap) 366 else 365
        val start = LocalDate.of(year, 1, 1).toEpochDay()
        val dayOfYear = (date.toEpochDay() - start).toInt() + 1
        var north = dayOfYear + 10
        if (north >= daysInYear) north -= daysInYear
        var south = dayOfYear - (if (leap) 173 else 172)
        if (south < 0) south += daysInYear
        val dyy = if (latitude >= 0) north else south
        val minutes = when {
            dyy < 91 -> a + ((b - a) / 91) * dyy
            dyy < 137 -> b + ((c - b) / 46) * (dyy - 91)
            dyy < 183 -> c + ((d - c) / 46) * (dyy - 137)
            dyy < 229 -> d + ((c - d) / 46) * (dyy - 183)
            dyy < 275 -> c + ((b - c) / 46) * (dyy - 229)
            else -> b + ((a - b) / 91) * (dyy - 275)
        }
        return Math.round(minutes).toInt()
    }

    // ---- Hijri (tabular, matching the web app's calendar.js) --------------

    private fun gregorianToJdn(year: Int, month: Int, day: Int): Int {
        val a = floor((14 - month) / 12.0).toInt()
        val y = year + 4800 - a
        val m = month + 12 * a - 3
        return day + floor((153 * m + 2) / 5.0).toInt() + 365 * y + floor(y / 4.0).toInt() -
            floor(y / 100.0).toInt() + floor(y / 400.0).toInt() - 32045
    }

    data class HijriDate(val year: Int, val month: Int, val day: Int)

    private fun jdnToHijri(jdn: Int): HijriDate {
        var l = jdn - 1948440 + 10632
        val n = floor((l - 1) / 10631.0).toInt()
        l = l - 10631 * n + 354
        val j = floor((10985 - l) / 5316.0).toInt() * floor((50 * l) / 17719.0).toInt() +
            floor(l / 5670.0).toInt() * floor((43 * l) / 15238.0).toInt()
        l = l - floor((30 - j) / 15.0).toInt() * floor((17719 * j) / 50.0).toInt() -
            floor(j / 16.0).toInt() * floor((15238 * j) / 43.0).toInt() + 29
        val month = floor((24 * l) / 709.0).toInt()
        val day = l - floor((709 * month) / 24.0).toInt()
        val year = 30 * n + j - 30
        return HijriDate(year, month, day)
    }

    internal fun isRamadanDate(date: LocalDate): Boolean = hijriOf(date).month == 9

    /**
     * The Hijri date, tabular, the same arithmetic the web app's calendar.js uses.
     *
     * Tabular, not observed: a local sighting can put the first of a month a day
     * either side of this, which is why every occasion built from it is marked
     * contested rather than presented as a settled date.
     */
    fun hijriOf(date: LocalDate): HijriDate =
        jdnToHijri(gregorianToJdn(date.year, date.monthValue, date.dayOfMonth))

    /** How long this Hijri month is, measured by walking to the next one. */
    fun hijriMonthLength(date: LocalDate): Int {
        val here = hijriOf(date)
        var length = 0
        // The month's first day is (day - 1) days back from here, not the first of
        // the Gregorian month: the two calendars do not line up.
        var cursor = date.minusDays((here.day - 1).toLong())
        // Start from the month's first day and count until the month changes.
        var day = 1
        while (true) {
            val next = cursor.plusDays(1)
            val h = hijriOf(next)
            if (h.month != here.month || h.year != here.year) return day
            cursor = next
            day++
            if (day > 31) return 30
        }
    }
}
