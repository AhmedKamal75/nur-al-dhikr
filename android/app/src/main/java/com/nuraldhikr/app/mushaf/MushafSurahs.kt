package com.nuraldhikr.app.mushaf

import android.content.Context
import org.json.JSONArray

/**
 * The first page of each surah, read from `assets/mushaf-index/surah-pages.json`.
 *
 * The index is generated from the page files themselves - a surah's first page
 * is the page whose chapter carries `startsHere` - so it cannot drift from the
 * pages it points at. It exists as its own small file because jumping to a surah
 * should not mean reading 604 page files to find out where the surah starts.
 *
 * It lives in `assets/mushaf-index/`, NOT in `assets/mushaf/`, and that is a
 * naming rule rather than a preference: anything in `assets/mushaf/` is read as
 * a page of the book by the data tests and by the copy check, and a generated
 * index that looks like data gets mistaken for data. Twice in one day that
 * happened - `lines.json` needed the same exemption. Generated indexes live
 * somewhere the data globs do not reach.
 */
data class MushafSurah(val number: Int, val firstPage: Int, val titleAr: String)

object MushafSurahs {

    private var cached: List<MushafSurah>? = null

    @Synchronized
    fun all(context: Context): List<MushafSurah> {
        cached?.let { return it }
        val json = context.assets.open("mushaf-index/surah-pages.json")
            .bufferedReader().use { it.readText() }
        val array = JSONArray(json)
        val out = ArrayList<MushafSurah>(array.length())
        for (i in 0 until array.length()) {
            val o = array.getJSONObject(i)
            out.add(MushafSurah(o.getInt("n"), o.getInt("p"), o.getString("ar")))
        }
        cached = out
        return out
    }
}
