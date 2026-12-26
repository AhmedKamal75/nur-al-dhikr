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
        if (manager.getNotificationChannel(CHANNEL_PRAYER) == null) {
            manager.createNotificationChannel(
                NotificationChannel(
                    CHANNEL_PRAYER,
                    context.getString(R.string.alert_channel_prayer),
                    NotificationManager.IMPORTANCE_HIGH,
                ).apply { description = context.getString(R.string.alert_channel_prayer_description) },
            )
        }
        if (manager.getNotificationChannel(CHANNEL_OCCASION) == null) {
            manager.createNotificationChannel(
                NotificationChannel(
                    CHANNEL_OCCASION,
                    context.getString(R.string.alert_channel_occasion),
                    NotificationManager.IMPORTANCE_DEFAULT,
                ),
            )
        }
    }

    private const val TAG = "AlertNotifier"

    fun show(context: Context, spec: AlertSpec) {
        ensureChannels(context)
        // SAY WHY, ALWAYS. This returned silently when the permission was missing, so
        // an alarm that fired with no notification and an alarm that never fired
        // looked identical from outside - which is exactly the shape of the arm() bug
        // that started this. A reader-facing failure the log does not name is a
        // failure nobody can find.
        if (!AlertPermissions.notificationsGranted(context)) {
            android.util.Log.w(TAG, "not posted: POST_NOTIFICATIONS is not granted (id=${spec.id})")
            return
        }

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
        android.util.Log.i(
            TAG,
            "posted id=${spec.id} channel=$channel at=${spec.triggerAtMillis} delivery=${spec.delivery}",
        )
    }
}
