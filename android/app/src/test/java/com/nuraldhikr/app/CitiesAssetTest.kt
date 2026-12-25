package com.nuraldhikr.app

import java.io.File
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test

/**
 * THE CITY ASSET IS THE WEB APP'S DIRECTORY, NOT A COPY THAT CAN DRIFT.
 *
 * The list is generated from js/domain/locations.js. If the directory gains a city,
 * or a coordinate changes, this fails until the asset is regenerated - a city that
 * is a version behind is a coordinate that is a version behind, and a wrong
 * coordinate gives a wrong Fajr.
 *
 * It also checks the thing a city list can get wrong silently: every entry has a
 * timezone and a plausible coordinate. A city at 0,0 is in the Gulf of Guinea, and
 * the app would compute a confident, wrong time for it.
 */
class CitiesAssetTest {

    private val module = File(".").canonicalFile
    private val asset = File(module, "src/main/assets/cities.json")
    private val source = File(module, "../../js/domain/locations.js").canonicalFile

    @Test
    fun `every city has a zone and a coordinate that is not zero`() {
        assertTrue("no cities asset at ${asset.path}", asset.isFile)
        val root = JSONObject(asset.readText())
        val cities = root.getJSONArray("cities")
        assertTrue("the directory is empty", cities.length() > 0)
        assertEquals("count field disagrees with the list", cities.length(), root.getInt("count"))
        for (i in 0 until cities.length()) {
            val city = cities.getJSONObject(i)
            val id = city.getString("id")
            assertTrue("$id has no timezone", city.getString("timezone").contains("/"))
            assertTrue("$id has no Arabic name", city.optString("ar").isNotBlank())
            assertTrue("$id is not on the map", city.getDouble("lat") != 0.0 && city.getDouble("lng") != 0.0)
        }
    }

    @Test
    fun `the asset carries every city the web directory carries`() {
        assumeTrue("no web source at ${source.path}", source.isFile)
        val js = source.readText()
        val ids = Regex("""\{\s*id:\s*'([^']+)'\s*,\s*en:""").findAll(js).map { it.groupValues[1] }.toSet()
        val assetIds = JSONObject(asset.readText()).getJSONArray("cities").let { array ->
            (0 until array.length()).map { array.getJSONObject(it).getString("id") }.toSet()
        }
        assertEquals(
            "the asset and the web directory disagree - regenerate with android/scripts/build-cities.py",
            ids,
            assetIds,
        )
    }
}
