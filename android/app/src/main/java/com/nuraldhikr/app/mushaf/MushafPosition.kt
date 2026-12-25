package com.nuraldhikr.app.mushaf

import android.content.Context

/**
 * Where the reader left off, kept on the device.
 *
 * One key: the page. The web app keeps more - lastPosition, mushafBookmark,
 * mushafPagesRead - and this is the smallest thing that makes the native page a
 * reader rather than a demo. The page number is the whole of it because the
 * mushaf is fixed: page N is the same page every time, so a page number is a
 * complete position and needs no offset or scroll to interpret it.
 */
class MushafPosition(context: Context) {

    private val prefs = context.applicationContext
        .getSharedPreferences("nur-mushaf-position", Context.MODE_PRIVATE)

    /** The page to open, or [FIRST_PAGE] when the reader has never opened one. */
    fun lastPage(): Int = prefs.getInt(KEY_PAGE, FIRST_PAGE).coerceIn(FIRST_PAGE, LAST_PAGE)

    fun save(page: Int) {
        val bounded = page.coerceIn(FIRST_PAGE, LAST_PAGE)
        prefs.edit().putInt(KEY_PAGE, bounded).apply()
    }

    companion object {
        const val FIRST_PAGE = 1
        const val LAST_PAGE = 604
        private const val KEY_PAGE = "page"
    }
}
