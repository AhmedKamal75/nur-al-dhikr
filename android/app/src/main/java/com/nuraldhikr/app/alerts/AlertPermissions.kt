package com.nuraldhikr.app.alerts

import android.Manifest
import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings

/**
 * The two grants, read once and in one place.
 *
 * POST_NOTIFICATIONS is a runtime permission: without it nothing is shown, and
 * silently, which is why the settings screen has to be able to say so.
 * SCHEDULE_EXACT_ALARM is denied by default on Android 14+ for apps targeting 13+.
 * USE_EXACT_ALARM is deliberately absent: Play restricts it to alarm, timer and
 * calendar apps, and declaring it outside those criteria is a publishing risk, not
 * a shortcut.
 */
object AlertPermissions {

    fun notificationsGranted(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
        return context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
    }

    fun exactGranted(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val manager = context.getSystemService(AlarmManager::class.java) ?: return false
        return manager.canScheduleExactAlarms()
    }

    /** The system page that grants exact alarms; there is no runtime dialog for it. */
    fun exactAlarmSettingsIntent(context: Context): Intent = Intent(
        Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
        Uri.parse("package:${context.packageName}"),
    )
}
