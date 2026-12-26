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
     * A ceiling, not a style: high enough that a line with joins to spare is
     * filled, and only a line with almost none is left short. The page reports
     * the worst per-join stretch in em so the look is measured, not assumed.
     *
     * It has to sit ABOVE the style cap in tatweels or it silently becomes the
     * cap. At phone size a tatweel is about 0.18em, so a 3.5em join is 19
     * tatweels; at 12 this ceiling bound first, a line's six or so joins could
     * carry only 72 tatweels where it needed 116, and the page came out short
     * with the cap reported as if it were the reason.
     */
    const val MAX_PER_POINT = 24

    /**
     * Insert tatweels into one word, spread over its legal points and capped at
     * [cap] per point. Returns the word unchanged when it has no legal point.
     */
    fun stretch(word: String, count: Int, cap: Int = MAX_PER_POINT): String {
        if (count <= 0) return word
        val at = points(word)
        if (at.isEmpty()) return word
        val capacity = at.size * cap
        val want = count.coerceAtMost(capacity)
        val per = want / at.size
        val extra = want % at.size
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
     * Put the stretch in as FEW joins as possible.
     *
     * A printed line does not look stretched all over: most of its words are
     * untouched and the stretch lives in a handful of joins, each long enough to
     * read as a deliberate stretch. Spreading a little into every join reaches
     * the same width and reads as a comb - every word caught in a bar - which is
     * what the first attempt looked like.
     *
     * So this picks the fewest joins that can carry the stretch inside
     * [maxPerJoin], spreads them across the line rather than bunching them in one
     * word, and leaves every other join alone.
     */
    fun stretchFew(
        words: List<String>,
        count: Int,
        maxPerJoin: Int,
        // THE RUN IS THE UNIT THE EYE SEES. Two legal points in one word are
        // often adjacent, and their tatweels then draw as ONE unbroken run: at
        // eighteen per join the worst run measured 6.05em, thirty-three
        // tatweels, on page 534 - nearly twice the budget, because the cap
        // counted joins and the reader sees a run. A run cannot cross a space,
        // so a word's total bounds every run in it.
        maxPerWord: Int = maxPerJoin,
    ): List<String> {
        if (count <= 0 || maxPerJoin <= 0) return words
        data class Join(val word: Int, val at: Int)
        val joins = ArrayList<Join>()
        for ((w, word) in words.withIndex()) {
            for (at in points(word)) joins.add(Join(w, at))
        }
        if (joins.isEmpty()) return words
        val k = ((count + maxPerJoin - 1) / maxPerJoin).coerceIn(1, joins.size)
        val chosen = ArrayList<Int>(k)
        for (j in 0 until k) {
            chosen.add(if (k == 1) joins.size / 2 else Math.round(j * (joins.size - 1).toFloat() / (k - 1)))
        }
        val perJoin = IntArray(joins.size)
        var given = 0
        for ((i, index) in chosen.withIndex()) {
            val share = if (i == chosen.lastIndex) count - given else count / k
            val capped = share.coerceAtMost(maxPerJoin)
            perJoin[index] = capped
            given += capped
        }
        // Cap each word's total, because a word's tatweels can merge into one
        // run. Two joins in one word share the word's allowance instead of
        // taking the join allowance each.
        for (w in words.indices) {
            val mine = joins.indices.filter { joins[it].word == w && perJoin[it] > 0 }
            if (mine.size < 2) continue
            var total = mine.sumOf { perJoin[it] }
            if (total <= maxPerWord) continue
            total = maxPerWord
            val each = total / mine.size
            val extra = total % mine.size
            for ((k, idx) in mine.withIndex()) perJoin[idx] = each + if (k < extra) 1 else 0
        }
        val out = ArrayList<String>(words.size)
        for ((w, word) in words.withIndex()) {
            val sb = StringBuilder()
            for (i in word.indices) {
                sb.append(word[i])
                for ((index, join) in joins.withIndex()) {
                    if (join.word == w && join.at == i + 1 && perJoin[index] > 0) {
                        repeat(perJoin[index]) { sb.append(TATWEEL) }
                    }
                }
            }
            out.add(sb.toString())
        }
        return out
    }

    /**
     * SHARE THE RESIDUAL ACROSS EVERY JOIN THE LINE OFFERS.
     *
     * This is the print's rule, measured on page 534: its longest run on a line
     * ranges from 0.038 to 0.109 of the column, so the print sets the line first
     * and then shares what is left over across whatever joins that line happens
     * to have. Spreading a little everywhere gives short runs on an easy line and
     * longer ones on a hard line, which is the range the print shows.
     *
     * The rule this replaces - put the stretch in as FEW joins as possible - was
     * chosen on the evidence that spreading looked like a comb. The print is the
     * comb; its teeth are short. Minimising joins instead spends the whole cap on
     * every line it can, which gives a flat page at the ceiling rather than the
     * print's range.
     *
     * [cap] is a ceiling a hard line may reach, not the amount each join takes.
     */
    fun stretchEven(words: List<String>, count: Int, cap: Int): List<String> {
        if (count <= 0 || cap <= 0) return words
        data class Join(val word: Int, val at: Int)
        val joins = ArrayList<Join>()
        for ((w, word) in words.withIndex()) {
            for (at in points(word)) joins.add(Join(w, at))
        }
        if (joins.isEmpty()) return words
        val total = count.coerceAtMost(joins.size * cap)
        val perJoin = IntArray(joins.size) { total / joins.size + if (it < total % joins.size) 1 else 0 }
        val out = ArrayList<String>(words.size)
        for ((w, word) in words.withIndex()) {
            val sb = StringBuilder()
            for (i in word.indices) {
                sb.append(word[i])
                for ((index, join) in joins.withIndex()) {
                    if (join.word == w && join.at == i + 1 && perJoin[index] > 0) {
                        repeat(perJoin[index]) { sb.append(TATWEEL) }
                    }
                }
            }
            out.add(sb.toString())
        }
        return out
    }

    /**
     * Spread [count] tatweels across a line's words in proportion to the joins
     * each offers, never more than [cap] at any one join. The result may be short
     * of the request when the line has fewer joins than the stretch needs - the
     * caller decides what to do with a line that cannot be filled gracefully.
     */
    fun stretchLine(words: List<String>, count: Int, cap: Int = MAX_PER_POINT): List<String> {
        val total = linePoints(words)
        if (total == 0 || count <= 0) return words
        val capacity = total * cap
        val want = count.coerceAtMost(capacity)
        val out = ArrayList<String>(words.size)
        var given = 0
        for ((i, w) in words.withIndex()) {
            val p = points(w).size
            val share = if (i == words.lastIndex) want - given else (want.toLong() * p / total).toInt()
            given += share
            out.add(stretch(w, share, cap))
        }
        return out
    }
}
