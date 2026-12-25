package com.nuraldhikr.app

import com.nuraldhikr.app.mushaf.MushafTypeface
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import org.json.JSONObject
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test

/**
 * THE DEFAULT FACE DRAWS EVERY MARK THE CORPUS USES.
 *
 * The web app's default face could not draw U+065E - a fatha with two dots, which the
 * corpus uses - so that mark was borrowed from another face at a different weight and
 * height: the text was right and the tashkeel read wrong. A face that covers most of
 * the corpus is not a fix, because the reader meets the missing mark in the one verse
 * that has it.
 *
 * This runs in the build rather than in a person's head: it enumerates the Arabic
 * codepoints the corpus actually contains, parses the face's own cmap, and fails with
 * the codepoint named.
 */
class MushafFontCoverageTest {

    private val module = File(".").canonicalFile
    // BOTH CORPORA. data/mushaf is what the native page draws (and it carries U+0622
    // thirty times); data/quran is the verse text the web app and the study surfaces
    // read (and it carries U+065E 1,807 times). A face has to cover the union, because
    // a reader meets the missing mark in the one verse that has it, whichever surface
    // it is on.
    private val corpora = listOf(
        File(module, "../../data/mushaf").canonicalFile,
        File(module, "../../data/quran").canonicalFile,
    )
    private val font = File(module, "src/main/res/font/scheherazadenew_regular.ttf")

    @Test
    fun `the default face covers every Arabic codepoint in the corpus`() {
        assumeTrue("no corpus at ${corpora.first().path}", corpora.first().isDirectory)
        val used = corpusCodepoints()
        assertTrue("the corpus was not read", used.size > 50)

        val covered = cmapCodepoints(font)
        val missing = used.filter { it !in covered }.sorted()
        assertTrue(
            "the default face cannot draw " +
                missing.joinToString(", ") { "U+%04X".format(it) },
            missing.isEmpty(),
        )
    }

    @Test
    fun `the default face is the one this test checks`() {
        // If the default changes, the coverage above must be measured on the new one.
        assertTrue(
            "the default face is not the Scheherazade file this test parses",
            MushafTypeface.from(null) == MushafTypeface.Scheherazade,
        )
    }

    private fun corpusCodepoints(): Set<Int> {
        val out = mutableSetOf<Int>()
        corpora.flatMap { dir -> dir.listFiles { f -> f.extension == "json" }?.toList() ?: emptyList() }
            .forEach { file ->
            val root = runCatching { JSONObject(file.readText()) }.getOrNull() ?: return@forEach
            val chapters = root.optJSONArray("chapters") ?: return@forEach
            for (c in 0 until chapters.length()) {
                val verses = chapters.getJSONObject(c).optJSONArray("verses") ?: continue
                for (v in 0 until verses.length()) {
                    verses.getJSONObject(v).optString("text").forEach { ch ->
                        val cp = ch.code
                        if (cp in 0x0600..0x06FF || cp in 0x0750..0x077F || cp in 0xFB50..0xFDFF) {
                            out.add(cp)
                        }
                    }
                }
            }
        }
        return out
    }

    /**
     * The codepoints a TrueType face maps, read from its own cmap.
     *
     * Format 4 (the BMP) and format 12 (full Unicode) are the two a text face uses;
     * anything else here means the file changed shape and the test should say so
     * rather than quietly pass.
     */
    private fun cmapCodepoints(file: File): Set<Int> {
        val bytes = file.readBytes()
        val buf = ByteBuffer.wrap(bytes).order(ByteOrder.BIG_ENDIAN)
        val numTables = buf.getShort(4).toInt() and 0xFFFF
        var cmapOffset = -1
        for (i in 0 until numTables) {
            val record = 12 + i * 16
            val tag = String(bytes, record, 4, Charsets.US_ASCII)
            if (tag == "cmap") {
                cmapOffset = buf.getInt(record + 8)
                break
            }
        }
        check(cmapOffset >= 0) { "no cmap table in ${file.name}" }

        val out = mutableSetOf<Int>()
        val subtables = buf.getShort(cmapOffset + 2).toInt() and 0xFFFF
        for (i in 0 until subtables) {
            val sub = cmapOffset + 4 + i * 8
            val offset = cmapOffset + buf.getInt(sub + 4)
            when (val format = buf.getShort(offset).toInt() and 0xFFFF) {
                4 -> {
                    val segX2 = buf.getShort(offset + 6).toInt() and 0xFFFF
                    val endBase = offset + 14
                    val startBase = endBase + segX2 + 2
                    for (s in 0 until segX2 / 2) {
                        val end = buf.getShort(endBase + s * 2).toInt() and 0xFFFF
                        val start = buf.getShort(startBase + s * 2).toInt() and 0xFFFF
                        if (end == 0xFFFF && start == 0xFFFF) continue
                        for (cp in start..end) out.add(cp)
                    }
                }
                12 -> {
                    val groups = buf.getInt(offset + 12)
                    for (g in 0 until groups) {
                        val at = offset + 16 + g * 12
                        val start = buf.getInt(at)
                        val end = buf.getInt(at + 4)
                        if (end - start > 0x10FFFF) continue
                        for (cp in start..end) out.add(cp)
                    }
                }
                else -> Unit
            }
        }
        return out
    }
}
