package com.nuraldhikr.app

import com.nuraldhikr.app.mushaf.Kashida
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Kashida points, checked against the letters that can and cannot carry a
 * stretch.
 *
 * The rule is the alphabet's, not a preference: a letter that does not connect
 * to the letter after it ends the stroke, so nothing may be inserted after it.
 * Getting this wrong does not look like a bug - it looks like a font with a
 * strange gap in it - so it is checked rather than eyeballed.
 */
class KashidaTest {
    private val tatweel = '\u0640'

    @Test
    fun `points sit between joining letters only`() {
        // ب connects forward, س connects backward: one point after ب. س to م is
        // the second. م is last, so nothing after it.
        assertEquals(2, Kashida.points("بسم").size)
        // ا never connects forward, so a word opening with it offers nothing there.
        assertTrue(Kashida.points("اب").isEmpty())
        // A word whose letters all connect offers a point at each join.
        assertEquals(2, Kashida.points("كتب").size)
    }

    @Test
    fun `stretch inserts the count it is given and nothing else`() {
        val stretched = Kashida.stretch("بسم", 3)
        assertEquals(3, stretched.count { it == tatweel })
        // The letters are untouched and in order.
        assertEquals("بسم", stretched.filter { it != tatweel })
    }

    @Test
    fun `a word with no legal point is returned unchanged`() {
        assertEquals("واو", Kashida.stretch("واو", 5))
    }

    /**
     * Kashida is a rendering decision, never a change to the text. Every stretch
     * this code produces must be the original words with U+0640 INSERTED - not a
     * substituted letter, not a reordered pair - because anything else quietly
     * corrupts copy, search, selection, screen readers and verse indexing at
     * once, and does it without an error.
     */
    @Test
    fun `a stretch only ever inserts tatweels, never changes a character`() {
        val words = listOf("بسم", "الله", "الرحمن", "الرحيم", "متكئين", "ثلاثة")
        for (count in 0..40) {
            val few = Kashida.stretchFew(words, count, maxPerJoin = 12)
            assertEquals("stretchFew at $count", words, few.map { w -> w.filter { it != tatweel } })
            val line = Kashida.stretchLine(words, count, cap = 12)
            assertEquals("stretchLine at $count", words, line.map { w -> w.filter { it != tatweel } })
        }
    }

    @Test
    fun `a line's stretch is spread across its words`() {
        val words = listOf("بسم", "الله", "الرحمن")
        val stretched = Kashida.stretchLine(words, 9)
        val total = stretched.sumOf { w -> w.count { it == tatweel } }
        assertEquals(9, total)
        assertTrue("every word kept its letters", stretched.indices.all { i ->
            stretched[i].filter { it != tatweel } == words[i]
        })
    }
}
