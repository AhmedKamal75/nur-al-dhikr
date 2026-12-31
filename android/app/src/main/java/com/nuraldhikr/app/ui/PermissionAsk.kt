package com.nuraldhikr.app.ui

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.LocalActivityResultRegistryOwner
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.nuraldhikr.app.R
import com.nuraldhikr.app.alerts.AlertPermissions

/**
 * THE ONE PLACE THE APP ASKS TO POST NOTIFICATIONS.
 *
 * The posting end was already one path: every alert of every kind goes through
 * `AlertNotifier.show()`, which asks `AlertPermissions.notificationsGranted()`. The
 * asking end was not: the only ask lived inside the prayer-alerts section of
 * Settings, which is a room most readers never enter, and the occasions screen said
 * nothing at all. So the alerts worked and nobody was asked.
 *
 * This file is the only place the NOTIFICATION request is raised. It is not the only
 * place a result launcher exists: `ui/LocationAsk.kt` raises the location request the
 * alerts screen needs, and the two are the pair the design is made of. The sentence
 * that stood here said this file was the only one, which was false in the commit that
 * wrote it - the guard allowlists LocationAsk.kt beside this file. `PermissionAskGuardTest`
 * fails the build if a THIRD file mentions the permission or a result launcher, so the
 * next reminder type cannot invent its own permission behaviour by accident.
 *
 * AND THE ASK LEAVES FROM UNDER NOTHING OF OURS. The web app's location prompt was
 * blocked by the app's own sheet still being open, and the reader was told to close
 * a bubble the app had put there (todo-01MAVHW1S91X03P46G2538P7XK). On Android the
 * system dialog sits above our activity, so the fault arrives differently: a request
 * raised while our own rationale surface is dismissing, or chained straight after
 * another permission result in the same callback, can be dropped. So the caller
 * hands in a `closeOurSurface` and the request is posted two frames later, once that
 * surface has been laid out and its recomposition has settled.
 */
class NotificationAsk internal constructor(
    private val request: () -> Unit,
    val canAsk: Boolean,
) {
    /** Raise the request. Does nothing when this host cannot carry one (preview, test). */
    fun ask() = request()
}

@Composable
fun rememberNotificationAsk(
    closeOurSurface: () -> Unit = {},
    onResult: () -> Unit = {},
): NotificationAsk {
    val owner = LocalActivityResultRegistryOwner.current
    var pending by remember { mutableStateOf(false) }

    val launcher = if (owner != null) {
        rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
            pending = false
            onResult()
        }
    } else {
        null
    }

    LaunchedEffect(pending) {
        if (!pending || launcher == null) return@LaunchedEffect
        // TWO FRAMES: one for our surface to leave the composition, one for the
        // window to catch up. Asking on the click's own frame is how a request gets
        // swallowed by the dialog it was supposed to replace.
        withFrameNanos { }
        withFrameNanos { }
        launcher.launch(Manifest.permission.POST_NOTIFICATIONS)
    }

    // THE REMEMBER STAYS. An earlier commit removed it on the theory that freezing a null
    // launcher left the ask permanently disabled; the stills that motivated it were captured
    // in a host with no activity result registry, and removing the remember moved no pixel.
    // Withdrawn, because a change nobody can give a reason for is a change the next reader
    // copies. If freezing a null turns out to be real on a device, it gets its own evidence.
    return remember(launcher) {
        NotificationAsk(
            request = {
                if (launcher != null) {
                    closeOurSurface()
                    pending = true
                }
            },
            canAsk = launcher != null,
        )
    }
}

/**
 * The state line and the ask, together, for any surface that shows what the alerts
 * are worth: the prayer screen, the occasions list, the settings section.
 *
 * Renders nothing once the permission is granted, so a reader who has said yes is
 * never asked again by any surface.
 */
@Composable
fun NotificationStateAndAsk(
    modifier: Modifier = Modifier,
    stateText: String? = null,
    showState: Boolean = true,
    closeOurSurface: () -> Unit = {},
    onResult: () -> Unit = {},
) {
    val context = LocalContext.current
    var refresh by remember { mutableStateOf(0) }
    val granted = remember(refresh) { AlertPermissions.notificationsGranted(context) }
    if (granted) return

    val ask = rememberNotificationAsk(closeOurSurface = closeOurSurface, onResult = {
        refresh++
        onResult()
    })
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        if (showState) Text(
            text = stateText ?: stringResource(R.string.alerts_no_notifications),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.testTag("notification-state"),
        )
        TextButton(
            onClick = { ask.ask() },
            enabled = ask.canAsk,
            modifier = Modifier.testTag("notification-ask"),
        ) {
            Text(stringResource(R.string.alerts_allow_notifications))
        }
    }
}
