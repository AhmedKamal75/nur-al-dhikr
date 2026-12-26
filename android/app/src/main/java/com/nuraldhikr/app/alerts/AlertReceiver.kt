package com.nuraldhikr.app.alerts

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * The five events that re-arm, and the one that fires.
 *
 * Boot, a clock change, a timezone change and a change in the exact grant all
 * delete or invalidate alarms Android holds; this receiver is the app's only
 * chance to put them back. A reader who denies notifications and later grants them
 * without restarting the phone is covered by the app-open reschedule, not here.
 */
class AlertReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            ACTION_BOOT -> {
                rescheduleAndTell(context, "boot")
                // AND AGAIN IN A MINUTE. A BOOT_COMPLETED receiver can run before the
                // system has restored app-ops, so the grant can read as missing at
                // this moment and be there a minute later. The second pass takes the
                // best promise available then, and arm() logs which one it took.
                AlertScheduler.scheduleSecondPass(context)
            }

            // THE SECOND PASS TELLS THE READER TOO, and that is the point of it here:
            // if the boot pass saw a degraded promise and the grant turns out to have
            // been restored a moment later, this pass withdraws the notice it posted.
            AlertScheduler.ACTION_RESCHEDULE -> rescheduleAndTell(context, "second pass")

            Intent.ACTION_MY_PACKAGE_REPLACED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            ACTION_EXACT_ALARM_CHANGED,
            -> rescheduleAndTell(context, "system change")

            AlertScheduler.ACTION_FIRE -> {
                val id = intent.getStringExtra(EXTRA_ID)
                if (id == null) {
                    android.util.Log.w(TAG, "fired with no id; nothing to show")
                    return
                }
                // SAY WHY, ALWAYS: a silent return here is what made an alarm that
                // fired into silence indistinguishable from one that never fired.
                val spec = AlertStore.find(context, id)
                if (spec == null) {
                    android.util.Log.w(TAG, "fired for id=$id but the store has no such alert")
                    return
                }
                // REMOVE BEFORE SHOWING, so a second pass cannot fire it again.
                //
                // The spec is what says "this alert is still owed". If the process
                // dies between showing and removing - and it can, this is a
                // background process the system may reclaim at any moment - the
                // store still holds an alert whose time has passed, and the next
                // reschedule re-arms it with a past trigger, which the platform
                // fires immediately. That is a prayer notification arriving twice,
                // and twice is worse than late: late is the platform's fault, twice
                // is ours. The window is milliseconds wide, which is exactly the
                // width of the window that cost four rounds earlier today.
                AlertStore.remove(context, id)
                AlertNotifier.show(context, spec)
            }
        }
    }

    /**
     * Re-arm, then say what promise the app could take - once, and only when it is
     * worse than the reader asked for.
     *
     * The promise comes from the alerts actually armed rather than from the device in
     * the abstract: a reader with no location set has nothing scheduled, and telling
     * them about a degraded promise they are not relying on would be noise that makes
     * the real notice cheaper.
     */
    private fun rescheduleAndTell(context: Context, why: String) {
        val result = AlertScheduler.reschedule(context)
        val promise = result.armed.firstOrNull()?.delivery
        val notice = if (promise == null) {
            "no alerts armed, no notice"
        } else {
            AlertPromiseNotice.update(context, promise)
        }
        android.util.Log.i(
            TAG,
            "rescheduled on $why: armed=${result.armed.size} dropped=${result.dropped.size} " +
                "promise=${promise ?: "none"} notice=$notice",
        )
    }

    companion object {
        private const val TAG = "AlertReceiver"
        const val EXTRA_ID = "spec_id"
        const val ACTION_BOOT = Intent.ACTION_BOOT_COMPLETED
        const val ACTION_EXACT_ALARM_CHANGED =
            "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED"
    }
}
