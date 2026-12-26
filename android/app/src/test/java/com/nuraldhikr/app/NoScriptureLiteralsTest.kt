package com.nuraldhikr.app

import java.io.File
import java.text.Normalizer
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Scripture in this app comes from the corpus and is never retyped.
 *
 * That rule was broken once, silently: the mushaf's basmala line was drawn from a
 * hand-typed literal that differed from Qur'an 1:1 in eight code points - a
 * different sukun glyph at two joined letters, and five marks in the wrong order.
 * Nothing caught it, because nothing compared the two.
 *
 * Three checks, because one is not enough:
 *
 * 1. No Arabic string literal at all in the `mushaf` package. That package draws
 *    scripture, so everything Arabic it shows must arrive from `assets/`.
 * 2. No Arabic literal anywhere else in the native source may match a verse of
 *    the corpus once the diacritics are stripped. A comparison of exact bytes
 *    would have missed the basmala - it was the same letters with different
 *    marks - so the comparison is on the letters.
 * 3. No UI string in `res/values/strings.xml` may carry a verse either, so a
 *    retyped ayah cannot hide inside a label.
 *
 * Comments are not literals and are not flagged: a comment quoting a verse to
 * explain a line break is a note about the code, not text the app draws.
 */
class NoScriptureLiteralsTest {
    private val module = File(".").canonicalFile
    private val sources = File(module, "src/main/java")
    private val assets = File(module, "src/main/assets/mushaf")
    private val strings = File(module, "src/main/res/values/strings.xml")

    private val arabic = Regex("[\\u0600-\\u06FF]")
    private val stringLiteral = Regex("\"([^\"\\\\]|\\\\.)*\"")

    /** Letters only: the marks are what a hand-typed copy gets wrong. */
    private fun bare(text: String): String {
        val marks = "\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640"
        return Normalizer.normalize(text, Normalizer.Form.NFC)
            .replace(Regex("[$marks]"), "")
            .replace(Regex("\\s+"), "")
    }

    private fun withoutComments(text: String): String {
        val noBlock = text.replace(Regex("/\\*[\\s\\S]*?\\*/"), " ")
        return noBlock.lineSequence()
            .joinToString("\n") { line ->
                val idx = line.indexOf("//")
                if (idx >= 0) line.substring(0, idx) else line
            }
    }

    private fun arabicLiterals(): List<Triple<File, Int, String>> {
        assertTrue("source directory is missing: $sources", sources.isDirectory)
        val out = mutableListOf<Triple<File, Int, String>>()
        sources.walkTopDown()
            .filter { it.isFile && it.extension == "kt" }
            .forEach { file ->
                val text = withoutComments(file.readText())
                text.lineSequence().forEachIndexed { i, line ->
                    for (match in stringLiteral.findAll(line)) {
                        if (arabic.containsMatchIn(match.value)) {
                            out.add(Triple(file, i + 1, match.value))
                        }
                    }
                }
            }
        return out
    }

    /**
     * The page files, and only them: the corpus names a page by its number.
     *
     * `assets/mushaf/` also holds the generated indexes - lines.json, division.json,
     * pagination.json - and a rule of "every json here is a page" reads them as
     * pages. It did: `getJSONArray("chapters")` on division.json throws, and the
     * two checks below then failed as a JSONException, which reads on the board
     * exactly like a verse found in the source. Neither check had compared a
     * single literal for the hours that stood. Selecting by the name the corpus
     * guarantees keeps that from needing a list of what to skip, which would rot
     * the next time an index is added.
     */
    private fun pageFiles(): List<File> =
        assets
            .listFiles { f -> f.extension == "json" && f.nameWithoutExtension.toIntOrNull() != null }
            ?.sortedBy { it.nameWithoutExtension.toInt() }
            ?: emptyList()

    /** Every verse of the corpus long enough to be quoted, diacritics stripped. */
    private fun corpusVerses(): List<String> {
        assertTrue("the corpus is missing: $assets", assets.isDirectory)
        val pages = pageFiles()
        assertEquals("the corpus is not the whole book", 604, pages.size)
        val verses = mutableListOf<String>()
        for (file in pages) {
            val chapters = JSONObject(file.readText()).getJSONArray("chapters")
            for (c in 0 until chapters.length()) {
                val versesJson = chapters.getJSONObject(c).getJSONArray("verses")
                for (v in 0 until versesJson.length()) {
                    val text = versesJson.getJSONObject(v).getString("text").trim()
                    // Short verses ("الٓمٓ") are two letters and would match a label
                    // by accident; the rule is about text long enough to be quoted.
                    if (text.length >= 12) verses.add(bare(text))
                }
            }
        }
        assertTrue("no verses were read from the corpus", verses.isNotEmpty())
        return verses
    }

    @Test
    fun `the mushaf package holds no Arabic literal`() {
        val findings = arabicLiterals()
            .filter { it.first.path.replace('\\', '/').contains("/mushaf/") }
            .map { "${it.first.relativeTo(module)}:${it.second}: ${it.third.take(80)}" }
        assertEquals(
            "Arabic string literals in the mushaf package. Everything it draws comes from " +
                "assets/, so a literal here is a retyped verse:\n" + findings.joinToString("\n"),
            0,
            findings.size,
        )
    }

    @Test
    fun `no Arabic literal anywhere in the source matches a verse`() {
        val verses = corpusVerses()

        val findings = arabicLiterals()
            .filter { (_, _, literal) ->
                val letters = bare(literal.trim('"'))
                letters.length >= 12 && verses.any { verse -> letters.contains(verse) }
            }
            .map { "${it.first.relativeTo(module)}:${it.second}: ${it.third.take(80)}" }
        assertEquals(
            "Arabic literals that match a verse of the corpus:\n" + findings.joinToString("\n"),
            0,
            findings.size,
        )
    }

    @Test
    fun `no UI string carries a verse of the corpus`() {
        assertTrue("strings.xml is missing: $strings", strings.isFile)
        val verses = corpusVerses()
        val values = Regex("<string[^>]*>([\\s\\S]*?)</string>").findAll(strings.readText())
            .map { it.groupValues[1] }
            .filter { arabic.containsMatchIn(it) }
            .toList()
        val findings = values.filter { value ->
            val letters = bare(value)
            letters.length >= 12 && verses.any { verse -> letters.contains(verse) }
        }
        assertEquals(
            "UI strings that carry a verse of the corpus:\n" + findings.joinToString("\n"),
            0,
            findings.size,
        )
    }
}
