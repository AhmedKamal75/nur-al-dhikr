package com.nuraldhikr.app.mushaf

import androidx.compose.foundation.gestures.rememberTransformableState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.gestures.detectTapGestures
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
import androidx.compose.foundation.layout.size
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
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.TextUnit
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
private const val LINE_HEIGHT_PER_EM = 3.9f

/**
 * The print's em as a fraction of its text column: 21px of type in a 533px
 * column on page 534 of the 1405H print. Measured off Ahmed's photograph, whose
 * text column is 533px wide on all fourteen text lines.
 */
private const val PRINT_TYPE_COLUMN_RATIO = 0.0394f

/** The print's page: about 17 wide by 24 tall. */
private const val PAGE_ASPECT = 24f / 17f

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
 * The characters the print counts as placement units: an Arabic letter or a
 * digit. Everything else that arrives as a whitespace token - the waqf marks,
 * the rubric symbols - rides a unit's token instead of being one.
 */
private fun Char.isPlacementUnit(): Boolean =
    (this in '\u0621'..'\u064A') || (this in '\u0660'..'\u0669') || (this in '\u0671'..'\u06D3')

/**
 * Words are tokens carrying an Arabic letter or digit.
 *
 * Our page text carries the Qur'anic pause marks and the rubric symbols as
 * free-standing tokens. The print does not count them as placement units and
 * neither does the grid, so they do not become words of their own here - but
 * they are Qur'an text (the pause marks carry reading guidance, the rubric
 * opens its verse), so a sign is carried, never dropped: one that follows a
 * word stays attached to that word, and one that opens a verse rides the word
 * that follows it. The token count and the word order are exactly what the old
 * filter that silently dropped the signs kept, which is what keeps
 * `MushafLines.unitWords`' placements honest. MushafSignsTest holds this
 * across the whole book.
 */
internal fun splitWords(text: String): List<String> {
    val raw = ArrayList<String>()
    val current = StringBuilder()
    for (ch in text) {
        if (ch.isWhitespace()) {
            if (current.isNotEmpty()) {
                raw.add(current.toString())
                current.clear()
            }
        } else {
            current.append(ch)
        }
    }
    if (current.isNotEmpty()) raw.add(current.toString())

    val out = ArrayList<String>()
    var leadingSigns: StringBuilder? = null
    for (token in raw) {
        if (token.any { it.isPlacementUnit() }) {
            if (leadingSigns != null) {
                // Signs ahead of the verse's first word ride that word.
                leadingSigns.append(token)
                out.add(leadingSigns.toString())
                leadingSigns = null
            } else {
                out.add(token)
            }
        } else if (out.isNotEmpty()) {
            // A sign after a word belongs to that word; several in a row keep
            // their source order on it.
            out[out.lastIndex] += token
        } else {
            if (leadingSigns == null) leadingSigns = StringBuilder()
            leadingSigns.append(token)
        }
    }
    return out
}

private fun verseWords(page: MushafPageData, surah: Int, ayah: Int): List<String> =
    page.chapters.firstOrNull { it.number == surah }
        ?.verses?.firstOrNull { it.number == ayah }
        ?.let { splitWords(it.text) } ?: emptyList()

private fun surahTitle(page: MushafPageData, surah: Int?): String =
    page.chapters.firstOrNull { it.number == surah }?.titleAr ?: ""

private fun widestLineWidthSp(
    grid: PageGrid,
    page: MushafPageData,
    measurer: TextMeasurer,
    typeface: MushafTypeface,
    fontSizeSp: TextUnit,
): Float {
    var widest = 0f
    val style = TextStyle(fontFamily = typeface.family, fontSize = fontSizeSp)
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
    // THE PAGE KEEPS ITS OWN FACE. Uthmanic Hafs is the face the page was built to be
    // read in - it carries the print's letterforms and a real tatweel, so kashida
    // lands inside the joins - and it is what makes the page look like a mushaf. It
    // cannot draw U+0622 (alef with madda), which the page corpus uses three times;
    // that gap is enumerated, named and counted in MushafFontCoverageTest rather than
    // paid for with a face that would draw the page a fifth smaller. The web app
    // reversed the same move for the same reason.
    typeface: MushafTypeface = MushafTypeface.UthmanicHafs,
    readerFontScale: Float = 1f,
    /** Increments when the reader asks for the fitted page; resets pinch and pan. */
    fitRequest: Int = 0,
    /** A tap on the page itself; the reader uses it to show and hide the chrome. */
    onTap: () -> Unit = {},
    autoFit: Boolean = true,
    paper: MushafPaper = MushafPaper.Ivory,
    onFitResult: (FitResult) -> Unit = {},
    // The stretch ceiling, in em. Only the stills that set it change this.
    joinCapEm: Float? = null,
    joinCapTatweels: Int? = null,
    runFraction: Float? = null,
    // The type size as a fraction of the column, which is how the print was
    // measured: its em is 0.0394 of its text column. Passing it bypasses the
    // fit, so a still can show what the print's own proportion looks like.
    typeColumnRatio: Float? = null,
) {
    val context = LocalContext.current
    val page = remember(pageNumber) { MushafData.load(context, pageNumber) }
    val grid = remember(pageNumber) { MushafLines.load(context, pageNumber) }
    val measurer = rememberTextMeasurer()
    val density = LocalDensity.current
    val ink = paper.inkColor
    val gold = paper.goldColor

    var box by remember { mutableStateOf(IntSize.Zero) }
    // Measured bounds of the page frame and of the text column it holds, read
    // once they are laid out. The fit reports what rendered, not what was
    // intended; see the LaunchedEffect that consumes them.
    var pageBox by remember { mutableStateOf(IntSize.Zero) }
    var columnBox by remember { mutableStateOf(IntSize.Zero) }
    // Pinch to zoom, starting at the whole page in view. Fifteen lines of the
    // print's page on a phone is a page you look at rather than read, so the
    // reader can bring the type up without leaving the print's layout.
    var zoom by remember { mutableStateOf(1f) }
    var pan by remember { mutableStateOf(Offset.Zero) }
    // THE WAY BACK. Pinch and pan are the reader's; this resets them to the fitted
    // page when the reader asks, and it is the only thing that can.
    LaunchedEffect(fitRequest) {
        zoom = 1f
        pan = Offset.Zero
    }
    val transform = rememberTransformableState { zoomChange, panChange, _ ->
        zoom = (zoom * zoomChange).coerceIn(1f, 5f)
        pan = if (zoom > 1f) pan + panChange else Offset.Zero
    }

    val marginPx = with(density) { 18.dp.toPx() }
    val rows = grid.lines.size.coerceAtLeast(1)

    // THE PAGE KEEPS THE PRINT'S PROPORTIONS, AND THE PAGE IS NOT THE SCREEN.
    //
    // A printed mushaf page is about 17 by 24. A phone is about 393 by 852 -
    // much narrower for its height - so a page stretched to fill the screen gets
    // tiny type and huge leading at the same time, which is what the first grid
    // stills showed: 15 lines of 13sp spread over 1762px, floating in their
    // boxes. The page is sized from its WIDTH, its height follows from the
    // print's ratio, and what is left of the surface is margin.
    val availableWidth = (box.width - marginPx * 2).coerceAtLeast(1f)
    val pageWidth = availableWidth
    // THE PAGE FILLS THE WIDTH AND SCROLLS, and the reason is arithmetic rather
    // than taste. What a line can gain from kashida is joins x cap x type size;
    // what it needs is the gap to the column, which is a fraction of the COLUMN
    // and does not shrink with the type. Squeezing fifteen lines into a phone's
    // height gives type small enough that the gap outruns every stretch the cap
    // allows, so the page came out short-lined at every join count. Filling the
    // width instead makes the type bigger, the gap lands inside the cap, and the
    // lines fill. The page keeps the print's proportions - it is the same page,
    // scaled - and what does not fit the screen is scrolled, which is what a
    // page taller than the screen is for.
    val pageHeight = pageWidth * PAGE_ASPECT

    // THE TEXT COLUMN IS NOT THE PAGE. The print rules a margin and sets its
    // type inside the rule; this page keeps an 18dp margin on every side, so
    // everything that measures or plans type works in the column the text
    // actually draws in, and the outer page exists only to carry the frame,
    // the furniture and the print's proportions. Measuring against the page
    // while drawing inside the column once let a line pass a fit it never
    // drew: the planner filled the page's width, the Text received a column
    // 36dp narrower, and line boxes summing to the page's height left the
    // final line standing in the bottom margin.
    val columnWidth = (pageWidth - marginPx * 2).coerceAtLeast(1f)
    val columnHeight = (pageHeight - marginPx * 2).coerceAtLeast(1f)
    val lineHeight = columnHeight / rows

    // The type is sized from the width: the widest line of the page, set at the
    // page's width. One step, then one correction by exactly how much it
    // overflowed - a printed page does not need eight probes to know its size.
    // THE TYPE COMES FROM THE PRINT'S OWN PROPORTION, NOT FROM THE LINE PITCH.
    // It used to be lineHeight / LINE_HEIGHT_PER_EM, which sets the type at
    // 0.222 of the line pitch where the print's page is at 0.296 - the app was
    // setting type at three quarters of the print's size relative to its lines,
    // and every line then needed a stretch to reach an edge it could never
    // reach. Measured on page 534: at the print's proportion the same page fills
    // 11 of 13 lines with a worst run of 1.24em, against 10 of 13 and 2.69em
    // fitted. The heaviness was the type, not the stretch.
    //
    // The fit below still runs, and it is a correction DOWNWARD only. That is
    // the fault that hid this for so long: a fit that can only shrink cannot fix
    // a size that is too small, so a page set too small stayed too small and
    // every stretch measurement came back looking like a stretch problem.
    var derived = (columnWidth.takeIf { it > 0f }?.times(PRINT_TYPE_COLUMN_RATIO)
        ?: (lineHeight / LINE_HEIGHT_PER_EM)) * readerFontScale
    if (typeColumnRatio != null && columnWidth > 0f) {
        derived = columnWidth * typeColumnRatio
    }
    // THE FIT DOES NOT SHRINK THE TYPE ANY MORE, AND THAT IS THE POINT.
    //
    // There were two downward corrections here: one shrinking by
    // pageWidth / widestLine, another shrinking until the widest line was inside
    // the column. Together they pulled the print's proportion back down to the
    // size at which the widest line exactly fills the column - which is the size
    // that made every line heavy - and because a one-way correction cannot
    // recover a two-way error, a page set too small stayed too small. It hid a
    // wrong type size for a day and every stretch measurement inherited it.
    //
    // The type is the print's proportion. If a page's widest line does not fit
    // at that proportion, that is a fault to report and name, not a size to
    // shrink to silently. Both widths are measured and reported so the answer is
    // a number rather than a guess.
    var fontSizeSp = (derived / density.density).sp
    val widestAtPrintPx = if (box.width > 0) {
        widestLineWidthSp(grid, page, measurer, typeface, fontSizeSp)
    } else {
        0f
    }
    val widestAtFitPx = if (box.width > 0) {
        val fitted = (lineHeight / LINE_HEIGHT_PER_EM) * readerFontScale
        widestLineWidthSp(
            grid, page, measurer, typeface,
            (fitted / density.density).sp,
        )
    } else {
        0f
    }
    if (box.width > 0) {
        android.util.Log.i(
            "MushafFit",
            "page $page: widest at the print's proportion ${widestAtPrintPx.toInt()}px, " +
                "at the old fitted size ${widestAtFitPx.toInt()}px, column ${columnWidth.toInt()}px " +
                if (widestAtPrintPx > columnWidth) "OVERFLOWS" else "fits",
        )
    }
    val widest = widestAtPrintPx
    val fontSize = with(density) { fontSizeSp.toPx() }
    val overflow = (widest - columnWidth).coerceAtLeast(0f)
    // How much of the worst line's width is gap rather than words: the measure
    // the parent asked for, because it is what the eye sees as airy spacing.
    val worstLineGapPx = if (widest > 0f) (columnWidth - widest).coerceAtLeast(0f) else 0f

    val lineStyle = TextStyle(fontFamily = typeface.family, fontSize = fontSizeSp, color = ink)
    // KEYED BY THE LINE'S POSITION, NOT BY ITS AYAH NUMBER. A long ayah
    // occupies several lines and every one of them carries the same number, so
    // a map keyed by number kept only the last plan of each ayah: the earlier
    // lines of that ayah were DRAWN WITH A NEIGHBOUR'S PLAN, and the counts
    // counted distinct ayahs rather than lines - 7 of 13 on page 534, with six
    // lines that had no reason recorded because they were not in the map at all.
    // The cap is a key: without it the first composition's plans are reused for
    // every ceiling, so a ladder of three fractions draws the same page three
    // times and reports the same numbers three times.
    val plans = remember(grid, page, fontSizeSp, columnWidth, joinCapEm, joinCapTatweels, runFraction) {
        val ayahLines = grid.lines.filter { it.type == GridLineType.AYAH }
        val lastAyah = ayahLines.lastOrNull()?.number
        val out = HashMap<Int, LinePlan>()
        for ((index, line) in grid.lines.withIndex()) {
            if (line.type != GridLineType.AYAH) continue
            val next = grid.lines.getOrNull(index + 1)
            val printShort = line.number == lastAyah || next?.type == GridLineType.SURAH
            out[index] = LinePlanner.plan(
                items = lineItems(line, page),
                printShort = printShort,
                pageWidthPx = columnWidth,
                fontSizePx = fontSize,
                style = lineStyle,
                measurer = measurer,
                capEm = joinCapEm,
                capTatweels = joinCapTatweels,
                runFraction = runFraction,
            )
        }
        out
    }

    LaunchedEffect(box, pageBox, columnBox, pageNumber, fontSize) {
        if (box.height > 0 && pageBox.height > 0 && columnBox.height > 0) {
            onFitResult(
                FitResult(
                    scale = fontSize / (lineHeight / LINE_HEIGHT_PER_EM),
                    boxHeightPx = box.height,
                    // The text column, as it actually rendered - the lines live
                    // in it, so it is the content the fit speaks of. Reporting
                    // the frame's intended page height here once let a self-
                    // consistent number hide a line standing in the margin.
                    contentHeightPx = columnBox.height,
                    scrollRangePx = (pageBox.height - box.height).coerceAtLeast(0),
                    lineOverflowPx = overflow.toInt(),
                    fontSizeSp = fontSize / density.density / density.fontScale,
                    fontSizePx = fontSize,
                    pageWidthPx = pageBox.width,
                    pageHeightPx = pageBox.height,
                    lineHeightPx = lineHeight,
                    worstLineGapPx = worstLineGapPx,
                    linesTotal = plans.size,
                    linesFull = plans.values.count { it.fit == LineFit.FULL },
                    linesShortByPrint = plans.values.count { it.fit == LineFit.SHORT_BY_PRINT },
                    linesShortByCap = plans.values.count { it.fit == LineFit.SHORT_BY_CAP },
                    worstJoinEm = plans.values.maxOfOrNull { it.perJoinEm } ?: 0f,
                    joinsUsed = plans.values.sumOf { it.joinsUsed },
                    wordsUntouched = plans.values.sumOf { it.wordsUntouched },
                    wordsTotal = plans.values.sumOf { it.wordsTotal },
                ),
            )
        }
    }


    // Qur'an 1:1 is the basmala. The print sets it on its own ruled line at the
    // head of every surah, so the line's text is that verse, from the corpus.
    val basmalaText = remember(pageNumber) {
        MushafData.load(context, 1).chapters.firstOrNull()
            ?.verses?.firstOrNull()?.text ?: ""
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .onSizeChanged { box = it }
            .pointerInput(Unit) { detectTapGestures(onTap = { onTap() }) }
            .transformable(transform)
            .testTag("mushaf-page"),
        contentAlignment = Alignment.TopCenter,
    ) {
        // THE PAGE SITS IN THE SURFACE, NOT AT THE TOP OF IT. A page pinned to the
        // top with a quarter of the screen dead below it reads as unfinished; the
        // same space split above and below reads as a page with margins. Equal
        // spacers do it, and because the spacers and the page then add up to the
        // surface there is no scroll range, so nothing can be scrolled away. A
        // window shorter than the page still gets no spacer and still scrolls.
        //
        // THE BAND IS A CONSEQUENCE, NOT AN INPUT. The page is centred in the
        // surface and the band above it is whatever is left over, so nothing that
        // sits in the band - the chrome bar, a caption - can move the page by
        // changing size. A later change that made the band an input here (padding
        // the page by the bar's height, say) would tie the page's position to a
        // control's layout, and the stills would start moving for no reader's
        // reason. If a bar ever needs more room than the band gives, the bar
        // changes, not the page.
        val verticalPad = ((box.height - pageHeight) / 2f).coerceAtLeast(0f)
        Column(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
        androidx.compose.foundation.layout.Spacer(
            Modifier.height(with(density) { verticalPad.toDp() }),
        )
        // The page, at the print's proportions, centred in the surface. What is
        // left of the surface is margin, which is where a book's page sits on a
        // table: a page does not stretch to fill the table.
        Box(
            modifier = Modifier
                .size(
                    width = with(density) { pageWidth.toDp() },
                    height = with(density) { pageHeight.toDp() },
                )
                // THE PAPER ZOOMS WITH ITS INK. Modifier order is the whole
                // point: a background drawn BEFORE the layer sits outside the
                // transform, so pinching scaled the words and left the page the
                // size it was - ink ran off its own paper onto the dark surface,
                // which is not a book at any size. After the layer, the paper,
                // the frame and the words are one thing and scale together.
                .graphicsLayer {
                    scaleX = zoom
                    scaleY = zoom
                    translationX = pan.x
                    translationY = pan.y
                    // A page laid on a surface casts a little shadow; without one
                    // the paper reads as a rectangle pasted on the screen rather
                    // than as a page resting on something.
                    shadowElevation = with(density) { 6.dp.toPx() }
                }
                .background(paper.backgroundColor)
                .onSizeChanged { pageBox = it }
                .testTag("mushaf-page-box"),
        ) {
            // The frame, drawn in the page's margin rather than over the text:
            // the print rules its margins and the text block sits inside the
            // rule, so the fifteen lines lose nothing to it.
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
            // The print's furniture, in the page's margin: the juz at one end of
            // the head and the surah the page opens on at the other, the page
            // number at the foot. Drawn in the margin so the fifteen lines lose
            // nothing to it.
            Text(
                text = toArabicDigits(page.juz),
                style = TextStyle(
                    fontFamily = typeface.family,
                    fontSize = fontSizeSp * 0.62f,
                    color = gold,
                ),
                modifier = Modifier.align(Alignment.TopEnd).padding(top = 16.dp, end = 24.dp),
                maxLines = 1,
            )
            Text(
                text = page.chapters.firstOrNull()?.titleAr ?: "",
                style = TextStyle(
                    fontFamily = typeface.family,
                    fontSize = fontSizeSp * 0.62f,
                    color = gold,
                ),
                modifier = Modifier.align(Alignment.TopStart).padding(top = 16.dp, start = 24.dp),
                maxLines = 1,
            )
            Text(
                text = toArabicDigits(pageNumber),
                style = TextStyle(
                    fontFamily = typeface.family,
                    fontSize = fontSizeSp * 0.62f,
                    color = gold,
                ),
                modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 14.dp),
                maxLines = 1,
            )
            Column(
                modifier = Modifier.fillMaxSize()
                    .padding(horizontal = 18.dp, vertical = 18.dp)
                    .onSizeChanged { columnBox = it }
                    .testTag("mushaf-column"),
                verticalArrangement = Arrangement.Top,
            ) {
                for ((lineIndex, line) in grid.lines.withIndex()) {
                    Box(
                        modifier = Modifier.fillMaxWidth()
                            .height(with(density) { lineHeight.toDp() })
                            .testTag("mushaf-line-${line.number}"),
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
                                text = basmalaText,
                                style = TextStyle(
                                    fontFamily = typeface.family,
                                    fontSize = fontSizeSp * 0.82f,
                                    color = ink,
                                    textAlign = TextAlign.Center,
                                ),
                                maxLines = 1,
                            )
                            GridLineType.AYAH -> {
                                // ONE Text FOR THE WHOLE LINE, and it is not a
                                // style choice. The planner measures the line as
                                // words joined by spaces; drawing each word as its
                                // own Text in a Row dropped those spaces, so the
                                // line that was measured and the line that was
                                // drawn were different widths and the drawn one
                                // came out short of the column every time. One
                                // Text draws exactly the string that was measured.
                                val plan = plans[lineIndex]
                                Text(
                                    // The DRAWN string, which carries the stretch.
                                    // plan.items stays canonical for the text
                                    // layer: copy, search and screen readers see
                                    // the verse, never the kashida.
                                    text = plan?.drawn?.joinToString(" ") ?: "",
                                    style = lineStyle,
                                    color = ink,
                                    maxLines = 1,
                                    softWrap = false,
                                    textAlign = if (plan?.fit == LineFit.FULL) {
                                        TextAlign.Start
                                    } else {
                                        TextAlign.Center
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        // THE PAGE READS THE VERSE, NOT THE STRETCH.
                                        // Compose derives a Text's semantics from
                                        // the string it draws, so without this the
                                        // screen reader - and any future copy or
                                        // selection - reads the rendering-only
                                        // tatweels as Qur'an. plan.items is the
                                        // canonical line; the drawn string stays
                                        // on the canvas and only what is exposed
                                        // is canonical. See MushafGridSemanticsTest.
                                        .clearAndSetSemantics {
                                            val canonical = plan?.items?.joinToString(" ") ?: ""
                                            if (canonical.isNotEmpty()) {
                                                text = AnnotatedString(canonical)
                                            }
                                        },
                                )
                            }
                        }
                    }
                }
            }
        }
        androidx.compose.foundation.layout.Spacer(
            Modifier.height(with(density) { verticalPad.toDp() }),
        )
        }
    }
}
