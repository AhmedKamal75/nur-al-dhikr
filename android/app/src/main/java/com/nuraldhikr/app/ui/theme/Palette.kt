package com.nuraldhikr.app.ui.theme

import android.content.Context
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color

/**
 * THE READER'S COLOUR, taken from the web app rather than invented.
 *
 * Source: `export const PALETTES` in the web repo's `js/core/config/views.js` - a literal
 * array, not generated from tokens, so this order is the order the web offers. The values
 * are copied verbatim, `primary` and `accent` each. It is cited by name rather than by line
 * because the array moves: it began at 421 and the entries had shifted twenty lines by the
 * time this was reviewed, and a comment that points at the wrong line is worse than one
 * that points at a symbol.
 *
 * The names are the web's own `name.ar` and `name.en`, with one correction agreed for
 * both apps at once: sapphire reads ياقوتي أزرق, because ياقوتي on its own is ruby, and
 * ruby is red on a blue swatch. The other ten are verbatim.
 *
 * TWO VALUES ARE LOAD-BEARING AND ARE NOT THE MIDDLE OF THEIR RAMP:
 * - amber's primary is amber-800 #92400E, not amber-700: the web uses primary as TEXT on
 *   surface-alt chips, where amber-700 measured 4.36:1 - under AA. (the amber entry in
 *   `PALETTES`, picked by scripts/css-contrast-audit.mjs.)
 * - ivory's primary is stone-600 #57534E, not stone-500: stone-500 measured 4.17:1 on the
 *   same pairing - under AA. (the ivory entry in `PALETTES`, same audit.)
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
    /** True Black: the web forces dark mode for this palette (`js/core/theme.js`, the
     *  `effectiveMode` line: `settings.palette === 'amoled' ? 'dark' : resolvedMode`). */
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

    /** The web's default (`DEFAULT_SETTINGS.palette` in `js/core/config/views.js`). */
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
 * THE SCHEME IS DERIVED, NOT TABULATED - and it follows the web rather than inventing.
 *
 * The web keeps each palette's own two values in BOTH modes: theme.js sets
 * --color-primary-raw and --color-accent-raw from the palette and never swaps them, so
 * in dark the accent stays the accent. The dark block in deslopify.css that carries
 * different raw values is the pre-injection fallback, not a second palette.
 *
 * What the web does instead, wherever a raw colour would be unreadable on a dark
 * ground, is mix it toward the text colour at the use site - `color-mix(in srgb,
 * var(--color-accent-raw) 60%, var(--color-text))` and the same for primary. That is
 * the pattern copied here: `readable()` mixes toward the ground's ink until the colour
 * carries enough contrast to be used as text.
 *
 * An earlier version of this file swapped the roles in dark - accent taking the primary
 * role - which the web does not do. It is recorded here because it was plausible and
 * wrong, and because the difference would have been visible to a reader moving between
 * the site and the app with no reason for it.
 */
fun schemeFor(palette: Palette, dark: Boolean): ColorScheme {
    val ground = if (palette.forcesDark) Color(0xFF000000) else if (dark) Color(0xFF12140F) else Color(0xFFFFFBF5)
    val ink = if (dark) Color(0xFFF5EFE2) else Color(0xFF1F1B14)
    val primary = readable(Color(palette.primary), ground, ink)
    // The accent is left exactly as the palette gives it: the web uses it for fills,
    // borders and highlights rather than for body text, so it does not need the mixing
    // that primary does. Mixing it would also mean the two apps showed different
    // accents, which is the difference this whole change exists to remove.
    val accent = Color(palette.accent)

    return if (dark) {
        darkColorScheme(
            primary = primary,
            onPrimary = ground,
            primaryContainer = Color(0xFF1A1D17),
            onPrimaryContainer = ink,
            secondary = accent,
            tertiary = accent,
            background = ground,
            onBackground = ink,
            surface = if (palette.forcesDark) ground else Color(0xFF1A1D17),
            onSurface = ink,
        )
    } else {
        lightColorScheme(
            primary = primary,
            onPrimary = Color.White,
            primaryContainer = Color(0xFFF3EADF),
            onPrimaryContainer = ink,
            secondary = accent,
            tertiary = accent,
            background = ground,
            onBackground = ink,
            surface = ground,
            onSurface = ink,
        )
    }
}

/** How far a colour is mixed toward the ink, matching the web's `color-mix(... 60%, text)`. */
private const val MIX_TOWARD_INK = 0.6f

/**
 * A palette colour, mixed toward the ground's ink until it can be read as text on that
 * ground. The web does this per use site; the app has one scheme, so it happens here.
 * Below 3:1 the colour is not readable as anything but decoration, so it is mixed once
 * at the web's own ratio and left alone if that is still not enough - a value that keeps
 * being nudged until it passes is a value that stops being the palette's.
 */
private fun readable(colour: Color, ground: Color, ink: Color): Color {
    if (contrast(colour, ground) >= 3f) return colour
    return lerp(colour, ink, MIX_TOWARD_INK)
}

private fun lerp(from: Color, to: Color, t: Float) = Color(
    red = from.red + (to.red - from.red) * t,
    green = from.green + (to.green - from.green) * t,
    blue = from.blue + (to.blue - from.blue) * t,
    alpha = 1f,
)

/** WCAG contrast ratio, rounded to a float for comparison. */
private fun contrast(a: Color, b: Color): Float {
    val la = luminance(a)
    val lb = luminance(b)
    val lighter = maxOf(la, lb)
    val darker = minOf(la, lb)
    return (lighter + 0.05f) / (darker + 0.05f)
}

private fun luminance(c: Color): Float {
    fun channel(v: Float) = if (v <= 0.03928f) v / 12.92f else Math.pow(((v + 0.055f) / 1.055f).toDouble(), 2.4).toFloat()
    return 0.2126f * channel(c.red) + 0.7152f * channel(c.green) + 0.0722f * channel(c.blue)
}
