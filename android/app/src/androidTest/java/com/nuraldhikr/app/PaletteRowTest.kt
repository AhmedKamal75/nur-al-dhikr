package com.nuraldhikr.app

import androidx.compose.ui.test.isDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.getBoundsInRoot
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
 * at: every swatch must be inside the screen, so the chosen one is too whatever it is. A
 * row that hides a swatch fails here whatever the palette order is later.
 */
class PaletteRowTest {

    @get:Rule
    val rule = createComposeRule()

    @Test
    fun everySwatchIsOnScreenSoTheChosenOneCarriesItsRing() {
        rule.setContent {
            NurShell(mode = ThemeMode.Light, palette = Palette.Default) {
                SettingsScreen(
                    themeMode = ThemeMode.Light,
                    onThemeModeChange = {},
                    palette = Palette.Default,
                    onPaletteChange = {},
                    onBack = {},
                )
            }
        }
        rule.waitForIdle()

        // ONE COMPOSITION, NOT ELEVEN. Whether the eleventh swatch fits is a property of
        // the row and the width, not of which palette is chosen, so there is nothing to
        // learn from re-composing per palette.
        //
        // AN EARLIER VERSION LOOPED AND I READ ITS FAILURE WRONG. It named three swatches
        // for the first palette and appeared to find nothing for the other ten, which I
        // took to mean it had stopped measuring. It had not: the test logger prints only
        // the first two lines of a failure message, so the later lines were cut, not
        // missing. A diagnostic that threw a hundred and thirty lines came back as two
        // (run 53107909607), which is what settled it. The rule that came out of this is
        // UI-RULES 5: a failure message is read through a logger that truncates it, so the
        // first line has to carry the whole finding.
        //
        // NON-THROWING ON PURPOSE. `assertIsDisplayed()` aborts on the first failure, so a
        // loop over it can only ever name one swatch - the first version did exactly that,
        // naming one of the three that were off the edge. `isDisplayed()` returns a
        // boolean, so the assertion at the end speaks once for the whole row.
        //
        // The width is in the message because a swatch that fits at one width and not
        // another is a fact the next reader needs. WHAT THE TWO NUMBERS ARE, exactly: this
        // is the composed root, not the device window. The harness sets 1080x2280 at
        // 420dpi, which is 411x869dp, so the width is the phone's and the height is what
        // is left after the system bars - a failure that reads "411x707dp" is a phone
        // 411dp wide, and nobody should later read 707 as the screen the app was given.
        val window = rule.onRoot().getBoundsInRoot()
        val widthDp = (window.right.value - window.left.value).toInt()
        val heightDp = (window.bottom.value - window.top.value).toInt()

        val offScreen = Palette.entries
            .filterNot { option ->
                rule.onNodeWithTag("palette-${option.id}", useUnmergedTree = true).isDisplayed()
            }
            .map { it.id }

        if (offScreen.isNotEmpty()) {
            throw AssertionError(
                "a swatch the reader can choose is not on the settings screen at " +
                    "${widthDp}x${heightDp}dp, so its ring cannot be seen: " +
                    offScreen.joinToString(", "),
            )
        }
    }
}
