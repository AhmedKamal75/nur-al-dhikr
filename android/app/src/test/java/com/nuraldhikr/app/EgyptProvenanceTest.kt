package com.nuraldhikr.app

import com.nuraldhikr.app.prayer.CountryMethods
import java.io.File
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test

/**
 * THE SENTENCE COMES FROM THE RECORD, NOT FROM PROSE.
 *
 * qa/egypt-esa/compare.json is the comparison itself - 504 city-days, each with the
 * app's six times, the Authority's six and the difference. The two sentences that
 * describe it on the home screen are generated from that file by
 * android/scripts/build-egypt-provenance.py, and this test regenerates them and
 * compares: a re-fetched table that moves a date or a count fails the build here
 * instead of leaving a sentence behind that describes evidence nobody has any more.
 */
class EgyptProvenanceTest {

    private val compare = File("../../qa/egypt-esa/compare.json").canonicalFile
    private val script = File("../scripts/build-egypt-provenance.py").canonicalFile
    private val asset = File("src/main/assets/prayer-countries.json")

    @Test
    fun `the generated sentence matches the asset`() {
        assumeTrue("no evidence record at ${compare.path}", compare.isFile)
        assertTrue("no generator at ${script.path}", script.isFile)

        val process = ProcessBuilder("python3", script.path)
            .redirectErrorStream(true)
            .start()
        val output = process.inputStream.bufferedReader().readText()
        assertEquals("the generator refused: $output", 0, process.waitFor())

        val generated = JSONObject(output)
        val rows = JSONObject(asset.readText()).getJSONArray("rows")
        val egypt = (0 until rows.length())
            .map { rows.getJSONObject(it) }
            .first { it.optString("iso2") == "EG" }

        listOf("evidence", "evidence_ar", "evidence_limit", "evidence_limit_ar").forEach { key ->
            assertEquals(
                "the Egypt $key is not what the record generates",
                generated.getString(key),
                egypt.optString(key),
            )
        }
    }

    @Test
    fun `the Arabic provenance is Arabic, and the English is not`() {
        val rows = JSONObject(asset.readText()).getJSONArray("rows")
        val egypt = (0 until rows.length())
            .map { rows.getJSONObject(it) }
            .first { it.optString("iso2") == "EG" }
        val arabic = Regex("[\\u0600-\\u06FF]")
        listOf("evidence_ar", "evidence_limit_ar", "notes_ar").forEach { key ->
            assertTrue("$key has no Arabic in it", arabic.containsMatchIn(egypt.optString(key)))
        }
        listOf("evidence", "evidence_limit", "notes").forEach { key ->
            assertTrue("$key is not English", !arabic.containsMatchIn(egypt.optString(key)))
        }
    }

    @Test
    fun `the app reads the Arabic fields`() {
        // A field nothing renders is not a field: this asserts the model carries them.
        val fields = CountryMethods.Row::class.java.declaredFields.map { it.name }
        listOf("evidenceAr", "evidenceLimitAr", "notesAr").forEach {
            assertTrue("the model has no $it", fields.contains(it))
        }
    }
}
