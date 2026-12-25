package com.nuraldhikr.app

import com.nuraldhikr.app.mushaf.MushafTypeface
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A CAPTURE CANNOT CHOOSE THE FACE.
 *
 * A still is only evidence if it shows what the app shows. Twice now a still passed
 * its own face and photographed a page the reader would never see. The app's face
 * comes from MushafTypeface.from(null); a capture must be unable to say anything else,
 * so the one explicit-face call site (the ratio measurement, which writes no image) is
 * named here and everything else has to be null.
 */
class MushafCaptureGuardTest {

    private val source = File("src/androidTest/java/com/nuraldhikr/app/ScreenshotTest.kt")

    @Test
    fun `no still passes a face of its own`() {
        assertTrue("no capture source at ${source.path}", source.isFile)
        val lines = source.readLines()
        val offenders = mutableListOf<String>()
        var enclosing = ""

        lines.forEachIndexed { i, line ->
            Regex("""^\s*(?:private\s+|internal\s+)?fun\s+(\w+)""").find(line)?.let { enclosing = it.groupValues[1] }
            val m = Regex("""MushafTypeface\.from\(\s*([^)]*?)\s*\)""").find(line)
            if (m != null && m.groupValues[1] != "null" && enclosing != "measureFace") {
                offenders += "line ${i + 1} in $enclosing: ${line.trim()}"
            }
        }

        assertEquals(
            "a capture or reader test passes its own face instead of the app's:\n" +
                offenders.joinToString("\n"),
            emptyList<String>(),
            offenders,
        )
    }

    @Test
    fun `the measurement writes no image`() {
        val text = source.readText()
        val body = text.substringAfter("private fun measureFace(", "")
            .substringBefore("\n    @Test")
        assertTrue("measureFace vanished; move this guard with it", body.isNotEmpty())
        listOf("writeBytes", "createNewFile", "screenshot(", "captureToImage").forEach {
            assertTrue("measureFace now writes an image ($it); a still cannot choose a face", !body.contains(it))
        }
    }

    @Test
    fun `the reading route takes the default face`() {
        val reader = File("src/main/java/com/nuraldhikr/app/mushaf/MushafReaderScreen.kt").readText()
        assertTrue("the reader names a face instead of taking the default", !reader.contains("typeface ="))
        assertEquals(MushafTypeface.UthmanicHafs, MushafTypeface.from(null))
    }
}
