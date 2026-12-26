package com.nuraldhikr.app.adhkar

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nuraldhikr.app.R
import com.nuraldhikr.app.ui.ChromeHide
import com.nuraldhikr.app.ui.ScrollEdgeFadeRow
import com.nuraldhikr.app.ui.chromeTapToggle
import com.nuraldhikr.app.ui.rememberChromeState
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.input.pointer.pointerInput

/**
 * The adhkar, in the order the file gives them, with today's progress, the
 * streak, and a counter that advances on its own when the repetitions are done.
 *
 * The text is the web app's own `data/adhkar.json`, untouched: this screen
 * chooses and counts, it never rewrites a dhikr.
 */
@Composable
fun AdhkarScreen(onBack: () -> Unit) {
    val context = LocalContext.current
    val isArabic = LocalConfiguration.current.locales[0].language == "ar"
    val categories = remember { AdhkarRepository.load(context) }
    val localisation = remember { ReferenceLocalisation.load(context) }
    val progress = remember { AdhkarProgress(context) }

    var categoryIndex by remember { mutableIntStateOf(0) }
    var itemIndex by remember { mutableIntStateOf(0) }
    var tick by remember { mutableIntStateOf(0) }
    val haptics = LocalHapticFeedback.current

    val totalItems = remember(categories) { categories.sumOf { it.items.size } }
    val completed = progress.completedToday()
    val streak = progress.streak()
    val category = categories[categoryIndex]
    val item = category.items[itemIndex.coerceAtMost(category.items.lastIndex)]
    val count = progress.countFor(item.id) + tick * 0 // recompose key; value read fresh below
    val currentCount = remember(item.id, tick) { progress.countFor(item.id) }

    // THE MATN IS THE SCREEN, AND THE COUNTER NEVER LEAVES IT.
    //
    // Before this, everything lived in one scrolling column: the title and back
    // button, the today card, the category chips, the matn, the translation, the
    // grade, and the counter at the very end. So the one control a reader touches
    // every few seconds sat at the bottom of a long scroll and left the screen
    // whenever the matn was long. That is a defect rather than a preference.
    //
    // Now: the matn fills the screen, the chrome slides in on a tap, and the
    // counter is pinned at the foot in both states - it is the reason the screen
    // exists, so it is not chrome.
    val scroll = rememberScrollState()
    // ADHKAR HIDES ITS CHROME ON A SCROLL OR A CHOICE, NOT ON A CLOCK. The reader
    // hides its bar after four seconds because reading is one act; this screen's
    // chrome holds the category chips, which are a browsing control, and a bar
    // that vanishes mid-decision makes the reader open it again and again. The
    // policy is the shared one, so this surface cannot drift from the reader's.
    val chrome = rememberChromeState(ChromeHide.OnScrollOrChoice, scroll)

    Box(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(scroll)
                .chromeTapToggle(chrome)
                .padding(horizontal = 20.dp, vertical = 20.dp)
                // Room for the counter at the foot, so the last line of a dhikr is
                // never underneath it.
                .padding(bottom = 96.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
        Text(
            text = if (isArabic) item.titleAr else item.titleEn,
            style = MaterialTheme.typography.titleLarge,
            modifier = Modifier.testTag("adhkar-item-title"),
        )
        Text(
            text = item.arabic,
            style = MaterialTheme.typography.headlineSmall.copy(fontSize = 26.sp, lineHeight = 44.sp),
            textAlign = TextAlign.Start,
            modifier = Modifier.testTag("adhkar-item-text"),
        )
        // Strict language separation, the web app's own rule: the Arabic UI shows
        // the Arabic matn and the Arabic virtue/source only; transliteration and
        // translation render in the English UI, with no cross-language fallback.
        if (!isArabic) {
            if (item.transliteration.isNotBlank()) {
                Text(
                    text = item.transliteration,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.testTag("adhkar-transliteration"),
                )
            }
            val translation = item.translationEn
            if (translation.isNotBlank()) {
                Text(text = translation, style = MaterialTheme.typography.bodyMedium)
            }
        }
        // THE GRADE AND THE REFERENCE ARE THE POINT OF HAVING GRADED IT. A reader
        // who cannot see whether a dhikr is sahih, hasan or Qur'an cannot tell a
        // sound one from a weak one, and the grading was done for nobody.
        //
        // Both languages now say it, each in one script. English uses the line the
        // data already flattens; Arabic is built from the same four pieces through
        // `assets/reference-localisation.json`, the copy of the web app's own map,
        // and drops whatever that map cannot name rather than slipping an English
        // word into an Arabic sentence.
        val citation = if (isArabic) {
            localisation.citation(
                grade = item.grade,
                collection = item.collection,
                book = item.book,
                hadith = item.hadith,
                narrator = item.narrator,
                chapter = item.chapter,
            )
        } else {
            listOf(item.grade, item.reference).filter { it.isNotBlank() }.joinToString(" \u00B7 ")
        }
        if (citation.isNotBlank()) {
            Text(
                text = citation,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.tertiary,
                modifier = Modifier.testTag("adhkar-grade-reference"),
            )
        }
        // Virtues where the item has them, behind a tap so a long list of adhkar
        // stays scannable.
        val virtues = if (isArabic) item.virtuesAr else item.virtuesEn
        if (virtues.isNotBlank()) {
            var virtuesOpen by remember(item.id) { mutableStateOf(false) }
            TextButton(
                onClick = { virtuesOpen = !virtuesOpen },
                modifier = Modifier.testTag("adhkar-virtues-toggle"),
            ) {
                Text(
                    text = stringResource(R.string.adhkar_virtues),
                    style = MaterialTheme.typography.labelLarge,
                )
            }
            if (virtuesOpen) {
                Text(
                    text = virtues,
                    style = MaterialTheme.typography.bodySmall,
                    modifier = Modifier.testTag("adhkar-virtues"),
                )
            }
        }
        }

        AnimatedVisibility(
            visible = chrome.visible,
            enter = fadeIn() + slideInVertically { -it },
            exit = fadeOut() + slideOutVertically { -it },
            modifier = Modifier.align(androidx.compose.ui.Alignment.TopStart),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    // OPAQUE, NOT TRANSLUCENT. The bar sits over the matn, and at
                    // 0.96 the matn ghosted through it - for Ayat al-Kursi that is
                    // Qur'an showing through the chrome that is covering it, which
                    // reads as a rendering fault rather than as a fade. The content
                    // scrolls, so there is nothing to keep an eye on underneath: the
                    // bar is solid and the reader scrolls it away.
                    .background(MaterialTheme.colorScheme.background)
                    .padding(horizontal = 20.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
            Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                Text(
                    text = stringResource(R.string.adhkar_title),
                    style = MaterialTheme.typography.headlineMedium,
                    color = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.weight(1f).testTag("adhkar-title"),
                )
                TextButton(onClick = onBack, modifier = Modifier.testTag("adhkar-back")) {
                    Text(stringResource(R.string.back_home))
                }
            }

            // Today, at a glance: how many of the day's adhkar are done, and the run
            // of days that have at least one.
            Card(
                modifier = Modifier.fillMaxWidth().testTag("adhkar-today-card"),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer),
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = stringResource(R.string.adhkar_today, completed, totalItems),
                        style = MaterialTheme.typography.titleMedium,
                        modifier = Modifier.testTag("adhkar-today-count"),
                    )
                    Text(
                        text = stringResource(R.string.adhkar_streak, streak),
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.testTag("adhkar-streak"),
                    )
                    LinearProgressIndicator(
                        progress = { if (totalItems == 0) 0f else completed.toFloat() / totalItems },
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }

            // A cut chip at the screen edge reads as a fault unless the row says it
            // continues: padding keeps the row inside the screen and the fade marks the
            // edge it runs past, in the direction the language reads.
            ScrollEdgeFadeRow(modifier = Modifier.testTag("adhkar-categories")) {
                categories.forEachIndexed { index, c ->
                    FilterChip(
                        selected = index == categoryIndex,
                        onClick = {
                            categoryIndex = index
                            itemIndex = 0
                            tick = 0
                        },
                        label = { Text(if (isArabic) c.nameAr else c.nameEn) },
                        modifier = Modifier.testTag("adhkar-category-${c.id}"),
                    )
                }
            }

            }
        }

        // THE COUNTER IS NOT CHROME, AND IT IS DRAWN ABOVE THE CHROME. Declared
        // after the sliding layer, so it sits on top of it in the stack rather
        // than under it: a reader who opens the bar still sees the count and can
        // still tap it. The stills assert that in both states.
        Box(
            modifier = Modifier
                .align(androidx.compose.ui.Alignment.BottomCenter)
                .fillMaxWidth()
                .background(MaterialTheme.colorScheme.background)
                .padding(horizontal = 16.dp, vertical = 12.dp),
        ) {
            // The counter. One tap is one repetition; when the repetitions are done it
            // moves to the next dhikr by itself, which is how a reader actually uses it.
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable {
                        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                        progress.record(item.id, item.repetitions)
                        if (progress.countFor(item.id) >= item.repetitions &&
                            itemIndex < category.items.lastIndex
                        ) {
                            itemIndex += 1
                        }
                        tick += 1
                    }
                    .testTag("adhkar-counter"),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primary),
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(20.dp),
                    horizontalAlignment = androidx.compose.ui.Alignment.CenterHorizontally,
                ) {
                    Text(
                        text = stringResource(R.string.adhkar_count, currentCount.coerceAtMost(item.repetitions), item.repetitions),
                        style = MaterialTheme.typography.headlineMedium,
                        color = MaterialTheme.colorScheme.onPrimary,
                        modifier = Modifier.testTag("adhkar-count-text"),
                    )
                    Text(
                        text = stringResource(R.string.adhkar_tap),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onPrimary,
                    )
                }
            }
        }
    }
}