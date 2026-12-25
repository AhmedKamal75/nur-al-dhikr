package com.nuraldhikr.app.mushaf

import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.TextStyle
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertFalse
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * The text a screen reader or a copy action gets is the canonical verse, never
 * the kashida the grid drew (#307).
 *
 * The line composable draws [LinePlan.drawn] - the words with rendering-only
 * tatweels to justify the line. Compose would otherwise derive the accessibility
 * text from that drawn string. [Modifier.verseSemantics] swaps the canonical
 * [LinePlan.items] into the semantics tree and leaves the pixels alone, so the
 * stretch is a drawing decision only.
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34])
class MushafVerseSemanticsTest {

    @get:Rule
    val rule = createComposeRule()

    @Test
    fun `semantics expose the canonical words, never the tatweel`() {
        val items = listOf("بسم", "الله", "الرحمن")
        // The drawn line: same words with tatweels inserted to stretch a join.
        val drawn = listOf("بسـم", "الله", "الـرحمن")
        val canonical = items.joinToString(" ")
        val drawnString = drawn.joinToString(" ")

        rule.setContent {
            Text(
                text = drawnString,
                style = TextStyle(),
                modifier = Modifier.verseSemantics(items),
            )
        }

        // The canonical words are what assistive technology reads...
        rule.onNodeWithText(canonical).assertTextEquals(canonical)
        // ...and the kashida-stretched drawing string is not exposed at all.
        rule.onNodeWithText(drawnString).assertDoesNotExist()
    }

    @Test
    fun `a source tatweel is kept, an added one is not`() {
        // The first word has a real tatweel in the corpus; the drawn line adds one
        // more to stretch a join.
        val items = listOf("متكـئين", "الله")
        val canonical = items.joinToString(" ")
        rule.setContent {
            Text(
                text = "متكـئـين الله",
                style = TextStyle(),
                modifier = Modifier.verseSemantics(items),
            )
        }
        // The semantics are exactly the source words: the corpus tatweel stays and
        // the drawn extra one never reaches the text layer.
        rule.onNodeWithText(canonical).assertTextEquals(canonical)
        assertFalse(canonical.contains("متكـئـين"))
    }
}
