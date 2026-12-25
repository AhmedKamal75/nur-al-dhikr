package com.nuraldhikr.app.prayer

import android.content.Context
import java.time.ZoneId

/**
 * Where and how the app computes prayer times, as the reader set it.
 *
 * THE LOCATION IS NULLABLE ON PURPOSE. Until the reader chooses a place there is
 * no honest time to compute, and an alert for a city they never picked is worse
 * than no alert: it is wrong and it looks authoritative. A null here means the
 * alert layer arms nothing and the screen says why.
 *
 * This is the only place the alert layer reads location and method from, so a
 * change here is the one path that has to re-arm everything.
 */
data class PrayerSettings(
    val latitude: Double?,
    val longitude: Double?,
    val zone: String,
    val methodId: String,
    val asr: PrayerEngine.AsrSchool,
    /** The chosen city's name, when the reader picked one; null for the device. */
    val placeName: String? = null,
    /**
     * Minutes before the time for an optional preparation reminder. ZERO BY DEFAULT:
     * the alert is for the time, and the app does not decide how early a reader wants
     * to be told.
     */
    val beforeMinutes: Int = 0,
) {
    val isSet: Boolean get() = latitude != null && longitude != null
    val zoneId: ZoneId get() = runCatching { ZoneId.of(zone) }.getOrDefault(ZoneId.systemDefault())

    companion object {
        private const val PREFS = "nur-prayer"
        private const val KEY_LAT = "latitude"
        private const val KEY_LON = "longitude"
        private const val KEY_ZONE = "zone"
        private const val KEY_METHOD = "method"
        private const val KEY_ASR = "asr"
        private const val KEY_PLACE = "place_name"
        private const val KEY_BEFORE = "before_minutes"

        fun load(context: Context): PrayerSettings {
            val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val hasLat = prefs.contains(KEY_LAT)
            val hasLon = prefs.contains(KEY_LON)
            return PrayerSettings(
                latitude = if (hasLat && hasLon) prefs.getFloat(KEY_LAT, 0f).toDouble() else null,
                longitude = if (hasLat && hasLon) prefs.getFloat(KEY_LON, 0f).toDouble() else null,
                zone = prefs.getString(KEY_ZONE, null) ?: ZoneId.systemDefault().id,
                methodId = prefs.getString(KEY_METHOD, null) ?: "MWL",
                asr = runCatching {
                    PrayerEngine.AsrSchool.valueOf(prefs.getString(KEY_ASR, null) ?: "Standard")
                }.getOrDefault(PrayerEngine.AsrSchool.Standard),
                placeName = prefs.getString(KEY_PLACE, null),
                beforeMinutes = prefs.getInt(KEY_BEFORE, 0),
            )
        }

        /** Writing settings is what obliges the app to re-arm every alert. */
        fun save(context: Context, settings: PrayerSettings) {
            val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val editor = prefs.edit()
            val lat = settings.latitude
            val lon = settings.longitude
            if (lat != null && lon != null) {
                editor.putFloat(KEY_LAT, lat.toFloat()).putFloat(KEY_LON, lon.toFloat())
            } else {
                editor.remove(KEY_LAT).remove(KEY_LON)
            }
            editor.putString(KEY_PLACE, settings.placeName)
            editor.putInt(KEY_BEFORE, settings.beforeMinutes)
            editor.putString(KEY_ZONE, settings.zone)
                .putString(KEY_METHOD, settings.methodId)
                .putString(KEY_ASR, settings.asr.name)
                .apply()
        }
    }
}
