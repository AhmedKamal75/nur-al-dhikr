package com.nuraldhikr.app.ui

import android.Manifest
import androidx.activity.compose.LocalActivityResultRegistryOwner
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos

/**
 * The one place the app asks for the location permission, built beside the one place
 * it asks for the notification permission.
 *
 * They are together on purpose. The web app's location prompt could not complete
 * because the app's own sheet was still open, and the reader was told to close a
 * bubble the app had put there (todo-01MAVHW1S91X03P46G2538P7XK). On Android the
 * system dialog sits above our activity, so the same intent fails differently: a
 * request raised while our own surface is dismissing, or chained straight after
 * another permission result in the same callback, can be dropped. Both asks therefore
 * take a `closeOurSurface`, and both post the request two frames later, once that
 * surface has been laid out and its recomposition has settled.
 *
 * `PermissionAskGuardTest` allows a result launcher in this file and in
 * `PermissionAsk.kt`, and nowhere else.
 */
class LocationAsk internal constructor(
    private val request: () -> Unit,
    val canAsk: Boolean,
) {
    fun ask() = request()
}

@Composable
fun rememberLocationAsk(
    closeOurSurface: () -> Unit = {},
    onResult: (Boolean) -> Unit = {},
): LocationAsk {
    val owner = LocalActivityResultRegistryOwner.current
    var pending by remember { mutableStateOf(false) }

    val launcher = if (owner != null) {
        rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            pending = false
            onResult(granted)
        }
    } else {
        null
    }

    LaunchedEffect(pending) {
        if (!pending || launcher == null) return@LaunchedEffect
        withFrameNanos { }
        withFrameNanos { }
        launcher.launch(Manifest.permission.ACCESS_FINE_LOCATION)
    }

    return remember(launcher) {
        LocationAsk(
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
