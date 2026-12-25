package com.nuraldhikr.app.mushaf

import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.AnnotatedString

/**
 * The text layer of a line: what a reader copies, what a screen reader reads and
 * what search indexes.
 *
 * The grid draws [LinePlan.drawn] - the same words with rendering-only U+0640
 * tatweels inserted to justify the line. That stretch is a drawing decision and
 * must never become the text assistive technology or a copy affordance returns.
 * Compose derives a composable's semantics from what is drawn unless it is told
 * otherwise, so the drawn string has to be explicitly REPLACED in the semantics
 * tree by the canonical [LinePlan.items].
 *
 * [clearAndSetSemantics] rather than [androidx.compose.ui.semantics.semantics]:
 * the point is that the kashida string is not merely de-prioritised but absent
 * from the accessibility tree, so no merge, no traversal and no future copy hook
 * can resurface it. The visual string is untouched - only the semantics are
 * overridden. The canonical string is set on both the plain-text and the
 * content-description keys so a screen reader and a copy action agree on it.
 */
fun Modifier.verseSemantics(items: List<String>): Modifier {
    val canonical = items.joinToString(" ")
    return this.clearAndSetSemantics {
        // The canonical source words, joined in order: no tatweel we added, every
        // original sign preserved. Rendered tatweel lives in [LinePlan.drawn] and
        // has no business in the text layer.
        this[SemanticsProperties.Text] = listOf(AnnotatedString(canonical))
        this[SemanticsProperties.ContentDescription] = listOf(canonical)
    }
}
