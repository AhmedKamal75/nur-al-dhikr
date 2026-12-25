package com.nuraldhikr.app

import android.content.Context
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.nuraldhikr.app.mushaf.GridLineType
import com.nuraldhikr.app.mushaf.MushafData
import com.nuraldhikr.app.mushaf.MushafGridPage
import com.nuraldhikr.app.mushaf.MushafLines
import com.nuraldhikr.app.mushaf.PageGrid
import com.nuraldhikr.app.mushaf.toArabicDigits
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * The grid's lines read as the verse, not as the stretch.
 *
 * The line planner deliberately keeps two strings: `items`, the canonical
 * words, and `drawn`, the same words with rendering-only U+0640 tatweels
 * inserted to justify the line. Compose derives a Text's semantics from the
 * string it draws, so the grid once exposed the stretched drawing string to
 * assistive technology - for scripture, layout-only elongation became the
 * text. The page now overrides the ayah lines' semantics with the canonical
 * string; this test holds that override on two real pages, against an oracle
 * rebuilt from the assets rather than against production code.
 *
 * Pixel-level "the stretch is still drawn" stays with the device route; what
 * is pinned here is that the exposed text is the verse and carries no tatweel
 * the source does not, which is exactly the guarantee the semantics must make
 * (issue #307).
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34], qualifiers = "w440dp-h760dp-xxhdpi")
class MushafGridSemanticsTest {

    @get:Rule
    val rule = createComposeRule()

    private val context: Context = InstrumentationRegistry.getInstrumentation().targetContext

    /**
     * The canonical text of one ayah line, rebuilt from the same assets the
     * page reads - the corpus's own tokens, the print's unit ranges and the
     * roundel a verse ending on the line carries. Independent of
     * [MushafGridPage]'s private line building on purpose: if the page and the
     * oracle drift apart, this test names the line.
     */
    private fun expectedLineText(grid: PageGrid, lineIndex: Int): String {
        val line = grid.lines[lineIndex]
        val page = MushafData.load(context, grid.page)
        val out = ArrayList<String>()
        for (range in line.ranges) {
            val key = "${range.surah}:${range.ayah}"
            val words = page.chapters.firstOrNull { it.number == range.surah }
                ?.verses?.firstOrNull { it.number == range.ayah }
                ?.let { com.nuraldhikr.app.mushaf.splitWords(it.text) }
                ?: emptyList()
            for (unit in range.from..range.to) {
                val span = MushafLines.unitWords(key, unit, words.size)
                for (i in span) if (i in words.indices) out.add(words[i])
            }
            if (range.to >= MushafLines.unitCount(key, words.size)) {
                out.add("\u06DD" + toArabicDigits(range.ayah))
            }
        }
        return out.joinToString(" ")
    }

    private fun assertAyahLinesReadCanonically(pageNumber: Int) {
        val grid = MushafLines.load(context, pageNumber)
        val ayahLines = grid.lines.withIndex().filter { it.value.type == GridLineType.AYAH }
        assertTrue("page $pageNumber has no ayah lines", ayahLines.isNotEmpty())
        rule.setContent {
            MushafGridPage(pageNumber = pageNumber)
        }
        rule.waitForIdle()
        for ((index, line) in ayahLines) {
            val expected = expectedLineText(grid, index)
            val found = rule.onAllNodesWithText(expected, useUnmergedTree = true)
                .fetchSemanticsNodes()
            assertTrue(
                "page $pageNumber line ${line.number} does not expose its canonical text " +
                    "(${expected.take(40)}...)",
                found.isNotEmpty(),
            )
        }
        // The oracle is not vacuous: the corpus itself contains tatweels in some
        // verses, so a source tatweel MAY appear - but every ayah line's
        // canonical text on these pages must match its tokens exactly, which
        // the per-line assertion above already proves. A line whose drawn
        // string leaked into semantics would fail: the drawn string carries the
        // stretch this page needed, and it is not the verse.
    }

    @Test
    fun `the eight line page reads canonically`() {
        assertAyahLinesReadCanonically(2)
    }

    @Test
    fun `the fifteen line page reads canonically`() {
        assertAyahLinesReadCanonically(534)
    }

    @Test
    fun `the oracle rebuilds every line of the pages without loss`() {
        // Guards the oracle itself: every ayah line's rebuilt text must be
        // non-empty and every token of the page's verses must appear across the
        // lines in order, once each - the same property the grid's ranges hold
        // to, so a drift in the oracle names itself rather than the page.
        for (pageNumber in listOf(2, 534)) {
            val grid = MushafLines.load(context, pageNumber)
            val page = MushafData.load(context, pageNumber)
            val lineTexts = grid.lines.withIndex()
                .filter { it.value.type == GridLineType.AYAH }
                .map { expectedLineText(grid, it.index) }
            assertTrue("page $pageNumber produced no line text", lineTexts.all { it.isNotBlank() })
            val pageLetters = page.chapters.flatMap { chapter ->
                chapter.verses.map { verse ->
                    com.nuraldhikr.app.mushaf.splitWords(verse.text).joinToString("")
                }
            }
            val lineLetters = lineTexts
                .map { text ->
                    text.replace(Regex("[\\u06DD\\u0660-\\u0669\\s]"), "")
                }
                .joinToString("")
            assertEquals(
                "page $pageNumber: the oracle's lines do not carry the page's verses in order",
                pageLetters.joinToString(""),
                lineLetters,
            )
        }
    }
}
