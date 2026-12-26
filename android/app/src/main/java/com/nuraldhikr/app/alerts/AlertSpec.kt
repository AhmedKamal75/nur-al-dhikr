package com.nuraldhikr.app.alerts

import org.json.JSONArray
import org.json.JSONObject

/** What an alert is for. No feature gets its own scheduling path. */
enum class AlertKind { PRAYER, OCCASION, OTHER }

/**
 * What the app promised this alert when it armed it.
 *
 * It is written beside the alert rather than held as one global flag, because the
 * grants can change under a set of alarms: granting the exact permission deletes
 * nothing but makes the next arming exact, and revoking it deletes every exact
 * alarm outright. Only the per-alert record can say which promise each one carries.
 */
enum class Delivery { EXACT, WINDOWED, ALLOW_WHILE_IDLE }

/**
 * One alert the app owes the reader.
 *
 * The text is a pair of string-resource keys rather than a sentence, so the alert
 * is written in the reader's language at the moment it fires rather than in the
 * language the app happened to be in when it was scheduled.
 */
data class AlertSpec(
    val id: String,
    val kind: AlertKind,
    val triggerAtMillis: Long,
    val titleKey: String,
    val bodyKey: String,
    /** Formatted into [bodyKey] at fire time; the hour of the prayer, usually. */
    val bodyArg: String = "",
    val isSnooze: Boolean = false,
    val delivery: Delivery = Delivery.EXACT,
    /**
     * True when the date is not settled - a Hijri date from the tabular calendar can
     * move a day with the local sighting. The surface must show it, not only the data.
     */
    val contested: Boolean = false,
) {
    /** Stable across reschedules, derived from the id so a cancel always matches. */
    val requestCode: Int get() = id.hashCode() and 0x7FFFFFFF

    fun toJson(): JSONObject = JSONObject()
        .put("id", id)
        .put("kind", kind.name)
        .put("triggerAtMillis", triggerAtMillis)
        .put("titleKey", titleKey)
        .put("bodyKey", bodyKey)
        .put("bodyArg", bodyArg)
        .put("isSnooze", isSnooze)
        .put("contested", contested)
        .put("delivery", delivery.name)

    companion object {
        fun fromJson(o: JSONObject) = AlertSpec(
            id = o.getString("id"),
            kind = runCatching { AlertKind.valueOf(o.getString("kind")) }.getOrDefault(AlertKind.OTHER),
            triggerAtMillis = o.getLong("triggerAtMillis"),
            titleKey = o.getString("titleKey"),
            bodyKey = o.getString("bodyKey"),
            bodyArg = o.optString("bodyArg"),
            isSnooze = o.optBoolean("isSnooze"),
            contested = o.optBoolean("contested"),
            delivery = runCatching { Delivery.valueOf(o.getString("delivery")) }
                .getOrDefault(Delivery.EXACT),
        )

        fun listToJson(specs: List<AlertSpec>): String =
            JSONArray().apply { specs.forEach { put(it.toJson()) } }.toString()

        fun listFromJson(raw: String?): List<AlertSpec> {
            if (raw.isNullOrBlank()) return emptyList()
            return runCatching {
                val array = JSONArray(raw)
                (0 until array.length()).map { fromJson(array.getJSONObject(it)) }
            }.getOrDefault(emptyList())
        }
    }
}
