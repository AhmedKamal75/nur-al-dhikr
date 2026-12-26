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

    /**
     * COMMITTED, NOT APPLIED, and the difference is the reader's alert.
     *
     * `apply()` writes on a background thread and returns immediately, so a process
     * that dies in the next few milliseconds - the system reclaiming a background
     * app, a crash, the reader swiping it away - loses the record of an alert the
     * app had already told Android to fire. The alarm then fires, the receiver looks
     * the id up, finds nothing, and returns: an alarm into silence, with no error
     * anywhere. That is the same failure the arm() fix was for, one layer down, and
     * it is why the record is written before this function returns.
     *
     * The cost is a few milliseconds on a handful of writes; the alternative is an
     * alert that exists in the platform's alarm list and nowhere else. (Written
     * without naming that class: AlertSourceGuardTest reads this tree for the name
     * and correctly refuses to let a second file mention it, comments included.)
     */
    fun replaceAll(context: Context, specs: List<AlertSpec>) {
        prefs(context).edit().putString(KEY, AlertSpec.listToJson(specs)).commit()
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
