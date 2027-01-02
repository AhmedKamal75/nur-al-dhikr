package com.nuraldhikr.app.mushaf

import androidx.compose.ui.geometry.Offset

/**
 * WHERE A PINCHED PAGE IS ALLOWED TO BE DRAGGED.
 *
 * The page zooms by scaling one layer, so a reader can also drag it, and until
 * this existed the drag had no bounds: `pan + panChange`, unbounded, with the
 * fit-page button as the only way back. A reader who drags the page off the
 * surface has lost the page, and losing the page in a mushaf is the worst thing
 * this app can do. The button stays as the RESET, not as the rescue.
 *
 * The bound is the page's own excess over the surface. At zoom z the page is
 * drawn at z times its size, and what sticks out past the surface on each side
 * is (page * z - surface) / 2 - so that is how far the page may be dragged
 * before an edge of it comes inside the surface and leaves a strip of bare
 * surface where paper should be. At zoom 1 there is nothing to drag and the
 * bounds are zero, which is also the case where the pan must be zero.
 *
 * Both arguments are in PIXELS and in the same space: the page's drawn size
 * before the scale, and the surface it is drawn in.
 */
object MushafPan {
    /**
     * The furthest the page may be dragged at [zoom], per axis.
     *
     * A page smaller than the surface on an axis (a short page in a tall window)
     * cannot be dragged on that axis at all: the bound is zero rather than
     * negative, so a clamp never turns into a sign flip.
     */
    fun bounds(
        zoom: Float,
        pageWidthPx: Float,
        pageHeightPx: Float,
        surfaceWidthPx: Float,
        surfaceHeightPx: Float,
    ): Offset {
        val z = zoom.coerceAtLeast(1f)
        val maxX = ((pageWidthPx * z - surfaceWidthPx) / 2f).coerceAtLeast(0f)
        val maxY = ((pageHeightPx * z - surfaceHeightPx) / 2f).coerceAtLeast(0f)
        return Offset(maxX, maxY)
    }

    /**
     * The pan that results from dragging [current] by [delta] at [zoom].
     *
     * At zoom 1 the answer is zero, because a page at its own size has nowhere to
     * go and a residual pan would be a page drawn off-centre for no reason.
     */
    fun drag(
        current: Offset,
        delta: Offset,
        zoom: Float,
        pageWidthPx: Float,
        pageHeightPx: Float,
        surfaceWidthPx: Float,
        surfaceHeightPx: Float,
    ): Offset {
        if (zoom <= 1f) return Offset.Zero
        val b = bounds(zoom, pageWidthPx, pageHeightPx, surfaceWidthPx, surfaceHeightPx)
        return Offset(
            x = (current.x + delta.x).coerceIn(-b.x, b.x),
            y = (current.y + delta.y).coerceIn(-b.y, b.y),
        )
    }

    /**
     * The pan after a zoom change, with the same bounds applied.
     *
     * Zooming OUT shrinks the bounds, so a pan that was legal at 4x can be
     * illegal at 2x; without this the page would keep the old offset and sit
     * partly off the surface at the smaller size.
     */
    fun afterZoom(
        current: Offset,
        zoom: Float,
        pageWidthPx: Float,
        pageHeightPx: Float,
        surfaceWidthPx: Float,
        surfaceHeightPx: Float,
    ): Offset = drag(
        current = current,
        delta = Offset.Zero,
        zoom = zoom,
        pageWidthPx = pageWidthPx,
        pageHeightPx = pageHeightPx,
        surfaceWidthPx = surfaceWidthPx,
        surfaceHeightPx = surfaceHeightPx,
    )
}
