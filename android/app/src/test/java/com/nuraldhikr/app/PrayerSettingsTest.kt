package com.nuraldhikr.app

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.prayer.PrayerSettings
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * The place settings, and the fact that "no place" survives a round trip.
 *
 * A nullable location that came back as 0.0 would be the worst kind of quiet fault:
 * the app would compute times for the Gulf of Guinea and show them as if they were
 * the reader's.
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34])
class PrayerSettingsTest {

    private val context: Context get() = ApplicationProvider.getApplicationContext()

    @Test
    fun `an unset place stays unset`() {
        PrayerSettings.save(context, PrayerSettings(null, null, "Africa/Cairo", "Egyptian", PrayerEngine.AsrSchool.Standard))
        val loaded = PrayerSettings.load(context)
        assertFalse(loaded.isSet)
        assertNull(loaded.latitude)
        assertNull(loaded.longitude)
    }

    @Test
    fun `a chosen city keeps its zone and its name`() {
        PrayerSettings.save(
            context,
            PrayerSettings(
                latitude = 21.4225,
                longitude = 39.8262,
                zone = "Asia/Riyadh",
                methodId = "UmmAlQura",
                asr = PrayerEngine.AsrSchool.Standard,
                placeName = "مكة المكرمة",
            ),
        )
        val loaded = PrayerSettings.load(context)
        assertTrue(loaded.isSet)
        assertEquals("Asia/Riyadh", loaded.zone)
        assertEquals("مكة المكرمة", loaded.placeName)
        // The zone is the city's, not the device's, and the screen decides what to say
        // by comparing the two - so the stored zone has to be the city's exactly.
        assertEquals("Asia/Riyadh", loaded.zoneId.id)
    }
}
