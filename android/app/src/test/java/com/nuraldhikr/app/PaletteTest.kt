package com.nuraldhikr.app

import androidx.compose.ui.graphics.Color
import com.nuraldhikr.app.ui.theme.Palette
import com.nuraldhikr.app.ui.theme.ThemeMode
import com.nuraldhikr.app.ui.theme.resolveDark
import com.nuraldhikr.app.ui.theme.schemeFor
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * THE COLOUR LIST IS THE WEB'S, AND TRUE BLACK OVERRIDES THE MODE.
 *
 * The values are copied from js/core/config/views.js, so this test pins the copy: the
 * order the reader sees, the default, the one corrected name, and the two contrast
 * values that are deliberately not the middle of their ramp. If someone re-orders the
 * enum, the picker stops matching the web's picker, and this fails rather than shipping.
 */
class PaletteTest {

    @Test
    fun `eleven palettes, in the web's order, emerald first and default`() {
        assertEquals(
            listOf(
                "emerald", "sapphire", "royal", "amber", "slate", "rose",
                "forest", "ocean", "midnight", "ivory", "amoled",
            ),
            Palette.entries.map { it.id },
        )
        assertEquals(Palette.Emerald, Palette.Default)
        assertEquals(Palette.Emerald, Palette.from(null))
        assertEquals(Palette.Emerald, Palette.from("not-a-palette"))
    }

    @Test
    fun `sapphire reads blue in Arabic, not ruby`() {
        // ياقوتي on its own is ruby, and ruby is red, on a blue swatch.
        assertEquals("ياقوتي أزرق", Palette.Sapphire.nameAr)
        assertEquals("Sapphire", Palette.Sapphire.nameEn)
    }

    @Test
    fun `the two AA values are the ones the web audit picked`() {
        // amber-800, not amber-700: 4.36:1 as text on surface-alt, under AA.
        assertEquals(0xFF92400EL, Palette.Amber.primary)
        // stone-600, not stone-500: 4.17:1 on the same pairing, under AA.
        assertEquals(0xFF57534EL, Palette.Ivory.primary)
    }

    @Test
    fun `true black overrides the reader's mode, and nothing else does`() {
        // The combination that has to resolve: reader picked Light, then True Black.
        assertTrue(resolveDark(ThemeMode.Light, Palette.Amoled, systemDark = false))
        assertTrue(resolveDark(ThemeMode.System, Palette.Amoled, systemDark = false))
        assertEquals(false, resolveDark(ThemeMode.Light, Palette.Emerald, systemDark = true))
        assertEquals(true, resolveDark(ThemeMode.Dark, Palette.Emerald, systemDark = false))
        assertEquals(true, resolveDark(ThemeMode.System, Palette.Emerald, systemDark = true))
    }

    @Test
    fun `the accent stays the accent in dark, as it does on the web`() {
        // theme.js injects the palette's own two values in both modes and never swaps
        // them, so the dark scheme's secondary must still be the palette's accent.
        val dark = schemeFor(Palette.Sapphire, dark = true)
        val light = schemeFor(Palette.Sapphire, dark = false)
        assertEquals(light.tertiary, dark.tertiary)
        assertEquals(light.secondary, dark.secondary)
    }

    @Test
    fun `true black draws a pure black ground and the others do not`() {
        assertEquals(Color(0xFF000000), schemeFor(Palette.Amoled, dark = true).background)
        assertTrue(schemeFor(Palette.Emerald, dark = true).background != schemeFor(Palette.Amoled, dark = true).background)
    }
}
