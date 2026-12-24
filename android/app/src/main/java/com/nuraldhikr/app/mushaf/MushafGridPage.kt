package com.nuraldhikr.app.mushaf

import androidx.compose.foundation.gestures.rememberTransformableState
import androidx.compose.foundation.gestures.transformable
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * The page as the print lays it out: a fixed grid of ruled lines.
 *
 * The web app flows verses into a paragraph and bisects for the largest scale
 * that fits. That is the wrong shape for a mushaf: the print decided the lines
 * centuries ago, fifteen to the page, each running the full width, with the
 * surah name and the bismillah occupying two of the fifteen. A paragraph puts
 * its line breaks where the text engine likes, which is why the last ayah of
 * Ar-Rahman did not reach the left edge of the page it ends.
 *
 * So this draws what the print drew. `assets/mushaf/lines.json` names, for each
 * page, which words sit on which line; the page is that many lines tall and the
 * text fills every line's width. There is no per-page bisection, because a
 * printed page does not change height from page to page: the line box is the box
 * divided by the number of lines, and the type is sized from the line box. What
 * is measured is the thing that can actually be wrong - whether a line's words
 * fit the width at that size - and the fit reports it.
 */
private const val LINE_HEIGHT_PER_EM = 1.8f

/** The line's items in order: its words, and the roundel where a verse ends. */
private fun lineItems(line: GridLine, page: MushafPageData): List<String> {
    val out = ArrayList<String>()
    for (range in line.ranges) {
        val key = "${range.surah}:${range.ayah}"
        val words = verseWords(page, range.surah, range.ayah)
        for (unit in range.from..range.to) {
            val span = MushafLines.unitWords(key, unit, words.size)
            for (i in span) if (i in words.indices) out.add(words[i])
        }
        // A verse ending on this line ends with its roundel: U+06DD, which the
        // typeface draws as the rosette, with the number inside it. The rosette is
        // part of the text rather than a decoration beside it, which is what keeps
        // the line's width honest.
        if (range.to >= MushafLines.unitCount(key, words.size)) {
            out.add("\u06DD${toArabicDigits(range.ayah)}")
        }
    }
    return out
}

/**
 * Words are tokens carrying an Arabic letter or digit. Our page text carries the
 * waqf marks as free-standing tokens; the print does not count them as words and
 * neither does the grid, so they are not split out here either.
 */
internal fun splitWords(text: String): List<String> {
    val out = ArrayList<String>()
    val current = StringBuilder()
    for (ch in text) {
        if (ch.isWhitespace()) {
            if (current.isNotEmpty()) {
                out.add(current.toString())
                current.clear()
            }
        } else {
            current.append(ch)
        }
    }
    if (current.isNotEmpty()) out.add(current.toString())
    return out.filter { word ->
        word.any { c ->
            (c in '\u0621'..'\u064A') || (c in '\u0660'..'\u0669') || (c in '\u0671'..'\u06D3')
        }
    }
}

private fun verseWords(page: MushafPageData, surah: Int, ayah: Int): List<String> =
    page.chapters.firstOrNull { it.number == surah }
        ?.verses?.firstOrNull { it.number == ayah }
        ?.let { splitWords(it.text) } ?: emptyList()

private fun surahTitle(page: MushafPageData, surah: Int?): String =
    page.chapters.firstOrNull { it.number == surah }?.titleAr ?: ""

private fun widestLineWidth(
    grid: PageGrid,
    page: MushafPageData,
    measurer: TextMeasurer,
    typeface: MushafTypeface,
    fontSizePx: Float,
): Float {
    var widest = 0f
    val style = TextStyle(fontFamily = typeface.family, fontSize = fontSizePx.sp)
    for (line in grid.lines) {
        if (line.type != GridLineType.AYAH) continue
        val text = lineItems(line, page).joinToString(" ")
        val width = measurer.measure(
            text = text,
            style = style,
            constraints = Constraints(maxWidth = Int.MAX_VALUE),
        ).size.width.toFloat()
        if (width > widest) widest = width
    }
    return widest
}

/**
 * The page, on the print's grid.
 *
 * AUTO derives the type size from the line box in one step and then corrects it
 * once by exactly how much the widest line overflowed - a printed page does not
 * need eight probes to know its own size. MANUAL multiplies the derived size by
 * the reader's own scale; the bisection stays in [MushafFit] for the web app's
 * behaviour and for any future surface that asks "what is the largest size that
 * fits", which is a different question from "what size does this line box
 * imply".
 */
@Composable
fun MushafGridPage(
    pageNumber: Int,
    modifier: Modifier = Modifier,
    typeface: MushafTypeface = MushafTypeface.AmiriQuran,
    readerFontScale: Float = 1f,
    autoFit: Boolean = true,
    paper: MushafPaper = MushafPaper.Ivory,
    onFitResult: (FitResult) -> Unit = {},
) {
    val context = LocalContext.current
    val page = remember(pageNumber) { MushafData.load(context, pageNumber) }
    val grid = remember(pageNumber) { MushafLines.load(context, pageNumber) }
    val measurer = rememberTextMeasurer()
    val density = LocalDensity.current
    val ink = paper.inkColor
    val gold = paper.goldColor

    var box by remember { mutableStateOf(IntSize.Zero) }
    // Pinch to zoom, starting at the whole page in view. Fifteen lines of the
    // print's page on a phone is a page you look at rather than read, so the
    // reader can bring the type up without leaving the print's layout.
    var zoom by remember { mutableStateOf(1f) }
    var pan by remember { mutableStateOf(Offset.Zero) }
    val transform = rememberTransformableState { zoomChange, panChange, _ ->
        zoom = (zoom * zoomChange).coerceIn(1f, 5f)
        pan = if (zoom > 1f) pan + panChange else Offset.Zero
    }

    val marginPx = with(density) { 18.dp.toPx() }
    val rows = grid.lines.size.coerceAtLeast(1)
    val innerWidth = (box.width - marginPx * 2).coerceAtLeast(1f)
    val innerHeight = (box.height - marginPx * 2).coerceAtLeast(1f)
    val lineHeight = innerHeight / rows
    val derived = lineHeight / LINE_HEIGHT_PER_EM * readerFontScale

    val fontSize = if (box.width > 0 && autoFit) {
        val natural = widestLineWidth(grid, page, measurer, typeface, derived)
        if (natural > innerWidth && natural > 0f) derived * (innerWidth / natural) else derived
    } else {
        derived
    }
    val widest = if (box.width > 0) widestLineWidth(grid, page, measurer, typeface, fontSize) else 0f
    val overflow = (widest - innerWidth).coerceAtLeast(0f)

    LaunchedEffect(box, pageNumber, fontSize) {
        if (box.height > 0) {
            onFitResult(
                FitResult(
                    scale = fontSize / (lineHeight / LINE_HEIGHT_PER_EM),
                    boxHeightPx = box.height,
                    contentHeightPx = (lineHeight * rows).toInt(),
                    scrollRangePx = 0,
                    lineOverflowPx = overflow.toInt(),
                    fontSizeSp = fontSize / density.density / density.fontScale,
                ),
            )
        }
    }

    val fontSizeSp = (fontSize / density.density).sp

    // Qur'an 1:1 is the basmala. The print sets it on its own ruled line at the
    // head of every surah, so the line's text is that verse, from the corpus.
    val basmalaText = remember(pageNumber) {
        MushafData.load(context, 1).chapters.firstOrNull()
            ?.verses?.firstOrNull()?.text ?: ""
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(paper.backgroundColor)
            .onSizeChanged { box = it }
            .transformable(transform),
    ) {
        // The frame, drawn in the margin rather than over the text: the print
        // rules its margins and the text block sits inside the rule, which is
        // why a frame can be added without shrinking the fifteen lines. The
        // corner marks are the four small flourishes at the rule's corners.
        Canvas(modifier = Modifier.fillMaxSize()) {
            val inset = 10.dp.toPx()
            val stroke = 1.5.dp.toPx()
            drawRect(
                color = gold,
                topLeft = Offset(inset, inset),
                size = androidx.compose.ui.geometry.Size(
                    size.width - inset * 2,
                    size.height - inset * 2,
                ),
                style = Stroke(width = stroke),
            )
            val inner = inset + 4.dp.toPx()
            drawRect(
                color = gold.copy(alpha = 0.45f),
                topLeft = Offset(inner, inner),
                size = androidx.compose.ui.geometry.Size(
                    size.width - inner * 2,
                    size.height - inner * 2,
                ),
                style = Stroke(width = stroke * 0.6f),
            )
            val arm = 22.dp.toPx()
            val cornerStroke = stroke * 2f
            fun corner(x: Float, y: Float, dx: Float, dy: Float) {
                drawLine(gold, Offset(x, y), Offset(x + dx * arm, y), strokeWidth = cornerStroke)
                drawLine(gold, Offset(x, y), Offset(x, y + dy * arm), strokeWidth = cornerStroke)
            }
            corner(inset, inset, 1f, 1f)
            corner(size.width - inset, inset, -1f, 1f)
            corner(inset, size.height - inset, 1f, -1f)
            corner(size.width - inset, size.height - inset, -1f, -1f)
        }
        Column(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    scaleX = zoom
                    scaleY = zoom
                    translationX = pan.x
                    translationY = pan.y
                }
                .padding(horizontal = 18.dp, vertical = 18.dp),
            verticalArrangement = Arrangement.Top,
        ) {
            for (line in grid.lines) {
                Box(
                    modifier = Modifier.fillMaxWidth().height(with(density) { lineHeight.toDp() }),
                    contentAlignment = if (line.centered) Alignment.Center else Alignment.CenterStart,
                ) {
                    when (line.type) {
                        GridLineType.SURAH -> Text(
                            text = surahTitle(page, line.surah),
                            style = TextStyle(
                                fontFamily = typeface.family,
                                fontSize = fontSizeSp * 0.92f,
                                color = ink,
                                textAlign = TextAlign.Center,
                            ),
                            maxLines = 1,
                        )
                        GridLineType.BASMALA -> Text(
                            // From the corpus, never a literal. This line was drawn
                            // from a hand-typed copy once and differed from Qur'an
                            // 1:1 in eight code points - a different sukun glyph at
                            // the two joined letters. A retyped verse drifts
                            // silently; the basmala IS 1:1, so it is read from the
                            // same page data every other line's words come from.
                            text = basmalaText,
                            style = TextStyle(
                                fontFamily = typeface.family,
                                fontSize = fontSizeSp * 0.82f,
                                color = ink,
                                textAlign = TextAlign.Center,
                            ),
                            maxLines = 1,
                        )
                        GridLineType.AYAH -> Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            for (item in lineItems(line, page)) {
                                Text(
                                    text = item,
                                    style = TextStyle(
                                        fontFamily = typeface.family,
                                        fontSize = fontSizeSp,
                                        color = ink,
                                    ),
                                    maxLines = 1,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
