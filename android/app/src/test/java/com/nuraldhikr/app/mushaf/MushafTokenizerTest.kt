package com.nuraldhikr.app.mushaf

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The tokenizer keeps the Qur'anic signs the layout must show without letting
 * them become placement units.
 *
 * #306: the grid reconstructed each line from the bundled page text but the
 * tokenizer dropped standalone pause and rubric signs, so the native page was
 * less faithful than the source and the web reader. The display stream now
 * carries them while the LEXICAL word list - the one MushafLines indexes into -
 * is untouched, so the count and every word index still line up with the
 * page-grid ranges. Nothing is normalised: the source characters come through
 * in order, and no rendering tatweel is ever introduced here.
 */
class MushafTokenizerTest {
    private val wau = '\u06DB' // ۛ
    private val sal = '\u06D6' // ۖ
    private val qala = '\u06D7' // ۗ
    private val rub = '\u06DE' // ۞
    private val tatweel = '\u0640'

    @Test
    fun `detached signs survive display tokenization in source order`() {
        val text = "بسم $wau الله $sal الرحمن $qala الرحيم"
        val joined = displayWords(text).joinToString(" ")
        val signs = joined.filter { it == wau || it == sal || it == qala }
        assertEquals(listOf(wau, sal, qala), signs.toList())
    }

    @Test
    fun `a leading rubric sign is carried onto the next token`() {
        val display = displayWords("$rub فنبذنه")
        assertEquals(1, display.size)
        // The sign is carried onto the next token - attached, not a token of its own.
        assertEquals("${rub}فنبذنه", display[0])
    }

    @Test
    fun `a trailing sign attaches to the preceding token`() {
        val display = displayWords("بسم الله $rub")
        assertEquals(2, display.size)
        assertEquals("الله$rub", display[1])
    }

    /**
     * The load-bearing invariant: signs are shown but they are not placement
     * units. The lexical count MushafLines.unitWords indexes into must be
     * identical with and without the sign work, or the page-grid ranges shift.
     */
    @Test
    fun `signs never change the lexical placement-unit count`() {
        val texts = listOf(
            "بسم $wau الله $sal الرحمن $qala الرحيم",
            "$rub فنبذنه بالعراء وهو سقيم",
            "سبحان $wau الذي أسرى $sal بعبده",
        )
        for (text in texts) {
            assertEquals(text, splitWords(text).size, displayWords(text).size)
        }
    }

    @Test
    fun `stripping the signs returns the exact lexical words`() {
        val text = "بسم $wau الله $sal الرحمن $qala الرحيم $rub"
        val stripped = displayWords(text).map { w ->
            w.filter { it != wau && it != sal && it != qala && it != rub }
        }
        assertEquals(splitWords(text), stripped)
    }

    /**
     * The guarantee that matters most for scripture: display tokenisation is
     * lossless over the source characters - same letters and signs, same order.
     */
    @Test
    fun `every source character survives in order`() {
        val text = "سبحان $wau الذي أسرى $sal بعبده $qala ليلا $rub من المسجد الحرام"
        val sourceChars = text.filter { !it.isWhitespace() }
        val displayChars = displayWords(text).joinToString("").filter { !it.isWhitespace() }
        assertEquals(sourceChars, displayChars)
        // And no rendering tatweel is invented by the tokenizer.
        assertFalse(displayWords(text).any { w -> w.contains(tatweel) })
    }

    @Test
    fun `the lexical tokenizer still drops bare signs`() {
        // splitWords is the placement-unit oracle: a bare sign is not a word.
        assertTrue(splitWords("$rub").isEmpty())
        assertEquals(listOf("بسم"), splitWords("بسم $wau"))
    }
}
