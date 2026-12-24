package com.nuraldhikr.app.mushaf

import android.content.Context
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.draw.drawBehind
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.IntSize
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nuraldhikr.app.R
import org.json.JSONObject

/**
 * One page of the mushaf, drawn from the same data the web app draws from.
 *
 * `data/mushaf/N.json` in the web repo carries, for each of the 604 pages, the
 * page number, its juz and the chapters on it with the verses that fall on that
 * page. It carries nothing about lines: the web app fits the page at render
 * time. So this is the first step only - the page's content, in the right face,
 * unscaled - which is the thing worth looking at before any fitting exists.
 *
 * Deliberately absent so far: the fit engine, the paper themes, the gold frame,
 * the jump/bookmarks/player. Each is its own cut.
 */
data class MushafVerse(val number: Int, val text: String)

data class MushafChapter(
    val number: Int,
    val titleAr: String,
    val titleEn: String,
    val startsHere: Boolean,
    val verses: List<MushafVerse>,
)

data class MushafPageData(
    val page: Int,
    val juz: Int,
    val chapters: List<MushafChapter>,
)

object MushafData {
    /** Read one page. Synchronous: it is a bundled asset, a few kilobytes. */
    fun load(context: Context, page: Int): MushafPageData {
        val json = context.assets.open("mushaf/$page.json")
            .bufferedReader()
            .use { it.readText() }
        val root = JSONObject(json)
        val chapters = buildList {
            val array = root.getJSONArray("chapters")
            for (i in 0 until array.length()) {
                val chapter = array.getJSONObject(i)
                val verses = buildList {
                    val verseArray = chapter.getJSONArray("verses")
                    for (v in 0 until verseArray.length()) {
                        val verse = verseArray.getJSONObject(v)
                        add(MushafVerse(verse.getInt("number"), verse.getString("text")))
                    }
                }
                add(
                    MushafChapter(
                        number = chapter.getInt("number"),
                        titleAr = chapter.getString("titleAr"),
                        titleEn = chapter.getString("titleEn"),
                        startsHere = chapter.getBoolean("startsHere"),
                        verses = verses,
                    ),
                )
            }
        }
        return MushafPageData(root.getInt("page"), root.getInt("juz"), chapters)
    }
}

/**
 * The four faces the web app offers, in the same order and with the same
 * fallback. `MUSHAF_FONTS` in the web repo's `js/core/config/views.js` is the
 * source; the fit depends on their metrics, so a substitute would move where a
 * page breaks.
 */
enum class MushafTypeface(val id: String, val family: FontFamily) {
    AmiriQuran("amiriQuran", FontFamily(Font(R.font.amiriquran))),
    Scheherazade("scheherazade", FontFamily(Font(R.font.scheherazadenew_regular))),
    Amiri("amiri", FontFamily(Font(R.font.amiri_regular))),
    ;

    companion object {
        fun from(id: String?): MushafTypeface = entries.firstOrNull { it.id == id } ?: AmiriQuran
    }
}

/**
 * The page, fitted.
 *
 * The mechanism is the web app's: measure the page at a trial scale, bisect for
 * the largest scale that fits the box (see [MushafFit]). AUTO fits each page;
 * MANUAL uses the reader's own scale and does not recompute it per page, which
 * is the behaviour that matters - a page that changes size when you turn it is
 * worse than a small one.
 *
 * The measure is per verse rather than per page: each verse is its own row, so
 * the page height is the sum of the rows, and measuring thirty rows eight times
 * is cheap enough to do inside the composition.
 */
@Composable
fun MushafPageView(
    pageNumber: Int,
    modifier: Modifier = Modifier,
    typeface: MushafTypeface = MushafTypeface.AmiriQuran,
    baseTextSizeSp: Float = 22f,
    autoFit: Boolean = true,
    readerFontScale: Float = 1f,
    /**
     * Reported after layout: the scale the fit chose, the box it had to fit, and
     * what the drawn page actually measured. A bisection that trusts its own
     * estimate is a control that does not check itself, so the caller - a test -
     * asserts [FitResult.fits] rather than taking the estimate's word for it.
     */
    onFitResult: (FitResult) -> Unit = {},
) {
    val context = LocalContext.current
    val page = remember(pageNumber) { MushafData.load(context, pageNumber) }
    val measurer = rememberTextMeasurer()
    val density = LocalDensity.current
    var box by remember { mutableStateOf(IntSize.Zero) }

    val ink = MaterialTheme.colorScheme.onBackground
    val gold = Color(0xFFA8823A)

    val rosettePx = with(density) { 36.dp.toPx() }
    val pagePaddingPx = with(density) { 36.dp.toPx() }
    val spacingPx = with(density) { 10.dp.toPx() }
    val headerPx = with(density) { 44.dp.toPx() }
    // Every verse row is at least as tall as its rosette, so a row of short text
    // is rosette-height, not line-height. Measuring the text alone under-counts
    // the page and the fit then over-scales it - which is what the first fitted
    // still showed: the tail of the page clipped below the fold.
    val rosetteRowPx = with(density) { 28.dp.toPx() }

    val heightAt: (Float) -> Int = { scale ->
        val textWidth = (box.width - pagePaddingPx - rosettePx).toInt().coerceAtLeast(1)
        val style = TextStyle(fontFamily = typeface.family, fontSize = (baseTextSizeSp * scale).sp)
        var total = 0f
        page.chapters.forEach { chapter ->
            if (chapter.startsHere) total += headerPx
            val paragraph = chapter.verses.joinToString(" ") { verse ->
                "${verse.text} \u06DD${toArabicDigits(verse.number)}"
            }
            total += measurer.measure(
                text = paragraph,
                style = style,
                constraints = Constraints(maxWidth = textWidth),
            ).size.height + spacingPx
        }
        total.toInt()
    }

    val scale = if (!autoFit) {
        // The reader's own value, held across pages.
        readerFontScale
    } else if (box.width > 0 && box.height > 0) {
        remember(page, box, typeface, baseTextSizeSp) {
            MushafFit.computeFitScale(box.height - pagePaddingPx.toInt(), heightAt)
        }
    } else {
        1f
    }

    var contentHeight by remember { mutableStateOf(0) }
    // Scrollable so the page can be MEASURED against infinite height - a Column
    // in a fillMaxSize Box reports the box, whatever its content, which is how
    // the first self-check passed a clipped page. In AUTO there must then be
    // nothing to scroll: that is the second half of the assertion, and it is
    // what stops a clipped-but-scrollable page from satisfying the first.
    val scrollState = rememberScrollState()

    androidx.compose.runtime.LaunchedEffect(scale, contentHeight, box, scrollState.maxValue) {
        if (contentHeight > 0 && box.height > 0) {
            onFitResult(FitResult(scale, box.height, contentHeight, scrollState.maxValue))
        }
    }

    androidx.compose.foundation.layout.Box(modifier = modifier.fillMaxSize().onSizeChanged { box = it }) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            // Scrollable on purpose, and not for the reader: a Column inside a
            // fillMaxSize Box is measured with the box's height as its maximum,
            // so its reported height is capped at the box and the fit's
            // self-check can never fail - which is exactly what the first
            // "fits" run showed. Scrolling measures the child against infinite
            // height, so `contentHeight` is the page's real height and the
            // assertion means something. It also matches the web app, whose
            // manual mode is scrollable.
            .verticalScroll(scrollState)
            .onSizeChanged { contentHeight = it.height }
            .padding(horizontal = 18.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        page.chapters.forEach { chapter ->
            if (chapter.startsHere) {
                SurahHeader(title = chapter.titleAr, gold = gold, ink = ink)
                // The bismillah opens every chapter except Al-Fatiha and At-Tawbah,
                // which is the rule the web app follows; neither is on this page.
                if (chapter.number != 1 && chapter.number != 9) {
                    Text(
                        text = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ",
                        style = TextStyle(
                            fontFamily = typeface.family,
                            fontSize = (baseTextSizeSp * scale - 2).sp,
                            color = ink,
                            textAlign = TextAlign.Center,
                        ),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
            // One flowing paragraph per chapter, not a row per verse.
            //
            // The row-per-verse layout could not fit a page at any scale: 29 rows
            // each at least a rosette tall came to 3297px in a 1857px box at the
            // 0.6 floor, which is what the assertion reported. The web app flows
            // verses into justified text with the ayah marker inline, so several
            // verses share a line - that is the printed rhythm, and it is also
            // why the page fits there.
            //
            // The marker is U+06DD END OF AYAH followed by the number: Amiri Quran
            // draws it as the roundel, so the rosette is part of the text rather
            // than a decoration beside it.
            Text(
                text = chapter.verses.joinToString(" ") { verse ->
                    "${verse.text} \u06DD${toArabicDigits(verse.number)}"
                },
                style = TextStyle(
                    fontFamily = typeface.family,
                    fontSize = (baseTextSizeSp * scale).sp,
                    color = ink,
                    textAlign = TextAlign.Justify,
                ),
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
    }
}

@Composable
private fun SurahHeader(title: String, gold: Color, ink: Color) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = title,
            style = TextStyle(fontSize = 18.sp, color = ink, textAlign = TextAlign.Center),
            modifier = Modifier
                .padding(horizontal = 12.dp, vertical = 6.dp)
                .drawBehind {
                    // The frame the reader pointed at: a ruled box around the name.
                    drawRect(
                        color = gold,
                        topLeft = Offset(0f, 0f),
                        size = size,
                        style = Stroke(width = 2f),
                    )
                },
        )
    }
}

/**
 * A verse and its number. The number is data; the rosette around it is drawing,
 * which is the split the web app keeps and the reason a page can be laid out
 * natively at all.
 */
@Composable
private fun VerseLine(
    verse: MushafVerse,
    typeface: MushafTypeface,
    textSizeSp: Float,
    ink: Color,
    gold: Color,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Start,
    ) {
        Text(
            text = verse.text,
            style = TextStyle(
                fontFamily = typeface.family,
                fontSize = textSizeSp.sp,
                color = ink,
                textAlign = TextAlign.Justify,
            ),
            modifier = Modifier.weight(1f),
        )
        // The rosette is drawn INSIDE its own box rather than on the box's edge:
        // a stroke on the boundary is half clipped by the layout bounds, which is
        // what the first still showed on every verse.
        Box(
            modifier = Modifier
                .padding(start = 8.dp)
                .size(28.dp),
            contentAlignment = Alignment.Center,
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                drawCircle(
                    color = gold,
                    radius = size.minDimension / 2f - 1.5.dp.toPx(),
                    style = Stroke(width = 1.5.dp.toPx()),
                )
            }
            Text(
                text = toArabicDigits(verse.number),
                style = TextStyle(fontSize = 11.sp, color = gold, textAlign = TextAlign.Center),
            )
        }
    }
}

/** Arabic-Indic digits, the same numbering the rest of the Arabic screen uses. */
internal fun toArabicDigits(value: Int): String {
    val zero = '\u0660'.code
    return value.toString().map { if (it in '0'..'9') (zero + (it - '0')).toChar() else it }
        .joinToString("")
}
