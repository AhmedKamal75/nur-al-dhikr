package com.nuraldhikr.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// One palette for the whole app, taken from the web app's own surfaces so the
// two do not drift apart in look: deep green, warm cream, muted gold.
private val Green = Color(0xFF0F3D2E)
private val GreenLight = Color(0xFF2E6B52)
private val Cream = Color(0xFFFFFBF5)
private val Sand = Color(0xFFF3EADF)
private val Gold = Color(0xFF9A7B3F)

private val Light = lightColorScheme(
    primary = Green,
    onPrimary = Cream,
    primaryContainer = Sand,
    onPrimaryContainer = Green,
    secondary = GreenLight,
    tertiary = Gold,
    background = Cream,
    onBackground = Green,
    surface = Cream,
    onSurface = Green,
)

private val Dark = darkColorScheme(
    primary = Gold,
    onPrimary = Color(0xFF1A1A14),
    secondary = GreenLight,
    background = Color(0xFF12140F),
    onBackground = Cream,
    surface = Color(0xFF1A1D17),
    onSurface = Cream,
)

@Composable
fun NurTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = if (darkTheme) Dark else Light,
        typography = Typography(),
        content = content,
    )
}
