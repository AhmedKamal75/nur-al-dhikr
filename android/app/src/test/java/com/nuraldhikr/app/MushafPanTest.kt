package com.nuraldhikr.app

import androidx.compose.ui.geometry.Offset
import com.nuraldhikr.app.mushaf.MushafPan
import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * THE PAGE CANNOT BE DRAGGED OFF THE SURFACE.
 *
 * The zoom is a scale on one layer and the drag is a translation on the same
 * layer, so the drag is what can put the page somewhere a reader cannot get it
 * back from. Until MushafPan existed the translation was `pan + panChange` with
 * no bound at all, and the fit-page button was the only route home.
 *
 * The numbers below are a phone in landscape, which is where the page is much
 * taller than the surface and the drag has the most room to run: an 844x390
 * surface and a page 808 wide by about 1140 tall, the print's 17:24 ratio.
 */
class MushafPanTest {

    private val surfaceW = 844f
    private val surfaceH = 390f
    private val pageW = 808f
    private val pageH = 808f * 1.41f

    @Test
    fun `at zoom one there is nothing to drag and the pan is zero`() {
        val pan = MushafPan.drag(
            current = Offset(300f, 900f),
            delta = Offset(40f, 40f),
            zoom = 1f,
            pageWidthPx = pageW,
            pageHeightPx = pageH,
            surfaceWidthPx = surfaceW,
            surfaceHeightPx = surfaceH,
        )
        assertEquals(0f, pan.x, 0.01f)
        assertEquals(0f, pan.y, 0.01f)
    }

    @Test
    fun `the bound is the page's own excess over the surface, per axis`() {
        val b = MushafPan.bounds(2f, pageW, pageH, surfaceW, surfaceH)
        // 808 * 2 = 1616 against an 844 surface: 772 of excess, 386 each side.
        assertEquals(386f, b.x, 0.5f)
        // 1139 * 2 = 2278 against 390: 1888 of excess, 944 each side.
        assertEquals(944f, b.y, 1f)
    }

    @Test
    fun `a drag past the bound stops at the bound instead of leaving the page`() {
        val pan = MushafPan.drag(
            current = Offset.Zero,
            delta = Offset(5_000f, -5_000f),
            zoom = 2f,
            pageWidthPx = pageW,
            pageHeightPx = pageH,
            surfaceWidthPx = surfaceW,
            surfaceHeightPx = surfaceH,
        )
        val b = MushafPan.bounds(2f, pageW, pageH, surfaceW, surfaceH)
        assertEquals(b.x, pan.x, 0.01f)
        assertEquals(-b.y, pan.y, 0.01f)
    }

    @Test
    fun `a drag inside the bound is kept exactly`() {
        val pan = MushafPan.drag(
            current = Offset(10f, 20f),
            delta = Offset(30f, -5f),
            zoom = 2f,
            pageWidthPx = pageW,
            pageHeightPx = pageH,
            surfaceWidthPx = surfaceW,
            surfaceHeightPx = surfaceH,
        )
        assertEquals(40f, pan.x, 0.01f)
        assertEquals(15f, pan.y, 0.01f)
    }

    @Test
    fun `zooming out re-checks the old offset against the smaller bounds`() {
        // Legal at 4x, illegal at 1.5x: the page must not keep an offset that is now
        // off the surface, which is what a pan carried across a zoom-out would do.
        val at4x = MushafPan.bounds(4f, pageW, pageH, surfaceW, surfaceH)
        val held = Offset(at4x.x, at4x.y)
        val after = MushafPan.afterZoom(held, 1.5f, pageW, pageH, surfaceW, surfaceH)
        val b = MushafPan.bounds(1.5f, pageW, pageH, surfaceW, surfaceH)
        assertEquals(b.x, after.x, 0.01f)
        assertEquals(b.y, after.y, 0.01f)
    }

    @Test
    fun `a page shorter than the surface has no drag room on that axis`() {
        // Portrait: the page is taller than the surface, but a wide short window is the
        // case where the page can be SMALLER than the surface on one axis. The bound is
        // zero rather than negative, so a clamp cannot turn into a sign flip.
        val b = MushafPan.bounds(1f, 300f, 200f, 844f, 390f)
        assertEquals(0f, b.x, 0.01f)
        assertEquals(0f, b.y, 0.01f)
    }
}
