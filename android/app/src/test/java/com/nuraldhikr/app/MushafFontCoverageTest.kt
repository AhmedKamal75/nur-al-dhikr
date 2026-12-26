package com.nuraldhikr.app

import com.nuraldhikr.app.mushaf.MushafTypeface
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test

/**
 * THE PAGE'S FACE, AND THE GAPS WE KNOW ABOUT.
 *
 * Uthmanic Hafs is the face the page was built to be read in: it carries the print's
 * letterforms and a real tatweel, so kashida lands inside the joins, and it is what
 * makes the page look like a mushaf. It also cannot draw U+0622 (alef with madda),
 * which the page corpus uses three times. Swapping the face for one that covers
 * everything was tried and reverted on the web for a measured reason: the replacement
 * drew the page about a fifth smaller and up to 171px longer, in exchange for one
 * codepoint in one word in 604 pages.
 *
 * So the gap is ENUMERATED rather than paid for: the face, the codepoint, the count,
 * the corpus and the reason. This test fails when a new codepoint appears, when a
 * count grows, or when the default face changes - so the gap stays a known defect and
 * cannot quietly become a bigger one.
 */
class MushafFontCoverageTest {

    private data class Gap(
        val face: String,
        val codepoint: Int,
        val count: Int,
        val corpus: String,
        val reason: String,
    )

    private val knownGaps = listOf(
        Gap(
            face = "Uthmanic Hafs (kfgqpc_hafs_uthmanic_v22)",
            codepoint = 0x0622,
            count = 3,
            corpus = "data/mushaf",
            reason = "alef with madda has no glyph in this face; Android falls back for " +
                "those three words. Kept because this is the face the page is read in, " +
                "and the alternative drew the page a fifth smaller.",
        ),
    )

    private val module = File(".").canonicalFile
    private val pageCorpus = File(module, "../../data/mushaf").canonicalFile
    private val verseCorpus = File(module, "../../data/quran").canonicalFile
    private val font = File(module, "src/main/res/font/kfgqpc_hafs_uthmanic_v22.ttf")

    @Test
    fun `the default face's gaps are exactly the enumerated ones`() {
        assumeTrue("no corpus at ${pageCorpus.path}", pageCorpus.isDirectory)
        val used = codepointCounts(listOf(pageCorpus))
        assertTrue("the corpus was not read", used.size > 50)

        val covered = cmapCodepoints(font)
        val missing = used.filterKeys { it !in covered }
        val expected = knownGaps.filter { it.corpus == "data/mushaf" }.associate { it.codepoint to it.count }

        assertEquals(
            "the default face's missing codepoints are not the enumerated set: " +
                missing.entries.joinToString { "U+%04X x%d".format(it.key, it.value) },
            expected,
            missing,
        )
    }

    @Test
    fun `the verse corpus's gaps are enumerated too`() {
        assumeTrue("no verse corpus at ${verseCorpus.path}", verseCorpus.isDirectory)
        val used = codepointCounts(listOf(verseCorpus))
        val covered = cmapCodepoints(font)
        val missing = used.filterKeys { it !in covered }
        // The verse corpus is not drawn by this face today (the native app has no
        // verse surface), so the expectation is zero; if a surface starts drawing it,
        // this fails and the gap gets enumerated deliberately.
        val expected = knownGaps.filter { it.corpus == "data/quran" }.associate { it.codepoint to it.count }
        assertEquals(
            "the verse corpus needs codepoints this face lacks: " +
                missing.entries.joinToString { "U+%04X x%d".format(it.key, it.value) },
            expected,
            missing,
        )
    }

    @Test
    fun `the default face is the one this test parses`() {
        assertEquals(
            "the default face is not the Uthmanic Hafs file this test parses",
            MushafTypeface.UthmanicHafs,
            MushafTypeface.from(null),
        )
    }

    private fun codepointCounts(dirs: List<File>): Map<Int, Int> {
        val out = mutableMapOf<Int, Int>()
        dirs.flatMap { dir -> dir.listFiles { f -> f.extension == "json" }?.toList() ?: emptyList() }
            .forEach { file ->
                val root = runCatching { JSONObject(file.readText()) }.getOrNull() ?: return@forEach
                val chapters = root.optJSONArray("chapters") ?: return@forEach
                for (c in 0 until chapters.length()) {
                    val verses = chapters.getJSONObject(c).optJSONArray("verses") ?: continue
                    for (v in 0 until verses.length()) {
                        verses.getJSONObject(v).optString("text").forEach { ch ->
                            val cp = ch.code
                            if (cp in 0x0600..0x06FF || cp in 0x0750..0x077F || cp in 0xFB50..0xFDFF) {
                                out[cp] = (out[cp] ?: 0) + 1
                            }
                        }
                    }
                }
            }
        return out
    }

    /** The codepoints a TrueType face maps, read from its own cmap (formats 4 and 12). */
    private fun cmapCodepoints(file: File): Set<Int> {
        val bytes = file.readBytes()
        val buf = ByteBuffer.wrap(bytes).order(ByteOrder.BIG_ENDIAN)
        val numTables = buf.getShort(4).toInt() and 0xFFFF
        var cmapOffset = -1
        for (i in 0 until numTables) {
            val record = 12 + i * 16
            if (String(bytes, record, 4, Charsets.US_ASCII) == "cmap") {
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
