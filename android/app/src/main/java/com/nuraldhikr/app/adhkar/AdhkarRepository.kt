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
    val translation: String,
    val reference: String,
    val grade: String,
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
            translation = o.optString("translation"),
            reference = o.optString("reference"),
            grade = o.optString("grade"),
            repetitions = if (o.has("repetitions") && !o.isNull("repetitions")) {
                o.optInt("repetitions", 1).coerceAtLeast(1)
            } else {
                1
            },
        )
    }
}
