package com.nuraldhikr.app.ui

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp

/**
 * A horizontally scrolling row that says it continues.
 *
 * A chip cut flush at the screen edge reads as a broken layout, not as "there is
 * more to the right" - the standard affordance only works when the eye can tell the
 * row has not ended. Two things make that true here: padding so the row starts and
 * ends inside the screen, and a fade at the edge the row continues past, drawn in
 * the surface colour and only while there is something to scroll to.
 *
 * The fade follows the layout direction, because in Arabic the row continues to the
 * left and a fade on the right would point at nothing.
 */
@Composable
fun ScrollEdgeFadeRow(
    modifier: Modifier = Modifier,
    contentPadding: Int = 20,
    // How far the fade reaches in from the edge. 28dp is enough for a chip row whose
    // chips end on a word; a row whose chips are longer than the screen needs more,
    // because a fade that stops short leaves half a word legible at the edge and the
    // reader sees a clipped word rather than a row that continues.
    fadeWidth: androidx.compose.ui.unit.Dp = 28.dp,
    content: @Composable RowScope.() -> Unit,
) {
    val state = rememberScrollState()
    val layoutDirection = LocalLayoutDirection.current
    val surface = MaterialTheme.colorScheme.background

    // THE FADE IS DRAWN ON THE VIEWPORT, NOT ON THE ROW. A horizontally scrolling
    // Row is measured at its content width, so a gradient placed on it lands past
    // the last chip instead of at the screen edge - which is what the first version
    // did, and the still showed a chip cut flush with no fade at all. The Box is the
    // viewport; the gradient belongs to its width.
    Box(
        modifier = modifier.drawWithContent {
            drawContent()
            val px = fadeWidth.toPx()
            if (state.canScrollForward && size.width > px) {
                val atStart = layoutDirection == LayoutDirection.Rtl
                val brush = if (atStart) {
                    Brush.horizontalGradient(
                        colors = listOf(surface, surface.copy(alpha = 0f)),
                        startX = 0f,
                        endX = px,
                    )
                } else {
                    Brush.horizontalGradient(
                        colors = listOf(surface.copy(alpha = 0f), surface),
                        startX = size.width - px,
                        endX = size.width,
                    )
                }
                drawRect(brush = brush, topLeft = Offset.Zero, size = Size(size.width, size.height))
            }
        },
    ) {
        Row(
            modifier = Modifier
                .horizontalScroll(state)
                .padding(horizontal = contentPadding.dp)
                .drawWithContent {
                    drawContent()
                },
            content = content,
        )
    }
}
