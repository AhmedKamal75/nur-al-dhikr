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
                AlertScheduler.reschedule(context)
                // AND AGAIN IN A MINUTE. A BOOT_COMPLETED receiver can run before the
                // system has restored app-ops, so the grant can read as missing at
                // this moment and be there a minute later. The second pass takes the
                // best promise available then, and arm() logs which one it took.
                AlertScheduler.scheduleSecondPass(context)
            }

            AlertScheduler.ACTION_RESCHEDULE -> AlertScheduler.reschedule(context)

            Intent.ACTION_MY_PACKAGE_REPLACED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            ACTION_EXACT_ALARM_CHANGED,
            -> AlertScheduler.reschedule(context)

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
                AlertNotifier.show(context, spec)
                AlertStore.remove(context, id)
            }
        }
    }

    companion object {
        private const val TAG = "AlertReceiver"
        const val EXTRA_ID = "spec_id"
        const val ACTION_BOOT = Intent.ACTION_BOOT_COMPLETED
        const val ACTION_EXACT_ALARM_CHANGED =
            "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED"
    }
}
