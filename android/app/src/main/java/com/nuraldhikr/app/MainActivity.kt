package com.nuraldhikr.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.nuraldhikr.app.ui.theme.NurTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            NurTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background,
                ) {
                    AppRoot()
                }
            }
        }
    }
}

/**
 * Arabic is the app's first language, so RTL is the default direction. The
 * phone's own locale decides: an Arabic phone gets RTL, an English phone LTR.
 */
@Composable
fun AppRoot() {
    val isArabic = LocalConfiguration.current.locales[0].language == "ar"
    CompositionLocalProvider(
        LocalLayoutDirection provides if (isArabic) LayoutDirection.Rtl else LayoutDirection.Ltr
    ) {
        HomeSkeleton()
    }
}

/**
 * Milestone 1, first slice: the shell the native surfaces will land in.
 *
 * This screen deliberately shows no prayer time and no dhikr count. Both are
 * real data surfaces with a correctness cost (a prayer time is a claim about
 * worship, a dhikr count is a claim about a reader's day), and they are being
 * wired against checked-in conformance fixtures rather than filled with
 * plausible-looking numbers. What is here is honest about being unfinished.
 */
@Composable
fun HomeSkeleton() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 24.dp, vertical = 32.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text(
            text = stringResource(R.string.app_name),
            style = MaterialTheme.typography.headlineLarge,
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.testTag("app-title"),
        )
        Text(
            text = stringResource(R.string.skeleton_title),
            style = MaterialTheme.typography.titleMedium,
            modifier = Modifier.testTag("skeleton-title"),
        )
        Text(
            text = stringResource(R.string.skeleton_body),
            style = MaterialTheme.typography.bodyLarge,
        )
        Text(
            text = stringResource(R.string.skeleton_version, BuildConfig.VERSION_NAME),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.tertiary,
        )
    }
}
