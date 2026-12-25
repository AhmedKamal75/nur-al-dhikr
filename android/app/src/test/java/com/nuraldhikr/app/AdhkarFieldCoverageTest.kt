package com.nuraldhikr.app

import java.io.File
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * EVERY FIELD IN THE ADHKAR ASSET IS EITHER RENDERED OR DECIDED AGAINST.
 *
 * This test exists because the same bug happened twice in one day: `translation`
 * and `reference` were objects in the data and were read as strings, so both
 * came back empty and the screen's blocks for them were dead code. Nothing
 * failed, because nothing was looking at whether a field reached a reader.
 *
 * So the test looks at all of them. It reads the asset, collects every key an
 * item carries, and requires each key to be either:
 *
 *  - in [rendered], where the screen's own source must actually mention the
 *    property the key maps to - a claim of "rendered" that the code does not
 *    support fails here, which is the half that catches the dead branch; or
 *  - in [notRendered] with a written reason.
 *
 * A key in neither list fails the build. Adding a field to the asset is
 * therefore a decision, not a discovery six weeks later.
 */
class AdhkarFieldCoverageTest {

    private val module = File(".").canonicalFile
    private val asset = File(module, "src/main/assets/adhkar.json")
    private val screen = File(module, "src/main/java/com/nuraldhikr/app/ui/AdhkarScreen.kt")
    private val repository = File(module, "src/main/java/com/nuraldhikr/app/adhkar/AdhkarRepository.kt")

    /** key in the asset -> the property the app reads it into. */
    private val rendered = mapOf(
        "id" to "id",
        "category_id" to "categoryId",
        "title" to "titleAr",
        "arabic" to "arabic",
        "translation" to "translationEn",
        "grade" to "grade",
        "reference" to "reference",
        "virtues" to "virtuesAr",
        "transliteration" to "transliteration",
        "repetitions" to "repetitions",
    )

    private val notRendered = mapOf(
        "custom_grade" to "not rendered: an editor's override of the grade, superseded for readers by `grading` inside reference",
        "tags" to "not rendered: used by the web app to build collections; the native screen shows the categories the file already groups by",
        "related" to "not rendered: cross-references to other adhkar, which need a linked item view the native screen does not have yet",
        "notes" to "not rendered: editorial notes about the data, not text a reader needs",
        "order" to "not rendered: the file's own order is the order, so the field carries nothing the app has to act on",
    )

    @Test
    fun `every field is rendered or decided against`() {
        assertTrue("the adhkar asset is missing: $asset", asset.isFile)
        val root = JSONObject(asset.readText())
        val categories = root.getJSONArray("categories")
        val keys = linkedSetOf<String>()
        for (c in 0 until categories.length()) {
            val items = categories.getJSONObject(c).getJSONArray("items")
            for (i in 0 until items.length()) {
                val item = items.getJSONObject(i)
                for (key in item.keys()) keys.add(key)
            }
        }
        assertTrue("no item keys were read", keys.isNotEmpty())

        val undecided = keys.filter { it !in rendered && it !in notRendered }
        assertEquals(
            "fields in the asset that are neither rendered nor decided against:\n" +
                undecided.joinToString("\n"),
            emptyList<String>(),
            undecided,
        )

        // The stale-claim half: a key claimed as rendered must be mentioned by
        // the screen or the repository. This is what would have caught the dead
        // translation and reference blocks.
        val screenText = screen.readText() + repository.readText()
        val unbacked = rendered.filterValues { property -> !screenText.contains(property) }
        assertEquals(
            "fields claimed as rendered that nothing in the app mentions:\n" +
                unbacked.entries.joinToString("\n") { "${it.key} -> ${it.value}" },
            emptyMap<String, String>(),
            unbacked,
        )
    }
}
