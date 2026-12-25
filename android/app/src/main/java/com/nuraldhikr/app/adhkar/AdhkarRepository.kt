package com.nuraldhikr.app.adhkar

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * The adhkar, read from the web app's own `data/adhkar.json` shipped as an asset.
 * The app keeps no copy of the text: it reads the file the web app generates, in
 * the order the file gives (which is Hisn al-Muslim's canonical order), so the
 * two cannot drift.
 */
data class AdhkarItem(
    val id: String,
    val categoryId: String,
    val titleAr: String,
    val titleEn: String,
    val arabic: String,
    val translationEn: String,
    val translationAr: String,
    /** "Sahih", "Hasan", "Quran" - the reader's only way to tell a sound dhikr from a weak one. */
    val grade: String,
    /** Collection, book, number and narrator, flattened into one English line a reader can check. */
    val reference: String,
    /**
     * The same four pieces before they were flattened. The Arabic line is built
     * from these through the shared map: it can only speak about a piece the map
     * names, so it needs the parts, not the English sentence.
     */
    val collection: String = "",
    val book: String = "",
    val hadith: String = "",
    val narrator: String = "",
    /** The Qur'an's surah number, where the row has one; the route to an Arabic name. */
    val chapter: String = "",
    val virtuesEn: String,
    val virtuesAr: String,
    val transliteration: String,
    val repetitions: Int,
)

data class AdhkarCategory(
    val id: String,
    val nameAr: String,
    val nameEn: String,
    val items: List<AdhkarItem>,
)

object AdhkarRepository {

    fun load(context: Context): List<AdhkarCategory> {
        val text = context.assets.open("adhkar.json").bufferedReader().use { it.readText() }
        val root = JSONObject(text)
        val categories = root.getJSONArray("categories")
        return (0 until categories.length()).map { index ->
            val c = categories.getJSONObject(index)
            AdhkarCategory(
                id = c.getString("id"),
                nameAr = c.getJSONObject("name").optString("ar"),
                nameEn = c.getJSONObject("name").optString("en"),
                items = items(c.getJSONArray("items")),
            )
        }
    }

    private fun items(array: JSONArray): List<AdhkarItem> = (0 until array.length()).map { index ->
        val o = array.getJSONObject(index)
        AdhkarItem(
            id = o.getString("id"),
            categoryId = o.optString("category_id"),
            titleAr = o.optJSONObject("title")?.optString("ar").orEmpty(),
            titleEn = o.optJSONObject("title")?.optString("en").orEmpty(),
            arabic = o.optString("arabic"),
            // TRANSLATION AND REFERENCE ARE OBJECTS IN THE DATA, NOT STRINGS.
            // Read with optString they came back empty, so the screen's
            // "translation when the UI is not Arabic" and its reference block
            // were dead code: the text was there and nothing rendered it. A
            // field nothing reads is where a citation goes to hide.
            translationEn = o.optJSONObject("translation")?.optString("en").orEmpty(),
            translationAr = o.optJSONObject("translation")?.optString("ar").orEmpty(),
            grade = o.optString("grade"),
            reference = referenceLine(o.optJSONObject("reference")),
            collection = o.optJSONObject("reference")?.optString("collection").orEmpty(),
            book = o.optJSONObject("reference")?.optString("book").orEmpty(),
            hadith = o.optJSONObject("reference")?.optString("hadith").orEmpty(),
            narrator = o.optJSONObject("reference")?.optString("narrator").orEmpty(),
            chapter = o.optJSONObject("reference")?.optString("chapter").orEmpty(),
            virtuesEn = o.optJSONObject("virtues")?.optString("en").orEmpty(),
            virtuesAr = o.optJSONObject("virtues")?.optString("ar").orEmpty(),
            transliteration = o.optString("transliteration"),
            repetitions = if (o.has("repetitions") && !o.isNull("repetitions")) {
                o.optInt("repetitions", 1).coerceAtLeast(1)
            } else {
                1
            },
        )
    }

    /**
     * "Sahih Muslim, Book of Prayer — Travellers, no. 810, from Ubayy ibn Ka'b".
     * The pieces are in the data separately; a reader checking a dhikr wants one
     * line they can read, not a JSON object.
     */
    private fun referenceLine(r: JSONObject?): String {
        if (r == null) return ""
        val parts = buildList {
            r.optString("collection").takeIf { it.isNotBlank() }?.let { add(it) }
            r.optString("book").takeIf { it.isNotBlank() }?.let { add(it) }
            r.optString("hadith").takeIf { it.isNotBlank() }?.let { add("no. $it") }
            r.optString("narrator").takeIf { it.isNotBlank() }?.let { add("from $it") }
        }
        return parts.joinToString(", ")
    }
}
