package com.nuraldhikr.app

import android.content.Context
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.nuraldhikr.app.mushaf.GridLineType
import com.nuraldhikr.app.mushaf.MushafLines
import com.nuraldhikr.app.mushaf.splitWords
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config
import java.io.File

/**
 * The grid's placement units resolve to the verse's words through the runtime,
 * not only through the data.
 *
 * `MushafLines.load` parses `lines.json` once and `unitWords` maps every
 * placement unit onto token indexes. The grid file carries each span as
 * 1-BASED token numbers while the ranges count units from one; read raw as
 * indexes, 37:130's spans dropped the verse's first word off page 451 and read
 * past its last token, and nothing caught it, because the web-side gate checks
 * unit COUNTS and never the spans. This is that check, run through the real
 * loader over the whole book: every unit a grid line assigns must map onto
 * tokens that exist, and the tokens must be covered exactly once, in order,
 * by the lines that carry the verse.
 *
 * Robolectric is needed for the asset `Context` only; no composition runs here.
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34])
class MushafLinesSpansTest {

    private val context: Context = InstrumentationRegistry.getInstrumentation().targetContext
    private val assets = File("src/main/assets/mushaf").canonicalFile

    /** surah:ayah -> verse text, read from the asset files. */
    private val verseTexts: Map<String, String> by lazy {
        val out = HashMap<String, String>()
        for (page in 1..604) {
            val chapters = JSONObject(File(assets, "$page.json").readText()).getJSONArray("chapters")
            for (c in 0 until chapters.length()) {
                val chapter = chapters.getJSONObject(c)
                val surah = chapter.getInt("number")
                val verses = chapter.getJSONArray("verses")
                for (v in 0 until verses.length()) {
                    val verse = verses.getJSONObject(v)
                    out.putIfAbsent("$surah:${verse.getInt("number")}", verse.getString("text"))
                }
            }
        }
        out
    }

    @Test
    fun `the runtime maps every unit onto real tokens, covered once each, in order`() {
        val seen = HashMap<String, MutableList<Int>>()
        for (page in 1..604) {
            val grid = MushafLines.load(context, page)
            assertTrue("page $page has no lines", grid.lines.isNotEmpty())
            for (line in grid.lines) {
                if (line.type != GridLineType.AYAH) continue
                for (range in line.ranges) {
                    val key = "${range.surah}:${range.ayah}"
                    val tokens = splitWords(verseTexts.getValue(key)).size
                    for (unit in range.from..range.to) {
                        val span = MushafLines.unitWords(key, unit, tokens)
                        assertTrue(
                            "$key unit $unit (page $page line ${line.number}) spans " +
                                "${span.first}..${span.last} outside its $tokens tokens",
                            span.first >= 0 && span.last < tokens && !span.isEmpty(),
                        )
                        for (i in span) seen.getOrPut(key) { ArrayList() }.add(i)
                    }
                }
            }
        }
        // Every token of every referenced verse is placed exactly once, in order.
        for ((key, placed) in seen) {
            assertEquals("$key: tokens placed more than once or out of order", placed.sorted(), placed)
            val tokens = splitWords(verseTexts.getValue(key)).size
            assertEquals("$key: not every token is placed once", (0 until tokens).toList(), placed)
        }
        assertEquals("the grid references every verse of the book", 6236, seen.size)
    }

    @Test
    fun `37-130 keeps its first word and its grouped tail`() {
        // The verse our text splits into two tokens where the print counts one
        // word. Its first token belongs to the first unit - it was skipped when
        // the file's 1-based spans were read as indexes - and every token is
        // placed exactly once across the three units.
        // The page is loaded here, not assumed: `groups` fills inside load(),
        // and a test that never loaded a page must see the same mapping the
        // reader does on a cold start.
        MushafLines.load(context, 451)
        val tokens = splitWords(verseTexts.getValue("37:130"))
        assertEquals(4, tokens.size)
        assertEquals(0..1, MushafLines.unitWords("37:130", 1, tokens.size))
        assertEquals(2..2, MushafLines.unitWords("37:130", 2, tokens.size))
        assertEquals(3..3, MushafLines.unitWords("37:130", 3, tokens.size))
        assertEquals(3, MushafLines.unitCount("37:130", tokens.size))
    }
}
