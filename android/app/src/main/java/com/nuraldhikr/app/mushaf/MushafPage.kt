package com.nuraldhikr.app.mushaf

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import com.nuraldhikr.app.R
import org.json.JSONObject

/**
 * One page of the mushaf, drawn from the same data the web app draws from.
 *
 * `data/mushaf/N.json` in the web repo carries, for each of the 604 pages, the
 * page number, its juz and the chapters on it with the verses that fall on that
 * page. `assets/mushaf/lines.json` carries the print's line breaks for the same
 * pages; [MushafGridPage] draws the two together.
 *
 * Deliberately absent so far: the paper themes, the gold frame and its
 * furniture, the jump/bookmarks/player. Each is its own cut.
 */
data class MushafVerse(val number: Int, val text: String)

data class MushafChapter(
    val number: Int,
    val titleAr: String,
    val titleEn: String,
    val startsHere: Boolean,
    val verses: List<MushafVerse>,
)

data class MushafPageData(
    val page: Int,
    val juz: Int,
    val chapters: List<MushafChapter>,
)

object MushafData {
    /** Read one page. Synchronous: it is a bundled asset, a few kilobytes. */
    fun load(context: Context, page: Int): MushafPageData {
        val json = context.assets.open("mushaf/$page.json")
            .bufferedReader()
            .use { it.readText() }
        val root = JSONObject(json)
        val chapters = buildList {
            val array = root.getJSONArray("chapters")
            for (i in 0 until array.length()) {
                val chapter = array.getJSONObject(i)
                val verses = buildList {
                    val verseArray = chapter.getJSONArray("verses")
                    for (v in 0 until verseArray.length()) {
                        val verse = verseArray.getJSONObject(v)
                        add(MushafVerse(verse.getInt("number"), verse.getString("text")))
                    }
                }
                add(
                    MushafChapter(
                        number = chapter.getInt("number"),
                        titleAr = chapter.getString("titleAr"),
                        titleEn = chapter.getString("titleEn"),
                        startsHere = chapter.getBoolean("startsHere"),
                        verses = verses,
                    ),
                )
            }
        }
        return MushafPageData(root.getInt("page"), root.getInt("juz"), chapters)
    }
}

/**
 * The four faces the web app offers, in the same order and with the same
 * fallback. `MUSHAF_FONTS` in the web repo's `js/core/config/views.js` is the
 * source; the fit depends on their metrics, so a substitute would move where a
 * page breaks.
 */
enum class MushafTypeface(val id: String, val family: FontFamily) {
    /**
     * The page's face. Not one of the web app's four: it is the Complex's
     * Uthmanic text font, chosen for the page because it carries the print's
     * letterforms and has a real tatweel, so kashida lands inside the joins
     * rather than between the words. Its file ships unmodified with its licence
     * text beside it; see `android/docs/SOURCES.md`.
     */
    UthmanicHafs("uthmanicHafs", FontFamily(Font(R.font.kfgqpc_hafs_uthmanic_v22))),
    AmiriQuran("amiriQuran", FontFamily(Font(R.font.amiriquran))),
    Scheherazade("scheherazade", FontFamily(Font(R.font.scheherazadenew_regular))),
    Amiri("amiri", FontFamily(Font(R.font.amiri_regular))),
    ;

    companion object {
        fun from(id: String?): MushafTypeface = entries.firstOrNull { it.id == id } ?: UthmanicHafs
    }
}

/**
 * The page. Kept as the name the stills and tests call, now drawing the print's
 * line grid: see [MushafGridPage] for the layout and why it is a grid rather
 * than a paragraph.
 *
 * [baseTextSizeSp] is no longer the size the page is drawn at - the grid derives
 * the type size from the line box, because a printed page's type is a property
 * of its lines and not of a reader-facing slider. It is kept in the signature
 * because the callers that set it are still the ones that will own MANUAL mode,
 * where the reader's scale multiplies the derived size.
 */
@Composable
fun MushafPageView(
    pageNumber: Int,
    modifier: Modifier = Modifier,
    typeface: MushafTypeface = MushafTypeface.UthmanicHafs,
    baseTextSizeSp: Float = 22f,
    autoFit: Boolean = true,
    readerFontScale: Float = 1f,
    paper: MushafPaper = MushafPaper.Ivory,
    onFitResult: (FitResult) -> Unit = {},
) {
    @Suppress("UNUSED_EXPRESSION")
    baseTextSizeSp
    MushafGridPage(
        pageNumber = pageNumber,
        modifier = modifier,
        typeface = typeface,
        readerFontScale = readerFontScale,
        autoFit = autoFit,
        paper = paper,
        onFitResult = onFitResult,
    )
}

/**
 * Arabic-Indic digits, the same numbering the rest of the Arabic screen uses.
 *
 * The string form exists because a citation carries numbers that are not single
 * integers - "810", "3:173", "2:285-286", "6/351" - and every one of them takes
 * the same digits. One function, two entry points, one convention; the adhkar
 * citation calls this rather than growing a second copy of the table.
 */
internal fun toArabicDigits(value: Int): String = toArabicDigits(value.toString())

internal fun toArabicDigits(value: String): String {
    val zero = '\u0660'.code
    return value.map { if (it in '0'..'9') (zero + (it - '0')).toChar() else it }
        .joinToString("")
}
