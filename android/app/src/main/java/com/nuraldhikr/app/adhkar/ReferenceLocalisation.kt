package com.nuraldhikr.app.adhkar

import android.content.Context
import com.nuraldhikr.app.mushaf.toArabicDigits
import org.json.JSONObject
import java.util.Locale

/**
 * The Arabic words of a citation line, read from
 * `assets/reference-localisation.json`.
 *
 * ONE COPY, READ BY BOTH SURFACES. The file lives in the web app's `data/` and is
 * copied into this app's assets byte for byte, the same way the page files are, so
 * the web and the native screen cannot say different things about the same hadith.
 * It carries the grade words, the collection names, the book names it knows, the
 * connective words, the two separators and the digits convention.
 *
 * THE MAP IS NOT COMPLETE, AND THE RULE IS ABOUT WHAT THAT LOOKS LIKE: anything
 * the map does not know is OMITTED, never rendered in English inside an Arabic
 * sentence. A reader loses a clause and still has the collection, the number and
 * the narrator; they never meet two scripts in one line. When nothing mapped
 * survives except the number, the number alone is still a citation someone can
 * check. This is why every lookup here returns null rather than a fallback to the
 * data's English string - the fallback is the defect the rule exists to prevent.
 */
class ReferenceLocalisation private constructor(
    private val grades: Map<String, String>,
    private val collections: Map<String, String>,
    private val books: Map<String, String>,
    private val narratedBy: String,
    private val comma: String,
    private val separator: String,
) {

    /**
     * The Arabic citation line for one item, e.g.
     * «قرآن · صحيح مسلم، ٨١٠» - with every clause the map cannot speak left out.
     *
     * The pieces come from the data's own `reference` object; nothing is parsed
     * back out of the English line the reader sees in the other language.
     */
    fun citation(
        grade: String,
        collection: String,
        book: String,
        hadith: String,
        narrator: String,
    ): String {
        val gradeWord = grades[grade.trim()]
        val numbers = split(hadith)
        val segments = split(collection)
        // A collection list and a number list of the same length are one citation
        // written in two columns - "Sahih Muslim; Sunan Abi Dawud" against
        // "2723; 5071" - so each number belongs beside its own collection rather
        // than stacked at the end where it no longer says which book it names.
        val paired = segments.size > 1 && segments.size == numbers.size

        val head = mutableListOf<String>()
        gradeWord?.let { head.add(it) }
        val orphans = mutableListOf<String>()

        segments.forEachIndexed { index, segment ->
            val word = collectionWord(nameOf(segment))
            if (word == null) {
                // The clause is dropped, and the number it carried is not: the
                // rule keeps every number it can, because a number is what makes
                // the line checkable.
                if (paired) orphans.add(numbers[index])
                return@forEachIndexed
            }
            var digits = digitsOf(segment)
            if (digits.isEmpty() && paired) digits = numbers[index]
            val suffix = if (digits.isEmpty()) "" else " ${toArabicDigits(digits)}"
            // The grade word is already the Qur'an's name in the line; saying it
            // twice reads as two sources. Keep the verse, drop the repetition.
            if (head.size == 1 && head[0] == word && suffix.isNotEmpty()) {
                head[0] = word + suffix
            } else if (!head.contains(word + suffix)) {
                head.add(word + suffix)
            }
        }

        val tail = mutableListOf<String>()
        bookWord(book)?.let { tail.add(it) }
        if (orphans.isNotEmpty()) {
            tail.add(toArabicDigits(orphans.joinToString(", ")))
        } else if (numbers.isNotEmpty() && !paired) {
            // The map's own example puts the number after the book, not beside the
            // collection: «صحيح مسلم، كتاب الصلاة، ٨١٠».
            tail.add(toArabicDigits(numbers.joinToString(", ")))
        }
        narratorWord(narrator)?.let { tail.add("$narratedBy $it") }

        // The map's example sets the grade apart with the separator and everything
        // after it with commas: «قرآن · صحيح مسلم، كتاب ...، ٨١٠، رواه ...». A second
        // collection is another clause, so it takes a comma too, not a separator.
        return if (head.size >= 2) {
            head[0] + separator + (head.drop(1) + tail).joinToString(comma)
        } else {
            (head + tail).joinToString(comma)
        }
    }

    private fun collectionWord(name: String): String? {
        val key = normalise(name)
        collections[key]?.let { return it }
        // The Qur'an is named by its grade word in this map rather than by a
        // collection row, so "Quran 3:173" becomes «قرآن ٣:١٧٣».
        if (key == "quran" || key == "qur'an" || key == "the qur'an") return grades["Quran"]
        return null
    }

    private fun bookWord(book: String): String? = books[normalise(book)]

    /**
     * A narrator is named in Arabic or not at all. The data carries transliterated
     * names ("Ubayy ibn Ka'b") and the map carries no narrator table yet, so the
     * clause is left out rather than putting Latin letters inside an Arabic line.
     */
    private fun narratorWord(narrator: String): String? {
        val name = narrator.trim()
        if (name.isEmpty()) return null
        if (name.any { it in 'A'..'Z' || it in 'a'..'z' }) return null
        return name
    }

    private fun nameOf(segment: String): String =
        segment.trim().takeWhile { !it.isDigit() }.trim()

    private fun digitsOf(segment: String): String =
        segment.trim().dropWhile { !it.isDigit() }.trim()

    private fun split(value: String): List<String> =
        value.split(';', ',').map { it.trim() }.filter { it.isNotEmpty() }

    companion object {
        private var cached: ReferenceLocalisation? = null

        /**
         * The map's keys are the data's names in lower case; the dash, the
         * apostrophe and a leading "The" are the three ways the same name is
         * written in different rows, so they are folded before the lookup.
         */
        private fun normalise(value: String): String = value.trim()
            .lowercase(Locale.ROOT)
            .replace('\u2014', '-')
            .replace('\u2013', '-')
            .replace('\u2019', '\'')
            .replace('\u2018', '\'')
            .replace(Regex("^the\\s+"), "")
            .replace(Regex("\\s*[-]\\s*"), " - ")
            .replace(Regex("\\s+"), " ")

        @Synchronized
        fun load(context: Context): ReferenceLocalisation {
            cached?.let { return it }
            val root = JSONObject(
                context.assets.open("reference-localisation.json")
                    .bufferedReader().use { it.readText() },
            )
            val connectives = root.getJSONObject("connectives")
            val localisation = ReferenceLocalisation(
                grades = root.getJSONObject("grades").toStringMap(),
                collections = root.getJSONObject("collections").toStringMap().mapKeys { normalise(it.key) },
                books = root.getJSONObject("books").getJSONObject("table").toStringMap()
                    .mapKeys { normalise(it.key) },
                narratedBy = connectives.optString("narratedBy"),
                comma = connectives.optString("comma", "\u060C "),
                separator = connectives.optString("separator", " \u00B7 "),
            )
            cached = localisation
            return localisation
        }

        private fun JSONObject.toStringMap(): Map<String, String> =
            keys().asSequence().associateWith { optString(it) }
    }
}
