package com.nuraldhikr.app.mushaf

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nuraldhikr.app.R
import com.nuraldhikr.app.ui.ChromeHide
import com.nuraldhikr.app.ui.rememberChromeState

/**
 * The two ways a mushaf line can end, which is the only difference between them.
 *
 * FIXED fills every line the stretch rules allow and lets a line that cannot
 * reach the edge stay short. FLOW never stretches at all. They are a number
 * apart, not a mechanism apart, and the reader turns type size rather than
 * stretch: as the size goes up, lines fill with less stretch and fewer end
 * short; as it goes down, more end short.
 */
enum class MushafMode { FIXED, FLOW }

/**
 * The reader's mushaf: the page, and a bar with the mode and the size.
 *
 * The stretch budget is a constant the reader never sees - it is a measurement
 * of the print, not a preference. What the reader can change is the type, and
 * the boundary clamps and says which way out of it exists rather than switching
 * anything on its own.
 */
@Composable
fun MushafReaderScreen(
    pageNumber: Int,
    modifier: Modifier = Modifier,
    // There is no panel handoff. The web app is not bundled into this app -
    // `assets/reading` is a placeholder - so a handoff would hand the reader to a
    // route that does not exist. The parameter stays because the bar is built to
    // hold a variable number of actions and this is where the panel action will
    // go when the panels are native.
    onOpenPanel: ((Int) -> Unit)? = null,
    ink: Color = MaterialTheme.colorScheme.onBackground,
) {
    val context = LocalContext.current
    val position = remember { MushafPosition(context) }
    var page by remember { mutableStateOf(position.lastPage().let { if (pageNumber > 0) pageNumber else it }) }
    var mode by remember { mutableStateOf(MushafMode.FIXED) }
    var notice by remember { mutableStateOf<String?>(null) }
    // THE READER'S SIZE IS THE FIT'S OWN ANSWER. There is no size dial: a reader
    // who wants a closer look pinches, and one control takes the page back to the
    // fitted state. The dial that used to be here offered a fifth of a page in each
    // direction, explained its own limit in a sentence, and had no way home after a
    // pinch - a control built because it was easy to build.
    var fitRequest by remember { mutableStateOf(0) }
    val atFirstPage = stringResource(R.string.mushaf_stop_at_first_page)
    val surahs = remember { MushafSurahs.all(context) }
    val bookmarks = remember { MushafBookmarks(context) }
    var marked by remember { mutableStateOf(bookmarks.isMarked(page)) }
    var jumpOpen by remember { mutableStateOf(false) }
    // THE BAND. The page is centred, so on a phone there is empty surface above it
    // - about a fifth of the screen - and the chrome belongs there rather than over
    // the first line of the page. The grid reports the two numbers that make the
    // band: the box it was given and the page it drew.
    var fit by remember { mutableStateOf<FitResult?>(null) }
    var chromeHeightPx by remember { mutableStateOf(0) }
    val atLastPage = stringResource(R.string.mushaf_stop_at_last_page)

    // THE PAGE IS THE SCREEN. Ahmed's sentence: display like only the Qur'an is
    // viewed, to the edges of the screen, and the other options slide in when needed.
    // So the page fills the surface, the controls are an overlay that starts hidden,
    // and the page's own furniture - the number, the surah band, the rosettes, the
    // frame - is the only thing on it.
    // THE BAR GOES AWAY BY ITSELF: reading is one act, and a reader who tapped to
    // look does not want to tap again to be left alone. That is the reading policy
    // of the shared chrome state, not a copy of it - a surface whose chrome holds a
    // choice uses the other policy instead.
    val chrome = rememberChromeState(ChromeHide.AfterFourSeconds)
    Box(modifier = modifier.fillMaxSize()) {
        // THE PAGE IS PLACED, NOT DROPPED. On a phone the page is width-bound - a
        // mushaf page is proportionally taller than a phone's space under the bar
        // - so there is always vertical room over, and the only choices are where
        // it goes and what fills it. It goes BELOW the page, because the top of a
        // page is where a reader's eye starts and a gap above it reads as a page
        // that has slid down.
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        if (mode == MushafMode.FLOW) {
            // Flow gives up the print: the reader's own type size, the lines
            // reflowed, the page scrolling. The dial moves type here, which is
            // the thing a mode called flow must do.
            MushafFlowPage(
                pageNumber = page,
                typeSp = FLOW_BASE_TYPE_SP,
                modifier = Modifier.fillMaxWidth(),
                onTap = { chrome.toggle() },
            )
        } else {
        MushafGridPage(
            pageNumber = page,
            modifier = Modifier.fillMaxWidth(),
            fitRequest = fitRequest,
            onFitResult = { fit = it },
            onTap = { chrome.toggle() },
            // Flow mode is fixed mode with no stretch at all: the same page, the
            // same type, the same line breaks, and the ceiling at zero.
        )
        }
        }
        // THE BAR SITS IN THE BAND, NOT OVER SCRIPTURE.
        //
        // A translucent bar over the page is right on any other screen; here the
        // first line of the page is Qur'an, and a reader who opens the bar to change
        // a setting loses the line they were reading. The centring left empty
        // surface above the page, so the bar goes there: it covers no verse, and
        // because the band is outside the page nothing on the page shifts when it
        // appears.
        //
        // IN LANDSCAPE THERE IS NO BAND, AND THE RULE IS ABOUT REST, NOT ABOUT THE BAR.
        // The page is width-bound, so 844 wide gives a page about 1190 tall against a
        // 390 box: the band is zero and the fallback below is every landscape tap, not
        // an edge case. What that must never become is something on screen at rest - so
        // the bar is summoned by a tap and leaves on its own clock, and the notice that
        // used to outlive it now leaves with it. Nothing is drawn over the page once the
        // reader stops touching the screen, in either orientation.
        //
        // It cannot go further than that without moving the page: the alternative is to
        // give the bar its own space by padding the page down, and MushafGridPage rules
        // that out by name - "the band is a consequence, not an input ... if a bar ever
        // needs more room than the band gives, the bar changes, not the page". A bar that
        // covers nothing while it is up would need a different shape (a sheet the reader
        // dismisses), which is a design decision rather than a fix.
        val density = androidx.compose.ui.platform.LocalDensity.current
        val bandPx = (((fit?.boxHeightPx ?: 0) - (fit?.contentHeightPx ?: 0)) / 2f).coerceAtLeast(0f)
        // The bar's own height is measured rather than assumed: if it does not fit
        // the band, the next frame puts it back over the page instead of letting it
        // spill past the band onto the first line.
        val chromeInBand = bandPx > 0f && (chromeHeightPx == 0 || chromeHeightPx <= bandPx)
        val bandDp = with(density) { bandPx.toDp() }
        AnimatedVisibility(
            visible = chrome.visible,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = if (chromeInBand) {
                Modifier.align(Alignment.TopStart).fillMaxWidth().heightIn(max = bandDp)
            } else {
                Modifier.align(Alignment.TopStart)
            },
        ) {
            Column(
                modifier = Modifier.fillMaxWidth()
                    .onSizeChanged { chromeHeightPx = it.height }
                    .testTag("mushaf-chrome")
                    .background(
                        MaterialTheme.colorScheme.background.copy(
                            alpha = if (chromeInBand) 1f else 0.96f,
                        ),
                    ),
            ) {
            // ONE ROW, BECAUSE THE BAND IS ONLY SO TALL. Two rows of text buttons are
            // about 62 dp, and on a tablet the band above a 17:24 page is 59 dp - so
            // the bar did not fit the band there and fell back to covering the page,
            // which the tablet still caught. One row fits both, and the row scrolls
            // when it must; the controls a reader needs without scrolling - the page
            // number, turning, and the way back from a pinch - come first in the
            // reading direction.
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 12.dp, vertical = 2.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                Text(
                    text = stringResource(R.string.mushaf_page, page),
                    fontSize = 12.sp,
                    color = ink.copy(alpha = 0.7f),
                    modifier = Modifier.padding(end = 6.dp),
                )
                // Turning: in an Arabic mushaf the next page is the one to the left,
                // which is what the reader expects and what the web app does.
                TextButton(onClick = {
                    if (page >= MushafPosition.LAST_PAGE) {
                        notice = atLastPage
                    } else {
                        page += 1
                        position.save(page)
                        marked = bookmarks.isMarked(page)
                        notice = null
                    }
                }) { Text(stringResource(R.string.mushaf_next), fontSize = 12.sp, color = ink) }
                TextButton(onClick = {
                    if (page <= MushafPosition.FIRST_PAGE) {
                        notice = atFirstPage
                    } else {
                        page -= 1
                        position.save(page)
                        marked = bookmarks.isMarked(page)
                        notice = null
                    }
                }) { Text(stringResource(R.string.mushaf_previous), fontSize = 12.sp, color = ink) }
                // ONE CONTROL BACK TO THE FITTED PAGE, early in the row: after a pinch
                // there is no other way home, so it is never the thing that scrolls off.
                if (mode == MushafMode.FIXED) {
                    TextButton(
                        onClick = { fitRequest += 1; notice = null },
                        modifier = Modifier.testTag("mushaf-fit-page"),
                    ) { Text(stringResource(R.string.mushaf_fit_page), fontSize = 12.sp, color = ink) }
                }
                ModeChip(
                    label = stringResource(R.string.mushaf_mode_fixed),
                    selected = mode == MushafMode.FIXED,
                    ink = ink,
                ) { mode = MushafMode.FIXED; notice = null }
                ModeChip(
                    label = stringResource(R.string.mushaf_mode_flow),
                    selected = mode == MushafMode.FLOW,
                    ink = ink,
                ) { mode = MushafMode.FLOW; notice = null }
                TextButton(onClick = { jumpOpen = true }) {
                    Text(stringResource(R.string.mushaf_jump), fontSize = 12.sp, color = ink)
                }
                if (onOpenPanel != null) {
                    TextButton(onClick = { onOpenPanel(page) }) {
                        Text(stringResource(R.string.mushaf_panel), fontSize = 12.sp, color = ink)
                    }
                }
                TextButton(onClick = { marked = bookmarks.toggle(page) }) {
                    Text(
                        text = stringResource(
                            if (marked) R.string.mushaf_bookmarked else R.string.mushaf_bookmark,
                        ),
                        fontSize = 12.sp,
                        color = if (marked) ink else ink.copy(alpha = 0.6f),
                    )
                }
            }

            // THE NOTICE BELONGS TO THE BAR, NOT TO THE PAGE.
            //
            // It used to sit outside the AnimatedVisibility, so it outlived the bar and
            // stayed on screen indefinitely - which in portrait put it in the empty band
            // and in landscape put it straight over the first line of the page, at rest,
            // with no gesture left to dismiss it. A message about a control is part of the
            // chrome: it appears with the bar and leaves with it, so nothing is drawn over
            // scripture once the reader stops touching the screen.
            notice?.let {
                Text(
                    text = it,
                    fontSize = 11.sp,
                    color = ink.copy(alpha = 0.75f),
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 2.dp)
                        .testTag("mushaf-zoom-notice"),
                )
            }
            }
        }

    }
        if (jumpOpen) {
            AlertDialog(
                onDismissRequest = { jumpOpen = false },
                confirmButton = {
                    TextButton(onClick = { jumpOpen = false }) {
                        Text(stringResource(R.string.licences_close))
                    }
                },
                text = {
                    LazyColumn(modifier = Modifier.heightIn(max = 420.dp)) {
                        items(surahs) { surah ->
                            Row(
                                modifier = Modifier.fillMaxWidth()
                                    .clickable {
                                        page = surah.firstPage
                                        position.save(page)
                                        marked = bookmarks.isMarked(page)
                                        jumpOpen = false
                                        notice = null
                                    }
                                    .padding(vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = "${surah.number}",
                                    fontSize = 11.sp,
                                    color = ink.copy(alpha = 0.6f),
                                    modifier = Modifier.padding(end = 10.dp),
                                )
                                Text(surah.titleAr, fontSize = 14.sp, color = ink, modifier = Modifier.weight(1f))
                                Text(
                                    text = stringResource(R.string.mushaf_page, surah.firstPage),
                                    fontSize = 11.sp,
                                    color = ink.copy(alpha = 0.6f),
                                )
                            }
                        }
                    }
                },
            )
        }

}

/** The flow page's base type. Flow has no size control: the reader's size is the
 *  fit's answer, and a size preference belongs in settings if a reader ever asks. */
private const val FLOW_BASE_TYPE_SP = 20f



@Composable
private fun ModeChip(label: String, selected: Boolean, ink: Color, onClick: () -> Unit) {
    TextButton(
        onClick = onClick,
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.background(
            color = if (selected) ink.copy(alpha = 0.12f) else Color.Transparent,
            shape = RoundedCornerShape(14.dp),
        ),
    ) {
        Text(label, fontSize = 12.sp, color = if (selected) ink else ink.copy(alpha = 0.6f))
    }
}
