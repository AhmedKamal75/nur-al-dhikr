package com.nuraldhikr.app.ui.theme

import android.content.Context
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color

/**
 * THE READER'S COLOUR, taken from the web app rather than invented.
 *
 * Source: `js/core/config/views.js:421-462`, `export const PALETTES` - a literal array,
 * not generated from tokens, so this order is the order the web offers. The values are
 * copied verbatim, `primary` and `accent` each.
 *
 * The names are the web's own `name.ar` and `name.en`, with one correction agreed for
 * both apps at once: sapphire reads ياقوتي أزرق, because ياقوتي on its own is ruby, and
 * ruby is red on a blue swatch. The other ten are verbatim.
 *
 * TWO VALUES ARE LOAD-BEARING AND ARE NOT THE MIDDLE OF THEIR RAMP:
 * - amber's primary is amber-800 #92400E, not amber-700: the web uses primary as TEXT on
 *   surface-alt chips, where amber-700 measured 4.36:1 - under AA. (views.js:426-432,
 *   picked by scripts/css-contrast-audit.mjs.)
 * - ivory's primary is stone-600 #57534E, not stone-500: stone-500 measured 4.17:1 on the
 *   same pairing - under AA. (views.js:448-452, same audit.)
 * If either is ever "tidied" to the neighbouring step, small labels stop being readable.
 *
 * The pick sets two colours and nothing else. Everything the app draws is derived from
 * them below, the way the web derives everything from --color-primary-raw and
 * --color-accent-raw; there is no per-palette colour table to drift.
 */
enum class Palette(
    val id: String,
    val nameAr: String,
    val nameEn: String,
    val primary: Long,
    val accent: Long,
    /** True Black: the web forces dark mode for this palette (views.js:453-459). */
    val forcesDark: Boolean = false,
) {
    Emerald("emerald", "زمردي", "Emerald", 0xFF0F766E, 0xFF10B981),
    Sapphire("sapphire", "ياقوتي أزرق", "Sapphire", 0xFF1D4ED8, 0xFF60A5FA),
    Royal("royal", "بنفسجي ملكي", "Royal Purple", 0xFF6D28D9, 0xFFA78BFA),
    Amber("amber", "كهرماني", "Amber", 0xFF92400E, 0xFFFBBF24),
    Slate("slate", "رمادي", "Slate", 0xFF334155, 0xFF94A3B8),
    Rose("rose", "وردي", "Rose", 0xFFBE123C, 0xFFFB7185),
    Forest("forest", "أخضر غابي", "Forest", 0xFF14532D, 0xFF4ADE80),
    Ocean("ocean", "محيطي", "Ocean", 0xFF0369A1, 0xFF38BDF8),
    Midnight("midnight", "ليلي", "Midnight", 0xFF1A2338, 0xFF6B7280),
    Ivory("ivory", "عاجي", "Ivory", 0xFF57534E, 0xFFA8A29E),
    Amoled("amoled", "أسود نقي", "True Black", 0xFF0F766E, 0xFFD4BD77, forcesDark = true);

    /** The web's default (`DEFAULT_SETTINGS.palette`, views.js:496). */
    companion object {
        val Default = Emerald

        fun from(id: String?): Palette = entries.firstOrNull { it.id == id } ?: Default
    }
}

/**
 * The reader's stored colour. Same shape and same file as the mode preference, so the
 * two choices live together and the widget provider can read both.
 */
class PalettePreference(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("nur-theme", Context.MODE_PRIVATE)

    var palette: Palette
        get() = Palette.from(prefs.getString(KEY, Palette.Default.id))
        set(value) = prefs.edit().putString(KEY, value.id).apply()

    companion object {
        const val KEY = "palette"
    }
}

/**
 * THE SCHEME IS DERIVED, NOT TABULATED. Two picked colours in, one scheme out - the same
 * contract the web has with --color-primary-raw and --color-accent-raw.
 *
 * The grounds stay the app's own: cream in daylight, near-black at night, pure black for
 * True Black. What the palette changes is the ink: `primary` carries structure and body
 * emphasis, `accent` carries highlights.
 *
 * In dark mode the accent takes the primary role, because a palette's primary is chosen to
 * read as dark ink on paper and would disappear as text on near-black. That is a
 * derivation of ours, not a value copied from the web, and it is the one line here a
 * reviewer should push on if it looks wrong on a dark screen.
 */
fun schemeFor(palette: Palette, dark: Boolean): ColorScheme {
    val ink = Color(if (dark) palette.accent else palette.primary)
    val highlight = Color(palette.accent)
    val ground = if (palette.forcesDark) Color(0xFF000000) else null

    return if (dark) {
        darkColorScheme(
            primary = ink,
            onPrimary = Color(0xFF12140F),
            primaryContainer = Color(0xFF1A1D17),
            onPrimaryContainer = Color(0xFFF5EFE2),
            secondary = highlight,
            tertiary = highlight,
            background = ground ?: Color(0xFF12140F),
            onBackground = Color(0xFFF5EFE2),
            surface = ground ?: Color(0xFF1A1D17),
            onSurface = Color(0xFFF5EFE2),
        )
    } else {
        lightColorScheme(
            primary = ink,
            onPrimary = Color.White,
            primaryContainer = Color(0xFFF3EADF),
            onPrimaryContainer = Color(0xFF1F1B14),
            secondary = highlight,
            tertiary = highlight,
            background = Color(0xFFFFFBF5),
            onBackground = Color(0xFF1F1B14),
            surface = Color(0xFFFFFBF5),
            onSurface = Color(0xFF1F1B14),
        )
    }
}
