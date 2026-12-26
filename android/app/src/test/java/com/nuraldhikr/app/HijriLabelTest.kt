package com.nuraldhikr.app

import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.ui.hijriLabel
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

/**
 * The Hijri label, because the first still of the occasions list showed
 * "HijriDate(year=1447, month=9, day=1).day" where a date belonged: `"$hijri.day"`
 * interpolates the object and then prints ".day" as literal text.
 *
 * The assertion that matters is the negative one - the label must not contain the
 * data class's own rendering - because that is the fault, and it is invisible to a
 * test that only checks the happy shape.
 */
class HijriLabelTest {

    private val monthsAr = arrayOf(
        "محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة",
        "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة",
    )
    private val monthsEn = arrayOf(
        "Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula",
        "Jumada al-Akhirah", "Rajab", "Shaban", "Ramadan", "Shawwal", "Dhu al-Qadah", "Dhu al-Hijjah",
    )

    @Test
    fun `the Arabic label is a date, not a data class`() {
        val label = hijriLabel(PrayerEngine.HijriDate(1447, 9, 1), true, monthsAr, monthsEn)
        assertEquals("١ رمضان ١٤٤٧", label)
        assertFalse("the data class leaked into the label: $label", label.contains("HijriDate("))
    }

    @Test
    fun `the English label names the month`() {
        assertEquals(
            "21 Ramadan 1447",
            hijriLabel(PrayerEngine.HijriDate(1447, 9, 21), false, monthsAr, monthsEn),
        )
    }
}
