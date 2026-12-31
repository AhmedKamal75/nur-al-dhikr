package com.nuraldhikr.app.ui

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import com.nuraldhikr.app.ui.theme.Palette
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.nuraldhikr.app.R
import com.nuraldhikr.app.ui.theme.ThemeMode

/**
 * Settings. Small on purpose for now: the mode is the only choice the app
 * offers yet, and it belongs here rather than on the screen a reader opens to
 * see the next prayer.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SettingsScreen(
    themeMode: ThemeMode,
    onThemeModeChange: (ThemeMode) -> Unit,
    palette: Palette = Palette.Default,
    onPaletteChange: (Palette) -> Unit = {},
    onBack: () -> Unit,
    onOpenOccasions: (() -> Unit)? = null,
) {
    val isArabic = LocalConfiguration.current.locales[0].language == "ar"
    val context = LocalContext.current
    var showLicences by remember { mutableStateOf(false) }
    // Every bundled face's licence requires its notice to travel with the font,
    // so the notices are read from the assets that sit beside the font files
    // rather than retyped here. A face without one fails the build rather than
    // reaching a reader unannounced: see MushafFontLicenceTest.
    val notices = remember {
        runCatching {
                context.assets
                    .list("fonts")
                    .orEmpty()
                    .filter {
                        (it.startsWith("NOTICE-") || it.startsWith("CREDIT-")) &&
                            it.endsWith(".txt")
                    }
                    .sorted()
                    .map { file ->
                        // NOTICE- for a font's licence, CREDIT- for a data source's
                        // attribution. Both belong in the same list: a reader asking
                        // "what is this built from" does not care which kind it is.
                        val face =
                            file.removePrefix("NOTICE-").removePrefix("CREDIT-").removeSuffix(".txt")
                        face to
                            context.assets
                                .open("fonts/$file")
                                .bufferedReader()
                                .use { it.readText() }
                    }
            }
            .getOrDefault(emptyList())
    }
    // Scrollable: the location and alerts section made this taller than a phone
    // screen, and a settings page whose last row cannot be reached is a settings
    // page that silently hides a setting.
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = stringResource(R.string.settings_title),
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.testTag("settings-title"),
        )
        // THE COLOUR, BESIDE THE MODE. Eleven swatches in the web's order, each filled
        // with its own primary, its name only in the accessibility label - the web shows
        // no visible label either, and adding one would be a design difference that has
        // not been through the council.
        //
        // SELECTED IS NOT ONLY COLOUR. Eleven coloured squares are hard to tell apart by
        // sight alone, and a reader who cannot distinguish sapphire from ocean would have
        // no way to see which is in force. So the chosen swatch carries a 3dp ring in the
        // text colour as well as being filled: the web does the same, `swatch--active`
        // swaps its border for the text colour and adds a ring.
        Text(
            text = stringResource(R.string.theme_colour_title),
            style = MaterialTheme.typography.titleSmall,
        )
        //
        // THE ROW WRAPS, THE WAY THE WEB'S DOES. `.swatch-row { display: flex; flex-wrap:
        // wrap; gap: var(--space-2) }` (components.css:3131-3135): eleven squares do not
        // fit one phone width, and the web puts the overflow on a second line rather than
        // off the side. This was a scrolling row until a still showed why that fails - the
        // True Black capture had no ring anywhere, because its swatch is the eleventh and
        // sat past the right edge. A reader whose colour is one of the last would open
        // Settings and see no mark of what is in force, which is the one thing the ring
        // exists to answer.
        FlowRow(
            modifier = Modifier.testTag("palette-row"),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Palette.entries.forEach { option ->
                val chosen = option == palette
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color(option.primary))
                        .border(
                            width = if (chosen) 3.dp else 1.dp,
                            color = if (chosen) MaterialTheme.colorScheme.onSurface
                            else MaterialTheme.colorScheme.outline,
                            shape = RoundedCornerShape(8.dp),
                        )
                        .clickable { onPaletteChange(option) }
                        .semantics {
                            contentDescription = if (isArabic) option.nameAr else option.nameEn
                            selected = chosen
                        }
                        .testTag("palette-${option.id}"),
                )
            }
        }
        Text(
            text = stringResource(R.string.theme_mode_title),
            style = MaterialTheme.typography.titleSmall,
        )
        ScrollEdgeFadeRow(modifier = Modifier.testTag("theme-mode-row")) {
            ThemeMode.entries.forEach { option ->
                FilterChip(
                    selected = option == themeMode,
                    onClick = { onThemeModeChange(option) },
                    label = { Text(if (isArabic) option.arabicLabel else option.englishLabel) },
                    modifier = Modifier.testTag("theme-${option.id}"),
                )
            }
        }
        PrayerAlertsSection(modifier = Modifier.testTag("prayer-alerts-section"))
        if (onOpenOccasions != null) {
            TextButton(onClick = onOpenOccasions, modifier = Modifier.testTag("open-occasions")) {
                Text(stringResource(R.string.occasions_title))
            }
        }
        Text(
            text = stringResource(R.string.licences_title),
            style = MaterialTheme.typography.titleSmall,
        )
        TextButton(
            onClick = { showLicences = true },
            modifier = Modifier.testTag("licences-open"),
        ) {
            Text(stringResource(R.string.licences_fonts))
        }
        TextButton(onClick = onBack, modifier = Modifier.testTag("settings-back")) {
            Text(stringResource(R.string.back_home))
        }
    }
    if (showLicences) {
        AlertDialog(
            onDismissRequest = { showLicences = false },
            confirmButton = {
                TextButton(
                    onClick = { showLicences = false },
                    modifier = Modifier.testTag("licences-close"),
                ) {
                    Text(stringResource(R.string.licences_close))
                }
            },
            title = { Text(stringResource(R.string.licences_title)) },
            text = {
                Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                    notices.forEach { (face, text) ->
                        Text(
                            text = face,
                            style = MaterialTheme.typography.titleSmall,
                            modifier = Modifier.padding(top = 12.dp),
                        )
                        Text(text = text, style = MaterialTheme.typography.bodySmall)
                    }
                }
            },
        )
    }
}
