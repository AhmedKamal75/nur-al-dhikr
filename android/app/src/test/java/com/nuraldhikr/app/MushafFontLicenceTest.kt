package com.nuraldhikr.app

import java.io.File
import java.security.MessageDigest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The page's face ships as a file whose terms permit copying and distributing it
 * inside software, on condition that it is not modified and that its licence
 * travels with it. Both halves of that condition are checked here rather than
 * trusted: the file must be the exact bytes whose terms were read, and the
 * licence text must be in the app's assets where the notices read it from.
 */
class MushafFontLicenceTest {
    private val font = File("src/main/res/font/kfgqpc_hafs_uthmanic_v22.ttf")
    private val licence = File("src/main/assets/fonts/KFGQPC-Uthmanic-HAFS-v22-LICENSE.txt")

    @Test
    fun `the shipped face is the file whose terms were read`() {
        assertTrue("font missing: ${font.absolutePath}", font.isFile)
        assertEquals("font size", 297688L, font.length())
        assertEquals("font sha256", SHA256, sha256(font.readBytes()))
    }

    @Test
    fun `the licence travels with the font and names its conditions`() {
        assertTrue("licence missing: ${licence.absolutePath}", licence.isFile)
        val text = licence.readText()
        assertTrue(text.contains("ELECTRONIC END-USER LICENSE AGREEMENT"))
        assertTrue(text.contains("King Fahd Glorious Quran Printing Complex"))
        assertTrue(text.contains("Use, Copy, Distribute"))
        assertTrue(text.contains("cannot be Sold, Modified"))
        assertTrue(text.contains(SHA256))
    }

    @Test
    fun `every bundled face carries its notice`() {
        val faces = File("src/main/res/font").listFiles().orEmpty().filter { it.extension == "ttf" }
        assertTrue("no faces found", faces.isNotEmpty())
        for (face in faces) {
            val notice = File("src/main/assets/fonts/NOTICE-${face.nameWithoutExtension}.txt")
            assertTrue("no notice for ${face.name}", notice.isFile)
            val text = notice.readText()
            // An error page saved where a licence should be is the failure this
            // test exists for: it is long, it is text, and it names nothing.
            assertFalse("notice for ${face.name} is a web page", text.contains("<html"))
            if (face.name.startsWith("kfgqpc")) {
                assertTrue(
                    "notice for ${face.name} does not point at its licence",
                    text.contains("KFGQPC-Uthmanic-HAFS-v22-LICENSE.txt"),
                )
                // The face's notice points at the licence text that travels with
                // it; the other test reads that file and checks it is the
                // agreement itself.
                assertTrue(
                    "notice for ${face.name} points at no licence",
                    File("src/main/assets/fonts/KFGQPC-Uthmanic-HAFS-v22-LICENSE.txt").isFile,
                )
            } else {
                assertTrue(
                    "notice for ${face.name} names no licence",
                    text.contains("SIL Open Font License, Version 1.1"),
                )
                assertTrue(
                    "notice for ${face.name} carries no OFL text",
                    text.contains("PERMISSION & CONDITIONS") &&
                        text.contains("1) Neither the Font Software"),
                )
            }
        }
    }

    /**
     * CC BY 4.0 requires attribution to the reader, not a note in a docs file. The
     * line layout is QUL's transcription of the 1405H print, and the app has to say
     * so where a reader can find it.
     */
    @Test
    fun `the mushaf line layout is credited to its source`() {
        val credit = File("src/main/assets/fonts/CREDIT-mushaf-line-layout.txt")
        assertTrue("credit missing: ${credit.absolutePath}", credit.isFile)
        val text = credit.readText()
        assertTrue(text.contains("Quranic Universal Library"))
        assertTrue(text.contains("CC BY 4.0"))
        assertTrue(text.contains("1405H"))
        assertTrue(text.contains("King Fahd"))
    }

    private fun sha256(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

    private companion object {
        const val SHA256 = "a6e59510dcaf3ec99db49427321a035ed94af555ffc7d27e7f430b5fd5e179f8"
    }
}
