package com.nuraldhikr.app

import java.io.File
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * EVERY COUNTRY SPEAKS THE READER'S LANGUAGE.
 *
 * The Arabic home screen showed English provenance for every country but Egypt, and
 * the asset carried a contested note for nine countries that nothing rendered at all.
 * This test holds the asset to what the screen now promises: each row has an Arabic
 * name for its authority and an Arabic note, each contested note has an Arabic
 * counterpart, and each name says where it came from - asset-name, transliterated or
 * no-single-body, in words that are honest without a comment explaining them.
 */
class CountryArabicTest {

    private val asset = File("src/main/assets/prayer-countries.json")
    private val rows: List<JSONObject> by lazy {
        val array = JSONObject(asset.readText()).getJSONArray("rows")
        (0 until array.length()).map { array.getJSONObject(it) }
    }
    private val arabic = Regex("[\\u0600-\\u06FF]")

    @Test
    fun `every row carries an Arabic authority name, a note, and where the name came from`() {
        assertTrue("no rows parsed", rows.size >= 20)
        val missing = rows.filter {
            it.optString("authority_name_ar").isBlank() ||
                it.optString("notes_ar").isBlank() ||
                it.optString("name_status").isBlank()
        }.map { it.optString("iso2") }
        assertEquals("rows without Arabic: $missing", emptyList<String>(), missing)

        val notArabic = rows.filter { !arabic.containsMatchIn(it.optString("authority_name_ar")) }
            .map { it.optString("iso2") }
        assertEquals("Arabic names with no Arabic in them: $notArabic", emptyList<String>(), notArabic)

        val unknown = rows.map { it.optString("name_status") }.toSet() - setOf("asset-name", "transliterated", "no-single-body")
        assertEquals("unknown name_status values: $unknown", emptySet<String>(), unknown)
    }

    @Test
    fun `every contested note has an Arabic counterpart`() {
        val contested = rows.filter { !it.optString("contested_note").isBlank() }
        assertTrue("no contested rows found; the field may have been renamed", contested.isNotEmpty())
        val missing = contested.filter { it.optString("contested_note_ar").isBlank() }
            .map { it.optString("iso2") }
        assertEquals("contested rows with no Arabic note: $missing", emptyList<String>(), missing)
    }
}
