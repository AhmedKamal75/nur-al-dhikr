package com.nuraldhikr.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** Android string resources stay complete across languages and preserve formatting arguments. */
class PrayerAlertLocalizationTest {

    private fun resourceMap(path: String): Map<String, String> {
        val file = File("src/main/res/$path/strings.xml")
        assertTrue("missing resource file: ${file.path}", file.isFile)
        val source = file.readText()
        val pattern = Regex("""<string\s+name="([^"]+)">([\s\S]*?)</string>""")
        return pattern.findAll(source).associate { match ->
            match.groupValues[1] to match.groupValues[2].trim()
        }
    }

    private fun formatArguments(value: String): List<String> =
        Regex("""%(?:([0-9]+)\$)?([sd])""").findAll(value)
            .map { "${it.groupValues[1]}:${it.groupValues[2]}" }
            .sorted()
            .toList()

    @Test
    fun `every default resource has a non-empty English counterpart with matching format arguments`() {
        val arabic = resourceMap("values")
        val english = resourceMap("values-en")
        val missing = arabic.keys - english.keys
        val extra = english.keys - arabic.keys
        assertTrue("English resources missing: ${missing.sorted()}", missing.isEmpty())
        assertTrue("English-only resources: ${extra.sorted()}", extra.isEmpty())

        for ((key, arabicValue) in arabic) {
            val englishValue = english.getValue(key)
            assertTrue("Arabic value is empty: $key", arabicValue.isNotBlank())
            assertTrue("English value is empty: $key", englishValue.isNotBlank())
            assertEquals("format arguments differ for $key", formatArguments(arabicValue), formatArguments(englishValue))
        }
    }

}
