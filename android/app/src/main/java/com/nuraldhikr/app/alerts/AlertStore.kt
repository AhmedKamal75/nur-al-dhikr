package com.nuraldhikr.app.alerts

import android.content.Context

/**
 * The durable record of what the app owes the reader.
 *
 * ALARMMANAGER IS NOT THE RECORD. Every alarm is deleted when the device shuts
 * down, and every exact alarm is deleted when the exact grant is revoked, so the
 * set of alarms Android holds is not the set of alerts the reader expects. This
 * store is the truth; scheduling is derived from it, never the other way round.
 */
object AlertStore {

    private const val PREFS = "nur-alerts"
    private const val KEY = "specs"

    fun all(context: Context): List<AlertSpec> =
        AlertSpec.listFromJson(prefs(context).getString(KEY, null))

    fun replaceAll(context: Context, specs: List<AlertSpec>) {
        prefs(context).edit().putString(KEY, AlertSpec.listToJson(specs)).apply()
    }

    fun add(context: Context, spec: AlertSpec) {
        replaceAll(context, all(context).filterNot { it.id == spec.id } + spec)
    }

    fun remove(context: Context, id: String) {
        replaceAll(context, all(context).filterNot { it.id == id })
    }

    fun find(context: Context, id: String): AlertSpec? = all(context).firstOrNull { it.id == id }

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
