package com.nuraldhikr.app

import android.content.Context
import android.content.res.Configuration
import android.content.res.Configuration
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.nuraldhikr.app.adhkar.AdhkarItem
import com.nuraldhikr.app.adhkar.AdhkarRepository
import com.nuraldhikr.app.adhkar.ReferenceLocalisation
import java.io.File
import java.util.Locale
import java.util.Locale
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * The Arabic citation, built from the real 168 items rather than from examples.
 *
 * The rule the map exists for is a negative one - no English inside an Arabic
 * sentence - and a negative is only checked by looking at every line the app can
 * produce. So this test builds all of them and looks for a Latin letter.
 *
 * It also measures the gap out loud: the map knows 10 of the collections the data
 * uses, 2 of its book names and none of its narrator names, so most lines lose a
 * clause tonight. The counts are printed, not asserted, because they are a data
 * fact that will move as the map fills in - the assertions are the two properties
 * that must hold whatever the map contains.
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34])
class ArabicCitationTest {

    private val module = File(".").canonicalFile
    private val baseContext: Context get() = ApplicationProvider.getApplicationContext()
    private val context: Context
        get() {
            val config = Configuration(baseContext.resources.configuration).apply {
                setLocale(Locale("ar"))
                setLayoutDirection(Locale("ar"))
            }
            return baseContext.createConfigurationContext(config)
        }

    private fun localizedContext(language: String): Context {
        val config = Configuration(baseContext.resources.configuration).apply {
            setLocale(Locale(language))
            setLayoutDirection(Locale(language))
        }
        return baseContext.createConfigurationContext(config)
    }

    private fun items(context: Context = this.context): List<AdhkarItem> =
        AdhkarRepository.load(context).flatMap { it.items }

    private fun citation(item: AdhkarItem, map: ReferenceLocalisation): String = map.citation(
        grade = item.grade,
        collection = item.collection,
        book = item.book,
        hadith = item.hadith,
        narrator = item.narrator,
        chapter = item.chapter,
    )

    @Test
    fun `no Arabic citation contains a Latin letter`() {
        val map = ReferenceLocalisation.load(context)
        val lines = items().map { it.id to citation(it, map) }
        val mixed = lines.filter { (_, line) -> line.any { it in 'A'..'Z' || it in 'a'..'z' } }
        assertEquals("citations mixing scripts:\n" + mixed.joinToString("\n"), emptyList<Any>(), mixed)

        val empty = lines.filter { (id, line) ->
            line.isBlank() && items().first { it.id == id }.let {
                it.grade.isNotBlank() || it.collection.isNotBlank() || it.hadith.isNotBlank()
            }
        }
        assertEquals("items with a reference and no Arabic line:\n$empty", emptyList<Any>(), empty)

        // The narrator table moved into the map from the web app's own table, so
        // the clause that was missing at every item is now there wherever the map
        // knows the name.
        val withBook = items().count { citation(it, map).contains("\u0643\u062A\u0627\u0628") }
        val withNarrator = items().count { citation(it, map).contains("\u0631\u0648\u0627\u0647") }
        val withDigits = items().count { citation(it, map).any { ch -> ch in '\u0660'..'\u0669' } }
        listOf("adh-mor-001", "adh-mor-010", "adh-mor-003a", "glm-ds-039").forEach { id ->
            lines.firstOrNull { it.first == id }?.let { println("citation ${it.first}: ${it.second}") }
        }
        println(
            "citation map: ${items().size} items, ${lines.count { it.second.isNotBlank() }} lines, " +
                "$withBook with a book clause, $withNarrator with a narrator, $withDigits with a number",
        )
    }

    @Test
    fun `the surah label follows the context after either locale is loaded first`() {
        fun line(language: String): String = ReferenceLocalisation.load(localizedContext(language)).citation(
            grade = "Quran",
            collection = "Quran",
            book = "",
            hadith = "",
            narrator = "",
            chapter = "2",
        )

        val english = line("en")
        val arabic = line("ar")
        assertTrue("English resource context did not supply its label: $english", english.contains("Surah البقرة"))
        assertTrue("Arabic resource context retained the English label: $arabic", arabic.contains("سورة البقرة"))
        // And switching back is not served the Arabic cache entry either.
        assertTrue("English label drifted after Arabic was loaded: ${line("en")}", line("en").contains("Surah البقرة"))
    }

    @Test
    fun `the surah label follows the context after either locale is loaded first`() {
        fun line(language: String): String = ReferenceLocalisation.load(localizedContext(language)).citation(
            grade = "Quran",
            collection = "Quran",
            book = "",
            hadith = "",
            narrator = "",
            chapter = "2",
        )

        val english = line("en")
        val arabic = line("ar")
        assertTrue("English resource context did not supply its label: $english", english.contains("Surah البقرة"))
        assertTrue("Arabic resource context retained the English label: $arabic", arabic.contains("سورة البقرة"))
        assertTrue("English label drifted after Arabic was loaded: ${line("en")}", line("en").contains("Surah البقرة"))
    }

    @Test
    fun `the maps own example comes out in the maps own order`() {
        val map = ReferenceLocalisation.load(context)
        // The map's example is adh-mor-001 with an Arabic narrator, which the data
        // does not carry yet. Its own book word ("كتاب الصلاة - صلاة المسافرين")
        // is not the word its book table gives for that book
        // ("كتاب صلاة المسافرين وقصرها"), so this checks the ORDER the example
        // shows - grade, collection, book, number, narrator - and takes the book
        // word from the table, which is what the screen will show.
        val built = map.citation(
            grade = "Quran",
            collection = "Sahih Muslim",
            book = "The Book of Prayer - Travellers",
            hadith = "810",
            narrator = "\u0623\u0628\u064A\u0651 \u0628\u0646 \u0643\u0639\u0628",
            chapter = "",
        )
        assertEquals(
            "\u0642\u0631\u0622\u0646 \u00B7 \u0635\u062D\u064A\u062D \u0645\u0633\u0644\u0645\u060C " +
                "\u0643\u062A\u0627\u0628 \u0635\u0644\u0627\u0629 \u0627\u0644\u0645\u0633\u0627\u0641\u0631\u064A\u0646 " +
                "\u0648\u0642\u0635\u0631\u0647\u0627\u060C \u0668\u0661\u0660\u060C " +
                "\u0631\u0648\u0627\u0647 \u0623\u0628\u064A\u0651 \u0628\u0646 \u0643\u0639\u0628",
            built,
        )
    }

    @Test
    fun `a collection list pairs each number with its own book`() {
        val map = ReferenceLocalisation.load(context)
        val built = map.citation(
            grade = "Sahih",
            collection = "Sahih Muslim; Sunan Abi Dawud",
            book = "",
            hadith = "2723; 5071",
            narrator = "",
            chapter = "",
        )
        assertEquals(
            "\u0635\u062D\u064A\u062D \u00B7 \u0635\u062D\u064A\u062D \u0645\u0633\u0644\u0645 " +
                "\u0662\u0667\u0662\u0663\u060C \u0633\u0646\u0646 \u0623\u0628\u064A \u062F\u0627\u0648\u062F " +
                "\u0665\u0660\u0667\u0661",
            built,
        )
    }

    @Test
    fun `a collection the map cannot name is dropped and its number kept`() {
        val map = ReferenceLocalisation.load(context)
        val built = map.citation(
            grade = "Sahih",
            collection = "Ibn as-Sunni; Sahih Muslim",
            book = "",
            hadith = "12; 34",
            narrator = "",
            chapter = "",
        )
        assertFalse("the unmapped collection leaked: $built", built.contains("Ibn as-Sunni"))
        assertTrue("the mapped collection was lost: $built", built.contains("\u0635\u062D\u064A\u062D \u0645\u0633\u0644\u0645 \u0663\u0664"))
        assertTrue("the dropped collection's number was lost: $built", built.contains("\u0661\u0662"))

        // The real row: Ibn al-Sunni carries no number at all. Whether the map
        // names the collection or not, the line is Arabic, starts with the grade
        // and invents nothing.
        val item = items().first { it.collection.contains("Ibn as-Sunni") || it.collection.contains("Ibn al-Sunni") }
        val real = citation(item, map)
        assertTrue("not a citation: $real", real.startsWith("\u0635\u062D\u064A\u062D"))
    }

    @Test
    fun `an editorial note in a collection field is not rendered`() {
        val map = ReferenceLocalisation.load(context)
        val item = items().first { it.collection.contains("Al-Albani") }
        val line = citation(item, map)
        assertFalse("the Al-Albani note reached the reader: $line", line.contains("Albani"))
        // Not special-cased: the omission is the map missing the name, so the code
        // that builds the line must not know the note exists.
        val source = File(
            module,
            "src/main/java/com/nuraldhikr/app/adhkar/ReferenceLocalisation.kt",
        ).readText()
        assertFalse("the citation code special-cases the note", source.contains("Albani"))
    }

    @Test
    fun `the asset is the web apps own map`() {
        val source = File(module, "../../data/reference-localisation.json").canonicalFile
        val copy = File(module, "src/main/assets/reference-localisation.json")
        assumeTrue("no web source at ${source.path}", source.isFile)
        assertTrue("no asset at ${copy.path}", copy.isFile)
        assertTrue(
            "the asset drifted from the web app's map",
            source.readBytes().contentEquals(copy.readBytes()),
        )
    }
}
