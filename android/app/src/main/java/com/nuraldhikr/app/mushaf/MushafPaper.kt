package com.nuraldhikr.app.mushaf

import androidx.compose.ui.graphics.Color

/**
 * The eleven papers the web app offers, with the same ids, the same grounds,
 * the same inks and the same rules.
 *
 * `MUSHAF_PAPERS` in the web repo's `js/core/config/views.js` is the source, and
 * the gold is scoped per paper in `assets/css/quran.css`: the light papers take
 * an antique gold, the night papers a paler gilding, and the two print-edition
 * papers rule their margins in the colour of the edition rather than in gold -
 * the Madinah print in its green, the Indo-Pak print in a deep antique gold.
 * That scoping is the part a port gets wrong by eye: the Madinah frame is not
 * gold, and on a screen where every other paper's frame is gold it looks like a
 * mistake until you have seen the print.
 *
 * The paper is a colour choice, not a layout choice: every paper lays the page
 * out identically, which is the rule the web app moved to and the one this
 * follows.
 */
enum class MushafPaper(
    val id: String,
    val bg: Long,
    val ink: Long,
    val border: Long,
    /** The frame, corners, medallions and cartouche rule. */
    val gold: Long,
    val dark: Boolean,
) {
    Ivory("ivory", 0xFFFBF6E9, 0xFF2B2517, 0xFFE4D9B8, 0xFFA8823A, false),
    Sepia("sepia", 0xFFF1E4C6, 0xFF3B2C15, 0xFFD7BE8C, 0xFFA8823A, false),
    Parchment("parchment", 0xFFEFE6D3, 0xFF332B1C, 0xFFCBB98F, 0xFFA8823A, false),
    White("white", 0xFFFFFFFF, 0xFF1A1A1A, 0xFFE2E2E2, 0xFFA8823A, false),
    Madinah("madinah", 0xFFFDFDF6, 0xFF1C1A12, 0xFF1E7A5A, 0xFF1E7A5A, false),
    Cream("cream", 0xFFF7E6A2, 0xFF2A2114, 0xFFB98A1D, 0xFF8F6B1D, false),
    RoyalBlack("royal-black", 0xFF101010, 0xFFEDE6D0, 0xFF6B5A2E, 0xFFD4BD77, true),
    Mint("mint", 0xFFEEF6EF, 0xFF1D3324, 0xFFCADFCD, 0xFFA8823A, false),
    Rose("rose", 0xFFFBEEEE, 0xFF3A1E1E, 0xFFE7CACA, 0xFFA8823A, false),
    Night("night", 0xFF1B2420, 0xFFDCE6DD, 0xFF33413A, 0xFFD4BD77, true),
    Amoled("amoled", 0xFF000000, 0xFFD8D2BE, 0xFF232323, 0xFFD4BD77, true),
    ;

    val backgroundColor: Color get() = Color(bg)
    val inkColor: Color get() = Color(ink)
    val borderColor: Color get() = Color(border)
    val goldColor: Color get() = Color(gold)

    companion object {
        fun from(id: String?): MushafPaper = entries.firstOrNull { it.id == id } ?: Ivory
    }
}
