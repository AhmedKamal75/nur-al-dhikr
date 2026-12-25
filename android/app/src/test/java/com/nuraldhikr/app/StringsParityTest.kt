package com.nuraldhikr.app

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * EVERY STRING EXISTS IN BOTH LANGUAGES.
 *
 * The English build shipped with 44 keys that only existed in Arabic, so the English
 * settings and occasions screens showed Arabic headings, Arabic sentences and
 * Arabic-Indic digits beside English ones. Nothing failed: a missing translation falls
 * back to the default language silently, which is why it survived a run whose stills
 * were looked at. This test fails on the next key that lands in one file only.
 */
class StringsParityTest {

    private val values = File("src/main/res/values/strings.xml")
    private val valuesEn = File("src/main/res/values-en/strings.xml")

    private fun keys(file: File): Set<String> {
        assertTrue("missing ${file.path}", file.isFile)
        return Regex("""<string name="([^"]+)"""").findAll(file.readText())
            .map { it.groupValues[1] }.toSet()
    }

    @Test
    fun `the two languages define the same keys`() {
        val ar = keys(values)
        val en = keys(valuesEn)
        assertTrue("no strings parsed; the format changed", ar.size > 50)
        assertEquals("keys only in the default (Arabic) file", emptySet<String>(), ar - en)
        assertEquals("keys only in the English file", emptySet<String>(), en - ar)
    }

    @Test
    fun `no English string is left in Arabic script`() {
        // A copy-paste that puts the Arabic sentence under the English key is the same
        // defect as a missing key, and it passes a key-parity check.
        val arabic = Regex("[\\u0600-\\u06FF]")
        val offenders = Regex("""<string name="([^"]+)">(.*?)</string>""", RegexOption.DOT_MATCHES_ALL)
            .findAll(valuesEn.readText())
            .filter { arabic.containsMatchIn(it.groupValues[2]) }
            .map { it.groupValues[1] }
            .toList()
        assertEquals("English strings containing Arabic script: $offenders", emptyList<String>(), offenders)
    }
}
