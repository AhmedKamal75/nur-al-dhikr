package com.nuraldhikr.app.alerts

import android.content.Context
import com.nuraldhikr.app.prayer.PrayerSettings
import java.time.Instant

/**
 * The producer: the one call that puts prayer alerts in the store.
 *
 * It exists so that nothing else builds prayer specs - not the settings screen, not
 * the home screen, not a boot receiver. Every path that changes the reader's
 * location or method calls this, and every path that re-arms (boot, time change,
 * timezone change, exact-grant change, app open) ends here through the store.
 *
 * With no location set it arms nothing and returns that fact, so a caller can say
 * "set your city and the alerts will follow" instead of arming a guess.
 */
object PrayerAlerts {

    fun refresh(context: Context, now: Instant = Instant.now()): PrayerAlertPlanner.PlanResult {
        val settings = PrayerSettings.load(context)
        val plan = PrayerAlertPlanner.plan(settings, now)
        // Occasions come from the same place and the same call: an occasion armed by
        // its own path would be the second scheduler the layer exists to prevent.
        val occasions = OccasionPlanner.plan(settings, now)
        // Other kinds are untouched: this owns PRAYER and OCCASION, and nothing else
        // that might be added later.
        val others = AlertStore.all(context)
            .filter { it.kind != AlertKind.PRAYER && it.kind != AlertKind.OCCASION }
        AlertStore.replaceAll(context, others + plan.specs + occasions.specs)
        AlertScheduler.reschedule(context)
        return plan
    }
}
