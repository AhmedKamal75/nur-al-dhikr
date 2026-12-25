package com.nuraldhikr.app

import com.nuraldhikr.app.mushaf.splitWords
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * The Qur'anic signs survive the grid's tokenizer, and the tokenizer changes
 * nothing else.
 *
 * The page text carries the waqf marks (U+06D6-U+06DC, small high signs) and
 * the rubric symbols (U+06DE, start of rub el hizb) as free-standing tokens.
 * The old tokenizer filtered every token that carried no Arabic letter or
 * digit, which silently deleted those signs from the rendered page: the pause
 * marks carry reading guidance, and a page that drops them is materially less
 * faithful than the source it ships. Observed on pages 2 and 451 of
 * `android/mushaf-grid` (issue #306).
 *
 * The rule now is: a sign following a word stays on that word; a sign at the
 * head of a verse rides the word that follows; no token of its own is created,
 * so the print's placement-unit counts and `MushafLines.unitWords`' mappings
 * are untouched. Nothing is normalized: every other character survives,
 * in order.
 *
 * These are JVM tests against the asset files themselves. The runtime mapping
 * (MushafLines.load / unitWords) is held by MushafLinesSpansTest under
 * Robolectric; here the data and the tokenizer are checked directly.
 */
class MushafSignsTest {

    private companion object {
        /** ARABIC SMALL HIGH THREE DOTS - the two detached marks of 2:2. */
        val THREE_DOTS = '\u06DB'

        /** ARABIC SMALL HIGH LIGATURE SAD WITH LAM WITH ALEF MAKSURA - 2:5. */
        val SAD_LAM_ALEF = '\u06D6'

        /** ARABIC SMALL HIGH LIGATURE QAF WITH LAM WITH ALEF MAKSURA - 37:138. */
        val QAF_LAM_ALEF = '\u06D7'

        /** ARABIC START OF RUB EL HIZB - the leading sign of 37:145. */
        val RUB_EL_HIZB = '\u06DE'

        private val assets = File("src/main/assets/mushaf").canonicalFile

        /** surah:ayah -> verse text, read once for the whole class. */
        private val verseTexts: Map<String, String> by lazy {
            val out = HashMap<String, String>()
            for (page in 1..604) {
                val chapters = pageRoot(page).getJSONArray("chapters")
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
            assertEquals("the corpus is not the whole book", 6236, out.size)
            out
        }

        private val linesRoot: JSONObject by lazy { JSONObject(File(assets, "lines.json").readText()) }

        private fun pageRoot(page: Int): JSONObject {
            assertTrue("the mushaf assets are missing at $assets", assets.isDirectory)
            return JSONObject(File(assets, "$page.json").readText())
        }
    }

    private fun isPlacementUnit(c: Char): Boolean =
        (c in '\u0621'..'\u064A') || (c in '\u0660'..'\u0669') || (c in '\u0671'..'\u06D3')

    private fun verse(surah: Int, ayah: Int): String =
        verseTexts["$surah:$ayah"] ?: throw AssertionError("verse $surah:$ayah not in the corpus")

    @Test
    fun `detached pause marks ride the word before them`() {
        val words = splitWords(verse(2, 2))
        assertTrue("a bare sign token survived on 2:2", words.all { w -> w.any { isPlacementUnit(it) } })
        val bearers = words.filter { it.contains(THREE_DOTS) }
        assertEquals("2:2 carries two detached three-dots marks", 2, bearers.size)
        assertTrue(
            "each three-dots mark sits at the end of the word it follows",
            bearers.all { it.endsWith(THREE_DOTS) },
        )
        val first = words.indexOfFirst { it.contains(THREE_DOTS) }
        val last = words.indexOfLast { it.contains(THREE_DOTS) }
        assertTrue("the two marks lost their source order", first >= 0 && first < last)
        assertFalse("the mark became a token of its own", words.contains(THREE_DOTS.toString()))
    }

    @Test
    fun `a detached mark on 2-5 and on 37-138 stays on its word`() {
        for ((page, verseKey, sign) in listOf(
            Triple(2, 2 to 5, SAD_LAM_ALEF),
            Triple(451, 37 to 138, QAF_LAM_ALEF),
        )) {
            val words = splitWords(verse(verseKey.first, verseKey.second))
            val bearers = words.filter { it.contains(sign) }
            assertEquals(
                "page $page ${verseKey.first}:${verseKey.second} lost a sign",
                1,
                bearers.size,
            )
            assertTrue(
                "the sign on ${verseKey.first}:${verseKey.second} no longer ends its word",
                bearers.single().endsWith(sign),
            )
            assertTrue(
                "a bare sign token survived on page $page",
                words.all { w -> w.any { isPlacementUnit(it) } },
            )
        }
    }

    @Test
    fun `the leading rub el hizb of 37-145 rides the word that follows`() {
        val words = splitWords(verse(37, 145))
        assertTrue("a bare sign token survived on 37:145", words.all { w -> w.any { isPlacementUnit(it) } })
        assertEquals("37:145 lost its rub el hizb", 1, words.count { it.contains(RUB_EL_HIZB) })
        assertTrue(
            "the rub el hizb no longer opens the verse's first token",
            words.first().startsWith(RUB_EL_HIZB),
        )
    }

    @Test
    fun `tokenization loses no letter and no sign, anywhere in the book`() {
        // Marks and rendering-only characters come off both sides the same way:
        // what must survive is every letter and digit, in order, exactly once.
        val marks = Regex("[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]")
        for ((verseKey, text) in verseTexts) {
            val words = splitWords(text)
            val expected = marks.replace(text.replace(Regex("\\s+"), ""), "")
            val got = marks.replace(words.joinToString(""), "")
            assertEquals("verse $verseKey", expected, got)
        }
    }

    @Test
    fun `the print's placement units still count the same tokens`() {
        // The print does not count signs as placement units, and the grid's
        // ranges index units. Preserving the signs by merging them into their
        // neighbours must not move a single unit's count: for every verse the
        // grid references, the highest unit assigned equals the unit count the
        // tokenizer's tokens imply.
        val groups = linesRoot.getJSONObject("groups")
        val pages = linesRoot.getJSONObject("pages")
        val maxTo = HashMap<String, Int>()
        for (key in pages.keys()) {
            val rows = pages.getJSONArray(key)
            for (i in 0 until rows.length()) {
                val ranges = rows.getJSONObject(i).optJSONArray("r") ?: continue
                for (j in 0 until ranges.length()) {
                    val r = ranges.getJSONArray(j)
                    val verseKey = "${r.getInt(0)}:${r.getInt(1)}"
                    val to = r.getInt(3)
                    if (to > (maxTo[verseKey] ?: 0)) maxTo[verseKey] = to
                }
            }
        }
        assertEquals("every verse of the book is referenced by the grid", 6236, maxTo.size)
        for ((verseKey, to) in maxTo) {
            val tokens = splitWords(verseTexts.getValue(verseKey)).size
            val unitCount = if (groups.has(verseKey)) groups.getJSONArray(verseKey).length() else tokens
            assertEquals("verse $verseKey: units vs tokens", to, unitCount)
        }
    }

    @Test
    fun `every placement unit's span covers its tokens exactly once, in order`() {
        // The groups file carries each unit's span as 1-BASED token numbers;
        // MushafLines.unitWords converts them to 0-based indexes. Read raw as
        // indexes, 37:130's [[1,2],[3,3],[4,4]] skipped token 0 and ran past
        // the last one, dropping the verse's first word off page 451. This
        // holds the DATA to the convention the runtime converts from, so a
        // regeneration that changes the terms reddens here first;
        // MushafLinesSpansTest holds the converted mapping itself.
        val groups = linesRoot.getJSONObject("groups")
        for (verseKey in groups.keys()) {
            val spans = groups.getJSONArray(verseKey)
            val tokens = splitWords(verseTexts.getValue(verseKey)).size
            val covered = ArrayList<IntRange>(spans.length())
            for (i in 0 until spans.length()) {
                val span = spans.getJSONArray(i)
                val range = span.getInt(0)..span.getInt(1)
                assertTrue(
                    "$verseKey unit ${i + 1} spans ${range.first}..${range.last}, outside its $tokens tokens",
                    range.first in 1..tokens && range.last in 1..tokens && range.first <= range.last,
                )
                covered.add(range)
            }
            // Exactly once, in order, no gaps: the union is every token number.
            val flat = covered.flatMap { it.toList() }
            assertEquals("$verseKey: units do not cover the tokens once each", (1..tokens).toList(), flat)
        }
        // And the case the regression came from: the verse's FIRST token
        // belongs to the FIRST unit, so the first word reaches the page.
        val spans37 = groups.getJSONArray("37:130")
        assertEquals(1, spans37.getJSONArray(0).getInt(0))
    }
}
