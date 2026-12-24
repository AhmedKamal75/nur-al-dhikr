package com.nuraldhikr.app.adhkar

import android.content.Context
import java.time.LocalDate

/**
 * Today's progress and the streak, kept on the device.
 *
 * One key per day holding the ids completed that day, so the streak is a walk
 * backwards from today over the stored keys rather than a counter that can drift
 * from the facts. A day counts towards the streak when at least one dhikr was
 * completed on it; today not yet started does not break a streak that was alive
 * yesterday.
 */
class AdhkarProgress(context: Context) {

    private val prefs = context.applicationContext
        .getSharedPreferences("nur-adhkar-progress", Context.MODE_PRIVATE)

    fun completedIds(date: LocalDate = LocalDate.now()): Set<String> {
        val raw = prefs.getString(key(date), null) ?: return emptySet()
        return raw.split('\u001f').filter { it.isNotBlank() }.toSet()
    }

    fun countFor(itemId: String, date: LocalDate = LocalDate.now()): Int =
        prefs.getInt("$countPrefix${date}$SEP$itemId", 0)

    /** Records one repetition; returns the new count for that item today. */
    fun record(itemId: String, target: Int, date: LocalDate = LocalDate.now()): Int {
        val next = countFor(itemId, date) + 1
        prefs.edit().putInt("$countPrefix${date}$SEP$itemId", next).apply()
        if (next >= target) markComplete(itemId, date)
        return next
    }

    fun markComplete(itemId: String, date: LocalDate = LocalDate.now()) {
        val current = completedIds(date).toMutableSet()
        if (current.add(itemId)) {
            prefs.edit().putString(key(date), current.joinToString("\u001f")).apply()
        }
    }

    fun completedToday(date: LocalDate = LocalDate.now()): Int = completedIds(date).size

    /**
     * Consecutive days with at least one completed dhikr, counting back from
     * today, or from yesterday when nothing is done yet today.
     */
    fun streak(today: LocalDate = LocalDate.now()): Int {
        var day = if (completedIds(today).isNotEmpty()) today else today.minusDays(1)
        var streak = 0
        while (completedIds(day).isNotEmpty()) {
            streak += 1
            day = day.minusDays(1)
        }
        return streak
    }

    private fun key(date: LocalDate) = "day$SEP$date"

    private companion object {
        const val SEP = "|"
        const val countPrefix = "count|"
    }
}
