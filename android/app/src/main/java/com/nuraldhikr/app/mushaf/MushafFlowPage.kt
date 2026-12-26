package com.nuraldhikr.app.mushaf

import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * FLOW MODE: the page at the reader's own type size, with the lines reflowed.
 *
 * This is the mode that gives up the print. Fixed keeps the print's line breaks
 * and stretches inside the joins until every line reaches the edge, within the
 * measured budget; flow keeps neither - it lays the page's words out at whatever
 * size the reader has chosen, breaks the lines where the column says, and
 * scrolls. Nothing here calls the kashida planner, and that is the whole
 * distinction between the two modes rather than an implementation detail.
 *
 * The text is the same text: the page's verses from `assets/mushaf/N.json`,
 * unchanged, with the ayah numbers drawn from the same data. No stretch is
 * inserted into it, so what a reader copies is what the corpus holds.
 */
@Composable
fun MushafFlowPage(
    pageNumber: Int,
    typeSp: Float,
    onTap: () -> Unit = {},
    modifier: Modifier = Modifier,
    ink: Color = Color(0xFF2B2517),
) {
    val context = LocalContext.current
    val page = remember(pageNumber) { MushafData.load(context, pageNumber) }
    Column(
        modifier = modifier.pointerInput(Unit) { detectTapGestures(onTap = { onTap() }) }.fillMaxWidth().verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 16.dp),
    ) {
        for (chapter in page.chapters) {
            if (chapter.startsHere) {
                Text(
                    text = chapter.titleAr,
                    style = TextStyle(fontSize = (typeSp * 1.15f).sp, color = ink),
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
                )
            }
            for (verse in chapter.verses) {
                Text(
                    text = verse.text + " " + toArabicDigits(verse.number),
                    style = TextStyle(
                        fontSize = typeSp.sp,
                        color = ink,
                        textDirection = TextDirection.Rtl,
                    ),
                    modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                )
            }
        }
    }
}
