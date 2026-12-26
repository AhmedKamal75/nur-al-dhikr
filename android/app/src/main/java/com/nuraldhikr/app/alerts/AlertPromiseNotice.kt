package com.nuraldhikr.app.alerts

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.nuraldhikr.app.R

/**
 * Tells the reader when the promise the app can keep is worse than the one they asked
 * for - and puts the fix one tap away.
 *
 * WHY THIS EXISTS, FROM A MEASURED FACT RATHER THAN A FEAR: the reboot proof on
 * Android 14 recorded `SCHEDULE_EXACT_ALARM: allow` before a reboot and
 * `SCHEDULE_EXACT_ALARM: default` after it, with the app's own arm record reading
 * `promise=ALLOW_WHILE_IDLE window=up to 15 min` on both the boot pass and the second
 * pass. So a reader who restarts their phone silently loses exact prayer alerts. If
 * the app says nothing, they believe they have an exact alert and they do not - which
 * is the "degrade in silence" failure this layer exists to refuse.
 *
 * THE ACTION IS THE SYSTEM SCREEN, NOT A SENTENCE. `ACTION_REQUEST_SCHEDULE_EXACT_ALARM`
 * with the app's own package opens the page where the reader allows exact alarms; a
 * notice that only tells them to go looking is a notice they will not act on.
 *
 * ONCE PER DEGRADATION. The promise last described to the reader is remembered, so
 * three reboots in a week do not produce three notices - but a reader who grants the
 * permission and later loses it is told again, because that is a new degradation.
 *
 * AND IT IS WITHDRAWN IF IT TURNS OUT TO BE WRONG. The boot pass can read the app-op
 * before the platform has restored it, so it may see a degraded promise on a device
 * that grants exact alarms. The second pass re-arms a minute or two later; if it finds
 * the exact promise, it takes the notice away. A notice that stays up after the
 * problem resolved would teach the reader to ignore the next one.
 */
object AlertPromiseNotice {

    /** A status channel: this is information, not an alert, so it does not buzz. */
    const val CHANNEL_STATUS = "alert_status"

    /** Fixed, so a second notice replaces the first instead of stacking. */
    const val NOTIFICATION_ID = 4712

    private const val PREFS = "alert_promise_notice"
    private const val KEY_TOLD = "promise_told"

    private const val TAG = "AlertPromiseNotice"

    fun ensureChannel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        if (manager.getNotificationChannel(CHANNEL_STATUS) == null) {
            manager.createNotificationChannel(
                NotificationChannel(
                    CHANNEL_STATUS,
                    context.getString(R.string.alert_promise_channel),
                    NotificationManager.IMPORTANCE_DEFAULT,
                ).apply {
                    description = context.getString(R.string.alert_promise_channel_description)
                    enableVibration(false)
                    setSound(null, null)
                },
            )
        }
    }

    /**
     * Post the notice if the promise is degraded, withdraw it if it is exact.
     *
     * Returns what it did, so the caller's log can say which - a silent no-op is how
     * this layer spent an afternoon pretending to work.
     */
    fun update(context: Context, delivery: Delivery): String {
        if (delivery == Delivery.EXACT) {
            val wasTold = prefs(context).getString(KEY_TOLD, null)
            if (wasTold == null || wasTold == Delivery.EXACT.name) return "nothing to withdraw"
            NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
            prefs(context).edit().putString(KEY_TOLD, Delivery.EXACT.name).commit()
            android.util.Log.i(TAG, "withdrew the late-alert notice: the promise is exact again")
            return "withdrawn"
        }

        if (!AlertPermissions.notificationsGranted(context)) {
            android.util.Log.w(TAG, "not posted: POST_NOTIFICATIONS is not granted")
            return "not posted, no notification permission"
        }

        val told = prefs(context).getString(KEY_TOLD, null)
        if (told == delivery.name) {
            android.util.Log.i(TAG, "already told the reader about ${delivery.name}; not repeating it")
            return "already told"
        }

        ensureChannel(context)
        val open = PendingIntent.getActivity(
            context,
            NOTIFICATION_ID,
            AlertPermissions.exactAlarmSettingsIntent(context),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val body = if (delivery == Delivery.WINDOWED) {
            context.getString(R.string.alert_promise_body_windowed)
        } else {
            context.getString(R.string.alert_promise_body)
        }
        val notification = NotificationCompat.Builder(context, CHANNEL_STATUS)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(context.getString(R.string.alert_promise_title))
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(open)
            // NOT AUTO-CANCEL: the notice is a standing fact until the promise changes,
            // and a reader who taps it lands on the settings page with the notice still
            // there to explain why they are there.
            .setAutoCancel(false)
            .addAction(0, context.getString(R.string.alert_promise_action), open)
            .build()
        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification)
        // commit(), not apply(): a notice the reader was shown must be recorded before
        // the process can die, or the next boot tells them again.
        prefs(context).edit().putString(KEY_TOLD, delivery.name).commit()
        android.util.Log.i(TAG, "posted the late-alert notice for ${delivery.name}")
        return "posted for ${delivery.name}"
    }

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
