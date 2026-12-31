package com.nuraldhikr.app

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.isDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import com.nuraldhikr.app.ui.SettingsScreen
import com.nuraldhikr.app.ui.theme.NurShell
import com.nuraldhikr.app.ui.theme.Palette
import com.nuraldhikr.app.ui.theme.ThemeMode
import org.junit.Rule
import org.junit.Test

/**
 * THE RING HAS TO BE ON SCREEN, FOR EVERY COLOUR THE READER CAN PICK.
 *
 * The 3dp ring is the only thing that says which colour is in force - the swatches carry
 * no visible label, and two of them (Emerald and True Black) are filled with the same
 * teal, because the web fills each swatch with its primary and those two share one.
 *
 * A screenshot claimed this property and did not assert it: `settings-amoled-light.png`
 * came back with no ring anywhere, because the palette row scrolled horizontally and
 * True Black is the eleventh swatch, past the right edge. The still was right there in
 * the artifact and nobody had a check that could fail on it.
 *
 * So this asserts the property for all eleven rather than the one still that was looked
 * at: with each palette chosen in turn, every swatch must be inside the screen. A row
 * that hides the chosen swatch fails here whatever the palette order is later.
 */
class PaletteRowTest {

    @get:Rule
    val rule = createComposeRule()

    @Test
    fun everySwatchIsOnScreenSoTheChosenOneCarriesItsRing() {
        var chosen by mutableStateOf(Palette.Default)

        rule.setContent {
            NurShell(mode = ThemeMode.Light, palette = chosen) {
                SettingsScreen(
                    themeMode = ThemeMode.Light,
                    onThemeModeChange = {},
                    palette = chosen,
                    onPaletteChange = { chosen = it },
                    onBack = {},
                )
            }
        }

        // NON-THROWING ON PURPOSE. `assertIsDisplayed()` aborts the loop on the first
        // swatch that fails, so "collect them all and report together" was a comment
        // about the intent and not what the code did: the first version named one
        // swatch out of the three that were off the edge. `isDisplayed()` returns a
        // boolean, so every palette gets looked at and the assertion at the end speaks
        // once for the whole set.
        val offScreen = mutableListOf<String>()
        Palette.entries.forEach { palette ->
            rule.runOnIdle { chosen = palette }
            rule.waitForIdle()
            val missing = Palette.entries
                .filterNot { option ->
                    rule.onNodeWithTag("palette-${option.id}", useUnmergedTree = true).isDisplayed()
                }
                .map { it.id }
            if (missing.isNotEmpty()) {
                offScreen += "while ${palette.id} was chosen: ${missing.joinToString(", ")}"
            }
        }

        if (offScreen.isNotEmpty()) {
            throw AssertionError(
                "a swatch the reader can choose is not on the settings screen, so its ring " +
                    "cannot be seen:\n" + offScreen.joinToString("\n"),
            )
        }
    }
}
