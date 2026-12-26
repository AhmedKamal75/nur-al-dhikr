package com.nuraldhikr.app.prayer

import android.content.Context
import org.json.JSONObject

/**
 * The country-to-method table, as researched, read straight from the asset the
 * research produced. The app does not keep its own copy of the claims.
 *
 * The point of this file is the [Confidence] enum. A country's method is a claim
 * about what the Muslims of that country follow, and this project has already
 * shipped two wrong convention claims that survived eight releases because
 * nothing distinguished "the authority says so" from "widely done". So the four
 * sourced states are rendered differently from "convention", and "unknown" asks
 * the reader instead of guessing.
 */
object CountryMethods {

    enum class Confidence(
        val id: String,
        val arabicLabel: String,
        val englishLabel: String,
        /** True when the state is a claim we have earned, not a disclaimer. */
        val earned: Boolean,
    ) {
        ValidatedByReproduction(
            "validated-by-reproduction",
            "مُتحقَّق بإعادة إنتاج جدول الهيئة",
            "Validated against the Authority's own table",
            earned = true,
        ),
        SourcedParameters(
            "sourced-parameters",
            "الهيئة تنص على هذه المعاملات",
            "The Authority states these parameters",
            earned = true,
        ),
        SourcedTimes(
            "sourced-times",
            "الهيئة تنشر جدولًا لم نطابقه بعد",
            "The Authority publishes a table we have not compared against yet",
            earned = false,
        ),
        Convention(
            "convention",
            "شائع دون نص من هيئة",
            "Widely followed, with no authority statement",
            earned = false,
        ),
        Unknown(
            "unknown",
            "لا مصدر: اختر طريقتك",
            "No source found: the reader chooses",
            earned = false,
        );

        companion object {
            fun from(id: String?): Confidence =
                entries.firstOrNull { it.id == id } ?: Unknown
        }
    }

    data class Row(
        val iso2: String,
        val countryEn: String,
        val countryNative: String,
        val authorityEn: String,
        val authorityNative: String,
        val confidence: Confidence,
        val publishes: String,
        val fajrDeg: Double?,
        val ishaDeg: Double?,
        val ishaMinutesAfterMaghrib: Double?,
        val asrDefault: String?,
        val citationUrl: String?,
        val notes: String?,
        /** What was measured, when it was measured. Shown as the claim, not a caveat. */
        val evidence: String?,
        /** The Arabic of the same three facts, for the Arabic build. The evidence and
         *  its limit are generated from qa/egypt-esa/compare.json by
         *  scripts/build-egypt-provenance.py, so a re-fetch of the Authority's table
         *  moves the sentence with it instead of leaving prose behind. */
        val evidenceAr: String?,
        /** The limit that belongs to the evidence, shown with it. */
        val evidenceLimit: String?,
        val evidenceLimitAr: String?,
        val notesAr: String?,
        /** The authority's name in Arabic, with `name_status` saying where it came
         *  from, in words that are honest on their own rather than honest because a
         *  comment apologises for them:
         *    asset-name      the body's own Arabic as the asset records it in
         *                    name_native - taken, not composed, and not verified
         *                    against the body
         *    transliterated  rendered into Arabic from the body's own Latin or
         *                    local-script name
         *    no-single-body  the English itself says there is no single national
         *                    body, and the Arabic says that rather than inventing one
         *  An earlier version said "official", which claims an endorsement nobody
         *  checked, and "unresolved", which reads as a gap where the data answers. */
        val authorityAr: String?,
        val nameStatus: String?,
        /** Where a country's times are disputed, the note says what the dispute is.
         *  It was in the asset and rendered nowhere until now. */
        val contestedNote: String?,
        val contestedNoteAr: String?,
    )

    fun load(context: Context): List<Row> {
        val text = context.assets.open("prayer-countries.json").bufferedReader().use { it.readText() }
        val rows = JSONObject(text).getJSONArray("rows")
        return (0 until rows.length()).map { index -> parse(rows.getJSONObject(index)) }
    }

    private fun parse(o: JSONObject): Row {
        val authority = o.optJSONObject("authority") ?: JSONObject()
        val parameters = o.optJSONObject("parameters") ?: JSONObject()
        val citation = o.optJSONObject("citation") ?: JSONObject()
        fun nullableDouble(key: String): Double? =
            if (parameters.has(key) && !parameters.isNull(key)) parameters.getDouble(key) else null
        return Row(
            iso2 = o.getString("iso2"),
            countryEn = o.optString("country_en"),
            countryNative = o.optString("country_native"),
            authorityEn = authority.optString("name_en"),
            authorityNative = authority.optString("name_native"),
            confidence = Confidence.from(o.optString("confidence")),
            publishes = o.optString("publishes"),
            fajrDeg = nullableDouble("fajr_deg"),
            ishaDeg = nullableDouble("isha_deg"),
            ishaMinutesAfterMaghrib = nullableDouble("isha_minutes_after_maghrib"),
            asrDefault = if (parameters.has("asr_default") && !parameters.isNull("asr_default")) {
                parameters.getString("asr_default")
            } else {
                null
            },
            citationUrl = if (citation.has("url")) citation.optString("url") else null,
            notes = if (o.has("notes") && !o.isNull("notes")) o.optString("notes") else null,
            evidence = if (o.has("evidence") && !o.isNull("evidence")) o.optString("evidence") else null,
            evidenceAr = if (o.has("evidence_ar") && !o.isNull("evidence_ar")) o.optString("evidence_ar") else null,
            evidenceLimitAr = if (o.has("evidence_limit_ar") && !o.isNull("evidence_limit_ar")) {
                o.optString("evidence_limit_ar")
            } else {
                null
            },
            notesAr = if (o.has("notes_ar") && !o.isNull("notes_ar")) o.optString("notes_ar") else null,
            authorityAr = if (o.has("authority_name_ar") && !o.isNull("authority_name_ar")) {
                o.optString("authority_name_ar")
            } else {
                null
            },
            nameStatus = if (o.has("name_status") && !o.isNull("name_status")) o.optString("name_status") else null,
            contestedNote = if (o.has("contested_note") && !o.isNull("contested_note")) {
                o.optString("contested_note")
            } else {
                null
            },
            contestedNoteAr = if (o.has("contested_note_ar") && !o.isNull("contested_note_ar")) {
                o.optString("contested_note_ar")
            } else {
                null
            },
            evidenceLimit = if (o.has("evidence_limit") && !o.isNull("evidence_limit")) {
                o.optString("evidence_limit")
            } else {
                null
            },
        )
    }

    /**
     * The engine method a sourced row points at. Rows that are only a convention
     * or unknown return null: there is nothing to select on the reader's behalf,
     * and the screen says so.
     */
    fun suggestedMethodId(row: Row?): String? = when (row?.iso2) {
        "EG" -> "Egyptian"
        "SA", "QA" -> "UmmAlQura"
        "US" -> "ISNA"
        "CA" -> "Canada"
        "ID" -> "Indonesia"
        "FR" -> "France"
        else -> null
    }
}
