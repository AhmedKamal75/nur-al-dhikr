package com.nuraldhikr.app.alerts

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.nuraldhikr.app.MainActivity
import com.nuraldhikr.app.R

/**
 * Channels and notifications.
 *
 * Channels are created at the first arming rather than at install: a channel made
 * at install with default importance cannot be raised later by the app, only by
 * the reader. Prayer carries a sound - an alert that makes no sound is not an
 * alert, and the promise is that a prayer does not pass unnoticed. The adhan
 * recording is deliberately not bundled: it is a licensed work, and an opt-in
 * arrives when there is a source and Ahmed's answer.
 */
object AlertNotifier {

    const val CHANNEL_PRAYER = "prayer"
    const val CHANNEL_OCCASION = "occasion"

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        // Re-submit the stable channel IDs on each refresh. Android updates
        // localized names and descriptions on existing channels while preserving
        // the importance the reader may already have changed in system settings.
        manager.createNotificationChannel(
            NotificationChannel(
                CHANNEL_PRAYER,
                context.getString(R.string.alert_channel_prayer),
                NotificationManager.IMPORTANCE_HIGH,
            ).apply { description = context.getString(R.string.alert_channel_prayer_description) },
        )
        manager.createNotificationChannel(
            NotificationChannel(
                CHANNEL_OCCASION,
                context.getString(R.string.alert_channel_occasion),
                NotificationManager.IMPORTANCE_DEFAULT,
            ).apply { description = context.getString(R.string.alert_channel_occasion_description) },
        )
    }

    fun show(context: Context, spec: AlertSpec) {
        ensureChannels(context)
        if (!AlertPermissions.notificationsGranted(context)) return

        val title = context.getString(context.resources.getIdentifier(spec.titleKey, "string", context.packageName))
        val bodyTemplate = context.getString(context.resources.getIdentifier(spec.bodyKey, "string", context.packageName))
        val body = if (spec.bodyArg.isBlank()) bodyTemplate else String.format(bodyTemplate, spec.bodyArg)

        val open = Intent(context, MainActivity::class.java)
        val content = android.app.PendingIntent.getActivity(
            context,
            spec.requestCode,
            open,
            android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE,
        )
        val channel = if (spec.kind == AlertKind.PRAYER) CHANNEL_PRAYER else CHANNEL_OCCASION
        val notification = NotificationCompat.Builder(context, channel)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(content)
            .setAutoCancel(true)
            .build()
        NotificationManagerCompat.from(context).notify(spec.requestCode, notification)
    }
}
