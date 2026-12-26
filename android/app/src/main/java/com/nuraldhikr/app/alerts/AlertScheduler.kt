package com.nuraldhikr.app.alerts

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

/**
 * THE SHAPE OF THIS DEFECT FAMILY, because it has now appeared three times at three
 * layers and each looked different:
 *
 *   1. arm() believed an alarm existed that it had not recorded, so the receiver
 *      looked up an id, found nothing and returned - an alarm into silence.
 *   2. A proof claimed the notification arrived when it had only found the package
 *      name in a dump: the app said a thing was true that was not on disk.
 *   3. The store wrote with apply(), so a process that died in the next sixteen
 *      milliseconds lost the record - the alarm fired on time and found nothing.
 *
 * The sentence that covers all three: THE APP MUST NOT SAY SOMETHING IS TRUE THAT
 * IS NOT WRITTEN DOWN. Every layer here - the record, the scheduler, the proof -
 * has to be able to show the thing itself, not a trace of it. A fourth layer will
 * look different and mean the same.
 *
 * THE ONLY PLACE IN THE APP THAT TOUCHES AlarmManager.
 *
 * Every reminder goes through here - prayer times, occasions, anything later -
 * because the alternative is two schedulers, and one of them will be the one that
 * forgot the exact-alarm check. `AlertSourceGuardTest` fails the build if
 * AlarmManager appears anywhere else.
 *
 * Three facts drive the shape:
 *
 *  - A reboot deletes every alarm, and revoking the exact grant deletes every
 *    exact alarm. So rescheduling reads [AlertStore], never the system's alarm
 *    list, and it is safe to call at any time.
 *  - What the app promised is per alert and is written down when it is armed. The
 *    grants can change between one arming and the next, so a global flag would
 *    describe the last arming rather than this alarm.
 *  - An alert that is hours late is not delivered late. A Fajr notification at
 *    09:40 teaches the reader that the app's times cannot be trusted, which costs
 *    more than the notification was worth. Under an hour is delivered, with its
 *    real time in the text.
 */
object AlertScheduler {

    const val ACTION_FIRE = "com.nuraldhikr.app.alerts.FIRE"

    /** The second pass after a boot: nothing to show, only to re-arm. */
    const val ACTION_RESCHEDULE = "com.nuraldhikr.app.alerts.RESCHEDULE"
    private const val SECOND_PASS_REQUEST = 4711

    /**
     * A placeholder, not a rule: one number for prayers whose windows differ by
     * hours. At Oslo near midsummer Fajr's window is 44 minutes, so an alert this
     * late lands after sunrise; Dhuhr's window is over three hours, so this drops
     * alerts that were still useful. The limit should be the alert's own window
     * end, which the timetable already computes. See docs/ALERTS.md, "The late
     * limit is a placeholder".
     */
    private const val LATE_LIMIT_MILLIS = 60L * 60L * 1000L

    /** The promise this device can keep right now. */
    fun delivery(context: Context): Delivery = when {
        AlertPermissions.exactGranted(context) -> Delivery.EXACT
        else -> Delivery.ALLOW_WHILE_IDLE
    }

    /**
     * Read the store, clear our alarms, re-arm what is still owed.
     *
     * Idempotent on purpose: it is called at boot, on a time or timezone change,
     * when the exact grant changes, and when the app opens - five events, one
     * implementation.
     */
    fun reschedule(context: Context, nowMillis: Long = System.currentTimeMillis()): RescheduleResult {
        val stored = AlertStore.all(context)
        val keep = mutableListOf<AlertSpec>()
        val dropped = mutableListOf<AlertSpec>()

        for (spec in stored) {
            cancel(context, spec)
            val lateBy = nowMillis - spec.triggerAtMillis
            if (lateBy > LATE_LIMIT_MILLIS) {
                // A missed alert is kept in the result and dropped from the store:
                // the layer reports what happened, it does not keep score.
                dropped.add(spec)
                continue
            }
            keep.add(arm(context, spec, nowMillis))
        }

        AlertStore.replaceAll(context, keep)
        return RescheduleResult(armed = keep, dropped = dropped)
    }

    /** Arms one alert under the promise the device allows, and records it. */
    fun arm(context: Context, spec: AlertSpec, nowMillis: Long = System.currentTimeMillis()): AlertSpec {
        val promise = delivery(context)
        val armed = spec.copy(delivery = promise)
        val manager = context.getSystemService(AlarmManager::class.java) ?: return armed
        val pending = pendingIntent(context, armed)
        val trigger = armed.triggerAtMillis

        when (promise) {
            Delivery.EXACT -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pending)
            } else {
                manager.setExact(AlarmManager.RTC_WAKEUP, trigger, pending)
            }
            // Never earlier than the time, and in Doze the documented worst case is
            // about fifteen minutes - which is what the reader is told, not a
            // number tighter than that.
            Delivery.ALLOW_WHILE_IDLE, Delivery.WINDOWED -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pending)
            } else {
                manager.set(AlarmManager.RTC_WAKEUP, trigger, pending)
            }
        }
        // RECORD IT, ALWAYS. The comment above has promised "and records it" since
        // this was written, and the code only recorded when the device's promise
        // differed from the spec's - so arming an EXACT spec on a device that allows
        // exact alarms left no record, and at fire time AlertReceiver looked the id up
        // in the store, found nothing and returned. The alarm fired into silence: no
        // notification, no error, nothing to see. reschedule() writes the store itself
        // afterwards, which is why the ordinary path worked and hid this.
        AlertStore.add(context, armed)
        // RECORD THE PROMISE, NOT ONLY THE ACTION. "Armed" says nothing about whether
        // the alert is exact or may be up to fifteen minutes late; the promise is the
        // part a reader would care about and the part a report has to quote. The
        // proof found this missing after a reboot re-armed windowed and nothing in
        // the app's own log said so.
        android.util.Log.i(
            "AlertScheduler",
            "armed id=${armed.id} at=$trigger promise=$promise window=" +
                if (promise == Delivery.EXACT) "0" else "up to 15 min",
        )
        return armed
    }

    /**
     * ARM AGAIN A MINUTE AFTER BOOT, because the first pass can be too early.
     *
     * A BOOT_COMPLETED receiver can run before the system has restored app-ops, so
     * `canScheduleExactAlarms()` can answer false at that moment and true a minute
     * later - the app would then hold the windowed promise for the whole day without
     * anyone having chosen it. Whether that race is what happened after a reboot is
     * undocumented and unprovable from here; this removes the dependency on the
     * answer. It is one inexact alarm that shows nothing and costs nothing.
     */
    fun scheduleSecondPass(context: Context, delayMillis: Long = 60_000L) {
        val manager = context.getSystemService(AlarmManager::class.java) ?: return
        val intent = Intent(context, AlertReceiver::class.java).apply {
            action = ACTION_RESCHEDULE
        }
        val pending = PendingIntent.getBroadcast(
            context,
            SECOND_PASS_REQUEST,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        manager.set(AlarmManager.RTC, System.currentTimeMillis() + delayMillis, pending)
        android.util.Log.i(
            "AlertScheduler",
            "second pass scheduled in ${delayMillis}ms: the first pass after a boot can run before app-ops are restored",
        )
    }

    fun cancel(context: Context, spec: AlertSpec) {
        context.getSystemService(AlarmManager::class.java)
            ?.cancel(pendingIntent(context, spec))
    }

    /**
     * A snooze is a new alert, and it is capped at the next prayer: snoozing Asr
     * past Maghrib is not a snooze, it is a missed prayer.
     */
    fun snooze(
        context: Context,
        spec: AlertSpec,
        minutes: Int,
        capMillis: Long?,
        nowMillis: Long = System.currentTimeMillis(),
    ): AlertSpec {
        val wanted = nowMillis + minutes * 60_000L
        val trigger = capMillis?.let { minOf(wanted, it) } ?: wanted
        val snoozed = spec.copy(
            id = "${spec.id}#snooze",
            triggerAtMillis = trigger,
            isSnooze = true,
        )
        AlertStore.add(context, snoozed)
        return arm(context, snoozed, nowMillis)
    }

    private fun pendingIntent(context: Context, spec: AlertSpec): PendingIntent {
        val intent = Intent(context, AlertReceiver::class.java).apply {
            action = ACTION_FIRE
            putExtra(AlertReceiver.EXTRA_ID, spec.id)
        }
        return PendingIntent.getBroadcast(
            context,
            spec.requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }
}

/** What a reschedule did, so the caller can say it rather than guess it. */
data class RescheduleResult(
    val armed: List<AlertSpec>,
    val dropped: List<AlertSpec>,
)
