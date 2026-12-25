package com.nuraldhikr.app.ui

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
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
@Composable
fun SettingsScreen(
    themeMode: ThemeMode,
    onThemeModeChange: (ThemeMode) -> Unit,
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
