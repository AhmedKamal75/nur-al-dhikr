package com.nuraldhikr.app.mushaf

import android.content.Context

/**
 * Pages the reader has marked, kept on the device.
 *
 * A set of page numbers rather than a list of records: in a fixed mushaf a page
 * number is a complete position, so a bookmark needs nothing else to mean
 * something. The web app also marks verses and words (`ayahBookmarks`,
 * `wordBookmarks`); those are per-ayah and per-word and belong with the study
 * panel, which is where they are used.
 *
 * Stored as one string with a separator that cannot occur in a page number, the
 * same shape the adhkar progress uses, so the whole set is one read and one write.
 */
class MushafBookmarks(context: Context) {

    private val prefs = context.applicationContext
        .getSharedPreferences("nur-mushaf-bookmarks", Context.MODE_PRIVATE)

    fun pages(): List<Int> =
        (prefs.getString(KEY, null) ?: return emptyList())
            .split(SEP)
            .mapNotNull { it.toIntOrNull() }
            .sorted()

    fun isMarked(page: Int): Boolean = pages().contains(page)

    /** Marks or unmarks a page; returns the state afterwards. */
    fun toggle(page: Int): Boolean {
        val current = pages().toMutableSet()
        val nowMarked = if (!current.add(page)) {
            current.remove(page)
            false
        } else {
            true
        }
        prefs.edit().putString(KEY, current.joinToString(SEP.toString())).apply()
        return nowMarked
    }

    private companion object {
        const val KEY = "pages"
        const val SEP = '\u001f'
    }
}
