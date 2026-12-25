package com.nuraldhikr.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.res.Configuration
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.nuraldhikr.app.alerts.AlertNotifier
import com.nuraldhikr.app.R
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import java.util.Locale

/**
 * Android owns existing notification channels, so this locale transition is
 * tested against the device NotificationManager rather than a JVM shadow.
 */
@RunWith(AndroidJUnit4::class)
class PrayerAlertChannelLocalizationTest {

    private val baseContext: Context
        get() = InstrumentationRegistry.getInstrumentation().targetContext

    private fun localized(language: String): Context {
        val config = Configuration(baseContext.resources.configuration).apply {
            setLocale(Locale(language))
            setLayoutDirection(Locale(language))
        }
        return baseContext.createConfigurationContext(config)
    }

    @Test
    fun existingChannelsFollowLocaleWithoutChangingTheirImportance() {
        val manager = baseContext.getSystemService(NotificationManager::class.java)!!
        manager.deleteNotificationChannel(AlertNotifier.CHANNEL_PRAYER)
        manager.deleteNotificationChannel(AlertNotifier.CHANNEL_OCCASION)

        try {
            // Seed existing stable IDs as if the reader had chosen quieter
            // notification settings. Refreshes must update copy, not importance.
            manager.createNotificationChannel(
                NotificationChannel(
                    AlertNotifier.CHANNEL_PRAYER,
                    "Earlier prayer label",
                    NotificationManager.IMPORTANCE_LOW,
                ).apply { description = "Earlier prayer description" },
            )
            manager.createNotificationChannel(
                NotificationChannel(
                    AlertNotifier.CHANNEL_OCCASION,
                    "Earlier occasion label",
                    NotificationManager.IMPORTANCE_MIN,
                ).apply { description = "Earlier occasion description" },
            )

            val arabic = localized("ar")
            AlertNotifier.ensureChannels(arabic)
            assertChannelLocale(manager, arabic)
            assertImportance(manager, NotificationManager.IMPORTANCE_LOW, NotificationManager.IMPORTANCE_MIN)

            val english = localized("en")
            AlertNotifier.ensureChannels(english)
            assertChannelLocale(manager, english)
            assertImportance(manager, NotificationManager.IMPORTANCE_LOW, NotificationManager.IMPORTANCE_MIN)

            AlertNotifier.ensureChannels(arabic)
            assertChannelLocale(manager, arabic)
            assertImportance(manager, NotificationManager.IMPORTANCE_LOW, NotificationManager.IMPORTANCE_MIN)
        } finally {
            manager.deleteNotificationChannel(AlertNotifier.CHANNEL_PRAYER)
            manager.deleteNotificationChannel(AlertNotifier.CHANNEL_OCCASION)
        }
    }

    private fun assertChannelLocale(manager: NotificationManager, localized: Context) {
        val prayer = manager.getNotificationChannel(AlertNotifier.CHANNEL_PRAYER)!!
        assertEquals(localized.getString(R.string.alert_channel_prayer), prayer.name.toString())
        assertEquals(localized.getString(R.string.alert_channel_prayer_description), prayer.description)

        val occasion = manager.getNotificationChannel(AlertNotifier.CHANNEL_OCCASION)!!
        assertEquals(localized.getString(R.string.alert_channel_occasion), occasion.name.toString())
        assertEquals(localized.getString(R.string.alert_channel_occasion_description), occasion.description)
    }

    private fun assertImportance(manager: NotificationManager, prayer: Int, occasion: Int) {
        assertEquals(prayer, manager.getNotificationChannel(AlertNotifier.CHANNEL_PRAYER)!!.importance)
        assertEquals(occasion, manager.getNotificationChannel(AlertNotifier.CHANNEL_OCCASION)!!.importance)
    }
}
