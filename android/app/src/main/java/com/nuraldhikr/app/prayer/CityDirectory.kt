package com.nuraldhikr.app.prayer

import android.content.Context
import org.json.JSONObject

/**
 * The places a reader can choose when the app has no location.
 *
 * THE LIST IS THE WEB APP'S OWN DIRECTORY, generated into `assets/cities.json` by
 * android/scripts/build-cities.py from js/domain/locations.js. A second list here
 * would be a second truth about coordinates, and a city at the wrong coordinates
 * gives a wrong Fajr - which is worse than no alert, because it looks authoritative.
 *
 * The coordinates are city-centre and approximate by the directory's own description,
 * so a chosen city is an estimate until the reader uses the device. The screen says
 * that; the data does not pretend otherwise.
 */
data class City(
    val id: String,
    val nameEn: String,
    val nameAr: String,
    val latitude: Double,
    val longitude: Double,
    val region: String,
    val timezone: String,
) {
    fun name(isArabic: Boolean): String = if (isArabic) nameAr else nameEn
}

object CityDirectory {

    private var cached: List<City>? = null

    @Synchronized
    fun all(context: Context): List<City> {
        cached?.let { return it }
        val root = JSONObject(
            context.assets.open("cities.json").bufferedReader().use { it.readText() },
        )
        val array = root.getJSONArray("cities")
        val out = ArrayList<City>(array.length())
        for (i in 0 until array.length()) {
            val o = array.getJSONObject(i)
            out.add(
                City(
                    id = o.getString("id"),
                    nameEn = o.optString("en"),
                    nameAr = o.optString("ar"),
                    latitude = o.getDouble("lat"),
                    longitude = o.getDouble("lng"),
                    region = o.optString("region"),
                    timezone = o.getString("timezone"),
                ),
            )
        }
        cached = out
        return out
    }

    /** A search over the whole directory, in either language. */
    fun search(context: Context, query: String, isArabic: Boolean): List<City> {
        val needle = query.trim()
        if (needle.isEmpty()) return all(context)
        return all(context).filter { city ->
            city.nameEn.contains(needle, ignoreCase = true) ||
                city.nameAr.contains(needle) ||
                city.id.contains(needle.lowercase())
        }
    }
}
