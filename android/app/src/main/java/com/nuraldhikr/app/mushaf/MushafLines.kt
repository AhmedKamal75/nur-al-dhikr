package com.nuraldhikr.app.mushaf

import android.content.Context
import org.json.JSONObject

/**
 * The print's line grid, from `assets/mushaf/lines.json`.
 *
 * The file carries, for each of the 604 pages, the ruled lines of the Madinah
 * mushaf (KFGQPC V1, the 1405H print) in order: fifteen on most pages, eight on
 * pages 1 and 2, which the print sets differently. A line is one of three
 * things - a line of verse, a centred surah name, a centred bismillah - and a
 * line of verse names word RANGES into our own verse text rather than carrying
 * text of its own. The text stays ours; only the line breaks come from the
 * print. `android/docs/SOURCES.md` records where the file came from and on what
 * terms.
 *
 * A line's ranges are in placement UNITS, not words: our text splits
 * إِلْ يَاسِينَ (37:130) into two tokens where the print counts one word, so the
 * file's `groups` map says which words each unit spans. That is a line-breaking
 * grouping, not a text change - the two tokens move to the next line together
 * and nothing about their bytes or their rendering changes.
 */
enum class GridLineType { AYAH, SURAH, BASMALA }

/** One run of a verse's words that belongs on a line. */
data class LineRange(val surah: Int, val ayah: Int, val from: Int, val to: Int)

data class GridLine(
    val number: Int,
    val centered: Boolean,
    val type: GridLineType,
    /** The surah a centred name line names, for [GridLineType.SURAH]. */
    val surah: Int? = null,
    val ranges: List<LineRange> = emptyList(),
)

data class PageGrid(val page: Int, val lines: List<GridLine>)

object MushafLines {
    /** Unit spans for the few verses our text splits differently from the print. */
    private var groups: Map<String, List<IntRange>> = emptyMap()

    /**
     * Read one page's grid. The asset is one file of about 450 KB, so it is read
     * once and the parsed pages are kept: a reader turning pages should not
     * re-parse the book for each one.
     */
    private val pages = HashMap<Int, PageGrid>()

    @Synchronized
    fun load(context: Context, page: Int): PageGrid {
        pages[page]?.let { return it }
        val json = context.assets.open("mushaf/lines.json").bufferedReader().use { it.readText() }
        val root = JSONObject(json)
        if (groups.isEmpty()) {
            val g = root.optJSONObject("groups") ?: JSONObject()
            groups = buildMap {
                for (key in g.keys()) {
                    val spans = g.getJSONArray(key)
                    put(
                        key,
                        buildList {
                            for (i in 0 until spans.length()) {
                                val span = spans.getJSONArray(i)
                                add(span.getInt(0)..span.getInt(1))
                            }
                        },
                    )
                }
            }
        }
        val pagesJson = root.getJSONObject("pages")
        for (key in pagesJson.keys()) {
            val n = key.toIntOrNull() ?: continue
            if (pages.containsKey(n)) continue
            val array = pagesJson.getJSONArray(key)
            val lines = buildList {
                for (i in 0 until array.length()) {
                    val line = array.getJSONObject(i)
                    val type = when (line.getString("t")) {
                        "surah" -> GridLineType.SURAH
                        "basmala" -> GridLineType.BASMALA
                        else -> GridLineType.AYAH
                    }
                    val ranges = buildList {
                        val r = line.optJSONArray("r") ?: return@buildList
                        for (j in 0 until r.length()) {
                            val range = r.getJSONArray(j)
                            add(
                                LineRange(
                                    surah = range.getInt(0),
                                    ayah = range.getInt(1),
                                    from = range.getInt(2),
                                    to = range.getInt(3),
                                ),
                            )
                        }
                    }
                    add(
                        GridLine(
                            number = line.getInt("n"),
                            centered = line.optInt("c", 0) == 1,
                            type = type,
                            surah = if (type == GridLineType.SURAH) line.optInt("s") else null,
                            ranges = ranges,
                        ),
                    )
                }
            }
            pages[n] = PageGrid(n, lines)
        }
        return pages[page] ?: PageGrid(page, emptyList())
    }

    /** How many placement units a verse has: fewer than its words when our text
     *  splits a word the print counts as one. */
    fun unitCount(key: String, wordCount: Int): Int = groups[key]?.size ?: wordCount

    /** Which words a placement unit spans, 0-based and inclusive.
     *
     *  The grid's `groups` file carries each unit's span as 1-BASED token
     *  numbers; the grid's ranges count units from one, and the file was
     *  generated in those terms. This is where they become the 0-based token
     *  indexes the rest of the grid reads: the conversion lives here, in one
     *  named place, rather than in every caller. A span written in the file's
     *  terms but read raw once dropped the verse's first word off page 451 -
     *  37:130's spans [[1,2],[3,3],[4,4]] were taken as indexes and skipped
     *  token 0 while reading past the last. MushafLinesSpansTest holds the
     *  whole book to the coverage this conversion must produce. */
    fun unitWords(key: String, unit: Int, wordCount: Int): IntRange {
        val spans = groups[key]
        if (spans != null && unit - 1 in spans.indices) {
            val span = spans[unit - 1]
            return (span.first - 1)..(span.last - 1)
        }
        val w = unit - 1
        return w..w
    }
}
