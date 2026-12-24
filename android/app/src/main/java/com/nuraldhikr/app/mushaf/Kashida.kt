package com.nuraldhikr.app.mushaf

/**
 * Kashida: stretching a line to its width by elongating the letters, which is
 * how a printed mushaf fills a line.
 *
 * The alternative is what the app did first - spread the words apart - and it is
 * visibly not the print: the words drift, the line looks airy, and a reader who
 * knows the page notices. U+0640 ARABIC TATWEEL inserted at a legal point
 * elongates the join between two letters instead, leaving the words where they
 * belong.
 *
 * A legal point is between a letter that connects forward and one that connects
 * backward. Arabic letters that never connect forward (ا د ذ ر ز و and their
 * forms, plus ة ء) end a word's stroke, so nothing may be inserted after them;
 * a letter that does not connect backward has nothing to join. Marks (harakat)
 * are skipped when looking for the next letter, because they belong to the
 * letter before them and are not part of the join.
 *
 * Nothing here touches the text: the stored verse is unchanged and the
 * tatweels exist only in the string this file returns for drawing.
 */
object Kashida {
    private const val TATWEEL = '\u0640'

    /** Letters that connect to the letter that follows them. */
    private fun connectsForward(c: Char): Boolean = when (c) {
        // Non-joining forms: alef, dal, dhal, ra, zay, waw, and the stand-alone
        // hamza, ta marbuta and alef maqsura's isolated form.
        'ا', 'أ', 'إ', 'آ', 'ٱ', 'د', 'ذ', 'ر', 'ز', 'و', 'ؤ', 'ء', 'ة', 'ى', 'ٮ' -> false
        else -> isArabicLetter(c)
    }

    /** Letters that connect to the letter before them. */
    private fun connectsBackward(c: Char): Boolean = isArabicLetter(c) && c != 'ء'

    private fun isArabicLetter(c: Char): Boolean =
        (c in '\u0621'..'\u064A') || (c in '\u0671'..'\u06D3') || (c in '\u06FA'..'\u06FF')

    private fun isMark(c: Char): Boolean =
        (c in '\u0610'..'\u061A') || (c in '\u064B'..'\u065F') || c == '\u0670' ||
            (c in '\u06D6'..'\u06ED') || c == '\u0640'

    /** Every index in [word] where a tatweel may be inserted, in order. */
    fun points(word: String): List<Int> {
        val out = ArrayList<Int>()
        for (i in word.indices) {
            if (!connectsForward(word[i])) continue
            var j = i + 1
            while (j < word.length && isMark(word[j])) j++
            if (j < word.length && connectsBackward(word[j])) out.add(i + 1)
        }
        return out
    }

    /**
     * Insert [count] tatweels into one word, spread as evenly as the word's legal
     * points allow. Returns the word unchanged when it has no legal point, which
     * is the honest answer rather than stretching something that cannot stretch.
     */
    fun stretch(word: String, count: Int): String {
        if (count <= 0) return word
        val at = points(word)
        if (at.isEmpty()) return word
        val per = count / at.size
        val extra = count % at.size
        val sb = StringBuilder()
        var next = 0
        for (i in word.indices) {
            sb.append(word[i])
            if (next < at.size && at[next] == i + 1) {
                repeat(per + if (next < extra) 1 else 0) { sb.append(TATWEEL) }
                next++
            }
        }
        return sb.toString()
    }

    /** How many legal points the whole line offers. */
    fun linePoints(words: List<String>): Int = words.sumOf { points(it).size }

    /**
     * Spread [count] tatweels across a line's words, proportional to how many
     * legal points each word has, so no single word takes all the stretch.
     */
    fun stretchLine(words: List<String>, count: Int): List<String> {
        val total = linePoints(words)
        if (total == 0 || count <= 0) return words
        val out = ArrayList<String>(words.size)
        var given = 0
        for ((i, w) in words.withIndex()) {
            val p = points(w).size
            val share = if (i == words.lastIndex) count - given else (count.toLong() * p / total).toInt()
            given += share
            out.add(stretch(w, share))
        }
        return out
    }
}
